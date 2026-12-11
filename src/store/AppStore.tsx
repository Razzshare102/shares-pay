import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import { VersionedTransaction } from '@solana/web3.js';
import { SUPPORTED_TOKENS, USDC_MINT, tokenBySymbol } from '../data/tokens';
import { PriceFetchError, fetchTokenPrices } from '../services/coingecko';
import { fetchFiatRates, fiatToUsd } from '../services/fiat';
import { buildSwapTransaction, getSwapQuote } from '../services/jupiter';
import { notifyPayment, setupNotifications } from '../services/notifications';
import { guardPaymentRequest, platformFeeUsd, setPlatformFeePct } from '../services/payments';
import {
  associatedTokenAddress,
  buildTransferTransaction,
  fetchAllBalances,
  verifyUsdcSettlement,
} from '../services/solana';
import {
  DEFAULT_ADMIN_CONFIG,
  DEFAULT_SETTINGS,
  storage,
  type Settings,
} from '../services/storage';
import { connectMobileWallet, signAndSendWithMobileWallet } from '../services/wallet';
import { paletteFor, type Palette } from '../theme';
import { randomId } from '../utils/format';
import type {
  AdminConfig,
  AuditEntry,
  MerchantProfile,
  FiatRates,
  PaymentRequest,
  PriceQuote,
  SwapQuoteInfo,
  ThemeName,
  TxRecord,
  WalletState,
} from '../types';

export interface PayParams {
  request: PaymentRequest;
  tokenSymbol: string;
  /** Pre-fetched Jupiter quote (non-USDC). Refetched if expired. */
  quote?: SwapQuoteInfo | null;
}

export type PricesState = 'loading' | 'ready' | 'error';

interface AppState {
  ready: boolean;
  onboarded: boolean;
  settings: Settings;
  themeName: ThemeName;
  palette: Palette;
  wallet: WalletState;
  /** Real on-chain balances for the connected wallet; empty when disconnected. */
  balances: Record<string, number>;
  balancesError: string | null;
  /** Live CoinGecko quotes by symbol; empty until first successful fetch. */
  prices: Record<string, PriceQuote>;
  pricesState: PricesState;
  pricesError: string | null;
  pricesRateLimited: boolean;
  pricesUpdatedAt: number | null;
  /** Live fiat rates; null until first successful fetch. */
  fiatRates: FiatRates | null;
  fiatError: string | null;
  history: TxRecord[];
  requests: PaymentRequest[];
  paidRefs: string[];
  merchant: MerchantProfile | null;
  adminConfig: AdminConfig;
  auditLog: AuditEntry[];
  /** Real balances x live prices. 0 when disconnected or prices not loaded. */
  totalUsd: number;

  completeOnboarding: () => Promise<void>;
  setTheme: (theme: Settings['theme']) => void;
  setCurrency: (currency: string) => void;
  setNotifications: (enabled: boolean) => void;
  setDesktopMode: (mode: Settings['desktopMode']) => void;
  connectWallet: () => Promise<void>;
  disconnectWallet: () => void;
  refreshPrices: (force?: boolean) => Promise<void>;
  refreshBalances: () => Promise<void>;
  saveRequest: (req: PaymentRequest) => void;
  saveMerchant: (profile: MerchantProfile | null) => void;
  updateAdminConfig: (patch: Partial<AdminConfig>) => void;
  addAudit: (action: string, detail: string) => void;
  recordTransaction: (tx: TxRecord) => void;
  markRequestPaid: (reference: string) => void;
  executePayment: (params: PayParams) => Promise<TxRecord>;
  executeSend: (params: {
    toAddress: string;
    tokenSymbol: string;
    amount: number;
  }) => Promise<TxRecord>;
}

const AppContext = createContext<AppState | null>(null);

export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

