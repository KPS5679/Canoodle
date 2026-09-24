import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

/**
 * Ambient full-screen edge glow shown whenever Secret Diary mode is active -
 * a persistent visual reminder (deliberately app-wide, not just on the
 * profile screen) that pins/insights are locked to "only you," modeled on
 * the pink/orange glow Claude desktop shows around the screen while it has
 * computer control. Four edge gradients (pink -> transparent) plus a slow
 * breathing opacity pulse. `pointerEvents="none"` so it never intercepts
 * touches - it's purely decorative and sits above the app in the layout.
 *
 * Each edge is sized with top/left/right/bottom instead of a fixed pixel
 * width/height from Dimensions.get('window') - that way it always spans
 * however big the actual overlay container turns out to be, rather than
 * trusting a snapshot of the window size taken at module load (which is
 * also why GestureHandlerRootView needs `style={{ flex: 1 }}` in
 * app/_layout.tsx - without it, this overlay's own container can end up
 * the wrong size and only part of the glow would ever be visible).
 */

const GLOW_SIZE = 56;
const GLOW_COLOR_STRONG = 'rgba(255, 45, 120, 0.75)';
const GLOW_COLOR_MID = 'rgba(255, 45, 120, 0.25)';
const GLOW_COLOR_SOFT = 'rgba(255, 45, 120, 0)';
const PULSE_DURATION_MS = 1800;

export default function SecretDiaryGlow() {
  const pulse = useRef(new Animated.Value(0.7)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: PULSE_DURATION_MS,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.7,
          duration: PULSE_DURATION_MS,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const gradientColors = [GLOW_COLOR_STRONG, GLOW_COLOR_MID, GLOW_COLOR_SOFT] as const;

  return (
    <Animated.View style={[styles.overlay, { opacity: pulse }]} pointerEvents="none">
      <LinearGradient
        colors={gradientColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.edge, styles.top]}
      />
      <LinearGradient
        colors={gradientColors}
        start={{ x: 0, y: 1 }}
        end={{ x: 0, y: 0 }}
        style={[styles.edge, styles.bottom]}
      />
      <LinearGradient
        colors={gradientColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.edge, styles.left]}
      />
      <LinearGradient
        colors={gradientColors}
        start={{ x: 1, y: 0 }}
        end={{ x: 0, y: 0 }}
        style={[styles.edge, styles.right]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    elevation: 9999,
  },
  edge: {
    position: 'absolute',
  },
  top: {
    top: 0,
    left: 0,
    right: 0,
    height: GLOW_SIZE,
  },
  bottom: {
    bottom: 0,
    left: 0,
    right: 0,
    height: GLOW_SIZE,
  },
  left: {
    top: 0,
    bottom: 0,
    left: 0,
    width: GLOW_SIZE,
  },
  right: {
    top: 0,
    bottom: 0,
    right: 0,
    width: GLOW_SIZE,
  },
});
