import React from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  Text,
  View,
} from 'react-native';
import Svg, {
  Defs,
  LinearGradient as SvgGradient,
  Path,
  Stop,
} from 'react-native-svg';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  PriceStatus,
  TokenRow,
} from '../components/ui';
import { SUPPORTED_TOKENS } from '../data/tokens';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { fetchTokenChart, type ChartPoint } from '../services/coingecko';
import { useApp } from '../store/AppStore';
import { SPACING } from '../theme';
import { formatDateTime, formatTokenAmount, formatUsd, shortAddress } from '../utils/format';

/** Smooth (Catmull-Rom → cubic Bézier) path through chart points. */
function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length < 2) return '';
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

/**
 * Real 24h price chart (CoinGecko via backend proxy). Renders nothing
 * when data is unavailable — never an invented curve.
 */
function PriceChart({
  symbol,
  refreshKey,
  height = 120,
}: {
  symbol: string;
  refreshKey: number;
  height?: number;
}) {
  const { palette } = useApp();
  const [points, setPoints] = React.useState<ChartPoint[] | null>(null);
  const [width, setWidth] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    setPoints(null);
    fetchTokenChart(symbol)
      .then((pts) => {
        if (!cancelled) setPoints(pts);
      })
      .catch(() => {
        if (!cancelled) setPoints(null);
      });
    return () => {
      cancelled = true;
    };
  }, [symbol, refreshKey]);

  if (!points || points.length < 2) return null;

  const prices = points.map((p) => p.p);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = max - min || max * 0.01 || 1;
  const pad = range * 0.15;
  const up = prices[prices.length - 1] >= prices[0];
  const line = up ? palette.accent : palette.danger;
  const w = width || 320;
  const coords = points.map((p, i) => ({
    x: (i / (points.length - 1)) * w,
    y: 6 + (1 - (p.p - (min - pad)) / (range + pad * 2)) * (height - 12),
  }));
  const linePath = smoothPath(coords);
  const areaPath = `${linePath} L ${w} ${height} L 0 ${height} Z`;

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Svg width={w} height={height}>
        <Defs>
          <SvgGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={line} stopOpacity={0.35} />
            <Stop offset="1" stopColor={line} stopOpacity={0} />
          </SvgGradient>
        </Defs>
        <Path d={areaPath} fill="url(#chartFill)" />
        <Path d={linePath} stroke={line} strokeWidth={2.5} fill="none" />
      </Svg>
    </View>
  );
}

