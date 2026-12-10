import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type {
  AdminConfig,
  AppMode,
  AuditEntry,
  MerchantProfile,
  PaymentRequest,
  ThemeName,
  TxRecord,
  UserProfile,
} from '../types';

const KEYS = {
  settings: 'sharespay.settings.v1',
  history: 'sharespay.history.v1',
  requests: 'sharespay.requests.v1',
  paidRefs: 'sharespay.paidRefs.v1',
  demoBalances: 'sharespay.demoBalances.v1',
  onboarded: 'sharespay.onboarded.v1',
  merchant: 'sharespay.merchant.v1',
  adminConfig: 'sharespay.adminConfig.v1',
  auditLog: 'sharespay.auditLog.v1',
};

export interface Settings {
  mode: AppMode;
  theme: ThemeName | 'system';
  defaultCurrency: string;
  notificationsEnabled: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  mode: 'demo',
  theme: 'system',
  defaultCurrency: 'BDT',
  notificationsEnabled: true,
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

  loadDemoBalances: () => readJson<Record<string, number> | null>(KEYS.demoBalances, null),
  saveDemoBalances: (b: Record<string, number>) => writeJson(KEYS.demoBalances, b),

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

/**
 * Session profile lives in SecureStore on native. SecureStore has no web
 * implementation, so web falls back to AsyncStorage (demo auth only —
 * no credentials or keys are ever stored).
 */
const SESSION_KEY = 'sharespay.session.v1';

export async function saveSession(profile: UserProfile | null): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (profile) await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(profile));
      else await AsyncStorage.removeItem(SESSION_KEY);
    } else if (profile) {
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(profile));
    } else {
      await SecureStore.deleteItemAsync(SESSION_KEY);
    }
  } catch {
    // Non-fatal.
  }
}

export async function loadSession(): Promise<UserProfile | null> {
  try {
    const raw =
      Platform.OS === 'web'
        ? await AsyncStorage.getItem(SESSION_KEY)
        : await SecureStore.getItemAsync(SESSION_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}
