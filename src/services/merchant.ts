import { DEMO_MERCHANTS, SUPPORTED_TOKENS } from '../data/tokens';
import type { AuditEntry, MerchantProfile, PaymentRequest, TxRecord } from '../types';

/**
 * Merchant + admin data helpers. In demo mode a deterministic sample
 * merchant dataset (clearly labeled DEMO in the UI) is merged with the
 * user's own stored payment requests / transactions so the dashboard,
 * analytics, and admin sections always have something real to compute
 * from. In live mode only stored records for the registered merchant
 * are used — nothing is simulated.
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

export const DEMO_MERCHANT_PROFILE: MerchantProfile = {
  id: 'merchant_demo',
  businessName: DEMO_MERCHANTS[0].name,
  logoInitial: 'D',
  logoColor: '#3867F5',
  country: 'Bangladesh',
  category: DEMO_MERCHANTS[0].category,
  defaultCurrency: DEMO_MERCHANTS[0].currency,
  settlementWallet: DEMO_MERCHANTS[0].wallet,
  notificationsEnabled: true,
  createdAt: Date.now() - 90 * 86_400_000,
  demo: true,
};

/** Deterministic PRNG so the demo dataset is stable within a day. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

const DEMO_DESCRIPTIONS = [
  'Cappuccino',
  'Cold brew',
  'Lunch combo',
  'Pastry box',
  'Espresso',
  'Sandwich',
  'Beans 250g',
  'Iced latte',
];

export interface MerchantDataset {
  requests: PaymentRequest[];
  transactions: TxRecord[];
}

/** Sample merchant activity for the last 14 days. DEMO only. */
export function seedDemoMerchantData(now = Date.now()): MerchantDataset {
  const dayKey = Math.floor(now / 86_400_000);
  const rand = seeded(dayKey * 7919 + 13);
  const transactions: TxRecord[] = [];
  const requests: PaymentRequest[] = [];
  const tokenSymbols = SUPPORTED_TOKENS.map((t) => t.symbol);
  let n = 0;

  for (let day = 13; day >= 0; day--) {
    const count = 2 + Math.floor(rand() * 5);
    for (let i = 0; i < count; i++) {
      n += 1;
      const createdAt =
        now - day * 86_400_000 - Math.floor(rand() * 10 * 3600_000) - 3600_000;
      const usd = Math.round((2 + rand() * 38) * 100) / 100;
      const tokenSymbol = tokenSymbols[Math.floor(rand() * tokenSymbols.length)];
      const token = SUPPORTED_TOKENS.find((t) => t.symbol === tokenSymbol);
      const price = token?.samplePriceUsd ?? 1;
      const roll = rand();
      const status = roll < 0.86 ? 'Confirmed' : roll < 0.94 ? 'Failed' : 'Processing';
      const reference = `ref_demo_${dayKey}_${n}`;
      transactions.push({
        id: `tx_demo_merchant_${dayKey}_${n}`,
        type: 'receive',
        counterparty: DEMO_MERCHANT_PROFILE.businessName,
        fiatAmount: Math.round(usd * 122.5),
        fiatCurrency: 'BDT',
        tokenSymbol,
        tokenAmount: usd / price,
        usdcSettled: status === 'Confirmed' ? usd : null,
        networkFeeUsd: 0.002,
        platformFeeUsd: Math.round(usd * 0.005 * 100) / 100,
        signature: `demo_sig_merchant_${n}`,
        status,
        demo: true,
        createdAt,
        description: DEMO_DESCRIPTIONS[Math.floor(rand() * DEMO_DESCRIPTIONS.length)],
        reference,
      });
      requests.push({
        reference,
        merchantName: DEMO_MERCHANT_PROFILE.businessName,
        merchantWallet: DEMO_MERCHANT_PROFILE.settlementWallet,
        fiatAmount: Math.round(usd * 122.5),
        fiatCurrency: 'BDT',
        description: DEMO_DESCRIPTIONS[Math.floor(rand() * DEMO_DESCRIPTIONS.length)],
        createdAt,
        expiresAt: createdAt + 15 * 60_000,
        demo: true,
      });
    }
  }

  // Two still-open requests so "pending" is never zero in the demo.
  for (let i = 0; i < 2; i++) {
    requests.unshift({
      reference: `ref_demo_open_${dayKey}_${i}`,
      merchantName: DEMO_MERCHANT_PROFILE.businessName,
      merchantWallet: DEMO_MERCHANT_PROFILE.settlementWallet,
      fiatAmount: 250 + i * 150,
      fiatCurrency: 'BDT',
      description: i === 0 ? 'Cappuccino' : 'Lunch combo',
      createdAt: now - (i + 1) * 3 * 60_000,
      expiresAt: now + (12 - i * 4) * 60_000,
      demo: true,
    });
  }

  transactions.sort((a, b) => b.createdAt - a.createdAt);
  requests.sort((a, b) => b.createdAt - a.createdAt);
  return { requests, transactions };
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
    successRatePct: decided === 0 ? 100 : Math.round((confirmed.length / decided) * 1000) / 10,
    revenueByDay,
    paymentsByToken: [...byToken.values()].sort((a, b) => b.count - a.count),
  };
}

