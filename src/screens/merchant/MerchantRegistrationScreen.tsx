import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { AmountInput, Button, Card, DemoBadge, ScreenHeader } from '../../components/ui';
import { FIAT_CURRENCIES } from '../../data/tokens';
import {
  LOGO_COLORS,
  MERCHANT_CATEGORIES,
  MERCHANT_COUNTRIES,
} from '../../services/merchant';
import { useApp } from '../../store/AppStore';
import { RADIUS, SPACING } from '../../theme';
import { isValidSolanaAddress, randomId } from '../../utils/format';
import type { MerchantProfile } from '../../types';
import { ChipRow, FieldLabel, MerchantAvatar } from './shared';

export default function MerchantRegistrationScreen({ navigation }: any) {
  const { palette, settings, wallet, merchant, saveMerchant, addAudit } = useApp();
  const [businessName, setBusinessName] = useState(merchant?.businessName ?? '');
  const [logoColor, setLogoColor] = useState<string>(merchant?.logoColor ?? LOGO_COLORS[0]);
  const [country, setCountry] = useState(merchant?.country ?? 'Bangladesh');
  const [category, setCategory] = useState(merchant?.category ?? 'Café');
  const [currency, setCurrency] = useState(merchant?.defaultCurrency ?? settings.defaultCurrency);
  const [settlementWallet, setSettlementWallet] = useState(
    merchant?.settlementWallet ?? wallet.address ?? '',
  );
  const [error, setError] = useState<string | null>(null);

  const logoInitial = (businessName.trim()[0] ?? 'S').toUpperCase();

  const submit = () => {
    if (businessName.trim().length < 2) {
      setError('Enter your business name (at least 2 characters).');
      return;
    }
    if (!isValidSolanaAddress(settlementWallet)) {
      setError('Settlement wallet must be a valid Solana address (32–44 base58 characters).');
      return;
    }
    const profile: MerchantProfile = {
      id: merchant?.id ?? randomId('merchant'),
      businessName: businessName.trim(),
      logoInitial,
      logoColor,
      country,
      category,
      defaultCurrency: currency,
      settlementWallet: settlementWallet.trim(),
      notificationsEnabled: merchant?.notificationsEnabled ?? true,
      createdAt: merchant?.createdAt ?? Date.now(),
      demo: settings.mode === 'demo',
    };
    saveMerchant(profile);
    addAudit(
      merchant ? 'merchant.updated' : 'merchant.registered',
      `${profile.businessName} (${profile.category}, ${profile.country})`,
    );
    navigation.replace('MerchantDashboard');
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader
        title={merchant ? 'Edit merchant profile' : 'Become a merchant'}
        subtitle="Accept any token. Settle in USDC."
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}
      >
        {settings.mode === 'demo' ? <DemoBadge /> : null}

        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}>
          <MerchantAvatar profile={{ logoInitial, logoColor }} size={72} />
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 18 }}>
            {businessName.trim() || 'Your business'}
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 13 }}>
            Logo placeholder — pick a color; upload comes with the backend account.
          </Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {LOGO_COLORS.map((color) => (
              <Pressable
                key={color}
                onPress={() => setLogoColor(color)}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  backgroundColor: color,
                  borderWidth: logoColor === color ? 3 : 0,
                  borderColor: palette.text,
                }}
              />
            ))}
          </View>
        </Card>

        <Card style={{ gap: 12 }}>
          <AmountInput
            label="Business name"
            placeholder="e.g. Dhaka Coffee House"
            value={businessName}
            onChangeText={setBusinessName}
          />
          <FieldLabel label="Country" />
          <ChipRow options={MERCHANT_COUNTRIES} value={country} onChange={setCountry} />
          <FieldLabel label="Business category" />
          <ChipRow options={MERCHANT_CATEGORIES} value={category} onChange={setCategory} />
          <FieldLabel label="Default fiat currency" />
          <ChipRow options={FIAT_CURRENCIES} value={currency} onChange={setCurrency} />
          <AmountInput
            label="Solana settlement wallet (receives USDC)"
            placeholder="Solana wallet address"
            autoCapitalize="none"
            autoCorrect={false}
            value={settlementWallet}
            onChangeText={setSettlementWallet}
          />
          {wallet.connected && wallet.address && settlementWallet !== wallet.address ? (
            <Button
              title="Use connected wallet"
              variant="secondary"
              onPress={() => setSettlementWallet(wallet.address ?? '')}
            />
          ) : null}
          <Text style={{ color: palette.textMuted, fontSize: 13 }}>
            Customers pay with any supported token; the swap output settles as
            USDC to this wallet. SHARES PAY never asks for seed phrases or
            private keys.
          </Text>
          {error ? (
            <Text style={{ color: palette.danger, fontWeight: '700' }}>{error}</Text>
          ) : null}
        </Card>

        <Button
          title={merchant ? 'Save merchant profile' : 'Register merchant'}
          onPress={submit}
        />
        <View style={{ borderRadius: RADIUS.card }} />
      </ScrollView>
    </View>
  );
}
