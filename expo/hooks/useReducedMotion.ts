import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** True when the user has turned on iOS/Android "Reduce Motion" - every
 * micro-animation in the app checks this and skips straight to its end
 * state. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (mounted) setReduced(value);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);
  return reduced;
}
