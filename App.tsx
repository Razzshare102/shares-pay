import React from 'react';
import { Buffer } from 'buffer';
import {
  NavigationContainer,
  DarkTheme,
  DefaultTheme,
  type LinkingOptions,
} from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import AppNavigator from './src/navigation/AppNavigator';
import { AppProvider, useApp } from './src/store/AppStore';

// @solana/web3.js expects a global Buffer in React Native / web.
(globalThis as { Buffer?: typeof Buffer }).Buffer =
  (globalThis as { Buffer?: typeof Buffer }).Buffer ?? Buffer;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const linking: LinkingOptions<any> = {
  prefixes: ['sharespay://'],
  config: {
    screens: {
      QRPayment: 'pay',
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
  const { themeName, palette } = useApp();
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
    <NavigationContainer theme={navTheme} linking={linking}>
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