const EMPTY_WALLET: WalletState = {
  connected: false,
  address: null,
  kind: null,
  label: null,
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [ready, setReady] = useState(false);
  const [onboarded, setOnboarded] = useState(false);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [wallet, setWallet] = useState<WalletState>(EMPTY_WALLET);
  const [balances, setBalances] = useState<Record<string, number>>({});
  const [balancesError, setBalancesError] = useState<string | null>(null);
  const [prices, setPrices] = useState<Record<string, PriceQuote>>({});
  const [pricesState, setPricesState] = useState<PricesState>('loading');
  const [pricesError, setPricesError] = useState<string | null>(null);
  const [pricesRateLimited, setPricesRateLimited] = useState(false);
  const [pricesUpdatedAt, setPricesUpdatedAt] = useState<number | null>(null);
  const [fiatRates, setFiatRates] = useState<FiatRates | null>(null);
  const [fiatError, setFiatError] = useState<string | null>(null);
  const [history, setHistory] = useState<TxRecord[]>([]);
  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [paidRefs, setPaidRefs] = useState<string[]>([]);
  const [merchant, setMerchant] = useState<MerchantProfile | null>(null);
  const [adminConfig, setAdminConfig] = useState<AdminConfig>(DEFAULT_ADMIN_CONFIG);
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([]);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const walletRef = useRef(wallet);
  walletRef.current = wallet;

  const themeName: ThemeName =
    settings.theme === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : settings.theme;
  const palette = paletteFor(themeName);
  const totalUsd = useMemo(
    () =>
      SUPPORTED_TOKENS.reduce(
        (sum, t) => sum + (balances[t.symbol] ?? 0) * (prices[t.symbol]?.priceUsd ?? 0),
        0,
      ),
    [balances, prices],
  );

  const refreshPrices = useCallback(async (force = false) => {
    const [priceResult, fxResult] = await Promise.allSettled([
      fetchTokenPrices(force),
      fetchFiatRates(force),
    ]);
    if (priceResult.status === 'fulfilled') {
      setPrices(priceResult.value);
      setPricesState('ready');
      setPricesError(null);
      setPricesRateLimited(false);
      setPricesUpdatedAt(Date.now());
    } else {
      const err = priceResult.reason;
      setPricesState('error');
      setPricesError(err instanceof Error ? err.message : 'Price fetch failed');
      setPricesRateLimited(err instanceof PriceFetchError && err.kind === 'rate-limited');
      // Keep last real quotes (with their old timestamp) if we have any;
      // never substitute invented prices.
    }
    if (fxResult.status === 'fulfilled') {
      setFiatRates(fxResult.value);
      setFiatError(null);
    } else {
      setFiatError(
        fxResult.reason instanceof Error ? fxResult.reason.message : 'FX fetch failed',
      );
    }
  }, []);

  useEffect(() => {
    (async () => {
      const [s, h, r, paid, onb, merch, admin, audit] = await Promise.all([
        storage.loadSettings(),
        storage.loadHistory(),
        storage.loadRequests(),
        storage.loadPaidRefs(),
        storage.loadOnboarded(),
        storage.loadMerchant(),
        storage.loadAdminConfig(),
        storage.loadAuditLog(),
      ]);
      setSettings({ ...DEFAULT_SETTINGS, ...s });
      setHistory(h);
      setRequests(r);
      setPaidRefs(paid);
      setOnboarded(onb);
      setMerchant(merch);
      const mergedAdmin = { ...DEFAULT_ADMIN_CONFIG, ...admin };
      setAdminConfig(mergedAdmin);
      setPlatformFeePct(mergedAdmin.platformFeePct);
      setAuditLog(audit);
      setReady(true);
      void setupNotifications();
      void refreshPrices();
    })();
  }, [refreshPrices]);

  useEffect(() => {
    const id = setInterval(() => void refreshPrices(), 60_000);
    return () => clearInterval(id);
  }, [refreshPrices]);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void storage.saveSettings(next);
      return next;
    });
  }, []);

  const refreshBalances = useCallback(async () => {
    const address = walletRef.current.address;
    if (!address) {
      setBalances({});
      setBalancesError(null);
      return;
    }
    try {
      setBalances(await fetchAllBalances(address));
      setBalancesError(null);
    } catch {
      setBalancesError('Could not load on-chain balances. Pull to retry.');
    }
  }, []);

  useEffect(() => {
    void refreshBalances();
  }, [refreshBalances, wallet.address]);

  const addTx = useCallback((tx: TxRecord) => {
    setHistory((prev) => {
      const next = [tx, ...prev];
      void storage.saveHistory(next);
      return next;
    });
  }, []);

  const executePayment = useCallback(
    async (params: PayParams): Promise<TxRecord> => {
      const { request, tokenSymbol } = params;
      const guard = guardPaymentRequest(request, paidRefs);
      if (!guard.ok) throw new Error(guard.message);
      if (!wallet.connected || !wallet.address) {
        throw new Error('Connect your Solana wallet first (Wallet tab).');
      }
      if (!fiatRates) {
        throw new Error(fiatError ?? 'Live exchange rates not loaded yet. Retry in a moment.');
      }

      const amountUsd = fiatToUsd(request.fiatAmount, request.fiatCurrency, fiatRates);
      const feeUsd = platformFeeUsd(amountUsd);
      const token = tokenBySymbol(tokenSymbol);
      const payer = wallet.address;
      let signature: string;
      let tokenAmount: number;

      if (tokenSymbol === 'USDC') {
        tokenAmount = amountUsd;
        const tx = await buildTransferTransaction({
          from: payer,
          to: request.merchantWallet,
          symbol: 'USDC',
          amountUi: amountUsd,
        });
        signature = await signAndSendWithMobileWallet(tx);
      } else {
        let quote = params.quote ?? null;
        if (!quote || Date.now() > quote.expiresAt) {
          quote = await getSwapQuote({
            inputMint: token.mint,
            outputMint: USDC_MINT,
            outAmountRaw: BigInt(Math.round(amountUsd * 1e6)),
          });
        }
        tokenAmount = quote.inAmountUi;
        const merchantUsdcAta = associatedTokenAddress(request.merchantWallet, USDC_MINT);
        const swapTxBase64 = await buildSwapTransaction({
          quote,
          userPublicKey: payer,
          destinationTokenAccount: merchantUsdcAta,
        });
        const vtx = VersionedTransaction.deserialize(
          Buffer.from(swapTxBase64, 'base64'),
        );
        signature = await signAndSendWithMobileWallet(vtx);
      }

      // Success is only shown after independent on-chain verification.
      const verify = await verifyUsdcSettlement({
        signature,
        merchantWallet: request.merchantWallet,
        expectedUsdc: amountUsd,
      });
      const tx: TxRecord = {
        id: randomId('tx'),
        type: 'payment',
        counterparty: request.merchantName,
        fiatAmount: request.fiatAmount,
        fiatCurrency: request.fiatCurrency,
        tokenSymbol,
        tokenAmount,
        usdcSettled: verify.usdcReceived,
        networkFeeUsd:
          verify.feeLamports !== null
            ? (verify.feeLamports / 1e9) * (prices.SOL?.priceUsd ?? 0)
            : 0,
        platformFeeUsd: feeUsd,
        signature,
        status: verify.confirmed ? 'Confirmed' : 'Failed',
        createdAt: Date.now(),
        description: request.description,
        reference: request.reference,
      };
      addTx(tx);
      if (!verify.confirmed) {
        void notifyPayment(
          'Payment failed',
          verify.error ?? 'On-chain verification failed',
          settingsRef.current.notificationsEnabled,
        );
        throw new Error(verify.error ?? 'On-chain verification failed');
      }
      const paid = [...paidRefs, request.reference];
      setPaidRefs(paid);
      void storage.savePaidRefs(paid);
      void notifyPayment(
        'Payment successful',
        `${request.merchantName} received ${amountUsd.toFixed(2)} USDC`,
        settingsRef.current.notificationsEnabled,
      );
      void refreshBalances();
      return tx;
    },
    [addTx, fiatError, fiatRates, paidRefs, prices, refreshBalances, wallet],
  );

  const executeSend = useCallback(
    async (params: {
      toAddress: string;
      tokenSymbol: string;
      amount: number;
    }): Promise<TxRecord> => {
      if (!wallet.connected || !wallet.address) {
        throw new Error('Connect your Solana wallet first (Wallet tab).');
      }
      const price = prices[params.tokenSymbol]?.priceUsd ?? null;
      const txBuilt = await buildTransferTransaction({
        from: wallet.address,
        to: params.toAddress,
        symbol: params.tokenSymbol,
        amountUi: params.amount,
      });
      const signature = await signAndSendWithMobileWallet(txBuilt);
      const tx: TxRecord = {
        id: randomId('tx'),
        type: 'send',
        counterparty: params.toAddress,
        fiatAmount: price !== null ? params.amount * price : null,
        fiatCurrency: price !== null ? 'USD' : null,
        tokenSymbol: params.tokenSymbol,
        tokenAmount: params.amount,
        usdcSettled: null,
        networkFeeUsd: 0,
        platformFeeUsd: 0,
        signature,
        status: 'Processing',
        createdAt: Date.now(),
      };
      addTx(tx);
      void notifyPayment(
        'Transfer submitted',
        `${params.amount} ${params.tokenSymbol} — confirming on Solana`,
        settingsRef.current.notificationsEnabled,
      );
      void refreshBalances();
      return tx;
    },
    [addTx, prices, refreshBalances, wallet],
  );

  const value: AppState = {
    ready,
    onboarded,
    settings,
    themeName,
    palette,
    wallet,
    balances,
    balancesError,
    prices,
    pricesState,
    pricesError,
    pricesRateLimited,
    pricesUpdatedAt,
    fiatRates,
    fiatError,
    history,
    requests,
    paidRefs,
    merchant,
    adminConfig,
    auditLog,
    totalUsd,
    completeOnboarding: async () => {
      setOnboarded(true);
      await storage.saveOnboarded(true);
    },
    setTheme: (theme) => updateSettings({ theme }),
    setCurrency: (defaultCurrency) => updateSettings({ defaultCurrency }),
    setNotifications: (notificationsEnabled) => updateSettings({ notificationsEnabled }),
    setDesktopMode: (desktopMode) => updateSettings({ desktopMode }),
    connectWallet: async () => {
      const connected = await connectMobileWallet();
      setWallet({
        connected: true,
        address: connected.address,
        kind: 'mobile-wallet-adapter',
        label: connected.label ?? 'Mobile wallet',
      });
    },
    disconnectWallet: () => {
      setWallet(EMPTY_WALLET);
      setBalances({});
      setBalancesError(null);
    },
    refreshPrices,
    refreshBalances,
    saveRequest: (req) => {
      setRequests((prev) => {
        const next = [req, ...prev.filter((r) => r.reference !== req.reference)];
        void storage.saveRequests(next);
        return next;
      });
    },
    saveMerchant: (profile) => {
      setMerchant(profile);
      void storage.saveMerchant(profile);
    },
    updateAdminConfig: (patch) => {
      setAdminConfig((prev) => {
        const next = { ...prev, ...patch };
        void storage.saveAdminConfig(next);
        setPlatformFeePct(next.platformFeePct);
        return next;
      });
    },
    addAudit: (action, detail) => {
      const entry: AuditEntry = {
        id: randomId('audit'),
        action,
        actor: walletRef.current.address ?? 'local-user',
        detail,
        createdAt: Date.now(),
      };
      setAuditLog((prev) => {
        const next = [entry, ...prev].slice(0, 100);
        void storage.saveAuditLog(next);
        return next;
      });
    },
    recordTransaction: addTx,
    markRequestPaid: (reference) => {
      setPaidRefs((prev) => {
        if (prev.includes(reference)) return prev;
        const next = [...prev, reference];
        void storage.savePaidRefs(next);
        return next;
      });
    },
    executePayment,
    executeSend,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
