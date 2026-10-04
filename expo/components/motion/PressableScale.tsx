import React, { useState } from 'react';
import { Animated, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { springs } from '@/components/motion/springs';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** How far it shrinks while held. 0.97 suits cards, 0.92 small buttons. */
  activeScale?: number;
};

/**
 * Drop-in replacement for TouchableOpacity on cards and buttons: instead of
 * fading, it settles slightly into the screen while pressed and springs
 * back on release - the same physical feel as iOS's own controls.
 */
export default function PressableScale({
  style,
  activeScale = 0.97,
  onPressIn,
  onPressOut,
  disabled,
  children,
  ...rest
}: PressableScaleProps) {
  const reducedMotion = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));

  const animateTo = (toValue: number) => {
    if (reducedMotion) return;
    Animated.spring(scale, { toValue, ...springs.press, useNativeDriver: true }).start();
  };

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={(e) => {
        animateTo(activeScale);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        animateTo(1);
        onPressOut?.(e);
      }}
      style={[style, { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}
