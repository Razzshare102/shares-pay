import { tokenByMint } from '../data/tokens';
import type { SwapQuoteInfo } from '../types';

/**
 * Jupiter Swap API v6 (public, no key).
 * Quotes are ExactOut: we ask "how much of token X buys exactly N USDC",
 * so the merchant always receives the full settlement amount.
 */
const QUOTE_URL = 'https://quote-api.jup.ag/v6/quote';
const SWAP_URL = 'https://quote-api.jup.ag/v6/swap';

export const QUOTE_TTL_MS = 30_000;
export const DEFAULT_SLIPPAGE_BPS = 50; // 0.5%

interface JupiterQuoteResponse {
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  priceImpactPct?: string;
  slippageBps?: number;
  routePlan?: { swapInfo?: { label?: string } }[];
  [key: string]: unknown;
}

export async function getSwapQuote(params: {
  inputMint: string;
  outputMint: string;
  /** Desired output amount in raw units (ExactOut). */
  outAmountRaw: bigint;
  slippageBps?: number;
}): Promise<SwapQuoteInfo> {
  const slippageBps = params.slippageBps ?? DEFAULT_SLIPPAGE_BPS;
  // Manual query encoding (Hermes URLSearchParams record ctor is unreliable).
  const qs = [
    ['inputMint', params.inputMint],
    ['outputMint', params.outputMint],
    ['amount', params.outAmountRaw.toString()],
    ['swapMode', 'ExactOut'],
    ['slippageBps', String(slippageBps)],
    ['onlyDirectRoutes', 'false'],
  ]
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  const res = await fetch(`${QUOTE_URL}?${qs}`);
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Jupiter quote failed (HTTP ${res.status}) ${body.slice(0, 160)}`);
  }
  const json = (await res.json()) as JupiterQuoteResponse;
  const inToken = tokenByMint(json.inputMint);
  const outToken = tokenByMint(json.outputMint);
  const inDecimals = inToken?.decimals ?? 6;
  const outDecimals = outToken?.decimals ?? 6;
  const now = Date.now();
  return {
    inputMint: json.inputMint,
    outputMint: json.outputMint,
    inAmountRaw: json.inAmount,
    outAmountRaw: json.outAmount,
    inAmountUi: Number(BigInt(json.inAmount)) / 10 ** inDecimals,
    outAmountUi: Number(BigInt(json.outAmount)) / 10 ** outDecimals,
    priceImpactPct: json.priceImpactPct ? Number(json.priceImpactPct) : 0,
    slippageBps: json.slippageBps ?? slippageBps,
    routeLabels: (json.routePlan ?? [])
      .map((r) => r.swapInfo?.label)
      .filter((x): x is string => Boolean(x)),
    fetchedAt: now,
    expiresAt: now + QUOTE_TTL_MS,
    raw: json,
  };
}

/**
 * Ask Jupiter to build the swap transaction. The output (USDC) is routed
 * directly to the merchant's USDC token account via destinationTokenAccount,
 * so settlement lands with the merchant in the same transaction.
 * Returns the base64 serialized transaction for wallet signing.
 */
export async function buildSwapTransaction(params: {
  quote: SwapQuoteInfo;
  userPublicKey: string;
  destinationTokenAccount: string;
}): Promise<string> {
  const res = await fetch(SWAP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      quoteResponse: params.quote.raw,
      userPublicKey: params.userPublicKey,
      destinationTokenAccount: params.destinationTokenAccount,
      wrapAndUnwrapSol: true,
      dynamicComputeUnitLimit: true,
      prioritizationFeeLamports: 'auto',
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Jupiter swap build failed (HTTP ${res.status}) ${body.slice(0, 160)}`);
  }
  const json = (await res.json()) as { swapTransaction?: string };
  if (!json.swapTransaction) throw new Error('Jupiter returned no swap transaction');
  return json.swapTransaction;
}
