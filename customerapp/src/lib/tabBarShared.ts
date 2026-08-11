import { makeMutable } from 'react-native-reanimated';

let _tabBarSharedValue: ReturnType<typeof makeMutable<number>> | null = null;

export const getTabBarSharedValue = () => {
  if (!_tabBarSharedValue) {
    _tabBarSharedValue = makeMutable(0);
  }
  return _tabBarSharedValue;
};

