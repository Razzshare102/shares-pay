import React, { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../store/AppStore';

export default function SplashScreen({ navigation }: any) {
  const { ready, onboarded } = useApp();

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      if (!onboarded) navigation.replace('Onboarding');
      else navigation.replace('Main');
    }, 900);
    return () => clearTimeout(t);
  }, [ready, onboarded, navigation]);

  return (
    <View style={[styles.root, { backgroundColor: '#0A0C0A' }]}>
      <Image
        source={require('../../assets/logo-wordmark.png')}
        style={{ width: 300, height: 74 }}
        resizeMode="contain"
      />
      <Text style={styles.tagline}>Tap. Pay. Done.</Text>
      <Text style={styles.slogan}>Any Token. Anywhere.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  tagline: { color: '#B9F73C', fontSize: 17, fontWeight: '600' },
  slogan: { color: '#9AA39B', fontSize: 14 },
});
