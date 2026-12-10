import React, { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { AmountInput, Button, Card, DemoBadge, Logo } from '../components/ui';
import { useApp } from '../store/AppStore';
import { SPACING } from '../theme';

export default function LoginScreen({ navigation }: any) {
  const { palette, signIn, connectDemoWallet, setMode } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const goMain = () => navigation.replace('Main');

  const emailLogin = async () => {
    if (!email.includes('@')) {
      Alert.alert('Enter a valid email', 'Please type your email address to continue.');
      return;
    }
    // Local demo auth: no credentials leave the device. Real email auth is
    // provided by the backend service (see README).
    await signIn({
      name: email.split('@')[0] ?? 'User',
      email,
      authMethod: 'email',
    });
    goMain();
  };

  const googleLogin = async () => {
    await signIn({ name: 'Google User', email: null, authMethod: 'google' });
    goMain();
  };

  const guest = async () => {
    setMode('demo');
    connectDemoWallet();
    await signIn({ name: 'Guest', email: null, authMethod: 'guest' });
    goMain();
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={{ padding: SPACING.lg, gap: SPACING.md, paddingTop: 48 }}
    >
      <Logo size={52} />
      <Text style={{ color: palette.text, fontSize: 26, fontWeight: '900', marginTop: 8 }}>
        Welcome back
      </Text>
      <Text style={{ color: palette.textMuted, fontSize: 15 }}>
        Your crypto. Your choice. Pay anywhere.
      </Text>

      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>Email login</Text>
          <DemoBadge small />
        </View>
        <AmountInput
          label="Email"
          placeholder="you@example.com"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <AmountInput
          label="Password"
          placeholder="••••••••"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
        <Button title="Log in" onPress={() => void emailLogin()} />
        <Text style={{ color: palette.textMuted, fontSize: 12 }}>
          Demo auth runs locally on this device. SHARES PAY never asks for your
          seed phrase or private key — ever.
        </Text>
      </Card>

      <Button title="Continue with Google" variant="secondary" onPress={() => void googleLogin()} />
      <Button
        title="Connect Solana wallet"
        variant="secondary"
        onPress={() => navigation.navigate('WalletConnection', { afterConnect: 'Main' })}
      />
      <Button title="Try guest / demo mode" variant="ghost" onPress={() => void guest()} />

      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
        <Text style={{ color: palette.textMuted }}>New to SHARES PAY?</Text>
        <Text
          style={{ color: palette.primary, fontWeight: '800' }}
          onPress={() => navigation.navigate('Registration')}
        >
          Create account
        </Text>
      </View>
    </ScrollView>
  );
}
