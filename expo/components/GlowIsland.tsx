import React from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { islandFill, islandGlow } from '@/constants/colors';

type GlowIslandProps = {
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * The app's floating "soft-fade island" chrome - replaces the old solid
 * header/tab-bar bars with a pink glow that has no hard edge. React Native
 * can't blur a view's own background without a native module, so this
 * fakes it with a semi-transparent fill plus a wide, soft shadow (the same
 * shadow-as-glow trick the active tab icon's heart halo already uses).
 *
 * Usage: drop it in as the FIRST child of a relatively-positioned
 * container sized by its own content (padding, not fixed dimensions) -
 * `pointerEvents="none"` means it never steals touches from whatever real
 * content (text, icons, a TouchableOpacity) renders after it.
 */
export default function GlowIsland({ borderRadius = 24, style }: GlowIslandProps) {
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFillObject,
        { backgroundColor: islandFill, borderRadius },
        islandGlow,
        style,
      ]}
    />
  );
}
