import { Router, type Request, type Response } from 'express';
import { config } from '../config';
import { SUPPORTED_TOKENS } from '../store';

/**
 * CoinGecko price proxy.
 *
 * The owner's CoinGecko Analyst API key lives ONLY in this server's
 * environment (COINGECKO_API_KEY) — it is never sent to clients, never
 * returned in a response, and never committed to the repo. Without a key
 * the proxy uses the CoinGecko public API.
 *
 * One batched /simple/price call covers every supported token. Responses
 * are cached in memory for 45s; on upstream failure (including 429) the
 * last good response is served stale with age headers, or 503 with a
 * retry hint when nothing is cached yet.
 */
export const pricesRouter = Router();

const CACHE_TTL_MS = 45_000;

interface PriceRow {
  usd: number;
  usd_24h_change: number | null;
}

interface PricePayload {
  prices: Record<string, PriceRow>;
  source: 'coingecko-pro' | 'coingecko-public';
  updatedAt: string;
}

type PriceResult =
  | { ok: true; payload: PricePayload; at: number; stale: boolean }
  | { ok: false; retryAfterSec: number | null };

let cache: { at: number; payload: PricePayload } | null = null;
/** Epoch ms before which upstream must not be called again (429 backoff). */
let rateLimitedUntil = 0;

function upstream(): {
  base: string;
  source: PricePayload['source'];
  headers: Record<string, string>;
} {
  if (config.coingeckoApiKey) {
    return {
      base: 'https://pro-api.coingecko.com/api/v3',
      source: 'coingecko-pro',
      headers: { 'x-cg-pro-api-key': config.coingeckoApiKey },
    };
  }
  return {
    base: 'https://api.coingecko.com/api/v3',
    source: 'coingecko-public',
    headers: {},
  };
}

async function fetchUpstream(): Promise<PricePayload> {
  const { base, source, headers } = upstream();
  const ids = SUPPORTED_TOKENS.map((t) => t.coingeckoId).join(',');
  const url =
    `${base}/simple/price?ids=${encodeURIComponent(ids)}` +
    `&vs_currencies=usd&include_24hr_change=true`;

  const res = await fetch(url, { headers });
  if (res.status === 429) {
    const retryHeader = Number(res.headers.get('retry-after'));
    const retryAfterSec =
      Number.isFinite(retryHeader) && retryHeader > 0 ? retryHeader : 60;
    rateLimitedUntil = Date.now() + retryAfterSec * 1000;
    throw Object.assign(new Error('CoinGecko rate limit'), {
      status: 429,
      retryAfterSec,
    });
  }
  if (!res.ok) {
    throw Object.assign(new Error(`CoinGecko HTTP ${res.status}`), {
      status: res.status,
    });
  }

  const json = (await res.json()) as Record<
    string,
    { usd?: number; usd_24h_change?: number }
  >;
  const prices: Record<string, PriceRow> = {};
  for (const t of SUPPORTED_TOKENS) {
    const row = json[t.coingeckoId];
    if (row && typeof row.usd === 'number') {
      prices[t.symbol] = {
        usd: row.usd,
        usd_24h_change:
          typeof row.usd_24h_change === 'number' ? row.usd_24h_change : null,
      };
    }
  }
  if (Object.keys(prices).length === 0) {
    throw Object.assign(new Error('CoinGecko returned no prices'), {
      status: 502,
    });
  }
  return { prices, source, updatedAt: new Date().toISOString() };
}

async function getPrices(): Promise<PriceResult> {
  const now = Date.now();
  if (cache && now - cache.at < CACHE_TTL_MS) {
    return { ok: true, payload: cache.payload, at: cache.at, stale: false };
  }
  if (now < rateLimitedUntil) {
    if (cache) return { ok: true, payload: cache.payload, at: cache.at, stale: true };
    return { ok: false, retryAfterSec: Math.ceil((rateLimitedUntil - now) / 1000) };
  }
  try {
    const payload = await fetchUpstream();
    cache = { at: Date.now(), payload };
    return { ok: true, payload, at: cache.at, stale: false };
  } catch (err) {
    if (cache) return { ok: true, payload: cache.payload, at: cache.at, stale: true };
    const e = err as { status?: number; retryAfterSec?: number };
    return {
      ok: false,
      retryAfterSec: e.status === 429 ? (e.retryAfterSec ?? 60) : null,
    };
  }
}

function setAgeHeaders(res: Response, at: number, stale: boolean): void {
  res.setHeader(
    'X-Price-Age-Seconds',
    String(Math.max(0, Math.floor((Date.now() - at) / 1000))),
  );
  if (stale) res.setHeader('X-Price-Stale', '1');
  res.setHeader('Cache-Control', 'public, max-age=30');
}

function sendUnavailable(res: Response, retryAfterSec: number | null): void {
  if (retryAfterSec !== null) {
    res.setHeader('Retry-After', String(retryAfterSec));
    res.status(503).json({
      error: 'CoinGecko rate limit — retry shortly',
      retryAfterSec,
    });
    return;
  }
  res.status(503).json({ error: 'Price service unavailable — retry shortly' });
}

