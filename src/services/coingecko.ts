import { SUPPORTED_TOKENS } from '../data/tokens';
import type { PriceQuote } from '../types';

/**
 * CoinGecko is the real, only market-data source for SHARES PAY
 * (live prices + 24h change for every supported token, one batched
 * /simple/price call). There is no fallback data: when the API cannot
 * be reached the caller gets an error and the UI shows an error state
 * with retry — never an invented number.
 *
 * Preferred path: the SHARES PAY backend price proxy
 * (EXPO_PUBLIC_API_BASE_URL + /prices), which holds the owner's
 * CoinGecko Analyst key server-side — the key never ships in the app.
 * If the proxy is unset or unreachable, fall back to calling CoinGecko
 * directly: public API by default, or the Pro base URL when
 * EXPO_PUBLIC_COINGECKO_API_KEY is set for the owner's own build.
 * A key must never be embedded in a public production build.
 */
const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://shares-pay-api.vercel.app'
).replace(/\/+$/, '');
const PRO_KEY = process.env.EXPO_PUBLIC_COINGECKO_API_KEY;
const BASE_URL = PRO_KEY
  ? 'https://pro-api.coingecko.com/api/v3'
  : 'https://api.coingecko.com/api/v3';

const CACHE_TTL_MS = 60_000;
let cache: { at: number; quotes: Record<string, PriceQuote> } | null = null;
/** Epoch ms before which we must not hit the API again (429 backoff). */
let rateLimitedUntil = 0;

export type PriceErrorKind = 'rate-limited' | 'network' | 'http' | 'empty';

export class PriceFetchError extends Error {
  kind: PriceErrorKind;
  retryAfterSec: number | null;
  constructor(kind: PriceErrorKind, message: string, retryAfterSec: number | null = null) {
    super(message);
    this.name = 'PriceFetchError';
    this.kind = kind;
    this.retryAfterSec = retryAfterSec;
  }
}

/**
 * Fetch live USD prices for all supported tokens in one batched call.
 * Cached for 60s. Throws PriceFetchError on failure — callers must show
 * an error state, not substitute data.
 */
export async function fetchTokenPrices(
  force = false,
): Promise<Record<string, PriceQuote>> {
  const now = Date.now();
  if (!force && cache && now - cache.at < CACHE_TTL_MS) {
    return cache.quotes;
  }
  if (now < rateLimitedUntil) {
    const retryAfterSec = Math.ceil((rateLimitedUntil - now) / 1000);
    throw new PriceFetchError(
      'rate-limited',
      `CoinGecko rate limit — retrying in ${retryAfterSec}s`,
      retryAfterSec,
    );
  }

  // 1) Backend price proxy (key stays server-side). Any proxy failure
  //    falls through to the direct CoinGecko path below.
  if (API_BASE_URL) {
    try {
      const proxyRes = await fetch(`${API_BASE_URL}/prices`);
      if (proxyRes.ok) {
        const json = (await proxyRes.json()) as {
          prices?: Record<string, { usd?: number; usd_24h_change?: number | null }>;
          updatedAt?: string;
        };
        const fetchedAt = json.updatedAt ? Date.parse(json.updatedAt) : Date.now();
        const quotes: Record<string, PriceQuote> = {};
        for (const t of SUPPORTED_TOKENS) {
          const row = json.prices?.[t.symbol];
          if (row && typeof row.usd === 'number') {
            quotes[t.symbol] = {
              symbol: t.symbol,
              priceUsd: row.usd,
              change24hPct:
                typeof row.usd_24h_change === 'number' ? row.usd_24h_change : null,
              fetchedAt: Number.isFinite(fetchedAt) ? fetchedAt : Date.now(),
            };
          }
        }
        if (Object.keys(quotes).length > 0) {
          cache = { at: Date.now(), quotes };
          return quotes;
        }
      }
    } catch {
      // Proxy unreachable — direct CoinGecko fallback below.
    }
  }

  // 2) Direct CoinGecko (public API, or Pro with owner's own-build key).
  const ids = SUPPORTED_TOKENS.map((t) => t.coingeckoId).join(',');
  const url =
    `${BASE_URL}/simple/price?ids=${encodeURIComponent(ids)}` +
    `&vs_currencies=usd&include_24hr_change=true`;

  let res: Response;
  try {
    res = await fetch(url, {
      headers: PRO_KEY ? { 'x-cg-pro-api-key': PRO_KEY } : undefined,
    });
  } catch {
    throw new PriceFetchError(
      'network',
      'Could not reach CoinGecko. Check your connection and retry.',
    );
  }

  if (res.status === 429) {
    const retryHeader = Number(res.headers.get('retry-after'));
    const retryAfterSec =
      Number.isFinite(retryHeader) && retryHeader > 0 ? retryHeader : 60;
    rateLimitedUntil = Date.now() + retryAfterSec * 1000;
    throw new PriceFetchError(
      'rate-limited',
      `CoinGecko rate limit — retrying in ${retryAfterSec}s`,
      retryAfterSec,
    );
  }
  if (!res.ok) {
    throw new PriceFetchError('http', `CoinGecko request failed (HTTP ${res.status})`);
  }

  const json = (await res.json()) as Record<
    string,
    { usd?: number; usd_24h_change?: number }
  >;
  const fetchedAt = Date.now();
  const quotes: Record<string, PriceQuote> = {};
  for (const t of SUPPORTED_TOKENS) {
    const row = json[t.coingeckoId];
    if (row && typeof row.usd === 'number') {
      quotes[t.symbol] = {
        symbol: t.symbol,
        priceUsd: row.usd,
        change24hPct:
          typeof row.usd_24h_change === 'number' ? row.usd_24h_change : null,
        fetchedAt,
      };
    }
    // Missing row: token is simply absent from quotes; UI shows a dash.
  }
  if (Object.keys(quotes).length === 0) {
    throw new PriceFetchError('empty', 'CoinGecko returned no prices. Retry shortly.');
  }
  cache = { at: fetchedAt, quotes };
  return quotes;
}

