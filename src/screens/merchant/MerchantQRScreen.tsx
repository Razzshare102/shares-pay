import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, Share, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Button, Card, ErrorBanner, InfoRow, ScreenHeader } from '../../components/ui';
import { fiatToUsd } from '../../services/fiat';
import { encodePaymentPayload } from '../../services/payments';
import { useApp } from '../../store/AppStore';
import { RADIUS, SPACING } from '../../theme';
import { formatFiat, formatUsd, shortAddress } from '../../utils/format';
import type { PaymentRequest } from '../../types';
import { copyText } from './shared';

export default function MerchantQRScreen({ navigation, route }: any) {
  const { palette, fiatRates, fiatError, refreshPrices, requests, paidRefs } = useApp();
  const paramRequest = route.params?.request as PaymentRequest | undefined;
  const reference = (route.params?.reference as string | undefined) ?? paramRequest?.reference;
  const request =
    paramRequest ?? requests.find((r) => r.reference === reference) ?? null;

  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!request) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.background }}>
        <ScreenHeader title="Payment QR" onBack={() => navigation.goBack()} />
        <ScrollView contentContainerStyle={{ padding: SPACING.md }}>
          <Card>
            <Text style={{ color: palette.textMuted }}>
              Payment request not found on this device.
            </Text>
          </Card>
        </ScrollView>
      </View>
    );
  }

  const payload = encodePaymentPayload(request);
  // Live FX only: null until real rates load (or if the currency has no rate).
  let amountUsd: number | null = null;
  if (fiatRates) {
    try {
      amountUsd = fiatToUsd(request.fiatAmount, request.fiatCurrency, fiatRates);
    } catch {
      amountUsd = null;
    }
  }
  const msLeft = request.expiresAt - now;
  const expired = msLeft <= 0;
  const paid = paidRefs.includes(request.reference);
  const countdown = expired
    ? 'Expired'
    : `${Math.floor(msLeft / 60000)}:${String(Math.floor((msLeft % 60000) / 1000)).padStart(2, '0')}`;

  const sharePayload = async () => {
    try {
      await Share.share({
        message: `Pay ${formatFiat(request.fiatAmount, request.fiatCurrency)} to ${request.merchantName} with SHARES PAY: ${payload}`,
      });
    } catch {
      Alert.alert('Share failed', 'Could not open the share sheet.');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader
        title="Merchant QR"
        subtitle={request.merchantName}
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}
      >
        {!fiatRates ? (
          <ErrorBanner
            message={fiatError ?? 'Live exchange rates not loaded yet — the USDC settlement amount needs them.'}
            onRetry={() => void refreshPrices(true)}
          />
        ) : null}
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}>
          <Text style={{ color: palette.text, fontSize: 34, fontWeight: '900' }}>
            {formatFiat(request.fiatAmount, request.fiatCurrency)}
          </Text>
          <Text style={{ color: palette.textMuted }}>
            {amountUsd !== null
              ? `≈ ${formatUsd(amountUsd)} USDC settlement · ${request.description}`
              : `USDC settlement at the live FX rate · ${request.description}`}
          </Text>
          <View
            style={{
              backgroundColor: '#fff',
              padding: 16,
              borderRadius: RADIUS.card,
              opacity: expired || paid ? 0.35 : 1,
            }}
          >
            <QRCode value={payload} size={240} ecl="M" />
          </View>
          <Text
            style={{
              color: paid ? palette.success : expired ? palette.danger : palette.text,
              fontWeight: '800',
              fontSize: 16,
            }}
          >
            {paid
              ? 'Paid ✓'
              : expired
                ? 'This request has expired'
                : `Waiting for payment… expires in ${countdown}`}
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 12, textAlign: 'center' }}>
            Customer scans with SHARES PAY and pays with any supported token.
            Settlement is verified on-chain before this request shows as paid.
          </Text>
        </Card>

        <Card>
          <InfoRow label="Reference" value={request.reference} />
          <InfoRow label="Settlement wallet" value={shortAddress(request.merchantWallet, 8)} />
          <InfoRow
            label="Status"
            value={paid ? 'Paid' : expired ? 'Expired' : 'Waiting for payment'}
          />
        </Card>

        <Button title="Share payment link" onPress={() => void sharePayload()} />
        <Button
          title="Copy payment payload"
          variant="secondary"
          onPress={() => void copyText(payload, 'Payload copied')}
        />
        {!paid && !expired ? (
          <Button
            title="Customer checkout (pay this QR)"
            variant="secondary"
            onPress={() => navigation.navigate('QRPayment', { request })}
          />
        ) : null}
        {expired && !paid ? (
          <Button
            title="Create a new request"
            onPress={() => navigation.replace('MerchantCreatePayment')}
          />
        ) : null}
        <Text style={{ color: palette.textMuted, fontSize: 12 }} selectable>
          {payload}
        </Text>
      </ScrollView>
    </View>
  );
}
