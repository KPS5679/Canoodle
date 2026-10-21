import { Image } from 'react-native';

const asset = (source: number): string => Image.resolveAssetSource(source).uri;

export interface PositionOption {
  id: string;
  label: string;
  icon: string;
}

/** Positions offered for Standard pins. 'other' stores the user's own text
 * in pins.position instead of this id. */
export const MULTIPLAYER_POSITIONS: PositionOption[] = [
  { id: 'missionary', label: 'Missionary', icon: asset(require('@/assets/images/missionary-position-icon.png')) },
  { id: 'doggy', label: 'Doggy', icon: asset(require('@/assets/images/doggy-position-icon.png')) },
  { id: 'cowgirl', label: 'Cowgirl', icon: asset(require('@/assets/images/cowgirl-position-icon.png')) },
  { id: '69', label: '69', icon: asset(require('@/assets/images/69-position-icon.png')) },
  { id: 'seedbump', label: 'Seedbump', icon: asset(require('@/assets/images/seedbump-position-icon.png')) },
  { id: 'other', label: 'Other', icon: asset(require('@/assets/images/other-position-icon.png')) },
];

/** Positions offered for Single Player pins. */
export const SINGLE_PLAYER_POSITIONS: PositionOption[] = [
  { id: 'position1', label: 'Position 1', icon: asset(require('@/assets/images/solo-male-position-icon.png')) },
  { id: 'position2', label: 'Position 2', icon: asset(require('@/assets/images/solo-female-position-icon.png')) },
];

export const OTHER_POSITION: PositionOption = MULTIPLAYER_POSITIONS[MULTIPLAYER_POSITIONS.length - 1];

/** The known position a stored pins.position value refers to, or Other for
 * custom text and anything unrecognised. */
export function findPosition(position: string | null | undefined): PositionOption {
  const key = position?.toLowerCase();
  return [...MULTIPLAYER_POSITIONS, ...SINGLE_PLAYER_POSITIONS].find((p) => p.id === key) ?? OTHER_POSITION;
}
