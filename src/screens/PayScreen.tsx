import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { AmountInput, Button, Card, ErrorBanner, ScreenHeader } from '../components/ui';
import { decodePaymentPayload } from '../services/payments';
import { useApp } from '../store/AppStore';
import { RADIUS, SPACING } from '../theme';

export default function PayScreen({ navigation }: any) {
  const { palette, wallet, fiatRates, fiatError, refreshPrices, saveRequest } = useApp();
  const [paste, setPaste] = useState('');

  const openRequest = (raw: string) => {
    const req = decodePaymentPayload(raw);
    if (!req) {
      Alert.alert('Invalid payment code', 'That does not look like a SHARES PAY payment request.');
      return;
    }
    saveRequest(req);
    navigation.navigate('QRPayment', { request: req });
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader title="Pay" subtitle="Any Token. Anywhere." />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}>
        {!wallet.connected ? (
          <Card style={{ gap: 8 }}>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
              Connect your wallet to pay
            </Text>
            <Text style={{ color: palette.textMuted }}>
              Payments are signed in Phantom or Solflare and settled in USDC on
              Solana. You can still open a payment request to review it first.
            </Text>
            <Button
              title="Connect wallet"
              onPress={() => navigation.navigate('WalletConnection')}
            />
          </Card>
        ) : null}

        {!fiatRates ? (
          <ErrorBanner
            message={fiatError ?? 'Live exchange rates are still loading…'}
            onRetry={() => void refreshPrices(true)}
          />
        ) : null}

        <View style={{ flexDirection: 'row', gap: SPACING.md }}>
          <Pressable
            onPress={() => navigation.navigate('QRScanner')}
            style={{
              flex: 1,
              backgroundColor: palette.primary,
              borderRadius: RADIUS.card,
              padding: SPACING.lg,
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Text style={{ color: palette.onPrimary, fontSize: 40, fontWeight: '900' }}>▣</Text>
            <Text style={{ color: palette.onPrimary, fontWeight: '800', fontSize: 16 }}>Scan QR</Text>
            <Text style={{ color: palette.onPrimary, opacity: 0.75, fontSize: 12, textAlign: 'center' }}>
              Merchant payment code
            </Text>
          </Pressable>
          <Pressable
            onPress={() => navigation.navigate('NFCPayment')}
            style={{
              flex: 1,
              backgroundColor: palette.purple,
              borderRadius: RADIUS.card,
              padding: SPACING.lg,
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Text style={{ color: '#fff', fontSize: 40, fontWeight: '900' }}>)))</Text>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>Tap NFC</Text>
            <Text style={{ color: '#E6E0FF', fontSize: 12, textAlign: 'center' }}>
              Tap-to-pay handoff
            </Text>
          </Pressable>
        </View>

        <Card style={{ gap: 10 }}>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
            Paste a payment link
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 13 }}>
            Open a real merchant payment request, review the amount and fees,
            then pay with any supported token — the merchant receives USDC.
          </Text>
          <AmountInput
            placeholder="sharespay://pay?ref=…"
            autoCapitalize="none"
            value={paste}
            onChangeText={setPaste}
          />
          <Button title="Open payment request" variant="secondary" onPress={() => openRequest(paste)} />
        </Card>

        <Button title="Send money to a wallet" variant="secondary" onPress={() => navigation.navigate('SendMoney')} />
        <Button title="Receive money" variant="ghost" onPress={() => navigation.navigate('ReceiveMoney')} />
      </ScrollView>
    </View>
  );
}
