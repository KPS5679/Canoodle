import React, { useEffect, useRef, useState } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';
import { springs } from '@/components/motion/springs';
import { useReducedMotion } from '@/hooks/useReducedMotion';

type PopOnSelectProps = {
  selected: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

/**
 * Gives a small, springy "pop" (up to ~6% larger, then settling) at the
 * moment something becomes selected - a chip, a card, a star. Nothing
 * happens on deselect or on first render.
 */
export default function PopOnSelect({ selected, style, children }: PopOnSelectProps) {
  const reducedMotion = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const wasSelected = useRef(selected);

  useEffect(() => {
    if (selected && !wasSelected.current && !reducedMotion) {
      scale.setValue(0.92);
      Animated.spring(scale, { toValue: 1, ...springs.pop, useNativeDriver: true }).start();
    }
    wasSelected.current = selected;
  }, [selected, scale, reducedMotion]);

  return <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>;
}
