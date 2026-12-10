import { randomUUID } from 'crypto';
import { config } from './config';

/**
 * In-memory store for the API skeleton. Table shapes mirror
 * supabase/schema.sql 1:1 so swapping in Supabase/Postgres queries is a
 * mechanical change. Data does not survive a restart in this skeleton.
 */

export interface User {
  id: string;
  wallet: string;
  email: string | null;
  name: string | null;
  status: 'active' | 'suspended';
  createdAt: number;
}

export interface Merchant {
  id: string;
  ownerWallet: string;
  businessName: string;
  logoUrl: string | null;
  country: string;
  category: string;
  defaultCurrency: string;
  settlementWallet: string;
  status: 'active' | 'pending' | 'suspended';
  createdAt: number;
}

export type PaymentRequestStatus = 'pending' | 'paid' | 'expired' | 'cancelled';

export interface PaymentRequest {
  id: string;
  reference: string;
  merchantId: string;
  merchantName: string;
  merchantWallet: string;
  fiatAmount: number;
  fiatCurrency: string;
  /** USDC the merchant must receive (fiat converted at creation). */
  expectedUsdc: number;
  description: string;
  status: PaymentRequestStatus;
  createdAt: number;
  expiresAt: number;
}

export type PaymentStatus = 'pending' | 'processing' | 'confirmed' | 'failed' | 'refunded';

export interface Payment {
  id: string;
  reference: string;
  merchantId: string;
  payerWallet: string | null;
  tokenSymbol: string | null;
  tokenAmount: number | null;
  usdcSettled: number | null;
  platformFeeUsd: number;
  signature: string | null;
  status: PaymentStatus;
  createdAt: number;
  verifiedAt: number | null;
}

export interface SupportedToken {
  symbol: string;
  name: string;
  mint: string;
  decimals: number;
  coingeckoId: string;
  enabled: boolean;
}

export interface AuditLog {
  id: string;
  action: string;
  actor: string;
  detail: string;
  createdAt: number;
}

export const SUPPORTED_TOKENS: SupportedToken[] = [
  { symbol: 'SOL', name: 'Solana', mint: 'So11111111111111111111111111111111111111112', decimals: 9, coingeckoId: 'solana', enabled: true },
  { symbol: 'USDC', name: 'USD Coin', mint: config.usdcMint, decimals: 6, coingeckoId: 'usd-coin', enabled: true },
  { symbol: 'USDT', name: 'Tether USD', mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', decimals: 6, coingeckoId: 'tether', enabled: true },
  { symbol: 'JUP', name: 'Jupiter', mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', decimals: 6, coingeckoId: 'jupiter-exchange-solana', enabled: true },
  { symbol: 'RAY', name: 'Raydium', mint: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R', decimals: 6, coingeckoId: 'raydium', enabled: true },
  { symbol: 'BONK', name: 'Bonk', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', decimals: 5, coingeckoId: 'bonk', enabled: true },
];

export const store = {
  users: new Map<string, User>(), // by wallet
  merchants: new Map<string, Merchant>(), // by id
  paymentRequests: new Map<string, PaymentRequest>(), // by reference
  payments: new Map<string, Payment>(), // by id
  /** signature -> payment id, for duplicate/replay protection. */
  signatures: new Map<string, string>(),
  challenges: new Map<string, { message: string; expiresAt: number }>(), // by wallet
  auditLogs: [] as AuditLog[],
  platformFeePct: config.platformFeePct,
};

export function audit(action: string, actor: string, detail: string): void {
  store.auditLogs.unshift({
    id: randomUUID(),
    action,
    actor,
    detail,
    createdAt: Date.now(),
  });
  if (store.auditLogs.length > 1000) store.auditLogs.length = 1000;
}

export function isAdminWallet(wallet: string): boolean {
  return config.adminWallets.has(wallet);
}
