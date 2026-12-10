import type { FiatRates } from '../types';

const SAMPLE_RATES: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  BDT: 122.5,
  INR: 88.7,
  PKR: 281,
  NGN: 1550,
  AED: 3.6725,
  CAD: 1.4,
  AUD: 1.55,
};

const CACHE_TTL_MS = 30 * 60_000;
let cache: FiatRates | null = null;

export function sampleRates(): FiatRates {
  return { base: 'USD', rates: { ...SAMPLE_RATES }, fetchedAt: Date.now(), source: 'sample' };
}

export async function fetchFiatRates(force = false): Promise<FiatRates> {
  if (!force && cache && Date.now() - cache.fetchedAt < CACHE_TTL_MS) return cache;
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD');
    if (!res.ok) throw new Error(`FX HTTP ${res.status}`);
    const json = (await res.json()) as { result?: string; rates?: Record<string, number> };
    if (json.result !== 'success' || !json.rates) throw new Error('FX bad payload');
    cache = { base: 'USD', rates: json.rates, fetchedAt: Date.now(), source: 'live' };
    return cache;
  } catch {
    return cache ?? sampleRates();
  }
}

/** Convert a fiat amount to USD using rates quoted per 1 USD. */
export function fiatToUsd(amount: number, currency: string, rates: FiatRates): number {
  const rate = rates.rates[currency];
  if (!rate || rate <= 0) return amount;
  return amount / rate;
}

export function usdToFiat(usd: number, currency: string, rates: FiatRates): number {
  const rate = rates.rates[currency];
  if (!rate || rate <= 0) return usd;
  return usd * rate;
}
