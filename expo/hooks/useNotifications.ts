import { useEffect, useRef, useState, useCallback } from 'react';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export function useNotifications() {
  const [expoPushToken, setExpoPushToken] = useState<string>('');
  const [notification, setNotification] = useState<Notifications.Notification | null>(null);
  const notificationListener = useRef<Notifications.Subscription | undefined>(undefined);
  const responseListener = useRef<Notifications.Subscription | undefined>(undefined);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    registerForPushNotificationsAsync().then(token => {
      if (token) {
        setExpoPushToken(token);
        AsyncStorage.setItem('expoPushToken', token);
      }
    });

    notificationListener.current = Notifications.addNotificationReceivedListener(notification => {
      console.log('Notification received:', notification);
      setNotification(notification);
    });

    responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
      console.log('Notification response:', response);
      const data = response.notification.request.content.data;

      if (!data) return;

      if (data.type === 'message' && data.userId) {
        router.push(`/messages/${data.userId}`);
      } else if (data.type === 'friendRequest') {
        router.push('/friends');
      } else if (data.type === 'shagTag') {
        router.push('/friends');
      } else if (data.type === 'post' && data.postId) {
        router.push(`/post/${data.postId}`);
      }
    });

    return () => {
      if (notificationListener.current) {
        notificationListener.current.remove();
      }
      if (responseListener.current) {
        responseListener.current.remove();
      }
    };
  }, []);

  const schedulePushNotification = useCallback(async (
    title: string,
    body: string,
    data?: Record<string, any>
  ) => {
    if (Platform.OS === 'web') return;
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: data || {},
        sound: true,
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 1 },
    });
  }, []);

  const sendMessageNotification = useCallback((fromUsername: string, _userId: string) => {
    void schedulePushNotification(
      `New message from ${fromUsername}`,
      'Tap to view',
      { type: 'message', userId: _userId }
    );
  }, [schedulePushNotification]);

  const sendFriendRequestNotification = useCallback((fromUsername: string) => {
    void schedulePushNotification(
      'New Friend Request',
      `${fromUsername} wants to be your friend`,
      { type: 'friendRequest' }
    );
  }, [schedulePushNotification]);

  const sendFriendAcceptedNotification = useCallback((username: string) => {
    void schedulePushNotification(
      'Friend Request Accepted',
      `${username} accepted your friend request`,
      { type: 'friendRequest' }
    );
  }, [schedulePushNotification]);

  const sendShagTagNotification = useCallback((fromUsername: string) => {
    void schedulePushNotification(
      'Shag Tag Request',
      `${fromUsername} tagged you to authenticate a shag`,
      { type: 'shagTag' }
    );
  }, [schedulePushNotification]);

  const sendShagTagAcceptedNotification = useCallback((username: string) => {
    void schedulePushNotification(
      'Shag Authenticated',
      `${username} confirmed your shag`,
      { type: 'shagTag' }
    );
  }, [schedulePushNotification]);

  const sendPostLikeNotification = useCallback((username: string, postId: string) => {
    void schedulePushNotification(
      'New Like',
      `${username} liked your post`,
      { type: 'post', postId }
    );
  }, [schedulePushNotification]);

  const sendPostCommentNotification = useCallback((username: string, postId: string) => {
    void schedulePushNotification(
      'New Comment',
      `${username} commented on your post`,
      { type: 'post', postId }
    );
  }, [schedulePushNotification]);

  return {
    expoPushToken,
    notification,
    sendMessageNotification,
    sendFriendRequestNotification,
    sendFriendAcceptedNotification,
    sendShagTagNotification,
    sendShagTagAcceptedNotification,
    sendPostLikeNotification,
    sendPostCommentNotification,
  };
}

async function registerForPushNotificationsAsync() {
  let token;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }

  if (Device.isDevice || Platform.OS === 'web') {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    
    if (finalStatus !== 'granted') {
      console.log('Failed to get push token for push notification!');
      return;
    }
    
    if (Platform.OS !== 'web') {
      // The EAS project ID below is filled in automatically (into
      // app.json's extra.eas.projectId) the first time `eas
      // build:configure` is run - it's what ties a push token to *your*
      // Expo/EAS project instead of someone else's. Until that's been
      // run once, there's no real ID to register a token against, so we
      // skip push registration rather than send one to the wrong project.
      const projectId =
        Constants.expoConfig?.extra?.eas?.projectId ??
        Constants.easConfig?.projectId ??
        process.env.EXPO_PUBLIC_PROJECT_ID;

      if (!projectId) {
        console.log('No EAS project ID configured yet - run `eas build:configure`, then push notifications will register. Skipping for now.');
        return;
      }

      try {
        token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
      } catch (error) {
        console.log('Error getting push token:', error);
      }
    } else {
      token = 'web-token-' + Date.now();
    }
  } else {
    console.log('Must use physical device for Push Notifications');
  }

  return token;
}
