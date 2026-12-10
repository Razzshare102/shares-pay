import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Button, Card, DemoBadge, ScreenHeader, TokenRow } from '../components/ui';
import { SUPPORTED_TOKENS } from '../data/tokens';
import { useApp } from '../store/AppStore';
import { SPACING } from '../theme';
import { formatUsd, shortAddress } from '../utils/format';

export default function WalletBalanceScreen({ navigation }: any) {
  const {
    palette,
    settings,
    wallet,
    balances,
    prices,
    totalUsd,
    refreshBalances,
    refreshPrices,
    resetDemo,
  } = useApp();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshPrices(), refreshBalances()]);
    setRefreshing(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader
        title="Wallet balance"
        subtitle={settings.mode === 'demo' ? 'Demo mode' : 'Live · Solana mainnet'}
        onBack={() => navigation.goBack()}
        right={settings.mode === 'demo' ? <DemoBadge /> : undefined}
      />
      <ScrollView
        contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}
      >
        <Card style={{ gap: 6 }}>
          <Text style={{ color: palette.textMuted, fontWeight: '600' }}>Total balance</Text>
          <Text style={{ color: palette.text, fontSize: 34, fontWeight: '900' }}>
            {formatUsd(totalUsd)}
          </Text>
          <Text style={{ color: palette.textMuted }}>
            {wallet.connected && wallet.address
              ? `${wallet.label ?? 'Wallet'} · ${shortAddress(wallet.address, 8)}`
              : 'No wallet connected'}
          </Text>
          {!wallet.connected ? (
            <Button title="Connect wallet" onPress={() => navigation.navigate('WalletConnection')} />
          ) : null}
        </Card>

        <Card>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 17, marginBottom: 4 }}>
            Token balances
          </Text>
          {SUPPORTED_TOKENS.map((t) => (
            <TokenRow
              key={t.symbol}
              token={t}
              amount={balances[t.symbol] ?? 0}
              priceUsd={prices[t.symbol]?.priceUsd}
              change24hPct={prices[t.symbol]?.change24hPct}
            />
          ))}
          <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 8 }}>
            Prices by CoinGecko. Only allowlisted, liquid tokens are supported.
          </Text>
        </Card>

        <View style={{ flexDirection: 'row', gap: SPACING.md }}>
          <View style={{ flex: 1 }}>
            <Button title="Send" onPress={() => navigation.navigate('SendMoney')} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Receive" variant="secondary" onPress={() => navigation.navigate('ReceiveMoney')} />
          </View>
        </View>

        {settings.mode === 'demo' ? (
          <Pressable onPress={resetDemo} style={{ alignItems: 'center', padding: 8 }}>
            <Text style={{ color: palette.primary, fontWeight: '700' }}>Reset demo balances</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}
