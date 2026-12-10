import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, Share, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Button, Card, DemoBadge, InfoRow, ScreenHeader } from '../../components/ui';
import { fiatToUsd } from '../../services/fiat';
import { notifyPayment } from '../../services/notifications';
import { encodePaymentPayload } from '../../services/payments';
import { useApp } from '../../store/AppStore';
import { RADIUS, SPACING } from '../../theme';
import { formatFiat, formatUsd, randomId, shortAddress } from '../../utils/format';
import type { PaymentRequest, TxRecord } from '../../types';
import { copyText } from './shared';

export default function MerchantQRScreen({ navigation, route }: any) {
  const {
    palette,
    settings,
    fiatRates,
    requests,
    paidRefs,
    recordTransaction,
    markRequestPaid,
    addAudit,
  } = useApp();
  const paramRequest = route.params?.request as PaymentRequest | undefined;
  const reference = (route.params?.reference as string | undefined) ?? paramRequest?.reference;
  const request =
    paramRequest ?? requests.find((r) => r.reference === reference) ?? null;

  const [now, setNow] = useState(Date.now());
  const [simulated, setSimulated] = useState(false);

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
  const amountUsd = fiatToUsd(request.fiatAmount, request.fiatCurrency, fiatRates);
  const msLeft = request.expiresAt - now;
  const expired = msLeft <= 0;
  const paid = paidRefs.includes(request.reference) || simulated;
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

  /** Demo-only: simulate a customer paying this request in USDC. */
  const simulatePaid = () => {
    const tx: TxRecord = {
      id: randomId('tx'),
      type: 'receive',
      counterparty: request.merchantName,
      fiatAmount: request.fiatAmount,
      fiatCurrency: request.fiatCurrency,
      tokenSymbol: 'USDC',
      tokenAmount: amountUsd,
      usdcSettled: amountUsd,
      networkFeeUsd: 0.002,
      platformFeeUsd: 0,
      signature: `demo_${randomId('sig')}`,
      status: 'Confirmed',
      demo: true,
      createdAt: Date.now(),
      description: request.description,
      reference: request.reference,
    };
    recordTransaction(tx);
    markRequestPaid(request.reference);
    addAudit('payment.simulated', `${formatUsd(amountUsd)} USDC · ref ${request.reference}`);
    void notifyPayment(
      'Payment received (DEMO)',
      `${request.merchantName} received ${amountUsd.toFixed(2)} USDC (simulated)`,
      settings.notificationsEnabled,
    );
    setSimulated(true);
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader
        title="Merchant QR"
        subtitle={request.merchantName}
        onBack={() => navigation.goBack()}
        right={request.demo || settings.mode === 'demo' ? <DemoBadge /> : undefined}
      />
      <ScrollView
        contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}
      >
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}>
          <Text style={{ color: palette.text, fontSize: 34, fontWeight: '900' }}>
            {formatFiat(request.fiatAmount, request.fiatCurrency)}
          </Text>
          <Text style={{ color: palette.textMuted }}>
            ≈ {formatUsd(amountUsd)} USDC settlement · {request.description}
          </Text>
          <View
            style={{
              backgroundColor: '#fff',
              padding: 16,
              borderRadius: RADIUS.card,
              opacity: expired || paid ? 0.35 : 1,
            }}
          >
            <QRCode value={payload} size={220} />
          </View>
          <Text
            style={{
              color: paid ? palette.success : expired ? palette.danger : palette.text,
              fontWeight: '800',
              fontSize: 16,
            }}
          >
            {paid
              ? 'Paid ✓ (DEMO simulation)'
              : expired
                ? 'This request has expired'
                : `Expires in ${countdown}`}
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 12, textAlign: 'center' }}>
            Customer scans with SHARES PAY and pays with any supported token.
          </Text>
        </Card>

        <Card>
          <InfoRow label="Reference" value={request.reference} />
          <InfoRow label="Settlement wallet" value={shortAddress(request.merchantWallet, 8)} />
          <InfoRow label="Status" value={paid ? 'Paid' : expired ? 'Expired' : 'Awaiting payment'} />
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
        {settings.mode === 'demo' && !paid && !expired ? (
          <Button title="Simulate payment received (DEMO)" variant="ghost" onPress={simulatePaid} />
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
