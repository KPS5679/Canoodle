import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

/**
 * Full-screen edge glow played once when Secret Diary mode is switched on -
 * a brief "only you can see this now" signal, modeled on the pink/orange
 * glow Claude desktop shows around the screen while it has computer
 * control. Four edge gradients (pink -> transparent) fade in, pulse once,
 * then fade out, after which `onDone` lets the parent unmount it.
 * `pointerEvents="none"` so it never intercepts touches.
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
const GLOW_COLOR_STRONG = 'rgba(224, 53, 110, 0.7)';
const GLOW_COLOR_MID = 'rgba(224, 53, 110, 0.22)';
const GLOW_COLOR_SOFT = 'rgba(224, 53, 110, 0)';
const FADE_IN_MS = 350;
const PULSE_MS = 700;
const FADE_OUT_MS = 1400;

export default function SecretDiaryGlow({ onDone }: { onDone: () => void }) {
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: FADE_IN_MS, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0.7, duration: PULSE_MS, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: PULSE_MS, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0, duration: FADE_OUT_MS, useNativeDriver: true }),
    ]);
    animation.start(({ finished }) => {
      if (finished) onDone();
    });
    return () => animation.stop();
  }, [opacity, onDone]);

  const gradientColors = [GLOW_COLOR_STRONG, GLOW_COLOR_MID, GLOW_COLOR_SOFT] as const;

  return (
    <Animated.View style={[styles.overlay, { opacity }]} pointerEvents="none">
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
    ...StyleSheet.absoluteFill,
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
