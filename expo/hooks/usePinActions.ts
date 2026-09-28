import { Alert } from 'react-native';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useApp } from '@/contexts/AppContext';
import type { Pin } from '@/types';

/**
 * Owner actions on one of your own pins, shared by the map's pin card and
 * Experience History so both behave identically.
 */
export function usePinActions() {
  const { currentUser, deletePin, sentShagAuthenticationPinIds } = useApp();

  const isOwnPin = (pin: Pin) => !!currentUser && pin.userId === currentUser.id;

  /** A partner can be tagged on your own Standard pin that isn't confirmed
   * yet and has no tag waiting for an answer (one pending tag per pin -
   * see shag_auth_pin_pending_uidx in migration 4). */
  const canTag = (pin: Pin) =>
    isOwnPin(pin) && !pin.isSinglePlayer && !pin.isAuthenticated && !sentShagAuthenticationPinIds.has(pin.id);

  const openTag = (pin: Pin) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: '/tag-partner', params: { pinId: pin.id } });
  };

  const confirmDelete = (pin: Pin, onDeleted?: () => void) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      'Delete Pin',
      pin.isAuthenticated
        ? 'This permanently deletes the pin and removes it from your stats, including your authenticated count. This can\'t be undone.'
        : 'This permanently deletes the pin and removes it from your stats. This can\'t be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deletePin(pin);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              onDeleted?.();
            } catch {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
              Alert.alert('Couldn\'t delete pin', 'Check your connection and try again.');
            }
          },
        },
      ],
    );
  };

  return { isOwnPin, canTag, openTag, confirmDelete };
}
