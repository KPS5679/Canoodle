// Colors that mean the same thing everywhere - a gold medal or a filled
// star shouldn't change hue. Spread into the theme below so call sites keep
// using the familiar `theme.xyz` pattern instead of a second import.
export const semanticColors = {
  starRating: '#FFB800',
  pinSinglePlayer: '#4169E1',
  pinStandard: '#FF1493',
  danger: '#E74C3C',
  medalGold: '#FFD700',
  medalSilver: '#C0C0C0',
  medalBronze: '#CD7F32',
};

export const pinkTheme = {
  primary: '#FF6B9D',
  secondary: '#FFB6D9',
  accent: '#FF4081',
  background: '#FFF5F9',
  cardBg: '#FFFFFF',
  text: '#2D1B2E',
  textSecondary: '#8B6A8F',
  border: '#FFD6E8',
  shadow: 'rgba(255, 107, 157, 0.2)',
  ...semanticColors,
};

export default {
  pink: pinkTheme,
};

/**
 * Soft ambient "glow chrome" - the everyday header/tab-bar treatment for
 * every account, standard regardless of privacy mode. This is deliberately
 * subtle: a colored shadow plus a hairline tinted border, meant to read as
 * "softly lit from the pink accent" rather than a harsh drop shadow.
 *
 * This is distinct from the much bigger, dramatic pulsing edge glow that
 * wraps the whole app only in Secret Diary mode (see
 * components/SecretDiaryGlow.tsx) - that one stays exclusive to Secret
 * Diary so it still means something when you see it. This one is everyone's
 * everyday look.
 */
export const glowChrome = {
  shadowColor: '#FF6B9D',
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: 0.45,
  shadowRadius: 14,
  elevation: 10,
  borderColor: 'rgba(255, 107, 157, 0.35)',
  borderWidth: 1,
};

/** Same idea, gentler - for smaller chrome (tab bar bar itself, chips, small
 * buttons) where the full-strength radius above would look muddy. */
export const glowChromeSoft = {
  shadowColor: '#FF6B9D',
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: 0.5,
  shadowRadius: 8,
  elevation: 6,
};

/** White glow behind the active tab bar icon, heart-shaped in the tab bar
 * itself - this token is just the shadow half of that effect. */
export const activeTabGlow = {
  shadowColor: '#FFFFFF',
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: 0.95,
  shadowRadius: 10,
  elevation: 8,
};

/**
 * The "soft-fade island" chrome: a floating pink glow standing in for a
 * hard-edged bar, used behind the tab bar and every main screen's header
 * title/action buttons (see components/GlowIsland.tsx). React Native has
 * no real background blur without a native module, so this approximates
 * one with a semi-transparent fill plus a wide, soft shadow - the same
 * shadow-as-glow trick `activeTabGlow` above already uses, just applied to
 * a bigger shape so the pill's own edges read as soft rather than a line.
 */
export const islandFill = 'rgba(255, 90, 150, 0.72)';
export const islandGlow = {
  shadowColor: '#FF5A96',
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: 0.5,
  shadowRadius: 22,
  elevation: 12,
};
