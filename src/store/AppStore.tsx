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
import {
  DEMO_BALANCES,
  DEMO_WALLET_ADDRESS,
  SUPPORTED_TOKENS,
  USDC_MINT,
  tokenBySymbol,
} from '../data/tokens';
import { fetchTokenPrices, sampleQuotes } from '../services/coingecko';
import { fetchFiatRates, fiatToUsd, sampleRates } from '../services/fiat';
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
  loadSession,
  saveSession,
  storage,
  type Settings,
} from '../services/storage';
import { connectMobileWallet, signAndSendWithMobileWallet } from '../services/wallet';
import { paletteFor, type Palette } from '../theme';
import { randomId } from '../utils/format';
import type {
  AdminConfig,
  AppMode,
  AuditEntry,
  MerchantProfile,
  FiatRates,
  PaymentRequest,
  PriceQuote,
  SwapQuoteInfo,
  ThemeName,
  TxRecord,
  UserProfile,
  WalletState,
} from '../types';

export interface PayParams {
  request: PaymentRequest;
  tokenSymbol: string;
  /** Pre-fetched Jupiter quote (live, non-USDC). Refetched if expired. */
  quote?: SwapQuoteInfo | null;
}

interface AppState {
  ready: boolean;
  onboarded: boolean;
  user: UserProfile | null;
  settings: Settings;
  themeName: ThemeName;
  palette: Palette;
  wallet: WalletState;
  balances: Record<string, number>;
  prices: Record<string, PriceQuote>;
  pricesAreSample: boolean;
  fiatRates: FiatRates;
  history: TxRecord[];
  requests: PaymentRequest[];
  paidRefs: string[];
  merchant: MerchantProfile | null;
  adminConfig: AdminConfig;
  auditLog: AuditEntry[];
  totalUsd: number;

  completeOnboarding: () => Promise<void>;
  signIn: (profile: UserProfile) => Promise<void>;
  signOut: () => Promise<void>;
  setMode: (mode: AppMode) => void;
  setTheme: (theme: Settings['theme']) => void;
  setCurrency: (currency: string) => void;
  setNotifications: (enabled: boolean) => void;
  connectDemoWallet: () => void;
  connectLiveWallet: () => Promise<void>;
  disconnectWallet: () => void;
  refreshPrices: () => Promise<void>;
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
  resetDemo: () => void;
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
  const [user, setUser] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [wallet, setWallet] = useState<WalletState>(EMPTY_WALLET);
  const [demoBalances, setDemoBalances] = useState<Record<string, number>>({ ...DEMO_BALANCES });
  const [liveBalances, setLiveBalances] = useState<Record<string, number>>({});
  const [prices, setPrices] = useState<Record<string, PriceQuote>>(sampleQuotes());
  const [fiatRates, setFiatRates] = useState<FiatRates>(sampleRates());
  const [history, setHistory] = useState<TxRecord[]>([]);
  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [paidRefs, setPaidRefs] = useState<string[]>([]);
  const [merchant, setMerchant] = useState<MerchantProfile | null>(null);
  const [adminConfig, setAdminConfig] = useState<AdminConfig>(DEFAULT_ADMIN_CONFIG);
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([]);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const themeName: ThemeName =
    settings.theme === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : settings.theme;
  const palette = paletteFor(themeName);
  const balances = settings.mode === 'demo' ? demoBalances : liveBalances;
  const pricesAreSample = Object.values(prices).some((p) => p.source === 'sample');
  const totalUsd = useMemo(
    () =>
      SUPPORTED_TOKENS.reduce(
        (sum, t) => sum + (balances[t.symbol] ?? 0) * (prices[t.symbol]?.priceUsd ?? 0),
        0,
      ),
    [balances, prices],
  );

  const refreshPrices = useCallback(async () => {
    const [p, fx] = await Promise.all([fetchTokenPrices(), fetchFiatRates()]);
    setPrices(p);
    setFiatRates(fx);
  }, []);

