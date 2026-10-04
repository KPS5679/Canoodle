import React, { useEffect, useState } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from '@/hooks/useReducedMotion';

type FadeInViewProps = {
  /** Stagger: wait this long before starting (ms). */
  delay?: number;
  /** How far it rises into place (px). Keep it small. */
  offset?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

/**
 * Content arrives with a soft fade and a short rise, once, when it first
 * mounts. Used sparingly - the first few items of a screen - so a screen
 * feels like it settles into place rather than snapping in.
 */
export default function FadeInView({ delay = 0, offset = 10, style, children }: FadeInViewProps) {
  const reducedMotion = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reducedMotion) {
      progress.setValue(1);
      return;
    }
    Animated.timing(progress, {
      toValue: 1,
      duration: 380,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [progress, delay, reducedMotion]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [offset, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
