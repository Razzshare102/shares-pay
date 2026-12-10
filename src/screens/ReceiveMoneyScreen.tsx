import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { AmountInput, Button, Card, ScreenHeader } from '../components/ui';
import { FIAT_CURRENCIES } from '../data/tokens';
import { createPaymentRequest, encodePaymentPayload } from '../services/payments';
import { useApp } from '../store/AppStore';
import { RADIUS, SPACING } from '../theme';

export default function ReceiveMoneyScreen({ navigation }: any) {
  const { palette, settings, wallet, merchant, saveRequest } = useApp();
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<string>(settings.defaultCurrency);
  const [description, setDescription] = useState('');
  const address = wallet.connected ? wallet.address : null;
  const receiverName = merchant?.businessName ?? 'SHARES PAY user';

  const requestPayload = useMemo(() => {
    if (!address) return null;
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) return null;
    const req = createPaymentRequest({
      merchantName: receiverName,
      merchantWallet: address,
      fiatAmount: amt,
      fiatCurrency: currency,
      description: description || 'Payment request',
    });
    return { req, payload: encodePaymentPayload(req) };
    // Regenerate only when the meaningful fields change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amount, currency, description, address, receiverName]);

  const shareLink = async (text: string) => {
    try {
      await Share.share({ message: text });
    } catch {
      Alert.alert('Share failed', 'Could not open the share sheet.');
    }
  };

  if (!address) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.background }}>
        <ScreenHeader title="Receive money" onBack={() => navigation.goBack()} />
        <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md }}>
          <Card style={{ gap: 10, paddingVertical: 24 }}>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 18 }}>
              Connect your wallet to receive
            </Text>
            <Text style={{ color: palette.textMuted, lineHeight: 21 }}>
              Your receive QR and payment links use your real Solana wallet
              address, so connect Phantom or Solflare through the Android app
              first. Nothing is shown until a wallet is connected.
            </Text>
            <Button
              title="Connect wallet"
              onPress={() => navigation.navigate('WalletConnection')}
            />
          </Card>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader title="Receive money" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}>
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
            {requestPayload ? 'Payment request QR' : 'Your wallet QR'}
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 13 }}>
            {wallet.label ?? 'Wallet'} · Solana mainnet
          </Text>
          <View style={{ backgroundColor: '#fff', padding: 16, borderRadius: RADIUS.card }}>
            <QRCode value={requestPayload?.payload ?? address} size={230} ecl="M" />
          </View>
          <Text style={{ color: palette.textMuted, fontSize: 12, textAlign: 'center' }} selectable>
            {address}
          </Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button
              title="Share address"
              variant="secondary"
              onPress={() => void shareLink(address)}
            />
            {requestPayload ? (
              <Button
                title="Share payment link"
                onPress={() => {
                  saveRequest(requestPayload.req);
                  void shareLink(requestPayload.payload);
                }}
              />
            ) : null}
          </View>
        </Card>

        <Card style={{ gap: 12 }}>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
            Request a specific amount
          </Text>
          <AmountInput
            label={`Amount (${currency})`}
            placeholder="0.00"
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {FIAT_CURRENCIES.map((c) => (
              <Pressable
                key={c}
                onPress={() => setCurrency(c)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: RADIUS.chip,
                  backgroundColor: currency === c ? palette.primary : palette.surfaceAlt,
                }}
              >
                <Text style={{ color: currency === c ? palette.onPrimary : palette.text, fontWeight: '700', fontSize: 13 }}>
                  {c}
                </Text>
              </Pressable>
            ))}
          </View>
          <AmountInput
            label="Description (optional)"
            placeholder="What is this for?"
            value={description}
            onChangeText={setDescription}
          />
          <Text style={{ color: palette.textMuted, fontSize: 13 }}>
            The payer can pay with any supported token; you receive USDC.
            Requests expire after 15 minutes.
          </Text>
        </Card>
      </ScrollView>
    </View>
  );
}
