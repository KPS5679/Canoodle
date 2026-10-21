import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Animated, Easing } from 'react-native';
import { useReducedMotion } from '@/hooks/useReducedMotion';

/** A breakdown bar that grows from the left when it appears or changes,
 * slightly staggered down the list. */
export default function GrowBar({ percentage, color, track, index }: { percentage: number; color: string; track: string; index: number }) {
  const reducedMotion = useReducedMotion();
  const [grow] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  useEffect(() => {
    if (reducedMotion) {
      grow.setValue(1);
      return;
    }
    grow.setValue(0);
    Animated.timing(grow, {
      toValue: 1,
      duration: 520,
      delay: 60 + index * 35,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [percentage, grow, index, reducedMotion]);
  return (
    <View style={[styles.bar, { backgroundColor: track }]}>
      <Animated.View
        style={[
          styles.barFill,
          { backgroundColor: color, width: `${percentage}%`, transformOrigin: 'left center', transform: [{ scaleX: grow }] },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
  },
});
