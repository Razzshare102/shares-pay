import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  AdminConfig,
  AuditEntry,
  MerchantProfile,
  PaymentRequest,
  ThemeName,
  TxRecord,
} from '../types';

/**
 * Local persistence for real app data only (settings, real transaction
 * history, payment requests, merchant profile, admin config, audit log).
 * Keys are versioned v2: records written by the pre-10-Dec-2026 build
 * (which could contain simulated entries) are intentionally not read.
 * No private keys, seed phrases, or credentials are ever stored.
 */
const KEYS = {
  settings: 'sharespay.settings.v2',
  history: 'sharespay.history.v2',
  requests: 'sharespay.requests.v2',
  paidRefs: 'sharespay.paidRefs.v2',
  onboarded: 'sharespay.onboarded.v2',
  merchant: 'sharespay.merchant.v2',
  adminConfig: 'sharespay.adminConfig.v2',
  auditLog: 'sharespay.auditLog.v2',
};

export type DesktopMode = 'auto' | 'on' | 'off';

export interface Settings {
  theme: ThemeName | 'system';
  defaultCurrency: string;
  notificationsEnabled: boolean;
  /** Web desktop layout: 'auto' (>=1024px), 'on' (>=768px), 'off' (never). */
  desktopMode: DesktopMode;
}

export const DEFAULT_SETTINGS: Settings = {
  // Dark wallet theme is the default inner-page look; light/system remain
  // selectable in Security settings.
  theme: 'dark',
  defaultCurrency: 'BDT',
  notificationsEnabled: true,
  desktopMode: 'auto',
};

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage failure must never crash a payment flow.
  }
}

export const storage = {
  loadSettings: () => readJson<Settings>(KEYS.settings, DEFAULT_SETTINGS),
  saveSettings: (s: Settings) => writeJson(KEYS.settings, s),

  loadHistory: () => readJson<TxRecord[]>(KEYS.history, []),
  saveHistory: (h: TxRecord[]) => writeJson(KEYS.history, h.slice(0, 200)),

  loadRequests: () => readJson<PaymentRequest[]>(KEYS.requests, []),
  saveRequests: (r: PaymentRequest[]) => writeJson(KEYS.requests, r.slice(0, 100)),

  loadPaidRefs: () => readJson<string[]>(KEYS.paidRefs, []),
  savePaidRefs: (r: string[]) => writeJson(KEYS.paidRefs, r.slice(-500)),

  loadOnboarded: () => readJson<boolean>(KEYS.onboarded, false),
  saveOnboarded: (v: boolean) => writeJson(KEYS.onboarded, v),

  loadMerchant: () => readJson<MerchantProfile | null>(KEYS.merchant, null),
  saveMerchant: (m: MerchantProfile | null) => writeJson(KEYS.merchant, m),

  loadAdminConfig: () => readJson<AdminConfig>(KEYS.adminConfig, DEFAULT_ADMIN_CONFIG),
  saveAdminConfig: (c: AdminConfig) => writeJson(KEYS.adminConfig, c),

  loadAuditLog: () => readJson<AuditEntry[]>(KEYS.auditLog, []),
  saveAuditLog: (a: AuditEntry[]) => writeJson(KEYS.auditLog, a.slice(0, 100)),
};

export const DEFAULT_ADMIN_CONFIG: AdminConfig = {
  platformFeePct: 0.5,
  disabledTokens: [],
};
