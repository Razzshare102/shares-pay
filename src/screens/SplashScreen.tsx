import React, { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../store/AppStore';
import { BRAND } from '../theme';

export default function SplashScreen({ navigation }: any) {
  const { ready, onboarded, user } = useApp();

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      if (!onboarded) navigation.replace('Onboarding');
      else if (!user) navigation.replace('Login');
      else navigation.replace('Main');
    }, 900);
    return () => clearTimeout(t);
  }, [ready, onboarded, user, navigation]);

  return (
    <View style={[styles.root, { backgroundColor: BRAND.navy }]}>
      <Image
        source={require('../../assets/icon.png')}
        style={{ width: 150, height: 150, borderRadius: 36 }}
      />
      <Text style={styles.title}>SHARES PAY</Text>
      <Text style={styles.tagline}>Tap. Pay. Done.</Text>
      <Text style={styles.slogan}>Any Token. Anywhere.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  title: { color: '#fff', fontSize: 34, fontWeight: '900', letterSpacing: 1, marginTop: 18 },
  tagline: { color: '#AABEFF', fontSize: 17, fontWeight: '600' },
  slogan: { color: '#8C9BC8', fontSize: 14 },
});
