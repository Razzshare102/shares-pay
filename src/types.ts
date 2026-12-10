export type ThemeName = 'light' | 'dark';

export interface SupportedToken {
  symbol: string;
  name: string;
  mint: string;
  decimals: number;
  coingeckoId: string;
  color: string;
  /** Official token logo image URL (remote; initial-circle fallback in UI). */
  logoUrl: string;
}

export interface TokenBalance {
  symbol: string;
  amount: number;
  usdValue: number;
}

export interface PriceQuote {
  symbol: string;
  priceUsd: number;
  change24hPct: number | null;
  fetchedAt: number;
}

export interface WalletState {
  connected: boolean;
  address: string | null;
  kind: 'mobile-wallet-adapter' | null;
  label: string | null;
}

export type TxStatus = 'Pending' | 'Processing' | 'Confirmed' | 'Failed' | 'Refunded';
export type TxType = 'payment' | 'send' | 'receive';

export interface TxRecord {
  id: string;
  type: TxType;
  counterparty: string;
  fiatAmount: number | null;
  fiatCurrency: string | null;
  tokenSymbol: string;
  tokenAmount: number;
  usdcSettled: number | null;
  networkFeeUsd: number;
  platformFeeUsd: number;
  signature: string | null;
  status: TxStatus;
  createdAt: number;
  description?: string;
  reference?: string;
}

export interface PaymentRequest {
  reference: string;
  merchantName: string;
  merchantWallet: string;
  fiatAmount: number;
  fiatCurrency: string;
  description: string;
  createdAt: number;
  expiresAt: number;
}

export interface SwapQuoteInfo {
  inputMint: string;
  outputMint: string;
  inAmountRaw: string;
  outAmountRaw: string;
  inAmountUi: number;
  outAmountUi: number;
  priceImpactPct: number;
  slippageBps: number;
  routeLabels: string[];
  fetchedAt: number;
  expiresAt: number;
  raw: unknown;
}

export interface FiatRates {
  base: 'USD';
  rates: Record<string, number>;
  fetchedAt: number;
}

export interface MerchantProfile {
  id: string;
  businessName: string;
  /** Single-letter logo initial shown in the avatar placeholder. */
  logoInitial: string;
  logoColor: string;
  country: string;
  category: string;
  defaultCurrency: string;
  /** Solana wallet that receives USDC settlement. Public address only. */
  settlementWallet: string;
  notificationsEnabled: boolean;
  createdAt: number;
}

export interface AdminConfig {
  /** Platform fee in percent, applied by the payments service. */
  platformFeePct: number;
  /** Symbols disabled by admin token management. */
  disabledTokens: string[];
}

export interface AuditEntry {
  id: string;
  action: string;
  actor: string;
  detail: string;
  createdAt: number;
}
