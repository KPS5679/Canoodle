import type { TextStyle, ViewStyle } from 'react-native';

/**
 * Type scale (SF Pro via the system font), modelled on Apple's text styles.
 * Display sizes get tighter tracking, small sizes a touch looser - the same
 * optical adjustments iOS makes - so headings read crisp and captions stay
 * legible.
 */
export const type = {
  largeTitle: { fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -0.8 },
  title1: { fontSize: 26, lineHeight: 32, fontWeight: '800', letterSpacing: -0.6 },
  title2: { fontSize: 21, lineHeight: 26, fontWeight: '700', letterSpacing: -0.4 },
  title3: { fontSize: 18, lineHeight: 23, fontWeight: '700', letterSpacing: -0.3 },
  headline: { fontSize: 16, lineHeight: 21, fontWeight: '600', letterSpacing: -0.2 },
  body: { fontSize: 16, lineHeight: 23, fontWeight: '400', letterSpacing: -0.1 },
  callout: { fontSize: 15, lineHeight: 20, fontWeight: '500', letterSpacing: -0.1 },
  subhead: { fontSize: 14, lineHeight: 19, fontWeight: '500', letterSpacing: 0 },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '500', letterSpacing: 0 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.1 },
  /** Small uppercase section labels ("ANALYTICS"). */
  overline: { fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
} satisfies Record<string, TextStyle>;

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 26,
  pill: 999,
};

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
};

/** Soft, natural shadows - a wide low-opacity blur rather than a hard edge. */
export const elevation = {
  card: {
    shadowColor: '#171215',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 14,
    elevation: 2,
  },
  raised: {
    shadowColor: '#171215',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 8,
  },
  /** Primary floating buttons - a tinted glow under the rose fill. */
  accent: {
    shadowColor: '#E0356E',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.32,
    shadowRadius: 16,
    elevation: 8,
  },
} satisfies Record<string, ViewStyle>;
