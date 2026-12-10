import React from 'react';
import { Text } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import HomeScreen from '../screens/HomeScreen';
import LoginScreen from '../screens/LoginScreen';
import NFCPaymentScreen from '../screens/NFCPaymentScreen';
import OnboardingScreen from '../screens/OnboardingScreen';
import PayScreen from '../screens/PayScreen';
import PaymentConfirmationScreen from '../screens/PaymentConfirmationScreen';
import {
  PaymentFailedScreen,
  PaymentSuccessScreen,
} from '../screens/PaymentResultScreens';
import ProfileScreen from '../screens/ProfileScreen';
import QRPaymentScreen from '../screens/QRPaymentScreen';
import QRScannerScreen from '../screens/QRScannerScreen';
import ReceiveMoneyScreen from '../screens/ReceiveMoneyScreen';
import RegistrationScreen from '../screens/RegistrationScreen';
import SecuritySettingsScreen from '../screens/SecuritySettingsScreen';
import SendMoneyScreen from '../screens/SendMoneyScreen';
import SplashScreen from '../screens/SplashScreen';
import TokenSelectionScreen from '../screens/TokenSelectionScreen';
import TransactionDetailsScreen from '../screens/TransactionDetailsScreen';
import TransactionHistoryScreen from '../screens/TransactionHistoryScreen';
import UniversalPayScreen from '../screens/UniversalPayScreen';
import WalletBalanceScreen from '../screens/WalletBalanceScreen';
import WalletConnectionScreen from '../screens/WalletConnectionScreen';
import AdminDashboardScreen from '../screens/admin/AdminDashboardScreen';
import CreatePaymentScreen from '../screens/merchant/CreatePaymentScreen';
import MerchantAnalyticsScreen from '../screens/merchant/MerchantAnalyticsScreen';
import MerchantDashboardScreen from '../screens/merchant/MerchantDashboardScreen';
import MerchantQRScreen from '../screens/merchant/MerchantQRScreen';
import MerchantRegistrationScreen from '../screens/merchant/MerchantRegistrationScreen';
import MerchantSettingsScreen from '../screens/merchant/MerchantSettingsScreen';
import { useApp } from '../store/AppStore';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const TAB_ICONS: Record<string, string> = {
  Home: '⌂',
  Pay: '⚡',
  Activity: '☰',
  Wallet: '◉',
  Profile: '◐',
};

function MainTabs() {
  const { palette } = useApp();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.textMuted,
        tabBarStyle: {
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontWeight: '700', fontSize: 12 },
        tabBarIcon: ({ color }) => (
          <Text style={{ color, fontSize: 20, fontWeight: '900' }}>
            {TAB_ICONS[route.name] ?? '•'}
          </Text>
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Pay" component={PayScreen} />
      <Tab.Screen name="Activity" component={TransactionHistoryScreen} />
      <Tab.Screen name="Wallet" component={WalletBalanceScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { palette } = useApp();
  return (
    <Stack.Navigator
      initialRouteName="Splash"
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.background },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="Splash" component={SplashScreen} />
      <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Registration" component={RegistrationScreen} />
      <Stack.Screen name="Main" component={MainTabs} />
      <Stack.Screen name="WalletConnection" component={WalletConnectionScreen} />
      <Stack.Screen name="WalletBalance" component={WalletBalanceScreen} />
      <Stack.Screen name="TokenSelection" component={TokenSelectionScreen} />
      <Stack.Screen name="UniversalPay" component={UniversalPayScreen} />
      <Stack.Screen name="QRScanner" component={QRScannerScreen} />
      <Stack.Screen name="QRPayment" component={QRPaymentScreen} />
      <Stack.Screen name="NFCPayment" component={NFCPaymentScreen} />
      <Stack.Screen name="PaymentConfirmation" component={PaymentConfirmationScreen} />
      <Stack.Screen name="PaymentSuccess" component={PaymentSuccessScreen} />
      <Stack.Screen name="PaymentFailed" component={PaymentFailedScreen} />
      <Stack.Screen name="SendMoney" component={SendMoneyScreen} />
      <Stack.Screen name="ReceiveMoney" component={ReceiveMoneyScreen} />
      <Stack.Screen name="TransactionDetails" component={TransactionDetailsScreen} />
      <Stack.Screen name="SecuritySettings" component={SecuritySettingsScreen} />
      <Stack.Screen name="MerchantRegistration" component={MerchantRegistrationScreen} />
      <Stack.Screen name="MerchantDashboard" component={MerchantDashboardScreen} />
      <Stack.Screen name="MerchantCreatePayment" component={CreatePaymentScreen} />
      <Stack.Screen name="MerchantQR" component={MerchantQRScreen} />
      <Stack.Screen name="MerchantAnalytics" component={MerchantAnalyticsScreen} />
      <Stack.Screen name="MerchantSettings" component={MerchantSettingsScreen} />
      <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} />
    </Stack.Navigator>
  );
}
