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
 * The "frosted glass island" chrome: a real background blur (see
 * components/GlowIsland.tsx, which uses expo-blur's BlurView) standing in
 * for a hard-edged bar, used for the tab bar and header action buttons. A
 * faint white tint keeps whatever map/feed content is behind the glass
 * from reading as too busy; the pink border stays visible even on Android,
 * where a View's elevation-based shadow always renders grey/black no
 * matter what shadowColor says (the shadowColor below only really shows
 * up on iOS).
 */
export const islandTint = 'rgba(255, 255, 255, 0.32)';
export const islandBorder = 'rgba(255, 107, 157, 0.45)';
export const islandGlow = {
  shadowColor: '#FF6B9D',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.35,
  shadowRadius: 20,
  elevation: 10,
};

/**
 * Icon/text color for chrome that floats directly over the map/feed
 * rather than sitting on its own opaque bar (header titles, tab bar icons,
 * header action icons) - brand pink when active/selected, a muted mauve
 * when not, so everything stays legible without needing a solid fill.
 */
export const chromeIconActive = pinkTheme.primary;
export const chromeIconInactive = '#B98CA3';
