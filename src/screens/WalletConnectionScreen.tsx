import React, { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { Button, Card, DemoBadge, InfoRow, ScreenHeader } from '../components/ui';
import { isMobileWalletSupported } from '../services/wallet';
import { useApp } from '../store/AppStore';
import { SPACING } from '../theme';
import { shortAddress } from '../utils/format';

export default function WalletConnectionScreen({ navigation, route }: any) {
  const { palette, wallet, connectDemoWallet, connectLiveWallet, disconnectWallet, setMode, signIn, user } =
    useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const afterConnect: string | undefined = route?.params?.afterConnect;

  const done = () => {
    if (afterConnect === 'Main') navigation.replace('Main');
    else navigation.goBack();
  };

  const connectLive = async (name: string) => {
    setBusy(name);
    try {
      await connectLiveWallet();
      setMode('live');
      if (!user) await signIn({ name: 'Wallet User', email: null, authMethod: 'wallet' });
      done();
    } catch (e) {
      Alert.alert(
        'Wallet connection failed',
        e instanceof Error ? e.message : 'Could not connect wallet.',
      );
    } finally {
      setBusy(null);
    }
  };

  const connectDemo = async () => {
    connectDemoWallet();
    setMode('demo');
    if (!user) await signIn({ name: 'Demo User', email: null, authMethod: 'guest' });
    done();
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader title="Wallet" subtitle="Connect a Solana wallet" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md }}>
        {wallet.connected && wallet.address ? (
          <Card style={{ gap: 6 }}>
            <Text style={{ color: palette.success, fontWeight: '800' }}>● Connected</Text>
            <InfoRow label="Wallet" value={wallet.label ?? 'Wallet'} />
            <InfoRow label="Address" value={shortAddress(wallet.address, 8)} />
            <InfoRow label="Type" value={wallet.kind === 'demo' ? 'Demo wallet' : 'Mobile Wallet Adapter'} />
            <Button
              title="View balances"
              variant="secondary"
              onPress={() => navigation.navigate('WalletBalance')}
            />
            <Button title="Disconnect" variant="danger" onPress={disconnectWallet} />
          </Card>
        ) : null}

        <Card style={{ gap: 12 }}>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
            Mobile wallets (Android / Seeker)
          </Text>
          <Text style={{ color: palette.textMuted }}>
            Connect Phantom or Solflare through Mobile Wallet Adapter. Signing
            happens inside your wallet app — SHARES PAY never sees your keys.
          </Text>
          <Button
            title="Connect Phantom"
            loading={busy === 'Phantom'}
            onPress={() => void connectLive('Phantom')}
          />
          <Button
            title="Connect Solflare"
            variant="secondary"
            loading={busy === 'Solflare'}
            onPress={() => void connectLive('Solflare')}
          />
          {!isMobileWalletSupported() ? (
            <Text style={{ color: palette.warning, fontSize: 13 }}>
              Mobile Wallet Adapter needs an Android device. On web, use the
              demo wallet below.
            </Text>
          ) : null}
        </Card>

        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>Demo wallet</Text>
            <DemoBadge small />
          </View>
          <Text style={{ color: palette.textMuted }}>
            Sample balances and simulated payments, clearly labeled DEMO.
            Nothing touches the blockchain.
          </Text>
          <Button title="Use demo wallet" variant="secondary" onPress={() => void connectDemo()} />
        </Card>

        <Card>
          <Text style={{ color: palette.danger, fontWeight: '800' }}>Security</Text>
          <Text style={{ color: palette.textMuted, marginTop: 6 }}>
            Never share your seed phrase or private key with anyone — including
            SHARES PAY support. We will never ask for it.
          </Text>
        </Card>
      </ScrollView>
    </View>
  );
}
