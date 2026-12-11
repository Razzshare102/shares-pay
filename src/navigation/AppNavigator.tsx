import React from 'react';
import { Text, View } from 'react-native';
import {
  BottomTabBar,
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import DesktopSidebar from '../components/DesktopSidebar';
import { useIsDesktop } from '../hooks/useIsDesktop';
import HomeScreen from '../screens/HomeScreen';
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

/**
 * Runs inside the tab navigator (as part of its tabBar) and publishes the
 * tab navigator's state/navigation to MainTabs, so the desktop sidebar can
 * render *outside* the navigator in a left column. A custom tabBar alone
 * cannot do this — React Navigation renders it below the screens.
 */
type TabInfo = Pick<BottomTabBarProps, 'state' | 'navigation'>;

function TabStateSync(props: TabInfo & { onChange: (s: TabInfo) => void }) {
  const { state, navigation, onChange } = props;
  React.useEffect(() => {
    onChange({ state, navigation });
  }, [state, navigation, onChange]);
  return null;
}

function MainTabs() {
  const { palette } = useApp();
  const { isDesktop } = useIsDesktop();
  const [tabInfo, setTabInfo] = React.useState<TabInfo | null>(null);
  const onTabInfo = React.useCallback((info: TabInfo) => setTabInfo(info), []);
  const tabs = (
    <Tab.Navigator
      // Desktop web: tabBar hidden; the sidebar (outside the navigator)
      // is the navigation. Mobile keeps the standard bottom bar.
      tabBar={(props) =>
        isDesktop ? (
          <TabStateSync {...props} onChange={onTabInfo} />
        ) : (
          <BottomTabBar {...props} />
        )
      }
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: palette.accent,
        tabBarInactiveTintColor: palette.textMuted,
        tabBarStyle: {
          backgroundColor: palette.background,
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
  // Desktop web: sidebar in a left column beside the tab screens; mobile
  // returns the tab navigator alone (unchanged).
  if (!isDesktop) return tabs;
  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      {tabInfo ? <DesktopSidebar {...tabInfo} /> : <View style={{ width: 248 }} />}
      <View style={{ flex: 1 }}>{tabs}</View>
    </View>
  );
}

export default function AppNavigator() {
  const { palette } = useApp();
  const { isDesktop } = useIsDesktop();
  // Desktop web: app shell centered at max 1280px on a slightly darker
  // page background; mobile/native keep full-width layout unchanged.
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: isDesktop ? palette.page : palette.background,
        alignItems: 'center',
      }}
    >
      <View
        style={{
          flex: 1,
          width: '100%',
          maxWidth: isDesktop ? 1280 : undefined,
          backgroundColor: palette.background,
        }}
      >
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
      </View>
    </View>
  );
}
