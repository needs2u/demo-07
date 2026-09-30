import { useWindowDimensions } from 'react-native';

// Same breakpoint/column philosophy as customerapp's src/lib/responsive.ts —
// screens should size themselves off actual available width (like water
// taking the shape of its container) instead of a fixed pixel/percentage
// grid that only looks right on one specific screen size.
const BREAKPOINTS = {
  smallTablet: 600,
  tablet: 840,
  largeTablet: 1024,
};

export const useResponsive = () => {
  const { width, height } = useWindowDimensions();
  const isTablet = width >= BREAKPOINTS.smallTablet;
  const isLargeTablet = width >= BREAKPOINTS.largeTablet;

  let gridColumns = 2;
  if (isLargeTablet) {
    gridColumns = 4;
  } else if (width >= BREAKPOINTS.tablet) {
    gridColumns = 3;
  }

  // Same idea as customerapp's src/lib/responsive.ts maxContentWidth — on a
  // tablet, cap a screen's main content column instead of letting it stretch
  // edge-to-edge, and center it. `layout.maxContentWidth` mirrors that shape
  // so screens can use the identical `isTablet ? { width: layout.maxContentWidth,
  // alignSelf: 'center' } : undefined` pattern already used across the app.
  const maxContentWidth = isTablet ? 580 : width * 0.92;
  const layout = { maxContentWidth };

  return { width, height, isTablet, isLargeTablet, gridColumns, layout };
};

export default useResponsive;
