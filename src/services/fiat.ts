import type { FiatRates } from '../types';

/**
 * Live fiat exchange rates (open.er-api.com, per 1 USD).
 * No fallback table: on failure this throws and the UI shows an error
 * state. A previously fetched real rate set may be returned from cache
 * with its original fetchedAt timestamp so staleness is visible.
 */
const CACHE_TTL_MS = 30 * 60_000;
let cache: FiatRates | null = null;

export async function fetchFiatRates(force = false): Promise<FiatRates> {
  if (!force && cache && Date.now() - cache.fetchedAt < CACHE_TTL_MS) return cache;
  let res: Response;
  try {
    res = await fetch('https://open.er-api.com/v6/latest/USD');
  } catch {
    if (cache) return cache;
    throw new Error('Could not reach the exchange-rate service. Check your connection and retry.');
  }
  if (!res.ok) {
    if (cache) return cache;
    throw new Error(`Exchange-rate request failed (HTTP ${res.status})`);
  }
  const json = (await res.json()) as { result?: string; rates?: Record<string, number> };
  if (json.result !== 'success' || !json.rates) {
    if (cache) return cache;
    throw new Error('Exchange-rate service returned an invalid response.');
  }
  cache = { base: 'USD', rates: json.rates, fetchedAt: Date.now() };
  return cache;
}

/** Convert a fiat amount to USD using rates quoted per 1 USD. Throws if the rate is unknown. */
export function fiatToUsd(amount: number, currency: string, rates: FiatRates): number {
  if (currency === 'USD') return amount;
  const rate = rates.rates[currency];
  if (!rate || rate <= 0) {
    throw new Error(`No live exchange rate for ${currency}. Refresh rates and retry.`);
  }
  return amount / rate;
}

export function usdToFiat(usd: number, currency: string, rates: FiatRates): number {
  if (currency === 'USD') return usd;
  const rate = rates.rates[currency];
  if (!rate || rate <= 0) {
    throw new Error(`No live exchange rate for ${currency}. Refresh rates and retry.`);
  }
  return usd * rate;
}
