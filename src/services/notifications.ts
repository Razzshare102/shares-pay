import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

/**
 * Local notifications for payment events. Remote push (FCM) needs a
 * google-services.json from the project owner — see README. Local
 * notifications cover the in-app payment lifecycle today.
 */

let configured = false;

export async function setupNotifications(): Promise<void> {
  if (configured || Platform.OS === 'web') return;
  configured = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      await Notifications.requestPermissionsAsync();
    }
  } catch {
    // Notifications are best-effort; never block payments on them.
  }
}

export async function notifyPayment(
  title: string,
  body: string,
  enabled: boolean,
): Promise<void> {
  if (!enabled || Platform.OS === 'web') return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: null,
    });
  } catch {
    // Best-effort.
  }
}
