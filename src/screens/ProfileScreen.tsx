import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Card, DemoBadge, InfoRow, ScreenHeader } from '../components/ui';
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
  const { palette, user, settings, wallet, merchant, signOut } = useApp();
  const initials = (user?.name ?? 'G')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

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
            <Text style={{ color: '#fff', fontWeight: '900', fontSize: 24 }}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Text style={{ color: palette.text, fontWeight: '900', fontSize: 20 }}>
                {user?.name ?? 'Guest'}
              </Text>
              {settings.mode === 'demo' ? <DemoBadge small /> : null}
            </View>
            <Text style={{ color: palette.textMuted }}>
              {user?.email ?? `Signed in via ${user?.authMethod ?? 'guest'}`}
            </Text>
            <Text style={{ color: palette.textMuted, fontSize: 13 }}>
              {wallet.connected && wallet.address
                ? `${wallet.label ?? 'Wallet'} · ${shortAddress(wallet.address, 6)}`
                : 'No wallet connected'}
            </Text>
          </View>
        </Card>

        <Card>
          <InfoRow label="Mode" value={settings.mode === 'demo' ? 'Demo (simulated)' : 'Live (Solana mainnet)'} />
          <InfoRow label="Default currency" value={settings.defaultCurrency} />
          <InfoRow label="Theme" value={settings.theme} />
          <InfoRow label="Notifications" value={settings.notificationsEnabled ? 'On' : 'Off'} />
        </Card>

        <Card>
          <MenuRow
            label="Wallet connection"
            hint="Phantom, Solflare, demo wallet"
            onPress={() => navigation.navigate('WalletConnection')}
          />
          <MenuRow
            label="Wallet balance"
            hint="Token balances and prices"
            onPress={() => navigation.navigate('WalletBalance')}
          />
          <MenuRow
            label="Receive money"
            hint="Your QR and payment links"
            onPress={() => navigation.navigate('ReceiveMoney')}
          />
          <MenuRow
            label={merchant ? 'Merchant dashboard' : 'Become a merchant'}
            hint={
              merchant
                ? `${merchant.businessName} · revenue, QR payments, analytics`
                : 'Accept any token, settle in USDC'
            }
            onPress={() =>
              navigation.navigate(merchant ? 'MerchantDashboard' : 'MerchantRegistration')
            }
          />
          {settings.mode === 'demo' && !merchant ? (
            <MenuRow
              label="Merchant dashboard (sample)"
              hint="Preview with simulated merchant data"
              onPress={() => navigation.navigate('MerchantDashboard')}
            />
          ) : null}
          <MenuRow
            label="Admin (demo)"
            hint="Platform stats, tokens, fees, audit log"
            onPress={() => navigation.navigate('AdminDashboard')}
          />
          <MenuRow
            label="Security & settings"
            hint="Mode, theme, currency, notifications"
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

        <Button
          title="Log out"
          variant="danger"
          onPress={() => {
            void signOut().then(() => navigation.replace('Login'));
          }}
        />
      </ScrollView>
    </View>
  );
}
