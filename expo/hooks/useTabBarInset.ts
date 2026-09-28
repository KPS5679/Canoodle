import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Fixed height of the floating tab island in app/(tabs)/_layout.tsx. */
export const TAB_ISLAND_HEIGHT = 76;

/** Gap between the island and the bottom edge when there's no home
 * indicator inset to sit above. */
const MIN_ISLAND_BOTTOM_GAP = 14;

/** How far the island sits above the bottom of the screen. */
export function useTabIslandBottom(): number {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom, MIN_ISLAND_BOTTOM_GAP);
}

/**
 * The tab island floats over the tab screens (their content runs all the
 * way to the bottom edge underneath it), so anything anchored to the bottom
 * or the end of a scroll view needs this much room to stay visible: the
 * distance from the bottom of the screen to the top of the island.
 */
export function useTabBarInset(): number {
  return useTabIslandBottom() + TAB_ISLAND_HEIGHT;
}
