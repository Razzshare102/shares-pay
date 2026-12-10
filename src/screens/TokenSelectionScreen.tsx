import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Card, ErrorBanner, PriceStatus, ScreenHeader, TokenRow } from '../components/ui';
import { SUPPORTED_TOKENS } from '../data/tokens';
import { useApp } from '../store/AppStore';
import { SPACING } from '../theme';

export default function TokenSelectionScreen({ navigation, route }: any) {
  const { palette, wallet, balances, balancesError, prices, refreshBalances } = useApp();
  const selected: string | undefined = route?.params?.selected;
  const returnTo: string = route?.params?.returnTo ?? 'UniversalPay';

  const choose = (symbol: string) => {
    navigation.navigate({ name: returnTo, params: { tokenSymbol: symbol }, merge: true });
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader
        title="Select token"
        subtitle="Pay with any supported token"
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md }}>
        <PriceStatus />
        {wallet.connected && balancesError ? (
          <ErrorBanner message={balancesError} onRetry={() => void refreshBalances()} />
        ) : null}
        {!wallet.connected ? (
          <Text style={{ color: palette.textMuted, fontSize: 13 }}>
            Connect your wallet to see your real balances. Prices below are live.
          </Text>
        ) : null}
        <Card>
          {SUPPORTED_TOKENS.map((t) => (
            <TokenRow
              key={t.symbol}
              token={t}
              amount={wallet.connected ? (balances[t.symbol] ?? 0) : undefined}
              priceUsd={prices[t.symbol]?.priceUsd}
              change24hPct={prices[t.symbol]?.change24hPct}
              selected={selected === t.symbol}
              onPress={() => choose(t.symbol)}
            />
          ))}
        </Card>
        <Text style={{ color: palette.textMuted, fontSize: 13 }}>
          Only tokens passing liquidity and security checks are listed. The
          merchant always receives USDC, whatever you pay with.
        </Text>
      </ScrollView>
    </View>
  );
}
