import { Image } from 'react-native';

const doggyPositionIcon = Image.resolveAssetSource(require('@/assets/images/doggy-position-icon.png')).uri;
const otherPositionIcon = Image.resolveAssetSource(require('@/assets/images/other-category-icon.png')).uri;

export interface PositionOption {
  id: string;
  label: string;
  icon: string;
}

/** Positions offered for Standard pins. 'other' stores the user's own text
 * in pins.position instead of this id. */
export const MULTIPLAYER_POSITIONS: PositionOption[] = [
  { id: 'missionary', label: 'Missionary', icon: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/wjlzk8ke65lz2v49gdtq3' },
  { id: 'doggy', label: 'Doggy', icon: doggyPositionIcon },
  { id: 'cowgirl', label: 'Cowgirl', icon: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/4gkzwx9g8178azhzxqoty' },
  { id: '69', label: '69', icon: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/5p61150ij4fmouf31sxvx' },
  { id: 'other', label: 'Other', icon: otherPositionIcon },
];

/** Positions offered for Single Player pins. */
export const SINGLE_PLAYER_POSITIONS: PositionOption[] = [
  { id: 'position1', label: 'Position 1', icon: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/wpikc0g06ei65oyjnml8b' },
  { id: 'position2', label: 'Position 2', icon: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/v9f32j8o72psr4liapeyn' },
];

export const OTHER_POSITION: PositionOption = MULTIPLAYER_POSITIONS[MULTIPLAYER_POSITIONS.length - 1];

/** The known position a stored pins.position value refers to, or Other for
 * custom text and anything unrecognised. */
export function findPosition(position: string | null | undefined): PositionOption {
  const key = position?.toLowerCase();
  return [...MULTIPLAYER_POSITIONS, ...SINGLE_PLAYER_POSITIONS].find((p) => p.id === key) ?? OTHER_POSITION;
}
