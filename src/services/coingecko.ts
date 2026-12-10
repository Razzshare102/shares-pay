import { SUPPORTED_TOKENS } from '../data/tokens';
import type { PriceQuote } from '../types';

/**
 * CoinGecko is the core market-data source for SHARES PAY
 * (real-time prices, 24h change; DEX pool / OHLCV / holder data available
 * on the same API for merchant analytics).
 *
 * Default: public API. If EXPO_PUBLIC_COINGECKO_API_KEY is set, requests go
 * to the Pro base URL with the key header. The key is never committed.
 */
const PRO_KEY = process.env.EXPO_PUBLIC_COINGECKO_API_KEY;
const BASE_URL = PRO_KEY
  ? 'https://pro-api.coingecko.com/api/v3'
  : 'https://api.coingecko.com/api/v3';

const CACHE_TTL_MS = 60_000;
let cache: { at: number; quotes: Record<string, PriceQuote> } | null = null;

export function sampleQuotes(): Record<string, PriceQuote> {
  const now = Date.now();
  const out: Record<string, PriceQuote> = {};
  for (const t of SUPPORTED_TOKENS) {
    out[t.symbol] = {
      symbol: t.symbol,
      priceUsd: t.samplePriceUsd,
      change24hPct: null,
      source: 'sample',
      fetchedAt: now,
    };
  }
  return out;
}

export async function fetchTokenPrices(
  force = false,
): Promise<Record<string, PriceQuote>> {
  if (!force && cache && Date.now() - cache.at < CACHE_TTL_MS) {
    return cache.quotes;
  }
  const ids = SUPPORTED_TOKENS.map((t) => t.coingeckoId).join(',');
  const url =
    `${BASE_URL}/simple/price?ids=${encodeURIComponent(ids)}` +
    `&vs_currencies=usd&include_24hr_change=true`;
  try {
    const res = await fetch(url, {
      headers: PRO_KEY ? { 'x-cg-pro-api-key': PRO_KEY } : undefined,
    });
    if (!res.ok) throw new Error(`CoinGecko HTTP ${res.status}`);
    const json = (await res.json()) as Record<
      string,
      { usd?: number; usd_24h_change?: number }
    >;
    const now = Date.now();
    const quotes: Record<string, PriceQuote> = {};
    for (const t of SUPPORTED_TOKENS) {
      const row = json[t.coingeckoId];
      if (row && typeof row.usd === 'number') {
        quotes[t.symbol] = {
          symbol: t.symbol,
          priceUsd: row.usd,
          change24hPct:
            typeof row.usd_24h_change === 'number' ? row.usd_24h_change : null,
          source: 'coingecko',
          fetchedAt: now,
        };
      } else {
        quotes[t.symbol] = {
          symbol: t.symbol,
          priceUsd: t.samplePriceUsd,
          change24hPct: null,
          source: 'sample',
          fetchedAt: now,
        };
      }
    }
    cache = { at: now, quotes };
    return quotes;
  } catch {
    // Network/rate-limit failure: fall back to clearly-flagged sample prices
    // so the UI never shows a blank or silently-wrong number.
    return cache?.quotes ?? sampleQuotes();
  }
}
