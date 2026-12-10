import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import {
  AmountInput,
  Button,
  Card,
  ErrorBanner,
  InfoRow,
  PriceStatus,
  ScreenHeader,
  TokenRow,
} from '../components/ui';
import { SUPPORTED_TOKENS, tokenBySymbol } from '../data/tokens';
import { useApp } from '../store/AppStore';
import { SPACING } from '../theme';
import { formatTokenAmount, formatUsd, isValidSolanaAddress } from '../utils/format';

export default function SendMoneyScreen({ navigation, route }: any) {
  const { palette, wallet, balances, balancesError, prices, executeSend, refreshBalances } =
    useApp();
  const [toAddress, setToAddress] = useState<string>(route?.params?.toAddress ?? '');
  const [tokenSymbol, setTokenSymbol] = useState<string>(route?.params?.tokenSymbol ?? 'SOL');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const token = tokenBySymbol(tokenSymbol);
  const amountNum = Number(amount);
  const price = prices[tokenSymbol]?.priceUsd;
  const available = balances[tokenSymbol] ?? 0;

  React.useEffect(() => {
    if (route?.params?.tokenSymbol) setTokenSymbol(route.params.tokenSymbol);
  }, [route?.params?.tokenSymbol]);

  const reviewAndSend = () => {
    if (!wallet.connected) {
      Alert.alert('Connect your wallet', 'Connect Phantom or Solflare before sending.');
      return;
    }
    if (!isValidSolanaAddress(toAddress)) {
      Alert.alert('Invalid address', 'Enter a valid Solana wallet address.');
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      Alert.alert('Invalid amount', 'Enter an amount greater than zero.');
      return;
    }
    if (amountNum > available) {
      Alert.alert(
        'Insufficient balance',
        `You have ${formatTokenAmount(available, tokenSymbol)}.`,
      );
      return;
    }
    Alert.alert(
      'Confirm transfer',
      `Send ${formatTokenAmount(amountNum, tokenSymbol)}${
        price !== undefined ? ` (≈ ${formatUsd(amountNum * price)})` : ''
      } to ${toAddress}?\n\nYour wallet will ask you to authorize.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send',
          onPress: () => {
            void (async () => {
              setBusy(true);
              try {
                const tx = await executeSend({
                  toAddress: toAddress.trim(),
                  tokenSymbol,
                  amount: amountNum,
                });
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
        <PriceStatus />

        {!wallet.connected ? (
          <Card style={{ gap: 8 }}>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
              Connect your wallet to send
            </Text>
            <Text style={{ color: palette.textMuted }}>
              Sending uses your real on-chain balance and is signed in Phantom
              or Solflare through the Android app.
            </Text>
            <Button
              title="Connect wallet"
              onPress={() => navigation.navigate('WalletConnection')}
            />
          </Card>
        ) : null}

        {wallet.connected && balancesError ? (
          <ErrorBanner message={balancesError} onRetry={() => void refreshBalances()} />
        ) : null}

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
          <TokenRow
            token={token}
            amount={wallet.connected ? available : undefined}
            priceUsd={price}
            change24hPct={prices[tokenSymbol]?.change24hPct}
          />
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
            value={
              price !== undefined && Number.isFinite(amountNum)
                ? formatUsd(amountNum * price)
                : 'Live price loading…'
            }
          />
          <InfoRow label="Network fee (est.)" value="≈ $0.002" />
          <InfoRow
            label="Available"
            value={
              wallet.connected
                ? formatTokenAmount(available, tokenSymbol)
                : 'Connect wallet to see balance'
            }
          />
          {wallet.connected && Number.isFinite(amountNum) && amountNum > available ? (
            <Text style={{ color: palette.danger, fontWeight: '700' }}>
              Insufficient {tokenSymbol} balance.
            </Text>
          ) : null}
          {wallet.connected ? (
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
          ) : null}
        </Card>

        <Button
          title={wallet.connected ? 'Review transfer' : 'Connect wallet to send'}
          loading={busy}
          disabled={!wallet.connected}
          onPress={reviewAndSend}
        />
        <Text style={{ color: palette.textMuted, fontSize: 13 }}>
          Supported: {SUPPORTED_TOKENS.map((t) => t.symbol).join(', ')}. Double-check
          the address — blockchain transfers cannot be reversed.
        </Text>
      </ScrollView>
    </View>
  );
}
