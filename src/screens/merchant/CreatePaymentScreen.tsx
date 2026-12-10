import React, { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import {
  AmountInput,
  Button,
  Card,
  ErrorBanner,
  InfoRow,
  ScreenHeader,
} from '../../components/ui';
import { FIAT_CURRENCIES } from '../../data/tokens';
import { fiatToUsd } from '../../services/fiat';
import { createPaymentRequest } from '../../services/payments';
import { useApp } from '../../store/AppStore';
import { SPACING } from '../../theme';
import { formatFiat, formatUsd, timeAgo } from '../../utils/format';
import { ChipRow, FieldLabel, useMerchantContext } from './shared';

const EXPIRY_OPTIONS = ['5', '15', '30', '60'];

export default function CreatePaymentScreen({ navigation }: any) {
  const { palette, settings, fiatRates, fiatError, adminConfig, refreshPrices, saveRequest, addAudit } =
    useApp();
  const { profile } = useMerchantContext();
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(profile?.defaultCurrency ?? settings.defaultCurrency);
  const [description, setDescription] = useState('');
  const [expiry, setExpiry] = useState('15');
  const [error, setError] = useState<string | null>(null);

  const amountNum = Number(amount);
  // Live FX only: null until real rates load (or if the currency has no rate).
  const amountUsd = useMemo<number | null>(() => {
    if (!fiatRates || !Number.isFinite(amountNum) || amountNum <= 0) return null;
    try {
      return fiatToUsd(amountNum, currency, fiatRates);
    } catch {
      return null;
    }
  }, [amountNum, currency, fiatRates]);
  const fxRate = fiatRates
    ? currency === 'USD'
      ? 1
      : (fiatRates.rates[currency] ?? null)
    : null;
  const feeUsd = amountUsd !== null ? (amountUsd * adminConfig.platformFeePct) / 100 : null;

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
      />
      <ScrollView
        contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}
      >
        {!fiatRates ? (
          <ErrorBanner
            message={fiatError ?? 'Live exchange rates not loaded yet — the USDC preview needs them.'}
            onRetry={() => void refreshPrices(true)}
          />
        ) : null}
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
            value={
              Number.isFinite(amountNum) && amountNum > 0
                ? formatFiat(amountNum, currency)
                : '—'
            }
          />
          <InfoRow
            label="You receive (USDC)"
            value={amountUsd !== null ? formatUsd(amountUsd) : '—'}
            bold
          />
          <InfoRow
            label={`Platform fee (${adminConfig.platformFeePct}%, paid by customer)`}
            value={feeUsd !== null ? formatUsd(feeUsd) : '—'}
          />
          {fiatRates && fxRate !== null ? (
            <InfoRow
              label="FX rate"
              value={`1 USD = ${fxRate.toFixed(4)} ${currency} (live, ${timeAgo(fiatRates.fetchedAt)})`}
            />
          ) : (
            <InfoRow label="FX rate" value="Waiting for live rates…" />
          )}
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
