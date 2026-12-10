import React, { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Button, Card, ErrorBanner, InfoRow, ScreenHeader } from '../components/ui';
import { fiatToUsd } from '../services/fiat';
import { useApp } from '../store/AppStore';
import { SPACING } from '../theme';
import { formatFiat, formatUsd, shortAddress, timeAgo } from '../utils/format';
import type { PaymentRequest } from '../types';

export default function QRPaymentScreen({ navigation, route }: any) {
  const { palette, wallet, fiatRates, fiatError, refreshPrices } = useApp();
  const request = route.params?.request as PaymentRequest | undefined;

  const { amountUsd, fxError } = useMemo(() => {
    if (!request || !fiatRates) return { amountUsd: null, fxError: null };
    try {
      return {
        amountUsd: fiatToUsd(request.fiatAmount, request.fiatCurrency, fiatRates),
        fxError: null,
      };
    } catch (e) {
      return {
        amountUsd: null,
        fxError: e instanceof Error ? e.message : 'Live exchange rate unavailable.',
      };
    }
  }, [fiatRates, request]);

  if (!request) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.background }}>
        <ScreenHeader title="Payment request" onBack={() => navigation.goBack()} />
        <ScrollView contentContainerStyle={{ padding: SPACING.md }}>
          <Card>
            <Text style={{ color: palette.textMuted }}>
              This payment link could not be opened. Scan the merchant QR code
              again from the Pay tab.
            </Text>
          </Card>
        </ScrollView>
      </View>
    );
  }

  const expired = Date.now() > request.expiresAt;
  const minsLeft = Math.max(0, Math.round((request.expiresAt - Date.now()) / 60000));

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader title="Payment request" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md }}>
        {!fiatRates ? (
          <ErrorBanner
            message={fiatError ?? 'Live exchange rates are still loading…'}
            onRetry={() => void refreshPrices(true)}
          />
        ) : fxError ? (
          <ErrorBanner message={fxError} onRetry={() => void refreshPrices(true)} />
        ) : null}

        <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 28 }}>
          <Text style={{ color: palette.textMuted, fontWeight: '600' }}>{request.merchantName}</Text>
          <Text style={{ color: palette.text, fontSize: 40, fontWeight: '900' }}>
            {formatFiat(request.fiatAmount, request.fiatCurrency)}
          </Text>
          <Text style={{ color: palette.textMuted }}>
            {amountUsd !== null
              ? `≈ ${formatUsd(amountUsd)} · settles in USDC`
              : 'USD value appears once live exchange rates load.'}
          </Text>
          {request.description ? (
            <Text style={{ color: palette.textMuted }}>{request.description}</Text>
          ) : null}
        </Card>

        <Card>
          <InfoRow label="Merchant wallet" value={shortAddress(request.merchantWallet, 8)} />
          <InfoRow label="Reference" value={request.reference} />
          <InfoRow
            label="Expires"
            value={expired ? 'Expired' : `in ${minsLeft} min`}
          />
          {fiatRates ? (
            <InfoRow
              label="FX rate"
              value={`1 USD = ${(fiatRates.rates[request.fiatCurrency] ?? 1).toFixed(4)} ${request.fiatCurrency} (${timeAgo(fiatRates.fetchedAt)})`}
            />
          ) : null}
        </Card>

        {expired ? (
          <Text style={{ color: palette.danger, fontWeight: '700', textAlign: 'center' }}>
            This request has expired. Ask the merchant for a new QR code.
          </Text>
        ) : null}

        {!wallet.connected && !expired ? (
          <Card style={{ gap: 8 }}>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
              Connect your wallet to pay
            </Text>
            <Text style={{ color: palette.textMuted }}>
              Payment is signed in Phantom or Solflare through the Android app.
            </Text>
            <Button
              title="Connect wallet"
              onPress={() => navigation.navigate('WalletConnection')}
            />
          </Card>
        ) : null}

        <Button
          title="Continue — choose token"
          disabled={expired || amountUsd === null}
          onPress={() => navigation.navigate('UniversalPay', { request })}
        />
        <Button title="Cancel" variant="ghost" onPress={() => navigation.goBack()} />
      </ScrollView>
    </View>
  );
}
