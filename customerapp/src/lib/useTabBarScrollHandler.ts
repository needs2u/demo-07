import { useAnimatedScrollHandler } from 'react-native-reanimated';

// Hide-on-scroll for the bottom tab bar was removed — the tab bar now stays
// permanently visible regardless of scroll direction/position. Screens still
// wire this handler into their ScrollView's onScroll prop (it must stay a
// Reanimated scroll handler, not a plain callback, for that to work), it
// just no longer does anything.
export const useTabBarScrollHandler = () => {
  return useAnimatedScrollHandler({
    onScroll: () => {},
  });
};