export interface ChartPoint {
  t: number;
  p: number;
}

const chartCache = new Map<string, { at: number; points: ChartPoint[] }>();
const CHART_CACHE_TTL_MS = 5 * 60_000;

/**
 * Real 24h price history for one token (Home chart). Preferred path is the
 * backend proxy (/chart/:symbol, Analyst key server-side); falls back to
 * CoinGecko market_chart directly. Throws on failure — the UI hides the
 * chart rather than drawing an invented curve.
 */
export async function fetchTokenChart(symbol: string): Promise<ChartPoint[]> {
  const token = SUPPORTED_TOKENS.find((t) => t.symbol === symbol);
  if (!token) throw new PriceFetchError('empty', `Unsupported token: ${symbol}`);
  const now = Date.now();
  const cached = chartCache.get(symbol);
  if (cached && now - cached.at < CHART_CACHE_TTL_MS) return cached.points;

  if (API_BASE_URL) {
    try {
      const res = await fetch(`${API_BASE_URL}/chart/${symbol}`);
      if (res.ok) {
        const json = (await res.json()) as { points?: ChartPoint[] };
        const points = (json.points ?? []).filter(
          (pt) => typeof pt?.t === 'number' && typeof pt?.p === 'number' && pt.p > 0,
        );
        if (points.length >= 2) {
          chartCache.set(symbol, { at: Date.now(), points });
          return points;
        }
      }
    } catch {
      // Proxy unreachable — direct CoinGecko fallback below.
    }
  }

  let res: Response;
  try {
    res = await fetch(
      `${BASE_URL}/coins/${encodeURIComponent(token.coingeckoId)}/market_chart?vs_currency=usd&days=1`,
      { headers: PRO_KEY ? { 'x-cg-pro-api-key': PRO_KEY } : undefined },
    );
  } catch {
    throw new PriceFetchError('network', 'Could not reach CoinGecko for chart data.');
  }
  if (!res.ok) {
    throw new PriceFetchError('http', `CoinGecko chart failed (HTTP ${res.status})`);
  }
  const json = (await res.json()) as { prices?: [number, number][] };
  const raw = (json.prices ?? []).filter(
    (row): row is [number, number] =>
      Array.isArray(row) && typeof row[0] === 'number' && typeof row[1] === 'number' && row[1] > 0,
  );
  if (raw.length < 2) {
    throw new PriceFetchError('empty', 'CoinGecko returned no chart data.');
  }
  const step = Math.max(1, Math.ceil(raw.length / 96));
  const points: ChartPoint[] = [];
  for (let i = 0; i < raw.length; i += step) points.push({ t: raw[i][0], p: raw[i][1] });
  chartCache.set(symbol, { at: Date.now(), points });
  return points;
}
