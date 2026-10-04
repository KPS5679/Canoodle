// Colors that mean the same thing everywhere - a gold medal or a filled
// star shouldn't change hue. Spread into the theme below so call sites keep
// using the familiar `theme.xyz` pattern instead of a second import.
export const semanticColors = {
  starRating: '#F5A524',
  pinSinglePlayer: '#5A67F2',
  pinStandard: '#E0356E',
  danger: '#E5484D',
  medalGold: '#C9970C',
  medalSilver: '#9EA2AB',
  medalBronze: '#B8733A',
};

/**
 * The app's palette. Warm off-white surfaces and near-black ink carry the
 * layout; the rose `primary` is the single accent, kept for what's active,
 * selected or tappable so it still means something when you see it.
 */
export const pinkTheme = {
  primary: '#E0356E',
  /** Soft rose tint - selected chips, avatar fallbacks, badges. */
  secondary: '#FCE8EF',
  accent: '#C21E57',
  background: '#FBF5F7',
  cardBg: '#FFFFFF',
  /** Inputs, segmented-control tracks, quiet fills on white - a soft blush
   * rather than grey, so even neutral areas keep a little warmth. */
  surfaceMuted: '#F8EDF1',
  text: '#171215',
  textSecondary: '#6E6369',
  textTertiary: '#A3989E',
  border: '#F0E3E9',
  /** 1px dividers between rows inside a card. */
  hairline: 'rgba(23, 18, 21, 0.08)',
  shadow: 'rgba(23, 18, 21, 0.08)',
  ...semanticColors,
};

/**
 * Soft pastel tints, each with a deeper `fg` for icons and text on top of
 * it. Used to give categories their own gentle color (analytics tiles,
 * podium places, settings rows) without competing with the rose accent.
 */
export const pastel = {
  blush: { bg: '#FDE7EE', fg: '#D23A6E' },
  peach: { bg: '#FDEBDF', fg: '#C8683A' },
  butter: { bg: '#FCF1D2', fg: '#A87A0C' },
  mint: { bg: '#E2F4EA', fg: '#2F8A5B' },
  sky: { bg: '#E3EEFB', fg: '#3D6FC4' },
  lavender: { bg: '#EEE7FB', fg: '#7655C9' },
} as const;

export type PastelName = keyof typeof pastel;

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
  shadowColor: '#171215',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.1,
  shadowRadius: 16,
  elevation: 6,
  borderColor: 'rgba(23, 18, 21, 0.06)',
  borderWidth: 1,
};

/** Same idea, gentler - for smaller chrome (tab bar bar itself, chips, small
 * buttons) where the full-strength radius above would look muddy. */
export const glowChromeSoft = {
  shadowColor: '#171215',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.08,
  shadowRadius: 10,
  elevation: 4,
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
export const islandTint = 'rgba(255, 255, 255, 0.72)';
export const islandBorder = 'rgba(255, 255, 255, 0.9)';
export const islandGlow = {
  shadowColor: '#171215',
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.12,
  shadowRadius: 24,
  elevation: 10,
};

/**
 * Icon/text color for chrome that floats directly over the map/feed
 * rather than sitting on its own opaque bar (header titles, tab bar icons,
 * header action icons) - brand pink when active/selected, a muted mauve
 * when not, so everything stays legible without needing a solid fill.
 */
export const chromeIconActive = pinkTheme.primary;
export const chromeIconInactive = '#8E8389';
