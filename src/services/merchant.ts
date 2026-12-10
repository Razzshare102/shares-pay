import type { MerchantProfile, PaymentRequest, TxRecord } from '../types';

/**
 * Merchant data helpers. Everything is computed from the merchant's own
 * real stored payment requests and transactions — when there are none,
 * stats are zero and the UI shows an empty state. No data is fabricated.
 */

export const MERCHANT_CATEGORIES = [
  'Café',
  'Retail',
  'Electronics',
  'Restaurant',
  'Services',
  'E-commerce',
  'Other',
] as const;

export const MERCHANT_COUNTRIES = [
  'Bangladesh',
  'India',
  'Pakistan',
  'Nigeria',
  'UAE',
  'United States',
  'United Kingdom',
  'Canada',
  'Australia',
  'Germany',
  'Other',
] as const;

export const LOGO_COLORS = ['#3867F5', '#8067FF', '#0E9F6E', '#D97706', '#E02424', '#101B35'] as const;

export interface MerchantDataset {
  requests: PaymentRequest[];
  transactions: TxRecord[];
}

export interface MerchantStats {
  totalPayments: number;
  todayRevenueUsd: number;
  monthlyRevenueUsd: number;
  totalUsdcSettled: number;
  pending: number;
  failed: number;
  confirmed: number;
  successRatePct: number;
  revenueByDay: { label: string; usd: number }[];
  paymentsByToken: { symbol: string; count: number; usd: number }[];
}

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function computeMerchantStats(
  dataset: MerchantDataset,
  paidRefs: string[],
  now = Date.now(),
): MerchantStats {
  const { requests, transactions } = dataset;
  const confirmed = transactions.filter((t) => t.status === 'Confirmed');
  const settled = (t: TxRecord) => t.usdcSettled ?? 0;
  const todayStart = startOfDay(now);
  const monthStart = startOfDay(now - 29 * 86_400_000);

  const openRequests = requests.filter(
    (r) => r.expiresAt > now && !paidRefs.includes(r.reference),
  );
  const inFlight = transactions.filter(
    (t) => t.status === 'Pending' || t.status === 'Processing',
  );
  const failed = transactions.filter((t) => t.status === 'Failed').length;
  const decided = confirmed.length + failed;

  const revenueByDay: { label: string; usd: number }[] = [];
  for (let day = 6; day >= 0; day--) {
    const dayStart = startOfDay(now - day * 86_400_000);
    const dayEnd = dayStart + 86_400_000;
    const usd = confirmed
      .filter((t) => t.createdAt >= dayStart && t.createdAt < dayEnd)
      .reduce((sum, t) => sum + settled(t), 0);
    revenueByDay.push({
      label: new Date(dayStart).toLocaleDateString('en-GB', { weekday: 'short' }),
      usd: Math.round(usd * 100) / 100,
    });
  }

  const byToken = new Map<string, { symbol: string; count: number; usd: number }>();
  for (const t of confirmed) {
    const row = byToken.get(t.tokenSymbol) ?? { symbol: t.tokenSymbol, count: 0, usd: 0 };
    row.count += 1;
    row.usd += settled(t);
    byToken.set(t.tokenSymbol, row);
  }

  return {
    totalPayments: transactions.length,
    todayRevenueUsd: confirmed
      .filter((t) => t.createdAt >= todayStart)
      .reduce((sum, t) => sum + settled(t), 0),
    monthlyRevenueUsd: confirmed
      .filter((t) => t.createdAt >= monthStart)
      .reduce((sum, t) => sum + settled(t), 0),
    totalUsdcSettled: confirmed.reduce((sum, t) => sum + settled(t), 0),
    pending: openRequests.length + inFlight.length,
    failed,
    confirmed: confirmed.length,
    successRatePct: decided === 0 ? 0 : Math.round((confirmed.length / decided) * 1000) / 10,
    revenueByDay,
    paymentsByToken: [...byToken.values()].sort((a, b) => b.count - a.count),
  };
}

/**
 * The merchant's own real records: requests issued for their settlement
 * wallet / business name, and transactions tied to those requests.
 */
export function merchantDataset(params: {
  profile: MerchantProfile;
  storedRequests: PaymentRequest[];
  storedHistory: TxRecord[];
}): MerchantDataset {
  const { profile, storedRequests, storedHistory } = params;
  const ownRequests = storedRequests.filter(
    (r) => r.merchantWallet === profile.settlementWallet || r.merchantName === profile.businessName,
  );
  const ownRefs = new Set(ownRequests.map((r) => r.reference));
  const ownTxs = storedHistory.filter(
    (t) =>
      t.counterparty === profile.businessName ||
      (t.reference !== undefined && ownRefs.has(t.reference)),
  );
  return { requests: ownRequests, transactions: ownTxs };
}
