import React from 'react';
import { View, Text, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';

type AvatarProps = {
  uri?: string | null;
  name?: string | null;
  size?: number;
  /** Rose gradient ring around the photo, for the profile header. */
  ring?: boolean;
  style?: StyleProp<ViewStyle>;
};

// Soft rose gradients for the no-photo fallback, picked per name so the
// same person always gets the same one.
const FALLBACKS: [string, string][] = [
  ['#FBD3E0', '#F4A3BF'],
  ['#FDE2D5', '#F6B49A'],
  ['#E9DDFB', '#C6B0F2'],
  ['#D9E6FB', '#A9C1F2'],
  ['#FBE7C8', '#F2C67F'],
];

function pickFallback(name: string): [string, string] {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return FALLBACKS[Math.abs(hash) % FALLBACKS.length];
}

/**
 * Round profile picture used everywhere a person appears. Falls back to the
 * first letter of their name on a soft gradient instead of a flat block.
 */
export default function Avatar({ uri, name, size = 40, ring = false, style }: AvatarProps) {
  const initial = (name?.trim()[0] ?? '?').toUpperCase();
  const [from, to] = pickFallback(name ?? '');
  // Ring, then a white gap of the same width, then the photo.
  const ringWidth = ring ? Math.max(2, Math.round(size * 0.03)) : 0;
  const inner = size - ringWidth * 4;

  const face = uri ? (
    <Image source={{ uri }} style={{ width: inner, height: inner, borderRadius: inner / 2 }} contentFit="cover" transition={150} />
  ) : (
    <LinearGradient
      colors={[from, to]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.fallback, { width: inner, height: inner, borderRadius: inner / 2 }]}
    >
      <Text style={[styles.initial, { fontSize: inner * 0.42 }]}>{initial}</Text>
    </LinearGradient>
  );

  if (!ring) return <View style={style}>{face}</View>;

  return (
    <LinearGradient
      colors={['#F25C8B', '#E0356E', '#F59E6B']}
      start={{ x: 0, y: 1 }}
      end={{ x: 1, y: 0 }}
      style={[{ width: size, height: size, borderRadius: size / 2, padding: ringWidth }, style]}
    >
      <View style={[styles.ringGap, { borderRadius: (size - ringWidth * 2) / 2, padding: ringWidth }]}>
        {face}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    color: '#FFFFFF',
    fontWeight: '700',
    letterSpacing: -0.3,
    textShadowColor: 'rgba(0, 0, 0, 0.08)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  ringGap: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
