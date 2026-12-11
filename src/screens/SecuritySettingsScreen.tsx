import React from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Button, Card, InfoRow, ScreenHeader } from '../components/ui';
import { FIAT_CURRENCIES } from '../data/tokens';
import { useApp } from '../store/AppStore';
import { RADIUS, SPACING } from '../theme';
import { shortAddress } from '../utils/format';
import type { Settings } from '../services/storage';

function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { palette } = useApp();
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: palette.surfaceAlt,
        borderRadius: RADIUS.chip,
        padding: 4,
        gap: 4,
      }}
    >
      {options.map((o) => (
        <Pressable
          key={o.value}
          onPress={() => onChange(o.value)}
          style={{
            flex: 1,
            paddingVertical: 9,
            borderRadius: RADIUS.chip,
            backgroundColor: value === o.value ? palette.primary : 'transparent',
            alignItems: 'center',
          }}
        >
          <Text
            style={{
              color: value === o.value ? palette.onPrimary : palette.text,
              fontWeight: '800',
              fontSize: 13,
            }}
          >
            {o.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export default function SecuritySettingsScreen({ navigation }: any) {
  const {
    palette,
    settings,
    setTheme,
    setCurrency,
    setNotifications,
    setDesktopMode,
    wallet,
    disconnectWallet,
  } = useApp();

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader title="Security & settings" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}>
        <Card style={{ gap: 10 }}>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>Wallet</Text>
          {wallet.connected && wallet.address ? (
            <>
              <InfoRow label="Connected wallet" value={wallet.label ?? 'Wallet'} />
              <InfoRow label="Address" value={shortAddress(wallet.address, 8)} />
              <InfoRow label="Network" value="Solana mainnet" />
              <Button title="Disconnect wallet" variant="danger" onPress={disconnectWallet} />
            </>
          ) : (
            <>
              <Text style={{ color: palette.textMuted, lineHeight: 20 }}>
                No wallet connected. Connect Phantom or Solflare through the
                Android app to pay, send and see your real balances.
              </Text>
              <Button
                title="Connect wallet"
                onPress={() => navigation.navigate('WalletConnection')}
              />
            </>
          )}
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>Theme</Text>
          <Segmented<Settings['theme']>
            options={[
              { label: 'System', value: 'system' },
              { label: 'Light', value: 'light' },
              { label: 'Dark', value: 'dark' },
            ]}
            value={settings.theme}
            onChange={setTheme}
          />
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
            Desktop mode (website)
          </Text>
          <Segmented<Settings['desktopMode']>
            options={[
              { label: 'Auto', value: 'auto' },
              { label: 'On', value: 'on' },
              { label: 'Off', value: 'off' },
            ]}
            value={settings.desktopMode}
            onChange={setDesktopMode}
          />
          <Text style={{ color: palette.textMuted, fontSize: 13 }}>
            Auto shows the desktop layout on wide screens (≥1024px). On forces
            it from 768px; Off always uses the mobile layout. Web only.
          </Text>
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
            Default currency
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {FIAT_CURRENCIES.map((c) => (
              <Pressable
                key={c}
                onPress={() => setCurrency(c)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: RADIUS.chip,
                  backgroundColor:
                    settings.defaultCurrency === c ? palette.primary : palette.surfaceAlt,
                }}
              >
                <Text
                  style={{
                    color: settings.defaultCurrency === c ? palette.onPrimary : palette.text,
                    fontWeight: '700',
                    fontSize: 13,
                  }}
                >
                  {c}
                </Text>
              </Pressable>
            ))}
          </View>
        </Card>

        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
                Payment notifications
              </Text>
              <Text style={{ color: palette.textMuted, fontSize: 13 }}>
                Success, failure and settlement alerts on this device.
              </Text>
            </View>
            <Switch
              value={settings.notificationsEnabled}
              onValueChange={setNotifications}
              trackColor={{ true: palette.primary }}
            />
          </View>
        </Card>

        <Card style={{ gap: 8 }}>
          <Text style={{ color: palette.danger, fontWeight: '800', fontSize: 16 }}>
            Protect your wallet
          </Text>
          <Text style={{ color: palette.textMuted, lineHeight: 20 }}>
            • Never share your seed phrase or private key with anyone — SHARES
            PAY will never ask for it.{'\n'}
            • Keys never leave your wallet app; we only request signatures.{'\n'}
            • Always check the merchant, amount and fees before authorizing.{'\n'}
            • Payment success is shown only after on-chain verification.
          </Text>
        </Card>
      </ScrollView>
    </View>
  );
}
