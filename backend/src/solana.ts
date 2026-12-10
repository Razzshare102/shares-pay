import { createHash } from 'crypto';
import bs58 from 'bs58';
import { config } from './config';

/**
 * Solana access with no SDK dependency: raw JSON-RPC over fetch plus
 * local PDA derivation. The Solana JS SDK pulls rpc-websockets ->
 * uuid@14 (ESM-only), which crashes Vercel's Node runtime
 * with ERR_REQUIRE_ESM;
 * everything this backend needs is a single getTransaction call and
 * associated-token-account derivation, both implemented here directly.
 */

const TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const ASSOCIATED_TOKEN_PROGRAM_ID = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL';

// ---------------------------------------------------------------------------
// ed25519 on-curve check (BigInt modular arithmetic)
//
// A program-derived address must NOT be a valid ed25519 point. A compressed
// point is 32 bytes: little-endian y with the x sign in the top bit. It is
// on-curve iff x^2 = (y^2 - 1) / (d*y^2 + 1) has a solution mod p, where
// p = 2^255 - 19 and d = -121665/121666 mod p. Solvability is decided by
// the Legendre symbol.
// ---------------------------------------------------------------------------

const P = (1n << 255n) - 19n;

function mod(a: bigint): bigint {
  const r = a % P;
  return r >= 0n ? r : r + P;
}

function modPow(base: bigint, exp: bigint): bigint {
  let result = 1n;
  let b = mod(base);
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % P;
    b = (b * b) % P;
    e >>= 1n;
  }
  return result;
}

const ED25519_D = mod(-121665n * modPow(121666n, P - 2n));

function isOnCurve(bytes: Uint8Array): boolean {
  let y = 0n;
  for (let i = 31; i >= 0; i--) y = (y << 8n) | BigInt(bytes[i]);
  y &= (1n << 255n) - 1n; // strip x sign bit
  if (y >= P) return false;
  const y2 = mod(y * y);
  const u = mod(y2 - 1n);
  const v = mod(ED25519_D * y2 + 1n);
  if (v === 0n) return false;
  const x2 = mod(u * modPow(v, P - 2n));
  if (x2 === 0n) return true;
  return modPow(x2, (P - 1n) / 2n) === 1n;
}

/** findProgramAddressSync equivalent: first bump (255 -> 0) off-curve. */
function findProgramAddress(seeds: Uint8Array[], programId: Uint8Array): Uint8Array {
  for (let bump = 255; bump >= 0; bump--) {
    const hash = createHash('sha256');
    for (const seed of seeds) hash.update(seed);
    hash.update(Buffer.from([bump]));
    hash.update(programId);
    hash.update(Buffer.from('ProgramDerivedAddress', 'utf8'));
    const digest = hash.digest();
    if (!isOnCurve(digest)) return digest;
  }
  throw new Error('Unable to find a viable program address bump');
}

/** Associated token account address for (owner, mint), derived locally. */
export function associatedTokenAddress(owner: string, mint: string): string {
  const ata = findProgramAddress(
    [bs58.decode(owner), bs58.decode(TOKEN_PROGRAM_ID), bs58.decode(mint)],
    bs58.decode(ASSOCIATED_TOKEN_PROGRAM_ID),
  );
  return bs58.encode(ata);
}

// ---------------------------------------------------------------------------
// Settlement verification via raw JSON-RPC
// ---------------------------------------------------------------------------

interface RpcTokenBalance {
  accountIndex: number;
  mint: string;
  uiTokenAmount: { amount: string; decimals: number; uiAmount: number | null };
}

interface RpcTransaction {
  meta: {
    err: unknown;
    fee: number;
    preTokenBalances?: RpcTokenBalance[];
    postTokenBalances?: RpcTokenBalance[];
    loadedAddresses?: { writable: string[]; readonly: string[] };
  } | null;
  transaction: {
    message: {
      // jsonParsed encoding: account keys are objects, not bare strings.
      accountKeys: Array<{ pubkey: string } | string>;
    };
  };
}

