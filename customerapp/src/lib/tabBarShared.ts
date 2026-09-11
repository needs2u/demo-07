import { makeMutable } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

let _tabBarSharedValue: ReturnType<typeof makeMutable<number>> | null = null;

export const getTabBarSharedValue = () => {
  if (!_tabBarSharedValue) {
    _tabBarSharedValue = makeMutable(0);
  }
  return _tabBarSharedValue;
};

// Single source of truth for the floating pill tab bar's own geometry
// (AppNavigator.tsx's CustomTabBar reads these too) — screens computing
// how much bottom padding their scroll content needs to clear the bar
// import this instead of hardcoding a guessed number, so a future tweak
// to the bar's height/offset doesn't silently leave every screen's
// content padding stale (which is exactly how it went hidden under the
// bar before this).
export const TAB_BAR_HEIGHT = 68;
export const TAB_BAR_BOTTOM_OFFSET = 32;

// Total clear space a screen's scrollable content needs at the bottom to
// never sit under the floating tab bar, plus a little breathing room.
export const useBottomTabBarClearance = (extra: number = 20) => {
  const insets = useSafeAreaInsets();
  return TAB_BAR_BOTTOM_OFFSET + TAB_BAR_HEIGHT + insets.bottom + extra;
};
