import React, { useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import {
  Button,
  Card,
  ErrorBanner,
  PriceStatus,
  ScreenHeader,
  TokenRow,
} from '../components/ui';
import { SUPPORTED_TOKENS } from '../data/tokens';
import { useApp } from '../store/AppStore';
import { SPACING } from '../theme';
import { formatUsd, shortAddress } from '../utils/format';

export default function WalletBalanceScreen({ navigation }: any) {
  const {
    palette,
    wallet,
    balances,
    balancesError,
    prices,
    totalUsd,
    refreshBalances,
    refreshPrices,
  } = useApp();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshPrices(true), refreshBalances()]);
    setRefreshing(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader
        title="Wallet balance"
        subtitle="Live · Solana mainnet"
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}
      >
        <PriceStatus />

        {wallet.connected && wallet.address ? (
          <Card style={{ gap: 6 }}>
            <Text style={{ color: palette.textMuted, fontWeight: '600' }}>Total balance</Text>
            <Text style={{ color: palette.text, fontSize: 34, fontWeight: '900' }}>
              {formatUsd(totalUsd)}
            </Text>
            <Text style={{ color: palette.textMuted }}>
              {wallet.label ?? 'Wallet'} · {shortAddress(wallet.address, 8)}
            </Text>
          </Card>
        ) : (
          <Card style={{ gap: 8 }}>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 17 }}>
              No wallet connected
            </Text>
            <Text style={{ color: palette.textMuted, lineHeight: 20 }}>
              Connect Phantom or Solflare through the Android app to see your
              real on-chain balances. Live prices below work without a wallet.
            </Text>
            <Button
              title="Connect wallet"
              onPress={() => navigation.navigate('WalletConnection')}
            />
          </Card>
        )}

        {wallet.connected && balancesError ? (
          <ErrorBanner message={balancesError} onRetry={() => void refreshBalances()} />
        ) : null}

        <Card>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 17, marginBottom: 4 }}>
            {wallet.connected ? 'Token balances' : 'Live market'}
          </Text>
          {SUPPORTED_TOKENS.map((t) => (
            <TokenRow
              key={t.symbol}
              token={t}
              amount={wallet.connected ? (balances[t.symbol] ?? 0) : undefined}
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
      </ScrollView>
    </View>
  );
}
