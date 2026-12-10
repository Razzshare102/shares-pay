import React, { useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Button } from '../components/ui';
import { useApp } from '../store/AppStore';
import { BRAND, SPACING } from '../theme';

const SLIDES = [
  {
    icon: '◉',
    title: 'Pay with any supported token',
    body: 'SOL, USDC, USDT and more. You choose the token, we handle the conversion.',
  },
  {
    icon: '▣',
    title: 'Scan or tap to pay',
    body: 'Scan a merchant QR code or tap with NFC. No card, no cash, no friction.',
  },
  {
    icon: '$',
    title: 'Merchants receive USDC',
    body: 'Prices stay in local currency. Settlement arrives in stable USDC on Solana.',
  },
  {
    icon: '⚡',
    title: 'Fast and transparent',
    body: 'Live CoinGecko prices, Jupiter swap routes, fees shown before you confirm.',
  },
];

const { width } = Dimensions.get('window');

export default function OnboardingScreen({ navigation }: any) {
  const { palette, completeOnboarding } = useApp();
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList>(null);

  const finish = async () => {
    await completeOnboarding();
    navigation.replace('WalletConnection', { afterConnect: 'Main' });
  };

  const next = () => {
    if (index < SLIDES.length - 1) {
      listRef.current?.scrollToIndex({ index: index + 1, animated: true });
      setIndex(index + 1);
    } else {
      void finish();
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <View style={{ alignItems: 'flex-end', padding: SPACING.md }}>
        <Pressable onPress={() => void finish()}>
          <Text style={{ color: palette.primary, fontWeight: '700' }}>Skip</Text>
        </Pressable>
      </View>
      <View style={{ paddingHorizontal: SPACING.lg }}>
        <Image
          source={require('../../assets/logo.png')}
          style={{ width: 64, height: 64, marginBottom: 14 }}
          resizeMode="contain"
        />
        <Text style={{ color: palette.text, fontSize: 28, fontWeight: '900' }}>
          Welcome to SHARES PAY
        </Text>
        <Text style={{ color: palette.textMuted, fontSize: 16, marginTop: 6 }}>
          Your crypto. Your choice. Pay anywhere.
        </Text>
      </View>
      <FlatList
        ref={listRef}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(s) => s.title}
        onMomentumScrollEnd={(e) =>
          setIndex(Math.round(e.nativeEvent.contentOffset.x / width))
        }
        renderItem={({ item }) => (
          <View style={{ width, padding: SPACING.lg, alignItems: 'center', justifyContent: 'center' }}>
            <LinearGradient
              colors={[...BRAND.gradient]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.iconCircle}
            >
              <Text style={{ color: '#fff', fontSize: 64, fontWeight: '900' }}>{item.icon}</Text>
            </LinearGradient>
            <Text
              style={{
                color: palette.text,
                fontSize: 24,
                fontWeight: '800',
                textAlign: 'center',
                marginTop: 28,
              }}
            >
              {item.title}
            </Text>
            <Text
              style={{
                color: palette.textMuted,
                fontSize: 16,
                textAlign: 'center',
                marginTop: 10,
                lineHeight: 23,
              }}
            >
              {item.body}
            </Text>
          </View>
        )}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 20 }}>
        {SLIDES.map((s, i) => (
          <View
            key={s.title}
            style={{
              width: i === index ? 22 : 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: i === index ? palette.primary : palette.border,
            }}
          />
        ))}
      </View>
      <View style={{ padding: SPACING.lg, paddingTop: 0 }}>
        <Button title={index === SLIDES.length - 1 ? 'Get started' : 'Next'} onPress={next} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  iconCircle: {
    width: 170,
    height: 170,
    borderRadius: 85,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
