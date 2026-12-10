import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { Button, Card, ErrorBanner, InfoRow, ScreenHeader } from '../components/ui';
import { useApp } from '../store/AppStore';
import { SPACING } from '../theme';
import { formatFiat, formatTokenAmount, formatUsd, shortAddress } from '../utils/format';
import type { PaymentRequest, SwapQuoteInfo } from '../types';

export default function PaymentConfirmationScreen({ navigation, route }: any) {
  const { palette, wallet, fiatRates, fiatError, refreshPrices, executePayment } = useApp();
  const request = route.params.request as PaymentRequest;
  const tokenSymbol: string = route.params.tokenSymbol;
  const tokenAmount: number = route.params.tokenAmount;
  const amountUsd: number = route.params.amountUsd;
  const feeUsd: number = route.params.feeUsd;
  const quote = (route.params.quote ?? null) as SwapQuoteInfo | null;
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    try {
      const tx = await executePayment({ request, tokenSymbol, quote });
      navigation.replace('PaymentSuccess', { txId: tx.id });
    } catch (e) {
      navigation.replace('PaymentFailed', {
        message: e instanceof Error ? e.message : 'Payment failed.',
        request,
        tokenSymbol,
      });
    } finally {
      setBusy(false);
    }
  };

  const canAuthorize = wallet.connected && fiatRates !== null && !busy;

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader title="Confirm payment" onBack={busy ? undefined : () => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md }}>
        {!fiatRates ? (
          <ErrorBanner
            message={fiatError ?? 'Live exchange rates are still loading…'}
            onRetry={() => void refreshPrices(true)}
          />
        ) : null}

        <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 24 }}>
          <Text style={{ color: palette.textMuted, fontWeight: '600' }}>
            Pay {request.merchantName}
          </Text>
          <Text style={{ color: palette.text, fontSize: 34, fontWeight: '900' }}>
            {formatTokenAmount(tokenAmount, tokenSymbol)}
          </Text>
          <Text style={{ color: palette.textMuted }}>
            for {formatFiat(request.fiatAmount, request.fiatCurrency)} · merchant receives{' '}
            {formatUsd(amountUsd)} USDC
          </Text>
        </Card>

        <Card>
          <InfoRow label="Merchant" value={request.merchantName} />
          <InfoRow label="Merchant wallet" value={shortAddress(request.merchantWallet, 8)} />
          <InfoRow
            label="Paying from"
            value={
              wallet.connected && wallet.address
                ? `${wallet.label ?? 'Wallet'} · ${shortAddress(wallet.address, 8)}`
                : 'No wallet connected'
            }
          />
          <InfoRow label="You pay" value={formatTokenAmount(tokenAmount, tokenSymbol)} bold />
          <InfoRow label="USDC settlement" value={formatUsd(amountUsd)} bold />
          <InfoRow label="Platform fee" value={formatUsd(feeUsd)} />
          <InfoRow label="Network fee (est.)" value="≈ $0.002" />
          {quote ? (
            <>
              <InfoRow label="Swap route" value={quote.routeLabels.join(' → ') || 'Jupiter'} />
              <InfoRow label="Price impact" value={`${quote.priceImpactPct.toFixed(3)}%`} />
            </>
          ) : null}
          <InfoRow label="Reference" value={request.reference} />
          <InfoRow label="Network" value="Solana mainnet" />
        </Card>

        {busy ? (
          <View style={{ alignItems: 'center', gap: 12, paddingVertical: 16 }}>
            <ActivityIndicator size="large" color={palette.primary} />
            <Text style={{ color: palette.textMuted, textAlign: 'center' }}>
              Waiting for wallet authorization, then verifying on-chain…
            </Text>
          </View>
        ) : !wallet.connected ? (
          <>
            <Button
              title="Connect wallet to pay"
              onPress={() => navigation.navigate('WalletConnection')}
            />
            <Button title="Back" variant="ghost" onPress={() => navigation.goBack()} />
          </>
        ) : (
          <>
            <Button
              title="Authorize in wallet"
              disabled={!canAuthorize}
              onPress={() => void confirm()}
            />
            <Button title="Back" variant="ghost" onPress={() => navigation.goBack()} />
          </>
        )}
      </ScrollView>
    </View>
  );
}
