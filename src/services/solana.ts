import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from '@solana/web3.js';
import { SUPPORTED_TOKENS, USDC_MINT } from '../data/tokens';

export const RPC_URL =
  process.env.EXPO_PUBLIC_SOLANA_RPC_URL ?? 'https://api.mainnet-beta.solana.com';

const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const ATA_PROGRAM_ID = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');

let connection: Connection | null = null;
export function getConnection(): Connection {
  if (!connection) connection = new Connection(RPC_URL, 'confirmed');
  return connection;
}

/** Associated token account address, derived without the spl-token package. */
export function associatedTokenAddress(owner: string, mint: string): string {
  const [address] = PublicKey.findProgramAddressSync(
    [
      new PublicKey(owner).toBuffer(),
      TOKEN_PROGRAM_ID.toBuffer(),
      new PublicKey(mint).toBuffer(),
    ],
    ATA_PROGRAM_ID,
  );
  return address.toBase58();
}

export async function fetchSolBalance(address: string): Promise<number> {
  const lamports = await getConnection().getBalance(new PublicKey(address));
  return lamports / 1e9;
}

/** Balances for every supported SPL token (SOL handled separately). */
export async function fetchTokenBalances(
  address: string,
): Promise<Record<string, number>> {
  const owner = new PublicKey(address);
  const result: Record<string, number> = {};
  const accounts = await getConnection().getParsedTokenAccountsByOwner(owner, {
    programId: TOKEN_PROGRAM_ID,
  });
  const byMint = new Map<string, number>();
  for (const { account } of accounts.value) {
    const info = account.data.parsed?.info;
    const mint: string | undefined = info?.mint;
    const ui: number | undefined = info?.tokenAmount?.uiAmount;
    if (mint && typeof ui === 'number') {
      byMint.set(mint, (byMint.get(mint) ?? 0) + ui);
    }
  }
  for (const t of SUPPORTED_TOKENS) {
    if (t.symbol === 'SOL') continue;
    result[t.symbol] = byMint.get(t.mint) ?? 0;
  }
  return result;
}

export async function fetchAllBalances(
  address: string,
): Promise<Record<string, number>> {
  const [sol, tokens] = await Promise.all([
    fetchSolBalance(address),
    fetchTokenBalances(address),
  ]);
  return { SOL: sol, ...tokens };
}

/** SPL transferChecked instruction, built manually (no spl-token dep). */
export function splTransferInstruction(params: {
  fromOwner: string;
  toOwner: string;
  mint: string;
  amountRaw: bigint;
  decimals: number;
}): TransactionInstruction {
  const fromAta = associatedTokenAddress(params.fromOwner, params.mint);
  const toAta = associatedTokenAddress(params.toOwner, params.mint);
  const data = Buffer.alloc(10);
  data.writeUInt8(12, 0); // TransferChecked
  data.writeBigUInt64LE(params.amountRaw, 1);
  data.writeUInt8(params.decimals, 9);
  return new TransactionInstruction({
    programId: TOKEN_PROGRAM_ID,
    keys: [
      { pubkey: new PublicKey(fromAta), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(params.mint), isSigner: false, isWritable: false },
      { pubkey: new PublicKey(toAta), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(params.fromOwner), isSigner: true, isWritable: false },
    ],
    data,
  });
}

export async function buildTransferTransaction(params: {
  from: string;
  to: string;
  symbol: string;
  amountUi: number;
}): Promise<Transaction> {
  const conn = getConnection();
  const fromKey = new PublicKey(params.from);
  const tx = new Transaction();
  if (params.symbol === 'SOL') {
    tx.add(
      SystemProgram.transfer({
        fromPubkey: fromKey,
        toPubkey: new PublicKey(params.to),
        lamports: Math.round(params.amountUi * 1e9),
      }),
    );
  } else {
    const token = SUPPORTED_TOKENS.find((t) => t.symbol === params.symbol);
    if (!token) throw new Error(`Unsupported token ${params.symbol}`);
    tx.add(
      splTransferInstruction({
        fromOwner: params.from,
        toOwner: params.to,
        mint: token.mint,
        amountRaw: BigInt(Math.round(params.amountUi * 10 ** token.decimals)),
        decimals: token.decimals,
      }),
    );
  }
  const { blockhash } = await conn.getLatestBlockhash('confirmed');
  tx.recentBlockhash = blockhash;
  tx.feePayer = fromKey;
  return tx;
}

export interface VerifyResult {
  confirmed: boolean;
  /** USDC amount that landed in the destination owner's USDC account. */
  usdcReceived: number | null;
  feeLamports: number | null;
  error: string | null;
}

/**
 * Independently verify a payment on-chain: transaction must be confirmed,
 * error-free, and the merchant's USDC balance must have increased by at
 * least the expected settlement (minus a small tolerance for rounding).
 * Never trust client-side status alone.
 */
export async function verifyUsdcSettlement(params: {
  signature: string;
  merchantWallet: string;
  expectedUsdc: number;
}): Promise<VerifyResult> {
  const conn = getConnection();
  for (let attempt = 0; attempt < 12; attempt++) {
    const tx = await conn.getTransaction(params.signature, {
      commitment: 'confirmed',
      maxSupportedTransactionVersion: 0,
    });
    if (tx) {
      if (tx.meta?.err) {
        return {
          confirmed: false,
          usdcReceived: null,
          feeLamports: tx.meta.fee ?? null,
          error: `Transaction failed on-chain: ${JSON.stringify(tx.meta.err)}`,
        };
      }
      const merchantAta = associatedTokenAddress(params.merchantWallet, USDC_MINT);
      const keys = tx.transaction.message.staticAccountKeys.map((k) => k.toBase58());
      const ataIndex = keys.indexOf(merchantAta);
      let received: number | null = null;
      if (ataIndex >= 0) {
        const pre = tx.meta?.preTokenBalances?.find(
          (b) => b.accountIndex === ataIndex && b.mint === USDC_MINT,
        );
        const post = tx.meta?.postTokenBalances?.find(
          (b) => b.accountIndex === ataIndex && b.mint === USDC_MINT,
        );
        const preUi = pre?.uiTokenAmount.uiAmount ?? 0;
        const postUi = post?.uiTokenAmount.uiAmount ?? 0;
        received = postUi - preUi;
      }
      const ok =
        received !== null && received >= params.expectedUsdc * 0.995;
      return {
        confirmed: ok,
        usdcReceived: received,
        feeLamports: tx.meta?.fee ?? null,
        error: ok
          ? null
          : `Settlement mismatch: merchant received ${received ?? 'unknown'} USDC, expected ${params.expectedUsdc}`,
      };
    }
    await new Promise((r) => setTimeout(r, 2500));
  }
  return {
    confirmed: false,
    usdcReceived: null,
    feeLamports: null,
    error: 'Transaction not confirmed within timeout',
  };
}

export function explorerTxUrl(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}`;
}
