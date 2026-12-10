import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { AmountInput, Button, Card, DemoBadge, ScreenHeader } from '../components/ui';
import { DEMO_MERCHANTS, FIAT_CURRENCIES } from '../data/tokens';
import { createPaymentRequest, decodePaymentPayload } from '../services/payments';
import { useApp } from '../store/AppStore';
import { RADIUS, SPACING } from '../theme';
import { formatFiat } from '../utils/format';

export default function PayScreen({ navigation }: any) {
  const { palette, settings, saveRequest } = useApp();
  const [paste, setPaste] = useState('');
  const [demoAmount, setDemoAmount] = useState('250');
  const [demoCurrency, setDemoCurrency] = useState<string>(settings.defaultCurrency);

  const openRequest = (raw: string) => {
    const req = decodePaymentPayload(raw);
    if (!req) {
      Alert.alert('Invalid payment code', 'That does not look like a SHARES PAY payment request.');
      return;
    }
    saveRequest(req);
    navigation.navigate('QRPayment', { request: req });
  };

  const demoCheckout = (merchantIndex: number) => {
    const merchant = DEMO_MERCHANTS[merchantIndex];
    const amount = Number(demoAmount);
    if (!merchant || !Number.isFinite(amount) || amount <= 0) {
      Alert.alert('Enter an amount', 'Type a valid amount for the demo checkout.');
      return;
    }
    const req = createPaymentRequest({
      merchantName: merchant.name,
      merchantWallet: merchant.wallet,
      fiatAmount: amount,
      fiatCurrency: demoCurrency,
      description: `Demo purchase at ${merchant.name}`,
      demo: true,
    });
    saveRequest(req);
    navigation.navigate('QRPayment', { request: req });
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader title="Pay" subtitle="Any Token. Anywhere." />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}>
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
            <Text style={{ color: '#fff', fontSize: 40, fontWeight: '900' }}>▣</Text>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>Scan QR</Text>
            <Text style={{ color: '#DCE6FF', fontSize: 12, textAlign: 'center' }}>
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
          <AmountInput
            placeholder="sharespay://pay?ref=…"
            autoCapitalize="none"
            value={paste}
            onChangeText={setPaste}
          />
          <Button title="Open payment request" variant="secondary" onPress={() => openRequest(paste)} />
        </Card>

        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
              Demo checkout
            </Text>
            <DemoBadge small />
          </View>
          <Text style={{ color: palette.textMuted }}>
            Try the full payment flow with sample merchants and simulated settlement.
          </Text>
          <AmountInput
            label={`Amount (${demoCurrency})`}
            keyboardType="decimal-pad"
            value={demoAmount}
            onChangeText={setDemoAmount}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {FIAT_CURRENCIES.map((c) => (
              <Pressable
                key={c}
                onPress={() => setDemoCurrency(c)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: RADIUS.chip,
                  backgroundColor: demoCurrency === c ? palette.primary : palette.surfaceAlt,
                }}
              >
                <Text
                  style={{
                    color: demoCurrency === c ? '#fff' : palette.text,
                    fontWeight: '700',
                    fontSize: 13,
                  }}
                >
                  {c}
                </Text>
              </Pressable>
            ))}
          </View>
          {DEMO_MERCHANTS.map((m, i) => (
            <Pressable
              key={m.name}
              onPress={() => demoCheckout(i)}
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingVertical: 10,
                borderTopWidth: 1,
                borderTopColor: palette.border,
              }}
            >
              <View>
                <Text style={{ color: palette.text, fontWeight: '700' }}>{m.name}</Text>
                <Text style={{ color: palette.textMuted, fontSize: 12 }}>{m.category} · demo merchant</Text>
              </View>
              <Text style={{ color: palette.primary, fontWeight: '800' }}>
                Pay {formatFiat(Number(demoAmount) || 0, demoCurrency)} ›
              </Text>
            </Pressable>
          ))}
        </Card>

        <Button title="Send money to a wallet" variant="secondary" onPress={() => navigation.navigate('SendMoney')} />
        <Button title="Receive money" variant="ghost" onPress={() => navigation.navigate('ReceiveMoney')} />
      </ScrollView>
    </View>
  );
}
