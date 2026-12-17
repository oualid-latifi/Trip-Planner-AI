import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { notificationsApi } from '../api/collabApi';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: false, shouldSetBadge: false,
    shouldShowBanner: true, shouldShowList: true }),
});

let registeredToken = null;

/**
 * Demande l'autorisation puis enregistre le jeton FCM de l'appareil auprès du Backend.
 * Silencieux si les notifications sont refusées ou indisponibles (Expo Go, simulateur…).
 */
export async function registerForPush() {
  try {
    if (Platform.OS === 'web') return null;
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== 'granted') return null;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Trip Planner', importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    const { data: token } = await Notifications.getDevicePushTokenAsync();   // jeton FCM natif
    if (!token || token === registeredToken) return token;
    await notificationsApi.registerDevice(String(token), Platform.OS.toUpperCase());
    registeredToken = token;
    return token;
  } catch {
    return null;
  }
}

export async function unregisterPush() {
  if (!registeredToken) return;
  try { await notificationsApi.unregisterDevice(String(registeredToken)); } catch { /* hors ligne */ }
  registeredToken = null;
}

/** Ouvre le voyage concerné quand l'utilisateur touche une notification push. */
export function addNotificationTapListener(navigate) {
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    const tripId = response.notification.request.content.data?.tripId;
    if (tripId) navigate(`/trips/${tripId}`);
  });
  return () => sub.remove();
}
