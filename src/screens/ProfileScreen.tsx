import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Card, InfoRow, ScreenHeader } from '../components/ui';
import { useApp } from '../store/AppStore';
import { RADIUS, SPACING } from '../theme';
import { shortAddress } from '../utils/format';

function MenuRow({
  label,
  hint,
  onPress,
}: {
  label: string;
  hint?: string;
  onPress: () => void;
}) {
  const { palette } = useApp();
  return (
    <Pressable
      onPress={onPress}
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 14,
        borderBottomWidth: 1,
        borderBottomColor: palette.border,
      }}
    >
      <View>
        <Text style={{ color: palette.text, fontWeight: '700', fontSize: 16 }}>{label}</Text>
        {hint ? <Text style={{ color: palette.textMuted, fontSize: 13 }}>{hint}</Text> : null}
      </View>
      <Text style={{ color: palette.textMuted, fontSize: 18 }}>›</Text>
    </Pressable>
  );
}

export default function ProfileScreen({ navigation }: any) {
  const { palette, settings, wallet, merchant, disconnectWallet } = useApp();
  const connected = wallet.connected && wallet.address;

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader title="Profile" />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: palette.primary,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: palette.onPrimary, fontWeight: '900', fontSize: 24 }}>S</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 20 }}>
              {connected ? (wallet.label ?? 'Connected wallet') : 'No wallet connected'}
            </Text>
            <Text style={{ color: palette.textMuted }}>
              {connected
                ? shortAddress(wallet.address as string, 8)
                : 'Connect Phantom or Solflare to pay and see balances.'}
            </Text>
            <Text style={{ color: connected ? palette.success : palette.textMuted, fontSize: 13, fontWeight: '700' }}>
              {connected ? '● Connected · Solana mainnet' : 'Live prices available without a wallet'}
            </Text>
          </View>
        </Card>

        {!connected ? (
          <Button
            title="Connect wallet"
            onPress={() => navigation.navigate('WalletConnection')}
          />
        ) : null}

        <Card>
          <InfoRow label="Network" value="Solana mainnet" />
          <InfoRow label="Default currency" value={settings.defaultCurrency} />
          <InfoRow label="Theme" value={settings.theme} />
          <InfoRow label="Desktop mode" value={settings.desktopMode} />
          <InfoRow label="Notifications" value={settings.notificationsEnabled ? 'On' : 'Off'} />
        </Card>

        <Card>
          <MenuRow
            label="Wallet connection"
            hint="Phantom and Solflare via Mobile Wallet Adapter"
            onPress={() => navigation.navigate('WalletConnection')}
          />
          <MenuRow
            label="Wallet balance"
            hint="Real token balances and live prices"
            onPress={() => navigation.navigate('WalletBalance')}
          />
          <MenuRow
            label="Receive money"
            hint="Your QR and payment links"
            onPress={() => navigation.navigate('ReceiveMoney')}
          />
          <MenuRow
            label={merchant ? 'Merchant Dashboard' : 'Become a Merchant'}
            hint={
              merchant
                ? `${merchant.businessName} · revenue, QR payments, analytics`
                : 'Accept any token, settle in USDC'
            }
            onPress={() =>
              navigation.navigate(merchant ? 'MerchantDashboard' : 'MerchantRegistration')
            }
          />
          <MenuRow
            label="Admin"
            hint="Platform stats, tokens, fees, audit log"
            onPress={() => navigation.navigate('AdminDashboard')}
          />
          <MenuRow
            label="Security & settings"
            hint="Theme, currency, notifications"
            onPress={() => navigation.navigate('SecuritySettings')}
          />
        </Card>

        <Card style={{ borderRadius: RADIUS.card }}>
          <Text style={{ color: palette.text, fontWeight: '800' }}>SHARES PAY</Text>
          <Text style={{ color: palette.textMuted, marginTop: 4 }}>
            Tap. Pay. Done. Any Token. Anywhere. Prices by CoinGecko, swaps by
            Jupiter, settlement in USDC on Solana.
          </Text>
        </Card>

        {connected ? (
          <Button title="Disconnect wallet" variant="danger" onPress={disconnectWallet} />
        ) : null}
      </ScrollView>
    </View>
  );
}
