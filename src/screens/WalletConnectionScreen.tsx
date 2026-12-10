import React, { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { Button, Card, InfoRow, ScreenHeader } from '../components/ui';
import { isMobileWalletSupported } from '../services/wallet';
import { useApp } from '../store/AppStore';
import { SPACING } from '../theme';
import { shortAddress } from '../utils/format';

export default function WalletConnectionScreen({ navigation, route }: any) {
  const { palette, wallet, connectWallet, disconnectWallet } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const afterConnect: string | undefined = route?.params?.afterConnect;
  const supported = isMobileWalletSupported();

  const done = () => {
    if (afterConnect === 'Main') navigation.replace('Main');
    else navigation.goBack();
  };

  const connect = async (name: string) => {
    setBusy(name);
    try {
      await connectWallet();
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

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader
        title="Wallet"
        subtitle="Connect a Solana wallet"
        onBack={afterConnect === 'Main' ? () => navigation.replace('Main') : () => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md }}>
        {wallet.connected && wallet.address ? (
          <Card style={{ gap: 6 }}>
            <Text style={{ color: palette.success, fontWeight: '800' }}>● Connected</Text>
            <InfoRow label="Wallet" value={wallet.label ?? 'Wallet'} />
            <InfoRow label="Address" value={shortAddress(wallet.address, 8)} />
            <InfoRow label="Type" value="Mobile Wallet Adapter" />
            <Button
              title="View balances"
              variant="secondary"
              onPress={() => navigation.navigate('WalletBalance')}
            />
            <Button title="Disconnect" variant="danger" onPress={disconnectWallet} />
          </Card>
        ) : null}

        {!supported ? (
          <Card style={{ gap: 12 }}>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
              Android app required to connect a wallet
            </Text>
            <Text style={{ color: palette.textMuted, lineHeight: 21 }}>
              Wallet connection needs the Android app — install the APK to connect
              Phantom/Solflare. Live market prices still work here.
            </Text>
            <Button title="Continue to app" onPress={() => navigation.replace('Main')} />
          </Card>
        ) : !wallet.connected ? (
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
              onPress={() => void connect('Phantom')}
            />
            <Button
              title="Connect Solflare"
              variant="secondary"
              loading={busy === 'Solflare'}
              onPress={() => void connect('Solflare')}
            />
          </Card>
        ) : null}

        {!wallet.connected && supported ? (
          <Card style={{ gap: 12 }}>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
              Explore first
            </Text>
            <Text style={{ color: palette.textMuted }}>
              Browse live market prices now. Balances and payments need a
              connected wallet.
            </Text>
            <Button title="Continue without wallet" variant="secondary" onPress={done} />
          </Card>
        ) : null}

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