/** GET /prices — live USD prices + 24h change for all supported tokens. */
pricesRouter.get('/', async (_req: Request, res: Response) => {
  const result = await getPrices();
  if (!result.ok) {
    sendUnavailable(res, result.retryAfterSec);
    return;
  }
  setAgeHeaders(res, result.at, result.stale);
  res.json(result.payload);
});

/** GET /prices/:symbol — single supported token, e.g. /prices/SOL. */
pricesRouter.get('/:symbol', async (req: Request, res: Response) => {
  const symbol = String(req.params.symbol ?? '').toUpperCase();
  if (!SUPPORTED_TOKENS.some((t) => t.symbol === symbol)) {
    res.status(404).json({ error: `Unsupported token: ${symbol}` });
    return;
  }
  const result = await getPrices();
  if (!result.ok) {
    sendUnavailable(res, result.retryAfterSec);
    return;
  }
  const row = result.payload.prices[symbol];
  if (!row) {
    res.status(503).json({ error: `No live price for ${symbol} — retry shortly` });
    return;
  }
  setAgeHeaders(res, result.at, result.stale);
  res.json({
    symbol,
    ...row,
    source: result.payload.source,
    updatedAt: result.payload.updatedAt,
  });
});

/**
 * GET /chart/:symbol — real 24h price history for one supported token,
 * proxied from CoinGecko /coins/{id}/market_chart (Analyst key server-side
 * when configured, public API otherwise). Cached 5 minutes per symbol;
 * stale cache is served on upstream failure. Points are downsampled to
 * at most ~96 for a smooth mobile chart. No data is ever fabricated:
 * with nothing cached and upstream down, the response is 503.
 */
export const chartRouter = Router();

const CHART_CACHE_TTL_MS = 5 * 60_000;
const CHART_MAX_POINTS = 96;

interface ChartPoint {
  t: number;
  p: number;
}

interface ChartPayload {
  symbol: string;
  points: ChartPoint[];
  source: PricePayload['source'];
  updatedAt: string;
}

const chartCache = new Map<string, { at: number; payload: ChartPayload }>();

async function fetchChartUpstream(
  symbol: string,
  coingeckoId: string,
): Promise<ChartPayload> {
  const { base, source, headers } = upstream();
  const url =
    `${base}/coins/${encodeURIComponent(coingeckoId)}/market_chart` +
    `?vs_currency=usd&days=1`;
  const res = await fetch(url, { headers });
  if (res.status === 429) {
    const retryHeader = Number(res.headers.get('retry-after'));
    const retryAfterSec =
      Number.isFinite(retryHeader) && retryHeader > 0 ? retryHeader : 60;
    rateLimitedUntil = Date.now() + retryAfterSec * 1000;
    throw Object.assign(new Error('CoinGecko rate limit'), {
      status: 429,
      retryAfterSec,
    });
  }
  if (!res.ok) {
    throw Object.assign(new Error(`CoinGecko HTTP ${res.status}`), {
      status: res.status,
    });
  }
  const json = (await res.json()) as { prices?: [number, number][] };
  const raw = (json.prices ?? []).filter(
    (row): row is [number, number] =>
      Array.isArray(row) &&
      typeof row[0] === 'number' &&
      typeof row[1] === 'number' &&
      row[1] > 0,
  );
  if (raw.length < 2) {
    throw Object.assign(new Error('CoinGecko returned no chart data'), {
      status: 502,
    });
  }
  const step = Math.max(1, Math.ceil(raw.length / CHART_MAX_POINTS));
  const points: ChartPoint[] = [];
  for (let i = 0; i < raw.length; i += step) {
    points.push({ t: raw[i][0], p: raw[i][1] });
  }
  const last = raw[raw.length - 1];
  if (points[points.length - 1].t !== last[0]) {
    points.push({ t: last[0], p: last[1] });
  }
  return { symbol, points, source, updatedAt: new Date().toISOString() };
}

chartRouter.get('/:symbol', async (req: Request, res: Response) => {
  const symbol = String(req.params.symbol ?? '').toUpperCase();
  const token = SUPPORTED_TOKENS.find((t) => t.symbol === symbol);
  if (!token) {
    res.status(404).json({ error: `Unsupported token: ${symbol}` });
    return;
  }
  const now = Date.now();
  const cached = chartCache.get(symbol);
  if (cached && now - cached.at < CHART_CACHE_TTL_MS) {
    setAgeHeaders(res, cached.at, false);
    res.json(cached.payload);
    return;
  }
  if (now < rateLimitedUntil && cached) {
    setAgeHeaders(res, cached.at, true);
    res.json(cached.payload);
    return;
  }
  try {
    const payload = await fetchChartUpstream(symbol, token.coingeckoId);
    chartCache.set(symbol, { at: Date.now(), payload });
    setAgeHeaders(res, Date.now(), false);
    res.json(payload);
  } catch (err) {
    if (cached) {
      setAgeHeaders(res, cached.at, true);
      res.json(cached.payload);
      return;
    }
    const e = err as { status?: number; retryAfterSec?: number };
    sendUnavailable(res, e.status === 429 ? (e.retryAfterSec ?? 60) : null);
  }
});
