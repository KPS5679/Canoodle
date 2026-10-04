import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import PressableScale from '@/components/motion/PressableScale';
import type { LucideIcon } from 'lucide-react-native';
import { pinkTheme } from '@/constants/colors';
import { type, elevation } from '@/constants/design';

export type HeaderAction = {
  Icon: LucideIcon;
  onPress: () => void;
  accessibilityLabel: string;
  /** Unread/pending count; shown as a badge when above zero. */
  badge?: number;
  testID?: string;
};

/**
 * Top of every main tab: a large, left-aligned title (iOS large-title
 * style) with round icon buttons on the right.
 */
export default function ScreenHeader({ title, actions = [] }: { title: string; actions?: HeaderAction[] }) {
  return (
    <View style={styles.header}>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      {actions.length > 0 && (
        <View style={styles.actions}>
          {actions.map(({ Icon, onPress, accessibilityLabel, badge, testID }) => (
            <PressableScale
              key={accessibilityLabel}
              style={styles.button}
              activeScale={0.9}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onPress();
              }}
              accessibilityRole="button"
              accessibilityLabel={badge ? `${accessibilityLabel}, ${badge} new` : accessibilityLabel}
              testID={testID}
            >
              <Icon color={pinkTheme.text} size={20} strokeWidth={2} />
              {!!badge && badge > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
                </View>
              )}
            </PressableScale>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
  },
  title: {
    ...type.largeTitle,
    color: pinkTheme.text,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  button: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: pinkTheme.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
    ...elevation.card,
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 19,
    height: 19,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: pinkTheme.primary,
    borderWidth: 2,
    borderColor: pinkTheme.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
});
