import React from 'react';
import { View, Text, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import PressableScale from '@/components/motion/PressableScale';
import { pinkTheme } from '@/constants/colors';
import { type, elevation } from '@/constants/design';

interface HeaderTheme {
  cardBg: string;
  border: string;
  primary: string;
}

interface BackHeaderProps {
  theme: HeaderTheme;
  onBack: () => void;
  title?: string;
  titleFontSize?: number;
  titleFontWeight?: '700' | '800';
  paddingVertical?: number;
  rightElement?: React.ReactNode;
  rightSpacerWidth?: number;
  /** No longer used - the back button is a fixed round button. Kept so
   * existing call sites still type-check. */
  backButtonPadding?: number;
  hitSlop?: { top: number; bottom: number; left: number; right: number };
  style?: StyleProp<ViewStyle>;
}

/**
 * The "back + centered title" row used at the top of
 * nested screens (friends, post, messages list/new, user profile, ...).
 * Pulled out of those individual screens since they'd all converged on the
 * same row - a back arrow on the left, an optional title in the middle, and
 * a same-width spacer (or a custom right-side element) on the right to keep
 * the title visually centered.
 *
 * Every prop past `theme`/`onBack` has a default matching the most common
 * usage, so most call sites only need to pass those two plus a title.
 * The handful of screens with a genuinely different header shape (the
 * floating header over the map, or the avatar+name conversation header)
 * intentionally keep their own markup rather than being forced through
 * this component.
 */
export default function BackHeader({
  theme,
  onBack,
  title,
  titleFontSize = 17,
  titleFontWeight = '700',
  paddingVertical = 10,
  rightElement,
  rightSpacerWidth = 40,
  hitSlop,
  style,
}: BackHeaderProps) {
  return (
    <View style={[styles.header, { paddingVertical }, style]}>
      <PressableScale
        activeScale={0.9}
        onPress={onBack}
        hitSlop={hitSlop ?? { top: 8, bottom: 8, left: 8, right: 8 }}
        style={styles.backButton}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <ChevronLeft color={pinkTheme.text} size={22} strokeWidth={2.4} style={styles.backIcon} />
      </PressableScale>

      {title ? (
        <Text
          style={[styles.headerTitle, { fontSize: titleFontSize, fontWeight: titleFontWeight }]}
          numberOfLines={1}
          accessibilityRole="header"
        >
          {title}
        </Text>
      ) : (
        <View />
      )}

      {rightElement ?? <View style={{ width: rightSpacerWidth }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    zIndex: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: pinkTheme.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
    ...elevation.card,
  },
  backIcon: {
    marginLeft: -2,
  },
  headerTitle: {
    ...type.headline,
    color: pinkTheme.text,
    flexShrink: 1,
    textAlign: 'center',
    marginHorizontal: 12,
  },
});
