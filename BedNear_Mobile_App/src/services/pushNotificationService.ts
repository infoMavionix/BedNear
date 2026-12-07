
import {
  getMessaging,
  getToken,
  onTokenRefresh,
} from '@react-native-firebase/messaging';

import {
  PermissionsAndroid,
  Platform,
} from 'react-native';

import { api } from './api';
import { getToken as getAuthToken } from './auth.service';

const messagingInstance = getMessaging();

/**
 * Request Android notification permission.
 */
export async function requestPushPermission(): Promise<boolean> {
  try {
    if (Platform.OS !== 'android') {
      return false;
    }

    if (Number(Platform.Version) >= 33) {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
        {
          title: 'BedNear Notifications',
          message:
            'Allow BedNear to notify you when beds become available in your preferred PG locations.',
          buttonPositive: 'Allow',
          buttonNegative: 'Not now',
        }
      );

      return result === PermissionsAndroid.RESULTS.GRANTED;
    }

    return true;
  } catch (error) {
    console.error('[BedNear FCM] Permission error:', error);
    return false;
  }
}

/**
 * Generate and register native FCM token.
 */
export async function registerForPushNotifications(): Promise<string | null> {
  try {
    const permissionGranted = await requestPushPermission();

    if (!permissionGranted) {
      console.log('[BedNear FCM] Permission denied');
      return null;
    }

    const fcmToken = await getToken(messagingInstance);

    if (!fcmToken) {
      console.log('[BedNear FCM] Token unavailable');
      return null;
    }

    await api.post('/notifications/devices', {
      fcmToken,
      platform: 'android',
    });

    console.log('[BedNear FCM] Device registered successfully');

    return fcmToken;
  } catch (error) {
    console.error('[BedNear FCM] Registration failed:', error);
    throw error;
  }
}

/**
 * Register refreshed FCM token.
 */
export function listenForFcmTokenRefresh() {
  return onTokenRefresh(messagingInstance, async (fcmToken: string) => {
    try {
      const accessToken = await getAuthToken();

      // Don't register a device for a logged-out user.
      if (!accessToken) {
        return;
      }

      await api.post('/notifications/devices', {
        fcmToken,
        platform: 'android',
      });

      console.log('[BedNear FCM] Refreshed token registered');
    } catch (error) {
      console.error(
        '[BedNear FCM] Token refresh registration failed:',
        error
      );
    }
  });
}

/**
 * Deactivate device on logout.
 */
export async function deactivatePushNotifications(): Promise<void> {
  try {
    const fcmToken = await getToken(messagingInstance);

    await api.delete('/notifications/devices', {
      data: { fcmToken },
    });

    console.log('[BedNear FCM] Device deactivated');
  } catch (error) {
    console.error('[BedNear FCM] Deactivation failed:', error);
    throw error;
  }
}