/**
 * Merge stored records with the demo seed (demo mode) or filter stored
 * records to this merchant (live mode). Stored records win on id clash.
 */
export function merchantDataset(params: {
  profile: MerchantProfile;
  isSampleProfile: boolean;
  storedRequests: PaymentRequest[];
  storedHistory: TxRecord[];
}): MerchantDataset {
  const { profile, isSampleProfile, storedRequests, storedHistory } = params;
  const ownRequests = storedRequests.filter(
    (r) => r.merchantWallet === profile.settlementWallet || r.merchantName === profile.businessName,
  );
  const ownRefs = new Set(ownRequests.map((r) => r.reference));
  const ownTxs = storedHistory.filter(
    (t) =>
      t.counterparty === profile.businessName ||
      (t.reference !== undefined && ownRefs.has(t.reference)),
  );

  if (!isSampleProfile) {
    return { requests: ownRequests, transactions: ownTxs };
  }
  const seed = seedDemoMerchantData();
  const txIds = new Set(ownTxs.map((t) => t.id));
  const refs = new Set(ownRequests.map((r) => r.reference));
  return {
    requests: [...ownRequests, ...seed.requests.filter((r) => !refs.has(r.reference))],
    transactions: [...ownTxs, ...seed.transactions.filter((t) => !txIds.has(t.id))].sort(
      (a, b) => b.createdAt - a.createdAt,
    ),
  };
}

// ---------------------------------------------------------------------------
// Admin demo data (labeled DEMO in the UI; replaced by backend API in live)
// ---------------------------------------------------------------------------

export interface AdminDemoUser {
  name: string;
  email: string;
  wallet: string;
  joinedAt: number;
  payments: number;
  status: 'active' | 'suspended';
}

export interface AdminDemoMerchant {
  businessName: string;
  category: string;
  country: string;
  settlementWallet: string;
  payments: number;
  volumeUsd: number;
  status: 'active' | 'pending' | 'suspended';
}

export const ADMIN_DEMO_USERS: AdminDemoUser[] = [
  { name: 'Razz Shares', email: 'razz@example.com', wallet: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU', joinedAt: Date.now() - 60 * 86_400_000, payments: 42, status: 'active' },
  { name: 'Ayesha Rahman', email: 'ayesha@example.com', wallet: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM', joinedAt: Date.now() - 45 * 86_400_000, payments: 18, status: 'active' },
  { name: 'Tanvir Hasan', email: 'tanvir@example.com', wallet: 'HN7cABqLq46Es1jh92dQQisAq662SmxELLLsHHe4YWrH', joinedAt: Date.now() - 30 * 86_400_000, payments: 7, status: 'active' },
  { name: 'Maria Gomez', email: 'maria@example.com', wallet: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', joinedAt: Date.now() - 12 * 86_400_000, payments: 3, status: 'suspended' },
];

export const ADMIN_DEMO_MERCHANTS: AdminDemoMerchant[] = [
  ...DEMO_MERCHANTS.map((m, i) => ({
    businessName: m.name,
    category: m.category,
    country: 'Bangladesh',
    settlementWallet: m.wallet,
    payments: [128, 86, 41][i] ?? 10,
    volumeUsd: [3240.5, 5120.75, 1980.2][i] ?? 100,
    status: 'active' as const,
  })),
  {
    businessName: 'Lagos Fashion Hub',
    category: 'Retail',
    country: 'Nigeria',
    settlementWallet: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
    payments: 0,
    volumeUsd: 0,
    status: 'pending',
  },
];

export const ADMIN_DEMO_AUDIT: AuditEntry[] = [
  { id: 'audit_demo_1', action: 'merchant.approved', actor: 'admin@sharespay.xyz', detail: 'Shares Mart approved for USDC settlement', createdAt: Date.now() - 2 * 86_400_000, demo: true },
  { id: 'audit_demo_2', action: 'token.enabled', actor: 'admin@sharespay.xyz', detail: 'BONK enabled after liquidity check', createdAt: Date.now() - 5 * 86_400_000, demo: true },
  { id: 'audit_demo_3', action: 'fee.updated', actor: 'admin@sharespay.xyz', detail: 'Platform fee set to 0.5%', createdAt: Date.now() - 9 * 86_400_000, demo: true },
  { id: 'audit_demo_4', action: 'payment.flagged', actor: 'system', detail: 'Duplicate reference blocked (replay guard)', createdAt: Date.now() - 3600_000, demo: true },
];

/** Demo liquidity probe values, used only when a live Jupiter probe fails. */
export const DEMO_LIQUIDITY: Record<string, { route: string; priceImpactPct: number }> = {
  SOL: { route: 'Raydium CLMM', priceImpactPct: 0.01 },
  USDC: { route: 'Direct settlement', priceImpactPct: 0 },
  USDT: { route: 'Orca Whirlpool', priceImpactPct: 0.02 },
  JUP: { route: 'Meteora DLMM', priceImpactPct: 0.08 },
  RAY: { route: 'Raydium AMM', priceImpactPct: 0.11 },
  BONK: { route: 'Raydium CLMM', priceImpactPct: 0.24 },
};
