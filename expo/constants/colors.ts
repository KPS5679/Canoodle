// Colors that mean the same thing regardless of which theme (pink/blue) is
// active - a gold medal or a filled star shouldn't change hue with game
// mode. Spread into both themes below so call sites keep using the familiar
// `theme.xyz` pattern instead of a second import.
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

export const blueTheme = {
  primary: '#5B9FFF',
  secondary: '#B3D4FF',
  accent: '#3D7FE0',
  background: '#F5F9FF',
  cardBg: '#FFFFFF',
  text: '#1B2D3E',
  textSecondary: '#6A7B8F',
  border: '#D6E6FF',
  shadow: 'rgba(91, 159, 255, 0.2)',
  ...semanticColors,
};

export default {
  pink: pinkTheme,
  blue: blueTheme,
};
