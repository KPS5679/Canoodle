import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { glowChromeSoft } from '@/constants/colors';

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
  backButtonPadding?: number;
  hitSlop?: { top: number; bottom: number; left: number; right: number };
  style?: StyleProp<ViewStyle>;
}

/**
 * The small pink-arrow "back + centered title" row used at the top of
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
  titleFontSize = 20,
  titleFontWeight = '800',
  paddingVertical = 16,
  rightElement,
  rightSpacerWidth = 24,
  backButtonPadding = 0,
  hitSlop,
  style,
}: BackHeaderProps) {
  return (
    <View
      style={[
        styles.header,
        glowChromeSoft,
        {
          backgroundColor: theme.cardBg,
          paddingVertical,
        },
        style,
      ]}
    >
      <TouchableOpacity onPress={onBack} hitSlop={hitSlop} style={{ padding: backButtonPadding }}>
        <ArrowLeft color={theme.primary} size={24} />
      </TouchableOpacity>

      {title ? (
        <Text
          style={[
            styles.headerTitle,
            { color: theme.primary, fontSize: titleFontSize, fontWeight: titleFontWeight },
          ]}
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
    paddingHorizontal: 20,
    zIndex: 1,
  },
  headerTitle: {
    fontWeight: '800',
  },
});