function CircleAction({
  icon,
  label,
  onPress,
}: {
  icon: string;
  label: string;
  onPress: () => void;
}) {
  const { palette } = useApp();
  return (
    <Pressable onPress={onPress} style={{ flex: 1, alignItems: 'center', gap: 8 }}>
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: palette.surface,
          borderWidth: 1,
          borderColor: palette.border,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: palette.accent, fontSize: 26, fontWeight: '900' }}>
          {icon}
        </Text>
      </View>
      <Text style={{ color: palette.text, fontWeight: '700', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export default function HomeScreen({ navigation }: any) {
  const {
    palette,
    wallet,
    balances,
    balancesError,
    prices,
    history,
    totalUsd,
    refreshPrices,
    refreshBalances,
  } = useApp();
  const { isDesktop } = useIsDesktop();
  const [refreshing, setRefreshing] = React.useState(false);
  const [chartSymbol, setChartSymbol] = React.useState('SOL');
  const [chartRefreshKey, setChartRefreshKey] = React.useState(0);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshPrices(true), refreshBalances()]);
    setChartRefreshKey((k) => k + 1);
    setRefreshing(false);
  };

  // Real weighted 24h change of connected holdings (value × token change).
  let changeUsd: number | null = null;
  let changePct: number | null = null;
  if (wallet.connected && totalUsd > 0) {
    let delta = 0;
    let covered = 0;
    for (const t of SUPPORTED_TOKENS) {
      const amount = balances[t.symbol] ?? 0;
      const quote = prices[t.symbol];
      if (amount > 0 && quote && quote.change24hPct !== null) {
        const value = amount * quote.priceUsd;
        delta += (value * quote.change24hPct) / (100 + quote.change24hPct);
        covered += value;
      }
    }
    if (covered > 0) {
      changeUsd = delta;
      changePct = (delta / (totalUsd - delta)) * 100;
    }
  }
  const chartQuote = prices[chartSymbol];
  const balanceText = formatUsd(wallet.connected ? totalUsd : 0);
  const [balanceWhole, balanceCents] = balanceText.split('.');

  // Section blocks shared by the mobile (single column) and desktop
  // (two-column) layouts below — same content, different arrangement.
  const headerBlock = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Image
          source={require('../../assets/logo.png')}
          style={{ width: 40, height: 40, borderRadius: 12 }}
          resizeMode="contain"
        />
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 18 }}>
            {wallet.connected ? (wallet.label ?? 'Wallet') : 'SHARES PAY'}
          </Text>
          {wallet.connected && wallet.address ? (
            <Pressable
              onPress={() => void Share.share({ message: wallet.address as string })}
              hitSlop={8}
            >
              <Text style={{ color: palette.textMuted, fontSize: 15 }}>⧉</Text>
            </Pressable>
          ) : null}
        </View>
        <Pressable onPress={() => navigation.navigate('TokenSelection')} hitSlop={8}>
          <Text style={{ color: palette.text, fontSize: 22 }}>⌕</Text>
        </Pressable>
        <Pressable onPress={() => navigation.navigate('Profile')} hitSlop={8}>
          <Text style={{ color: palette.text, fontSize: 22 }}>⚙</Text>
        </Pressable>
      </View>
      {wallet.connected && wallet.address ? (
        <Text style={{ color: palette.textMuted, fontSize: 13, marginTop: -8 }}>
          {shortAddress(wallet.address, 6)} · Solana mainnet
        </Text>
      ) : null}
    </>
  );

  const balanceBlock = (
    <View style={{ gap: 2 }}>
      <Text style={{ color: palette.text, fontSize: 52, fontWeight: '900' }}>
        {balanceWhole}
        <Text style={{ color: palette.textMuted }}>.{balanceCents ?? '00'}</Text>
      </Text>
      {wallet.connected ? (
        changeUsd !== null && changePct !== null ? (
          <Text style={{ fontSize: 16 }}>
            <Text style={{ color: palette.textMuted }}>24h: </Text>
            <Text
              style={{
                color: changeUsd >= 0 ? palette.success : palette.danger,
                fontWeight: '800',
              }}
            >
              {changeUsd >= 0 ? '+' : '-'}
              {formatUsd(Math.abs(changeUsd))} ({changePct >= 0 ? '+' : ''}
              {changePct.toFixed(2)}%)
            </Text>
          </Text>
        ) : (
          <Text style={{ color: palette.textMuted, fontSize: 14 }}>
            24h change unavailable until prices load
          </Text>
        )
      ) : (
        <Pressable onPress={() => navigation.navigate('WalletConnection')}>
          <Text style={{ fontSize: 16 }}>
            <Text style={{ color: palette.accent, fontWeight: '800' }}>
              Connect wallet ›
            </Text>
            <Text style={{ color: palette.textMuted }}>
              {'  '}to see your real balance
            </Text>
          </Text>
        </Pressable>
      )}
    </View>
  );

  const chartBlock = (
    <View>
      <PriceChart
        symbol={chartSymbol}
        refreshKey={chartRefreshKey}
        height={isDesktop ? 180 : 120}
      />
      {chartQuote ? (
        <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 4 }}>
          {chartSymbol} {formatUsd(chartQuote.priceUsd, chartQuote.priceUsd < 0.01 ? 6 : 2)}
          {chartQuote.change24hPct !== null
            ? ` · ${chartQuote.change24hPct >= 0 ? '+' : ''}${chartQuote.change24hPct.toFixed(2)}% 24h`
            : ''}
          {' · CoinGecko'}
        </Text>
      ) : null}
    </View>
  );

  const actionsBlock = (
    <View style={{ flexDirection: 'row', paddingVertical: 4 }}>
      <CircleAction icon="⚡" label="Pay" onPress={() => navigation.navigate('Pay')} />
      <CircleAction icon="↗" label="Send" onPress={() => navigation.navigate('SendMoney')} />
      <CircleAction
        icon="↙"
        label="Receive"
        onPress={() => navigation.navigate('ReceiveMoney')}
      />
      <CircleAction
        icon="▣"
        label="Merchant"
        onPress={() => navigation.navigate('MerchantDashboard')}
      />
    </View>
  );

  const connectCard = !wallet.connected ? (
    <Card style={{ gap: 8 }}>
      <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
        Connect your Solana wallet
      </Text>
      <Text style={{ color: palette.textMuted }}>
        Phantom and Solflare supported. Your keys stay in your wallet —
        SHARES PAY never asks for a seed phrase.
      </Text>
      <Button
        title="Connect wallet"
        onPress={() => navigation.navigate('WalletConnection')}
      />
    </Card>
  ) : null;

  const errorBlock =
    wallet.connected && balancesError ? (
      <ErrorBanner message={balancesError} onRetry={() => void refreshBalances()} />
    ) : null;

  const tokensBlock = (
    <View>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          borderBottomWidth: 2,
          borderBottomColor: palette.accent,
          paddingBottom: 8,
        }}
      >
        <Text style={{ color: palette.text, fontWeight: '800', fontSize: 18 }}>Tokens</Text>
        <Text style={{ color: palette.textMuted, fontSize: 14 }}>
          Holdings:{' '}
          <Text style={{ color: palette.text, fontWeight: '800' }}>
            {wallet.connected ? formatUsd(totalUsd) : '—'}
          </Text>
        </Text>
      </View>
      <View style={{ marginTop: 10 }}>
        <PriceStatus />
      </View>
      {SUPPORTED_TOKENS.map((t) => (
        <TokenRow
          key={t.symbol}
          token={t}
          amount={wallet.connected ? (balances[t.symbol] ?? 0) : undefined}
          priceUsd={prices[t.symbol]?.priceUsd}
          change24hPct={prices[t.symbol]?.change24hPct}
          selected={chartSymbol === t.symbol}
          onPress={() => setChartSymbol(t.symbol)}
        />
      ))}
    </View>
  );

  const recentBlock = (
    <>
      <View
        style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
      >
        <Text style={{ color: palette.text, fontWeight: '800', fontSize: 17 }}>
          Recent transactions
        </Text>
        <Pressable onPress={() => navigation.navigate('Activity')}>
          <Text style={{ color: palette.accent, fontWeight: '700' }}>See all</Text>
        </Pressable>
      </View>
      {history.length === 0 ? (
        <EmptyState
          title="No transactions yet"
          message="Scan a merchant QR to make your first payment."
        />
      ) : (
        <Card>
          {history.slice(0, 5).map((tx) => (
            <Pressable
              key={tx.id}
              onPress={() => navigation.navigate('TransactionDetails', { txId: tx.id })}
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                paddingVertical: 10,
                borderBottomWidth: 1,
                borderBottomColor: palette.border,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.text, fontWeight: '700' }}>{tx.counterparty}</Text>
                <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                  {formatDateTime(tx.createdAt)} · {tx.status}
                </Text>
              </View>
              <Text style={{ color: palette.text, fontWeight: '700' }}>
                {tx.type === 'receive' ? '+' : '-'}
                {formatTokenAmount(tx.tokenAmount, tx.tokenSymbol)}
              </Text>
            </Pressable>
          ))}
        </Card>
      )}
    </>
  );

  const refreshProps = {
    refreshControl: (
      <RefreshControl
        refreshing={refreshing}
        onRefresh={() => void onRefresh()}
        tintColor={palette.accent}
      />
    ),
  };

  // Desktop web: two columns — balance/chart/actions left, tokens/recent right.
  if (isDesktop) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: palette.background }}
        contentContainerStyle={{
          padding: SPACING.lg,
          gap: SPACING.lg,
          paddingBottom: SPACING.xl,
        }}
        {...refreshProps}
      >
        {headerBlock}
        <View style={{ flexDirection: 'row', gap: SPACING.lg, alignItems: 'flex-start' }}>
          <View style={{ flex: 1.15, gap: SPACING.lg }}>
            {balanceBlock}
            {chartBlock}
            {actionsBlock}
            {connectCard}
            {errorBlock}
          </View>
          <View style={{ flex: 1, gap: SPACING.lg }}>
            {tokensBlock}
            {recentBlock}
          </View>
        </View>
      </ScrollView>
    );
  }

  // Mobile: single column, unchanged layout.
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={{
        paddingHorizontal: SPACING.md,
        paddingTop: SPACING.md,
        gap: SPACING.md,
        paddingBottom: SPACING.xl,
      }}
      {...refreshProps}
    >
      {headerBlock}
      {balanceBlock}
      {chartBlock}
      {actionsBlock}
      {connectCard}
      {errorBlock}
      {tokensBlock}
      {recentBlock}
    </ScrollView>
  );
}
