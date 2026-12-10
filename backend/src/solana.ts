import { Connection, PublicKey } from '@solana/web3.js';
import { config } from './config';

const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey(
  'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL',
);

let connection: Connection | null = null;

export function getConnection(): Connection {
  if (!connection) connection = new Connection(config.solanaRpcUrl, 'confirmed');
  return connection;
}

/** Associated token account address for (owner, mint), derived locally. */
export function associatedTokenAddress(owner: string, mint: string): string {
  const [ata] = PublicKey.findProgramAddressSync(
    [
      new PublicKey(owner).toBuffer(),
      TOKEN_PROGRAM_ID.toBuffer(),
      new PublicKey(mint).toBuffer(),
    ],
    ASSOCIATED_TOKEN_PROGRAM_ID,
  );
  return ata.toBase58();
}

export interface SettlementVerification {
  confirmed: boolean;
  usdcReceived: number | null;
  feeLamports: number | null;
  payerWallet: string | null;
  error: string | null;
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
  const conn = getConnection();
  const tx = await conn.getTransaction(params.signature, {
    commitment: 'confirmed',
    maxSupportedTransactionVersion: 0,
  });
  if (!tx) {
    return {
      confirmed: false,
      usdcReceived: null,
      feeLamports: null,
      payerWallet: null,
      error: 'Transaction not found or not yet confirmed',
    };
  }
  const payerWallet =
    tx.transaction.message.staticAccountKeys[0]?.toBase58() ?? null;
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
  const keys = tx.transaction.message.staticAccountKeys.map((k) => k.toBase58());
  // Versioned transactions may load extra accounts via lookup tables.
  const loaded = [
    ...(tx.meta?.loadedAddresses?.writable ?? []),
    ...(tx.meta?.loadedAddresses?.readonly ?? []),
  ].map((k) => k.toBase58());
  const ataIndex = [...keys, ...loaded].indexOf(merchantAta);

  let received: number | null = null;
  if (ataIndex >= 0) {
    const pre = tx.meta?.preTokenBalances?.find(
      (b) => b.accountIndex === ataIndex && b.mint === config.usdcMint,
    );
    const post = tx.meta?.postTokenBalances?.find(
      (b) => b.accountIndex === ataIndex && b.mint === config.usdcMint,
    );
    received =
      (post?.uiTokenAmount.uiAmount ?? 0) - (pre?.uiTokenAmount.uiAmount ?? 0);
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
