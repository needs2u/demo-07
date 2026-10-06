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

// Space the bar leaves under its icons for the system navigation area.
// When the phone reports one (gesture pill or 3-button bar), exactly that
// much is left. When it reports none — gesture navigation with the pill
// hidden, or a phone with hardware keys — there is nothing down there to
// clear, so only a small margin is kept. This used to be floored at 20 for
// every phone, which left a visible empty band under the icons on exactly
// those phones.
const NO_SYSTEM_NAV_MARGIN = 6;
export const getTabBarBottomInset = (reportedBottomInset: number) =>
  reportedBottomInset > 0 ? reportedBottomInset : NO_SYSTEM_NAV_MARGIN;

// Total clear space a screen's scrollable content needs at the bottom to
// never sit under the tab bar, plus a little breathing room.
export const useBottomTabBarClearance = (extra: number = 20) => {
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();
  // Same getTabBarBottomInset() the bar itself uses (AppNavigator.tsx's
  // CustomTabBar): if the two disagreed, a screen's scroll content would be
  // padded for a different bar height than the one actually rendered.
  return getTabBarHeight(isTablet) + getTabBarBottomInset(insets.bottom) + extra;
};
