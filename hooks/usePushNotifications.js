import { useEffect, useRef, useCallback } from 'react';
import { navigationRef } from '../utils/navigationRef';
import { Platform, AppState, Linking } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ── Foreground notification handler ──────────────────────────────────────────
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// ── Register Android notification channels ────────────────────────────────────
export async function setupNotificationChannels() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('messages', {
    name: 'Messages',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#3B82F6',
  });
  await Notifications.setNotificationChannelAsync('appointments', {
    name: 'Appointments',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#10B981',
  });
}

// ── Get Expo push token ───────────────────────────────────────────────────────
export async function getExpoPushToken() {
  if (!Device.isDevice) return null;

  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') {
      console.log('[Push] Permission not granted');
      return null;
    }

    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId;

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    console.log('[Push] Token obtained:', token);
    return token;
  } catch (err) {
    console.error('[Push] Failed to get push token:', err.message);
    return null;
  }
}

// ── Send token to server (call this after login) ──────────────────────────────
export async function registerPushToken(apiEndpoint) {
  try {
    await setupNotificationChannels();
    const token = await getExpoPushToken();
    if (!token) return null;

    // Cache token locally
    await AsyncStorage.setItem('expoPushToken', token);

    // Get auth token from storage
    const authRaw = await AsyncStorage.getItem('auth');
    const savedToken = await AsyncStorage.getItem('token');
    const userToken = authRaw ? JSON.parse(authRaw).token : savedToken;

    if (!userToken) {
      console.log('[Push] No auth token — will retry after login');
      return token; // Return token so caller can persist it
    }

    const res = await fetch(apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({ pushToken: token }),
    });

    if (res.ok) {
      console.log('[Push] Token registered with backend');
    } else {
      console.warn('[Push] Backend rejected token:', res.status);
    }

    return token;
  } catch (err) {
    console.error('[Push] registerPushToken error:', err.message);
    return null;
  }
}

// ── Hook: use in Root (adds listeners) ───────────────────────────────────────
export function usePushNotifications(apiEndpoint) {
  const notificationListener = useRef();
  const responseListener = useRef();
  const appStateRef = useRef(AppState.currentState);

  // Try to register once, will silently fail if not logged in yet
  useEffect(() => {
    registerPushToken(apiEndpoint);
  }, [apiEndpoint]);

  // Re-register when app comes to foreground (catches login that happened in background)
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (nextState) => {
      if (appStateRef.current.match(/inactive|background/) && nextState === 'active') {
        await registerPushToken(apiEndpoint);
      }
      appStateRef.current = nextState;
    });
    return () => sub?.remove?.();
  }, [apiEndpoint]);

  // Foreground notification listener
  useEffect(() => {
    notificationListener.current = Notifications.addNotificationReceivedListener(
      (notification) => {
        console.log('[Push] Notification received in foreground:', notification.request.content.title);
      }
    );

    responseListener.current = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data;
        console.log('[Push] Notification tapped:', data);

        // Handle Broadcast Notifications
        if (data.type === 'broadcast') {
          if (navigationRef.isReady()) {
            navigationRef.navigate('Notifications');
          } else {
            console.warn('[Push] Navigation ref not ready');
          }
          return;
        }
        
        if (data.route) {
          if (navigationRef.isReady()) {
            // Handle nested navigation for Tabs
            const tabRoutes = ['HomeTab', 'ChatsTab', 'BookStoreTab', 'AppointmentsTab', 'ProfileTab'];
            
            // Normalize common typos or variations
            let targetRoute = data.route;
            if (targetRoute === 'Appointments' || targetRoute === 'AppointmentTab') targetRoute = 'AppointmentsTab';
            if (targetRoute === 'Chat' || targetRoute === 'Chats') targetRoute = 'ChatsTab';
            if (targetRoute === 'Home') targetRoute = 'HomeTab';
            if (targetRoute === 'Profile') targetRoute = 'ProfileTab';

            if (tabRoutes.includes(targetRoute)) {
              // Tabs are nested inside the 'Home' Stack.Screen
              navigationRef.navigate('Home', { 
                screen: targetRoute,
                params: data.params || {}
              });
            } else {
              // Top-level stack screens (Consultation, Notifications, etc.)
              navigationRef.navigate(targetRoute, data.params || {});
            }
          } else {
            console.warn('[Push] Navigation ref not ready');
          }
        }
      }
    );

    return () => {
      notificationListener.current?.remove?.();
      responseListener.current?.remove?.();
    };
  }, []);
}
