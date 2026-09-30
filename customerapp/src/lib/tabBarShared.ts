import { makeMutable } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import useResponsive from './useResponsive';

let _tabBarSharedValue: ReturnType<typeof makeMutable<number>> | null = null;

export const getTabBarSharedValue = () => {
  if (!_tabBarSharedValue) {
    _tabBarSharedValue = makeMutable(0);
  }
  return _tabBarSharedValue;
};

// Single source of truth for the tab bar's own geometry (AppNavigator.tsx's
// CustomTabBar reads these too) — screens computing how much bottom padding
// their scroll content needs to clear the bar import this instead of
// hardcoding a guessed number, so a future tweak to the bar's height
// doesn't silently leave every screen's content padding stale (which is
// exactly how it went hidden under the bar before this).
// Base (phone) size — kept as a plain constant for any non-hook caller that
// only ever ran on phone-shaped layouts. The bar now docks flush with
// bottom: 0 (no floating offset above the screen edge) and its own height
// already includes the system gesture-bar/home-indicator inset, so
// clearance is just this height plus that same inset.
export const TAB_BAR_HEIGHT = 68;

// Every other measurement in the tab bar itself (icon size, button height,
// font size, padding) already scales for tablets — this didn't, so the bar
// looked proportionally thin next to everything else once on a tablet.
// Same ~1.15x ratio the rest of the bar already uses.
export const getTabBarHeight = (isTablet: boolean) => (isTablet ? 78 : TAB_BAR_HEIGHT);

// Total clear space a screen's scrollable content needs at the bottom to
// never sit under the tab bar, plus a little breathing room.
export const useBottomTabBarClearance = (extra: number = 20) => {
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();
  // Math.max(insets.bottom, 20): must match AppNavigator.tsx's CustomTabBar
  // safeBottomInset floor exactly — insets.bottom is unreliable (reports 0
  // on some Android devices/OS versions even with a real gesture-nav area),
  // and if this hook and the bar itself disagreed on the floor, a screen's
  // scroll content could be padded for a shorter bar than what's actually
  // rendered, sitting partly hidden behind it again.
  return getTabBarHeight(isTablet) + Math.max(insets.bottom, 20) + extra;
};
