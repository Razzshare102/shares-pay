import React, { useState } from 'react';
import { Alert, ScrollView, Switch, Text, View } from 'react-native';
import { AmountInput, Button, Card, InfoRow, ScreenHeader } from '../../components/ui';
import { FIAT_CURRENCIES } from '../../data/tokens';
import { useApp } from '../../store/AppStore';
import { SPACING } from '../../theme';
import { formatDateTime, isValidSolanaAddress } from '../../utils/format';
import { ChipRow, FieldLabel, MerchantAvatar, useMerchantContext } from './shared';

export default function MerchantSettingsScreen({ navigation }: any) {
  const { palette, settings, wallet, saveMerchant, addAudit } = useApp();
  const { profile } = useMerchantContext();
  const [businessName, setBusinessName] = useState(profile?.businessName ?? '');
  const [currency, setCurrency] = useState(profile?.defaultCurrency ?? settings.defaultCurrency);
  const [settlementWallet, setSettlementWallet] = useState(profile?.settlementWallet ?? '');
  const [notifications, setNotifications] = useState(profile?.notificationsEnabled ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  if (!profile) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.background }}>
        <ScreenHeader title="Merchant settings" onBack={() => navigation.goBack()} />
        <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md }}>
          <Card style={{ gap: 10 }}>
            <Text style={{ color: palette.textMuted }}>
              Register as a merchant to manage merchant settings.
            </Text>
            <Button
              title="Become a merchant"
              onPress={() => navigation.navigate('MerchantRegistration')}
            />
          </Card>
        </ScrollView>
      </View>
    );
  }

  const save = () => {
    if (businessName.trim().length < 2) {
      setError('Business name needs at least 2 characters.');
      return;
    }
    if (!isValidSolanaAddress(settlementWallet)) {
      setError('Settlement wallet must be a valid Solana address.');
      return;
    }
    saveMerchant({
      ...profile,
      businessName: businessName.trim(),
      logoInitial: (businessName.trim()[0] ?? 'S').toUpperCase(),
      defaultCurrency: currency,
      settlementWallet: settlementWallet.trim(),
      notificationsEnabled: notifications,
    });
    addAudit('merchant.settings_updated', profile.businessName);
    setError(null);
    setSaved(true);
  };

  const removeMerchant = () => {
    Alert.alert(
      'Remove merchant profile?',
      'Your local merchant profile will be deleted. Payment history stays.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            saveMerchant(null);
            addAudit('merchant.removed', profile.businessName);
            navigation.goBack();
          },
        },
      ],
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader
        title="Merchant settings"
        subtitle={profile.businessName}
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}
      >
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <MerchantAvatar profile={profile} />
          <View style={{ flex: 1 }}>
            <InfoRow label="Category" value={profile.category} />
            <InfoRow label="Country" value={profile.country} />
            <InfoRow label="Merchant since" value={formatDateTime(profile.createdAt)} />
          </View>
        </Card>

        <Card style={{ gap: 12 }}>
          <AmountInput
            label="Business name"
            value={businessName}
            onChangeText={(v) => {
              setBusinessName(v);
              setSaved(false);
            }}
          />
          <FieldLabel label="Default fiat currency" />
          <ChipRow
            options={FIAT_CURRENCIES}
            value={currency}
            onChange={(v) => {
              setCurrency(v);
              setSaved(false);
            }}
          />
          <AmountInput
            label="Solana settlement wallet (USDC)"
            autoCapitalize="none"
            autoCorrect={false}
            value={settlementWallet}
            onChangeText={(v) => {
              setSettlementWallet(v);
              setSaved(false);
            }}
          />
          {wallet.connected && wallet.address && settlementWallet !== wallet.address ? (
            <Button
              title="Use connected wallet"
              variant="secondary"
              onPress={() => {
                setSettlementWallet(wallet.address ?? '');
                setSaved(false);
              }}
            />
          ) : null}
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: palette.text, fontWeight: '700' }}>
                Settlement notifications
              </Text>
              <Text style={{ color: palette.textMuted, fontSize: 13 }}>
                Notify when a payment settles in USDC
              </Text>
            </View>
            <Switch
              value={notifications}
              onValueChange={(v) => {
                setNotifications(v);
                setSaved(false);
              }}
              trackColor={{ true: palette.primary }}
            />
          </View>
          {error ? (
            <Text style={{ color: palette.danger, fontWeight: '700' }}>{error}</Text>
          ) : null}
          {saved ? (
            <Text style={{ color: palette.success, fontWeight: '700' }}>Settings saved ✓</Text>
          ) : null}
        </Card>

        <Button title="Save settings" onPress={save} />
        <Button
          title="Edit full profile"
          variant="secondary"
          onPress={() => navigation.navigate('MerchantRegistration')}
        />
        <Button title="Remove merchant profile" variant="danger" onPress={removeMerchant} />
      </ScrollView>
    </View>
  );
}
