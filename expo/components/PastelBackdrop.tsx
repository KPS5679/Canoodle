import React from 'react';
import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

/**
 * A soft blush-to-lavender wash behind the top of a screen, fading into
 * the page background. Purely decorative - place it as the first child of
 * the screen's root so content draws over it.
 */
export default function PastelBackdrop({ height = 320 }: { height?: number }) {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={['#FCE1EB', '#F6E6F7', 'rgba(251, 245, 247, 0)']}
      locations={[0, 0.45, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0.35, y: 1 }}
      style={[styles.backdrop, { height }]}
    />
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
});