async function rpcGetTransaction(signature: string): Promise<RpcTransaction | null> {
  const res = await fetch(config.solanaRpcUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'getTransaction',
      params: [
        signature,
        {
          encoding: 'jsonParsed',
          commitment: 'confirmed',
          maxSupportedTransactionVersion: 0,
        },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Solana RPC HTTP ${res.status}`);
  const json = (await res.json()) as {
    result?: RpcTransaction | null;
    error?: { code?: number; message?: string };
  };
  if (json.error) {
    throw new Error(
      `Solana RPC error ${json.error.code ?? ''}: ${json.error.message ?? 'unknown'}`,
    );
  }
  return json.result ?? null;
}

export interface SettlementVerification {
  confirmed: boolean;
  usdcReceived: number | null;
  feeLamports: number | null;
  payerWallet: string | null;
  error: string | null;
}

function uiAmount(balance: RpcTokenBalance | undefined): number {
  if (!balance) return 0;
  const { amount, decimals, uiAmount: ui } = balance.uiTokenAmount;
  return ui ?? Number(amount) / 10 ** decimals;
}

/**
 * Independently verify a settlement on-chain. Never trust client status:
 * the transaction must exist, be error-free, and the merchant's USDC
 * token balance must have increased by at least the expected amount
 * (0.5% tolerance for rounding). This catches wrong-destination and
 * underpayment attempts regardless of what the client claims.
 */
export async function verifyUsdcSettlement(params: {
  signature: string;
  merchantWallet: string;
  expectedUsdc: number;
}): Promise<SettlementVerification> {
  const tx = await rpcGetTransaction(params.signature);
  if (!tx) {
    return {
      confirmed: false,
      usdcReceived: null,
      feeLamports: null,
      payerWallet: null,
      error: 'Transaction not found or not yet confirmed',
    };
  }
  const staticKeys = tx.transaction.message.accountKeys.map((k) =>
    typeof k === 'string' ? k : k.pubkey,
  );
  const payerWallet = staticKeys[0] ?? null;
  if (tx.meta?.err) {
    return {
      confirmed: false,
      usdcReceived: null,
      feeLamports: tx.meta.fee ?? null,
      payerWallet,
      error: `Transaction failed on-chain: ${JSON.stringify(tx.meta.err)}`,
    };
  }

  const merchantAta = associatedTokenAddress(params.merchantWallet, config.usdcMint);
  // Versioned transactions may load extra accounts via lookup tables.
  const loaded = [
    ...(tx.meta?.loadedAddresses?.writable ?? []),
    ...(tx.meta?.loadedAddresses?.readonly ?? []),
  ];
  const ataIndex = [...staticKeys, ...loaded].indexOf(merchantAta);

  let received: number | null = null;
  if (ataIndex >= 0) {
    const pre = tx.meta?.preTokenBalances?.find(
      (b) => b.accountIndex === ataIndex && b.mint === config.usdcMint,
    );
    const post = tx.meta?.postTokenBalances?.find(
      (b) => b.accountIndex === ataIndex && b.mint === config.usdcMint,
    );
    received = uiAmount(post) - uiAmount(pre);
  }

  const ok = received !== null && received >= params.expectedUsdc * 0.995;
  return {
    confirmed: ok,
    usdcReceived: received,
    feeLamports: tx.meta?.fee ?? null,
    payerWallet,
    error: ok
      ? null
      : `Settlement mismatch: merchant received ${received ?? 'unknown'} USDC, expected ${params.expectedUsdc}`,
  };
}

/** Live fiat rates (per 1 USD), cached 30 minutes. Free provider, no key. */
let fxCache: { rates: Record<string, number>; fetchedAt: number } | null = null;

export async function fiatToUsd(amount: number, currency: string): Promise<number> {
  if (currency === 'USD') return amount;
  if (!fxCache || Date.now() - fxCache.fetchedAt > 30 * 60_000) {
    const res = await fetch('https://open.er-api.com/v6/latest/USD');
    if (!res.ok) throw new Error(`FX provider HTTP ${res.status}`);
    const json = (await res.json()) as { result?: string; rates?: Record<string, number> };
    if (json.result !== 'success' || !json.rates) throw new Error('FX bad payload');
    fxCache = { rates: json.rates, fetchedAt: Date.now() };
  }
  const rate = fxCache.rates[currency];
  if (!rate || rate <= 0) throw new Error(`Unsupported currency ${currency}`);
  return amount / rate;
}
