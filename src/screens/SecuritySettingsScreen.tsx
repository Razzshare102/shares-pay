import React from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Card, DemoBadge, ScreenHeader } from '../components/ui';
import { FIAT_CURRENCIES } from '../data/tokens';
import { useApp } from '../store/AppStore';
import { RADIUS, SPACING } from '../theme';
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
              color: value === o.value ? '#fff' : palette.text,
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
    setMode,
    setTheme,
    setCurrency,
    setNotifications,
    wallet,
    disconnectWallet,
    resetDemo,
  } = useApp();

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader title="Security & settings" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}>
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>App mode</Text>
            {settings.mode === 'demo' ? <DemoBadge small /> : null}
          </View>
          <Segmented
            options={[
              { label: 'Demo', value: 'demo' },
              { label: 'Live', value: 'live' },
            ]}
            value={settings.mode}
            onChange={setMode}
          />
          <Text style={{ color: palette.textMuted, fontSize: 13 }}>
            Demo uses sample balances and simulated payments, always labeled
            DEMO. Live connects a real wallet, real CoinGecko prices, real
            Jupiter quotes and verified USDC settlement.
          </Text>
          {settings.mode === 'demo' ? (
            <Pressable onPress={resetDemo}>
              <Text style={{ color: palette.primary, fontWeight: '700' }}>Reset demo balances</Text>
            </Pressable>
          ) : null}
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
                    color: settings.defaultCurrency === c ? '#fff' : palette.text,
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
            • SHARES PAY never asks for your seed phrase or private key.{'\n'}
            • Keys never leave your wallet app; we only request signatures.{'\n'}
            • Always check the merchant, amount and fees before authorizing.{'\n'}
            • Payment success is shown only after on-chain verification.
          </Text>
          {wallet.connected ? (
            <Pressable onPress={disconnectWallet} style={{ paddingTop: 6 }}>
              <Text style={{ color: palette.danger, fontWeight: '800' }}>
                Disconnect wallet ({wallet.label ?? 'connected'})
              </Text>
            </Pressable>
          ) : null}
        </Card>
      </ScrollView>
    </View>
  );
}
