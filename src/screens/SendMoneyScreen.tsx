import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { AmountInput, Button, Card, DemoBadge, InfoRow, ScreenHeader, TokenRow } from '../components/ui';
import { SUPPORTED_TOKENS, tokenBySymbol } from '../data/tokens';
import { useApp } from '../store/AppStore';
import { SPACING } from '../theme';
import { formatTokenAmount, formatUsd, isValidSolanaAddress } from '../utils/format';

export default function SendMoneyScreen({ navigation, route }: any) {
  const { palette, settings, balances, prices, executeSend } = useApp();
  const [toAddress, setToAddress] = useState<string>(route?.params?.toAddress ?? '');
  const [tokenSymbol, setTokenSymbol] = useState<string>(route?.params?.tokenSymbol ?? 'SOL');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const isDemo = settings.mode === 'demo';
  const token = tokenBySymbol(tokenSymbol);
  const amountNum = Number(amount);
  const price = prices[tokenSymbol]?.priceUsd ?? token.samplePriceUsd;
  const available = balances[tokenSymbol] ?? 0;

  React.useEffect(() => {
    if (route?.params?.tokenSymbol) setTokenSymbol(route.params.tokenSymbol);
  }, [route?.params?.tokenSymbol]);

  const reviewAndSend = () => {
    if (!isValidSolanaAddress(toAddress)) {
      Alert.alert('Invalid address', 'Enter a valid Solana wallet address.');
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      Alert.alert('Invalid amount', 'Enter an amount greater than zero.');
      return;
    }
    if (amountNum > available) {
      Alert.alert('Insufficient balance', `You have ${formatTokenAmount(available, tokenSymbol)}.`);
      return;
    }
    Alert.alert(
      isDemo ? 'Confirm demo transfer' : 'Confirm transfer',
      `Send ${formatTokenAmount(amountNum, tokenSymbol)} (≈ ${formatUsd(amountNum * price)}) to ${toAddress}?` +
        (isDemo ? '\n\nDemo mode: simulated, no real funds move.' : '\n\nYour wallet will ask you to authorize.'),
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send',
          onPress: () => {
            void (async () => {
              setBusy(true);
              try {
                const tx = await executeSend({ toAddress: toAddress.trim(), tokenSymbol, amount: amountNum });
                navigation.replace('PaymentSuccess', { txId: tx.id });
              } catch (e) {
                Alert.alert('Transfer failed', e instanceof Error ? e.message : 'Transfer failed.');
              } finally {
                setBusy(false);
              }
            })();
          },
        },
      ],
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader title="Send money" subtitle="Peer-to-peer transfer" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}>
        {isDemo ? <DemoBadge /> : null}
        <Card style={{ gap: 12 }}>
          <AmountInput
            label="Recipient wallet address"
            placeholder="Solana address"
            autoCapitalize="none"
            value={toAddress}
            onChangeText={setToAddress}
          />
          <Pressable onPress={() => navigation.navigate('QRScanner')}>
            <Text style={{ color: palette.primary, fontWeight: '700' }}>▣ Scan recipient QR instead</Text>
          </Pressable>
        </Card>

        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>Token</Text>
            <Pressable
              onPress={() =>
                navigation.navigate('TokenSelection', { selected: tokenSymbol, returnTo: 'SendMoney' })
              }
            >
              <Text style={{ color: palette.primary, fontWeight: '800' }}>Change ›</Text>
            </Pressable>
          </View>
          <TokenRow token={token} amount={available} priceUsd={price} />
        </Card>

        <Card style={{ gap: 12 }}>
          <AmountInput
            label={`Amount (${tokenSymbol})`}
            placeholder="0.00"
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
          />
          <InfoRow
            label="Value"
            value={Number.isFinite(amountNum) ? formatUsd(amountNum * price) : '—'}
          />
          <InfoRow label="Network fee (est.)" value="≈ $0.002" />
          <InfoRow label="Available" value={formatTokenAmount(available, tokenSymbol)} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[0.25, 0.5, 1].map((f) => (
              <Pressable
                key={f}
                onPress={() => setAmount(String(+(available * f).toFixed(6)))}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 999,
                  backgroundColor: palette.surfaceAlt,
                }}
              >
                <Text style={{ color: palette.text, fontWeight: '700' }}>
                  {f === 1 ? 'Max' : `${f * 100}%`}
                </Text>
              </Pressable>
            ))}
          </View>
        </Card>

        <Button title={isDemo ? 'Review demo transfer' : 'Review transfer'} loading={busy} onPress={reviewAndSend} />
        <Text style={{ color: palette.textMuted, fontSize: 13 }}>
          Supported: {SUPPORTED_TOKENS.map((t) => t.symbol).join(', ')}. Double-check
          the address — blockchain transfers cannot be reversed.
        </Text>
      </ScrollView>
    </View>
  );
}
