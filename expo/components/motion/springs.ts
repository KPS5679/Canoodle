/**
 * Shared spring settings so every animation in the app moves the same way:
 * quick to respond, settling in roughly 200-350ms, without visible bounce
 * unless it's a deliberate "pop".
 */
export const springs = {
  /** Press-in / press-out on tappable surfaces. */
  press: { speed: 40, bounciness: 0 },
  /** Things sliding to a new position (tab pill, segmented control). */
  slide: { tension: 260, friction: 26 },
  /** A small celebratory overshoot when something gets selected. */
  pop: { tension: 320, friction: 9 },
} as const;