  useEffect(() => {
    (async () => {
      const [s, h, r, paid, demo, onb, session, merch, admin, audit] = await Promise.all([
        storage.loadSettings(),
        storage.loadHistory(),
        storage.loadRequests(),
        storage.loadPaidRefs(),
        storage.loadDemoBalances(),
        storage.loadOnboarded(),
        loadSession(),
        storage.loadMerchant(),
        storage.loadAdminConfig(),
        storage.loadAuditLog(),
      ]);
      setSettings({ ...DEFAULT_SETTINGS, ...s });
      setHistory(h);
      setRequests(r);
      setPaidRefs(paid);
      if (demo) setDemoBalances(demo);
      setOnboarded(onb);
      setUser(session);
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
    if (settingsRef.current.mode !== 'live' || !wallet.address) return;
    try {
      setLiveBalances(await fetchAllBalances(wallet.address));
    } catch {
      // Keep last known balances; UI shows stale values rather than crashing.
    }
  }, [wallet.address]);

  useEffect(() => {
    void refreshBalances();
  }, [refreshBalances, settings.mode]);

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
      const mode = settingsRef.current.mode;
      const guard = guardPaymentRequest(request, paidRefs);
      if (!guard.ok) throw new Error(guard.message);

      const amountUsd = fiatToUsd(request.fiatAmount, request.fiatCurrency, fiatRates);
      const feeUsd = platformFeeUsd(amountUsd);
      const token = tokenBySymbol(tokenSymbol);
      const price = prices[tokenSymbol]?.priceUsd ?? token.samplePriceUsd;
      const networkFeeUsd = 0.002;

      if (mode === 'demo') {
        const tokenAmount = (amountUsd + feeUsd) / price;
        const available = demoBalances[tokenSymbol] ?? 0;
        if (tokenAmount > available) {
          throw new Error(
            `Insufficient demo ${tokenSymbol} balance: need ${tokenAmount.toFixed(6)}, have ${available}`,
          );
        }
        // Simulated settlement — clearly labeled DEMO, never shown as real.
        await new Promise((r) => setTimeout(r, 1600));
        const next = { ...demoBalances, [tokenSymbol]: available - tokenAmount };
        setDemoBalances(next);
        void storage.saveDemoBalances(next);
        const tx: TxRecord = {
          id: randomId('tx'),
          type: 'payment',
          counterparty: request.merchantName,
          fiatAmount: request.fiatAmount,
          fiatCurrency: request.fiatCurrency,
          tokenSymbol,
          tokenAmount,
          usdcSettled: amountUsd,
          networkFeeUsd,
          platformFeeUsd: feeUsd,
          signature: `demo_${randomId('sig')}`,
          status: 'Confirmed',
          demo: true,
          createdAt: Date.now(),
          description: request.description,
          reference: request.reference,
        };
        addTx(tx);
        const paid = [...paidRefs, request.reference];
        setPaidRefs(paid);
        void storage.savePaidRefs(paid);
        void notifyPayment(
          'Payment successful (DEMO)',
          `${request.merchantName} received ${amountUsd.toFixed(2)} USDC (simulated)`,
          settingsRef.current.notificationsEnabled,
        );
        return tx;
      }

      // LIVE mode — real wallet, real swap/transfer, verified on-chain.
      if (!wallet.connected || !wallet.address) {
        throw new Error('Connect your Solana wallet first (Wallet tab).');
      }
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
            : networkFeeUsd,
        platformFeeUsd: feeUsd,
        signature,
        status: verify.confirmed ? 'Confirmed' : 'Failed',
        demo: false,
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
    [addTx, demoBalances, fiatRates, paidRefs, prices, refreshBalances, wallet],
  );

  const executeSend = useCallback(
    async (params: {
      toAddress: string;
      tokenSymbol: string;
      amount: number;
    }): Promise<TxRecord> => {
      const mode = settingsRef.current.mode;
      const price = prices[params.tokenSymbol]?.priceUsd ?? 0;
      if (mode === 'demo') {
        const available = demoBalances[params.tokenSymbol] ?? 0;
        if (params.amount > available) {
          throw new Error(`Insufficient demo ${params.tokenSymbol} balance`);
        }
        await new Promise((r) => setTimeout(r, 1200));
        const next = { ...demoBalances, [params.tokenSymbol]: available - params.amount };
        setDemoBalances(next);
        void storage.saveDemoBalances(next);
        const tx: TxRecord = {
          id: randomId('tx'),
          type: 'send',
          counterparty: params.toAddress,
          fiatAmount: params.amount * price,
          fiatCurrency: 'USD',
          tokenSymbol: params.tokenSymbol,
          tokenAmount: params.amount,
          usdcSettled: null,
          networkFeeUsd: 0.002,
          platformFeeUsd: 0,
          signature: `demo_${randomId('sig')}`,
          status: 'Confirmed',
          demo: true,
          createdAt: Date.now(),
        };
        addTx(tx);
        void notifyPayment(
          'Transfer sent (DEMO)',
          `${params.amount} ${params.tokenSymbol} sent (simulated)`,
          settingsRef.current.notificationsEnabled,
        );
        return tx;
      }
      if (!wallet.connected || !wallet.address) {
        throw new Error('Connect your Solana wallet first (Wallet tab).');
      }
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
        fiatAmount: params.amount * price,
        fiatCurrency: 'USD',
        tokenSymbol: params.tokenSymbol,
        tokenAmount: params.amount,
        usdcSettled: null,
        networkFeeUsd: 0.002,
        platformFeeUsd: 0,
        signature,
        status: 'Processing',
        demo: false,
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
    [addTx, demoBalances, prices, refreshBalances, wallet],
  );

  const value: AppState = {
    ready,
    onboarded,
    user,
    settings,
    themeName,
    palette,
    wallet,
    balances,
    prices,
    pricesAreSample,
    fiatRates,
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
    signIn: async (profile) => {
      setUser(profile);
      await saveSession(profile);
    },
    signOut: async () => {
      setUser(null);
      await saveSession(null);
    },
    setMode: (mode) => updateSettings({ mode }),
    setTheme: (theme) => updateSettings({ theme }),
    setCurrency: (defaultCurrency) => updateSettings({ defaultCurrency }),
    setNotifications: (notificationsEnabled) => updateSettings({ notificationsEnabled }),
    connectDemoWallet: () =>
      setWallet({
        connected: true,
        address: DEMO_WALLET_ADDRESS,
        kind: 'demo',
        label: 'Demo wallet',
      }),
    connectLiveWallet: async () => {
      const connected = await connectMobileWallet();
      setWallet({
        connected: true,
        address: connected.address,
        kind: 'mobile-wallet-adapter',
        label: connected.label ?? 'Mobile wallet',
      });
    },
    disconnectWallet: () => setWallet(EMPTY_WALLET),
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
        actor: user?.email ?? user?.name ?? 'local-user',
        detail,
        createdAt: Date.now(),
        demo: settingsRef.current.mode === 'demo',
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
    resetDemo: () => {
      setDemoBalances({ ...DEMO_BALANCES });
      void storage.saveDemoBalances({ ...DEMO_BALANCES });
    },
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
