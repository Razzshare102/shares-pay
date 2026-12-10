import React from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Card, DemoBadge, Logo, TokenRow } from '../components/ui';
import { SUPPORTED_TOKENS } from '../data/tokens';
import { useApp } from '../store/AppStore';
import { BRAND, RADIUS, SPACING } from '../theme';
import { formatDateTime, formatTokenAmount, formatUsd, shortAddress } from '../utils/format';

function QuickAction({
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
    <Pressable onPress={onPress} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
      <LinearGradient
        colors={[...BRAND.gradient]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          width: 56,
          height: 56,
          borderRadius: 20,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: '#fff', fontSize: 24, fontWeight: '900' }}>{icon}</Text>
      </LinearGradient>
      <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

export default function HomeScreen({ navigation }: any) {
  const {
    palette,
    settings,
    wallet,
    balances,
    prices,
    pricesAreSample,
    history,
    totalUsd,
    refreshPrices,
    refreshBalances,
  } = useApp();
  const [refreshing, setRefreshing] = React.useState(false);
  const sol = prices.SOL;

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshPrices(), refreshBalances()]);
    setRefreshing(false);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Logo size={40} />
        {settings.mode === 'demo' ? <DemoBadge /> : null}
      </View>

      <LinearGradient
        colors={[BRAND.navy, '#1D2C57', BRAND.purple]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: RADIUS.card, padding: SPACING.lg, gap: 6 }}
      >
        <Text style={{ color: '#AABEFF', fontSize: 13, fontWeight: '700' }}>
          Your Money. Your Tokens. One Payment App.
        </Text>
        <Text style={{ color: '#fff', fontSize: 36, fontWeight: '900' }}>
          {formatUsd(totalUsd)}
        </Text>
        <Text style={{ color: '#C9D4F5', fontSize: 13 }}>
          {wallet.connected && wallet.address
            ? `${wallet.label ?? 'Wallet'} · ${shortAddress(wallet.address, 6)}`
            : 'No wallet connected'}
          {settings.mode === 'demo' ? ' · Demo balances' : ''}
        </Text>
        {sol ? (
          <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700', marginTop: 4 }}>
            SOL {formatUsd(sol.priceUsd)}
            {sol.change24hPct !== null
              ? `  ${sol.change24hPct >= 0 ? '▲' : '▼'} ${Math.abs(sol.change24hPct).toFixed(2)}% (24h)`
              : ''}
            {sol.source === 'sample' ? '  · sample price' : '  · CoinGecko'}
          </Text>
        ) : null}
      </LinearGradient>

      <Card>
        <View style={{ flexDirection: 'row' }}>
          <QuickAction icon="⚡" label="Quick Pay" onPress={() => navigation.navigate('Pay')} />
          <QuickAction icon="▣" label="Scan QR" onPress={() => navigation.navigate('QRScanner')} />
          <QuickAction icon="↗" label="Send" onPress={() => navigation.navigate('SendMoney')} />
          <QuickAction icon="↙" label="Receive" onPress={() => navigation.navigate('ReceiveMoney')} />
        </View>
      </Card>

      {!wallet.connected ? (
        <Card style={{ gap: 8 }}>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
            Connect your Solana wallet
          </Text>
          <Text style={{ color: palette.textMuted }}>
            Phantom and Solflare supported. Your keys stay in your wallet —
            SHARES PAY never asks for a seed phrase.
          </Text>
          <Pressable onPress={() => navigation.navigate('WalletConnection')}>
            <Text style={{ color: palette.primary, fontWeight: '800' }}>Connect wallet ›</Text>
          </Pressable>
        </Card>
      ) : null}

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 17 }}>Tokens</Text>
          {pricesAreSample ? (
            <Text style={{ color: palette.warning, fontSize: 12, fontWeight: '700' }}>
              Sample prices (offline)
            </Text>
          ) : (
            <Text style={{ color: palette.textMuted, fontSize: 12 }}>Live · CoinGecko</Text>
          )}
        </View>
        {SUPPORTED_TOKENS.map((t) => (
          <TokenRow
            key={t.symbol}
            token={t}
            amount={balances[t.symbol] ?? 0}
            priceUsd={prices[t.symbol]?.priceUsd}
            change24hPct={prices[t.symbol]?.change24hPct}
            onPress={() => navigation.navigate('WalletBalance')}
          />
        ))}
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 17 }}>
            Recent transactions
          </Text>
          <Pressable onPress={() => navigation.navigate('Activity')}>
            <Text style={{ color: palette.primary, fontWeight: '700' }}>See all</Text>
          </Pressable>
        </View>
        {history.length === 0 ? (
          <Text style={{ color: palette.textMuted, marginTop: 8 }}>
            No transactions yet. Scan a merchant QR to make your first payment.
          </Text>
        ) : (
          history.slice(0, 5).map((tx) => (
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
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  <Text style={{ color: palette.text, fontWeight: '700' }}>{tx.counterparty}</Text>
                  {tx.demo ? <DemoBadge small /> : null}
                </View>
                <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                  {formatDateTime(tx.createdAt)} · {tx.status}
                </Text>
              </View>
              <Text style={{ color: palette.text, fontWeight: '700' }}>
                -{formatTokenAmount(tx.tokenAmount, tx.tokenSymbol)}
              </Text>
            </Pressable>
          ))
        )}
      </Card>
    </ScrollView>
  );
}
