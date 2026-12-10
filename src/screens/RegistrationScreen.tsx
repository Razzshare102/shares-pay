import React, { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { AmountInput, Button, Card, DemoBadge, ScreenHeader } from '../components/ui';
import { useApp } from '../store/AppStore';
import { SPACING } from '../theme';

export default function RegistrationScreen({ navigation }: any) {
  const { palette, signIn } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const register = async () => {
    if (!name.trim()) {
      Alert.alert('Name required', 'Please enter your name.');
      return;
    }
    if (!email.includes('@')) {
      Alert.alert('Valid email required', 'Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Password too short', 'Use at least 6 characters.');
      return;
    }
    await signIn({ name: name.trim(), email, authMethod: 'email' });
    navigation.replace('Main');
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader title="Create account" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md }}>
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
              Register
            </Text>
            <DemoBadge small />
          </View>
          <AmountInput label="Full name" placeholder="Your name" value={name} onChangeText={setName} />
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
            placeholder="At least 6 characters"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
          <Button title="Create account" onPress={() => void register()} />
          <Text style={{ color: palette.textMuted, fontSize: 12 }}>
            Demo registration is stored locally. Your wallet stays yours —
            SHARES PAY never asks for seed phrases or private keys.
          </Text>
        </Card>
      </ScrollView>
    </View>
  );
}
