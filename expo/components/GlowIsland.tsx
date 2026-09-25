import React from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { islandTint, islandBorder, islandGlow } from '@/constants/colors';

type GlowIslandProps = {
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
};

/**
 * The app's floating "frosted glass island" chrome - a genuine background
 * blur (expo-blur's BlurView) of whatever map/feed content sits behind it,
 * inside a soft pink-bordered pill with a gentle pink shadow glow around
 * the outside. This replaced an earlier version that faked the blur with
 * just a flat semi-transparent fill + shadow, which on-device rendered as
 * a plain white shape with no actual glass/blur effect.
 *
 * Usage: wrap it AROUND the pill's real content (icon/text/row of tab
 * buttons) - `style` is applied to the inner clipped layer that holds the
 * blur and your children (so padding/flexDirection/width go there), while
 * sizing/positioning props like margin belong on a wrapper around this
 * component instead, so the outer shadow shape isn't thrown off.
 */
export default function GlowIsland({ borderRadius = 24, style, children }: GlowIslandProps) {
  return (
    <View style={[styles.shadowWrap, { borderRadius }, islandGlow]}>
      <View style={[styles.clip, { borderRadius, borderColor: islandBorder }, style]}>
        <BlurView intensity={45} tint="light" style={StyleSheet.absoluteFillObject} />
        <View style={[StyleSheet.absoluteFillObject, { backgroundColor: islandTint }]} />
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadowWrap: {
    // No background of its own - it exists only to own the shadow, so the
    // shadow's bounding box hugs the clipped glass pill exactly.
  },
  clip: {
    overflow: 'hidden',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
