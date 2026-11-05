/**
 * Colour themes for the stats card (components/StatsCard.tsx). Each theme
 * has a Together face and a Solo face so the flip still shows a change.
 * Pastel themes use dark text on a soft gradient, like the app's chips;
 * Bold keeps the original saturated look with white text.
 */
export interface CardFace {
  colors: readonly [string, string, string];
  /** Numbers, the flip pill and the QR code. */
  accent: string;
  /** Headings and fact values. */
  ink: string;
  /** Labels and the scope line. */
  muted: string;
  /** Stat tiles and the flip pill background. */
  tile: string;
}

export interface CardTheme {
  id: string;
  name: string;
  together: CardFace;
  solo: CardFace;
}

const INK = '#2D1B2E';
const MUTED = 'rgba(45, 27, 46, 0.62)';
const TILE = 'rgba(255, 255, 255, 0.62)';

const pastelFace = (from: string, to: string, accent: string): CardFace => ({
  colors: [from, to, to],
  accent,
  ink: INK,
  muted: MUTED,
  tile: TILE,
});

const blush = pastelFace('#FDE7EE', '#F8C8DA', '#D23A6E');
const lavender = pastelFace('#EEE7FB', '#D9CBF6', '#7655C9');
const peach = pastelFace('#FDEBDF', '#F8D0B6', '#C8683A');
const butter = pastelFace('#FCF1D2', '#F5DFA0', '#A87A0C');
const mint = pastelFace('#E2F4EA', '#C2E7D2', '#2F8A5B');
const sky = pastelFace('#E3EEFB', '#C6DAF5', '#3D6FC4');

export const CARD_THEMES: CardTheme[] = [
  { id: 'blush', name: 'Blush', together: blush, solo: lavender },
  { id: 'peach', name: 'Peach', together: peach, solo: butter },
  { id: 'mint', name: 'Mint', together: mint, solo: sky },
  { id: 'sky', name: 'Sky', together: sky, solo: lavender },
  { id: 'lavender', name: 'Lavender', together: lavender, solo: blush },
  {
    id: 'bold',
    name: 'Bold',
    together: { colors: ['#FF8AB4', '#E0356E', '#B8235A'], accent: '#B8235A', ink: '#FFFFFF', muted: 'rgba(255, 255, 255, 0.85)', tile: 'rgba(255, 255, 255, 0.18)' },
    solo: { colors: ['#B9A2F5', '#7655C9', '#553A9E'], accent: '#553A9E', ink: '#FFFFFF', muted: 'rgba(255, 255, 255, 0.85)', tile: 'rgba(255, 255, 255, 0.18)' },
  },
];

export const DEFAULT_CARD_THEME = CARD_THEMES[0];

export function findCardTheme(id: string | null | undefined): CardTheme {
  return CARD_THEMES.find((theme) => theme.id === id) ?? DEFAULT_CARD_THEME;
}
