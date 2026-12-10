import React, { useEffect, useRef } from 'react';
import { Buffer } from 'buffer';
import { Linking } from 'react-native';
import {
  NavigationContainer,
  DarkTheme,
  DefaultTheme,
  type LinkingOptions,
  type NavigationContainerRef,
} from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import AppNavigator from './src/navigation/AppNavigator';
import { AppProvider, useApp } from './src/store/AppStore';
import { decodePaymentPayload } from './src/services/payments';

// @solana/web3.js expects a global Buffer in React Native / web.
(globalThis as { Buffer?: typeof Buffer }).Buffer =
  (globalThis as { Buffer?: typeof Buffer }).Buffer ?? Buffer;

// NOTE: 'pay' is intentionally NOT mapped here. A sharespay://pay?... QR
// deep link must be decoded into a PaymentRequest object first (see Root);
// mapping it straight to QRPayment would pass raw query params as route
// params and the screen would crash on the missing request.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const linking: LinkingOptions<any> = {
  prefixes: ['sharespay://'],
  config: {
    screens: {
      Main: {
        screens: {
          Home: 'home',
          Pay: 'pay-home',
          Activity: 'activity',
          Wallet: 'wallet',
          Profile: 'profile',
        },
      },
    },
  },
};

function Root() {
  const { themeName, palette, saveRequest } = useApp();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const navRef = useRef<NavigationContainerRef<any>>(null);
  const pendingUrlRef = useRef<string | null>(null);

  useEffect(() => {
    const openPaymentLink = (url: string | null) => {
      if (!url) return;
      const req = decodePaymentPayload(url);
      if (!req) return;
      saveRequest(req);
      if (navRef.current?.isReady()) {
        navRef.current.navigate('QRPayment', { request: req });
      } else {
        pendingUrlRef.current = url;
      }
    };
    void Linking.getInitialURL().then(openPaymentLink);
    const sub = Linking.addEventListener('url', ({ url }) => openPaymentLink(url));
    return () => sub.remove();
    // saveRequest identity is stable enough; run once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const base = themeName === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: palette.background,
      card: palette.surface,
      text: palette.text,
      border: palette.border,
      primary: palette.primary,
    },
  };
  return (
    <NavigationContainer
      ref={navRef}
      theme={navTheme}
      linking={linking}
      onReady={() => {
        const url = pendingUrlRef.current;
        pendingUrlRef.current = null;
        if (url) {
          const req = decodePaymentPayload(url);
          if (req) navRef.current?.navigate('QRPayment', { request: req });
        }
      }}
    >
      <StatusBar style={themeName === 'dark' ? 'light' : 'dark'} />
      <AppNavigator />
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Root />
      </AppProvider>
    </SafeAreaProvider>
  );
}
