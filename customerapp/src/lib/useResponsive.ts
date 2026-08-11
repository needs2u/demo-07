import { useWindowDimensions } from 'react-native';
import { getResponsiveLayout } from './responsive';

export const useResponsive = () => {
  const { width, height, fontScale } = useWindowDimensions();
  
  const layout = getResponsiveLayout(width, height, fontScale);
  
  return {
    width,
    height,
    fontScale,
    ...layout,
  };
};

export default useResponsive;
