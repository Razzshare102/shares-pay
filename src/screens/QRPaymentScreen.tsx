import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Button, Card, DemoBadge, InfoRow, ScreenHeader } from '../components/ui';
import { fiatToUsd } from '../services/fiat';
import { useApp } from '../store/AppStore';
import { SPACING } from '../theme';
import { formatFiat, formatUsd, shortAddress, timeAgo } from '../utils/format';
import type { PaymentRequest } from '../types';

export default function QRPaymentScreen({ navigation, route }: any) {
  const { palette, fiatRates, settings } = useApp();
  const request = route.params.request as PaymentRequest;
  const amountUsd = fiatToUsd(request.fiatAmount, request.fiatCurrency, fiatRates);
  const expired = Date.now() > request.expiresAt;
  const minsLeft = Math.max(0, Math.round((request.expiresAt - Date.now()) / 60000));

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader title="Payment request" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md }}>
        <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 28 }}>
          {request.demo || settings.mode === 'demo' ? <DemoBadge /> : null}
          <Text style={{ color: palette.textMuted, fontWeight: '600' }}>{request.merchantName}</Text>
          <Text style={{ color: palette.text, fontSize: 40, fontWeight: '900' }}>
            {formatFiat(request.fiatAmount, request.fiatCurrency)}
          </Text>
          <Text style={{ color: palette.textMuted }}>
            ≈ {formatUsd(amountUsd)} · settles in USDC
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
          <InfoRow
            label="FX rate"
            value={`1 USD = ${(fiatRates.rates[request.fiatCurrency] ?? 1).toFixed(4)} ${request.fiatCurrency} (${fiatRates.source}, ${timeAgo(fiatRates.fetchedAt)})`}
          />
        </Card>

        {expired ? (
          <Text style={{ color: palette.danger, fontWeight: '700', textAlign: 'center' }}>
            This request has expired. Ask the merchant for a new QR code.
          </Text>
        ) : null}
        <Button
          title="Continue — choose token"
          disabled={expired}
          onPress={() => navigation.navigate('UniversalPay', { request })}
        />
        <Button title="Cancel" variant="ghost" onPress={() => navigation.goBack()} />
      </ScrollView>
    </View>
  );
}
