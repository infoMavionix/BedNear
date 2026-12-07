
import 'react-native-gesture-handler';

import React, { useEffect } from 'react';
import {
  Alert,
  Platform,
} from 'react-native';

import {
  getMessaging,
  onMessage,
} from '@react-native-firebase/messaging';

import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';

import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as NavigationBar from 'expo-navigation-bar';

import AppNavigator from './src/navigation/AppNavigator';
import { colors } from './src/constants/theme';

import {
  listenForFcmTokenRefresh,
} from './src/services/pushNotificationService';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

export default function App() {
  useEffect(() => {
    if (Platform.OS === 'android') {
      NavigationBar.setButtonStyleAsync('dark').catch((error) => {
        console.warn('Navigation bar button style error:', error);
      });
    }

    // Listen for refreshed FCM tokens.
    const unsubscribeTokenRefresh =
      Platform.OS === 'android'
        ? listenForFcmTokenRefresh()
        : () => {};

    // Handle messages received while BedNear is open.
    const unsubscribeForeground =
      Platform.OS === 'android'
        ? onMessage(getMessaging(), async (remoteMessage) => {
            const title =
              remoteMessage.notification?.title || 'BedNear';

            const message =
              remoteMessage.notification?.body ||
              'You have a new notification.';

            Alert.alert(title, message);
          })
        : () => {};

    return () => {
      unsubscribeTokenRefresh();
      unsubscribeForeground();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar
          style="dark"
          backgroundColor={colors.background}
        />
        <AppNavigator />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
