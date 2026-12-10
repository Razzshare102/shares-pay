import React, { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { AmountInput, Button, Card, DemoBadge, InfoRow, ScreenHeader } from '../../components/ui';
import { FIAT_CURRENCIES } from '../../data/tokens';
import { fiatToUsd } from '../../services/fiat';
import { getPlatformFeePct, createPaymentRequest, platformFeeUsd } from '../../services/payments';
import { useApp } from '../../store/AppStore';
import { SPACING } from '../../theme';
import { formatFiat, formatUsd, timeAgo } from '../../utils/format';
import { ChipRow, FieldLabel, SampleBanner, useMerchantContext } from './shared';

const EXPIRY_OPTIONS = ['5', '15', '30', '60'];

export default function CreatePaymentScreen({ navigation }: any) {
  const { palette, settings, fiatRates, saveRequest, addAudit } = useApp();
  const { profile, isSample } = useMerchantContext();
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(profile?.defaultCurrency ?? settings.defaultCurrency);
  const [description, setDescription] = useState('');
  const [expiry, setExpiry] = useState('15');
  const [error, setError] = useState<string | null>(null);

  const amountNum = Number(amount);
  const amountUsd = useMemo(
    () =>
      Number.isFinite(amountNum) && amountNum > 0
        ? fiatToUsd(amountNum, currency, fiatRates)
        : 0,
    [amountNum, currency, fiatRates],
  );

  if (!profile) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.background }}>
        <ScreenHeader title="Create payment" onBack={() => navigation.goBack()} />
        <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md }}>
          <Card style={{ gap: 10 }}>
            <Text style={{ color: palette.textMuted }}>
              Register as a merchant first to create payment requests.
            </Text>
            <Button
              title="Become a merchant"
              onPress={() => navigation.navigate('MerchantRegistration')}
            />
          </Card>
        </ScrollView>
      </View>
    );
  }

  const submit = () => {
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setError('Enter a valid amount greater than zero.');
      return;
    }
    const request = createPaymentRequest({
      merchantName: profile.businessName,
      merchantWallet: profile.settlementWallet,
      fiatAmount: amountNum,
      fiatCurrency: currency,
      description: description.trim() || 'Payment request',
      expiryMinutes: Number(expiry),
      demo: settings.mode === 'demo',
    });
    saveRequest(request);
    addAudit(
      'payment_request.created',
      `${formatFiat(amountNum, currency)} · ref ${request.reference}`,
    );
    navigation.replace('MerchantQR', { request });
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader
        title="Create payment"
        subtitle={profile.businessName}
        onBack={() => navigation.goBack()}
        right={settings.mode === 'demo' ? <DemoBadge /> : undefined}
      />
      <ScrollView
        contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}
      >
        {isSample ? <SampleBanner /> : null}
        <Card style={{ gap: 12 }}>
          <AmountInput
            label={`Product price (${currency})`}
            placeholder="0.00"
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
          />
          <FieldLabel label="Fiat currency" />
          <ChipRow options={FIAT_CURRENCIES} value={currency} onChange={setCurrency} />
          <AmountInput
            label="Description"
            placeholder="e.g. Cappuccino"
            value={description}
            onChangeText={setDescription}
          />
          <FieldLabel label="Expires in (minutes)" />
          <ChipRow options={EXPIRY_OPTIONS} value={expiry} onChange={setExpiry} />
          {error ? (
            <Text style={{ color: palette.danger, fontWeight: '700' }}>{error}</Text>
          ) : null}
        </Card>

        <Card>
          <InfoRow
            label="Customer sees"
            value={amountUsd > 0 ? formatFiat(amountNum, currency) : '—'}
          />
          <InfoRow label="You receive (USDC)" value={amountUsd > 0 ? formatUsd(amountUsd) : '—'} bold />
          <InfoRow
            label={`Platform fee (${getPlatformFeePct()}%, paid by customer)`}
            value={amountUsd > 0 ? formatUsd(platformFeeUsd(amountUsd)) : '—'}
          />
          <InfoRow
            label="FX rate"
            value={`1 USD = ${(fiatRates.rates[currency] ?? 1).toFixed(4)} ${currency} (${fiatRates.source}, ${timeAgo(fiatRates.fetchedAt)})`}
          />
          <Text style={{ color: palette.textMuted, fontSize: 13, marginTop: 6 }}>
            The customer can pay with SOL, USDC, USDT, JUP, RAY or BONK. The
            swap settles the full USDC amount above to your settlement wallet.
          </Text>
        </Card>

        <Button title="Generate payment QR" onPress={submit} />
      </ScrollView>
    </View>
  );
}
