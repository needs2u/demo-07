import { useAnimatedScrollHandler, useSharedValue, withTiming, Easing } from 'react-native-reanimated';
import { getTabBarSharedValue } from './tabBarShared';

export const useTabBarScrollHandler = () => {
  const lastOffset = useSharedValue(0);
  const tabBarSharedValue = getTabBarSharedValue();

  return useAnimatedScrollHandler({
    onScroll: (event) => {
      const currentOffset = event.contentOffset.y;
      const diff = currentOffset - lastOffset.value;

      // Ignore small movements to prevent accidental triggers (8px threshold)
      if (Math.abs(diff) > 8) {
        if (currentOffset <= 0) {
          // Always display when reaching the top of the page
          tabBarSharedValue.value = withTiming(0, {
            duration: 250,
            easing: Easing.inOut(Easing.cubic),
          });
        } else if (diff > 0 && currentOffset > 50) {
          // Scrolling down - start hiding immediately
          if (tabBarSharedValue.value !== 1) {
            tabBarSharedValue.value = withTiming(1, {
              duration: 235, // 220-250ms range
              easing: Easing.out(Easing.cubic), // Ease Out Cubic
            });
          }
        } else if (diff < 0) {
          // Scrolling up - immediately reveal
          if (tabBarSharedValue.value !== 0) {
            tabBarSharedValue.value = withTiming(0, {
              duration: 250, // 240-260ms range
              easing: Easing.inOut(Easing.cubic), // Ease In Out Cubic
            });
          }
        }
        lastOffset.value = currentOffset;
      }
    },
  });
};
