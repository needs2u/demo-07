
// Breakpoints representing device classes
export const BREAKPOINTS = {
  compact: 360,     // Small devices (e.g. iPhone SE, older Android)
  phone: 600,       // Standard smartphones
  smallTablet: 720, // Large phablets / small tablets (e.g. Nexus 7, iPad Mini portrait)
  tablet: 840,      // Standard tablets (e.g. iPad, standard Android tablets)
  largeTablet: 1024, // Large tablets (e.g. iPad Pro 11"/12.9" portrait, foldables)
  desktop: 1200,    // Extra large viewports or landscape tablets
};

// Design system spacing tokens (base values for mobile)
export const SPACING_TOKENS = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  '2xl': 40,
  '3xl': 48,
};

// Guideline sizes based on standard mobile phone (iPhone 11/12/13/14 layout baseline)
const GUIDELINE_BASE_WIDTH = 375;
const GUIDELINE_BASE_HEIGHT = 812;

/**
 * Basic scaling based on width
 */
export const scaleSize = (size: number, width: number): number => {
  return (width / GUIDELINE_BASE_WIDTH) * size;
};

/**
 * Basic scaling based on height
 */
export const verticalScaleSize = (size: number, height: number): number => {
  return (height / GUIDELINE_BASE_HEIGHT) * size;
};

/**
 * Moderate scaling to prevent elements from scaling up too fast on tablets.
 * factor controls the amount of resizing (0.5 means resized value is cut in half).
 */
export const moderateScaleSize = (size: number, width: number, factor = 0.5): number => {
  // If it's a tablet, cap the maximum scaling size to avoid huge screens
  const limitWidth = Math.min(width, 768);
  return size + (scaleSize(size, limitWidth) - size) * factor;
};

export const moderateVerticalScaleSize = (size: number, height: number, factor = 0.5): number => {
  const limitHeight = Math.min(height, 1024);
  return size + (verticalScaleSize(size, limitHeight) - size) * factor;
};

/**
 * Get dynamic layout properties based on screen dimensions
 */
export const getResponsiveLayout = (width: number, height: number, fontScale: number) => {
  const isLandscape = width > height;
  const portraitWidth = isLandscape ? height : width;

  // Determine device class
  let deviceClass: 'compact' | 'phone' | 'smallTablet' | 'tablet' | 'largeTablet' | 'desktop' = 'phone';
  if (portraitWidth < BREAKPOINTS.compact) {
    deviceClass = 'compact';
  } else if (portraitWidth < BREAKPOINTS.phone) {
    deviceClass = 'phone';
  } else if (portraitWidth < BREAKPOINTS.smallTablet) {
    deviceClass = 'smallTablet';
  } else if (portraitWidth < BREAKPOINTS.tablet) {
    deviceClass = 'tablet';
  } else if (portraitWidth < BREAKPOINTS.largeTablet) {
    deviceClass = 'largeTablet';
  } else {
    deviceClass = 'desktop';
  }

  const isTablet = ['smallTablet', 'tablet', 'largeTablet', 'desktop'].includes(deviceClass);
  const isLargeTablet = ['largeTablet', 'desktop'].includes(deviceClass);

  // Dynamic grids configuration
  let gridColumns = 2;
  if (isLargeTablet) {
    gridColumns = 4;
  } else if (isTablet) {
    gridColumns = 3;
  } else if (portraitWidth >= 400) {
    gridColumns = 2;
  } else {
    gridColumns = 2;
  }

  // Scaling factors for font size and padding
  const scaleMultiplier = isTablet ? (isLargeTablet ? 1.4 : 1.2) : (deviceClass === 'compact' ? 0.85 : 1.0);

  // Get spacing scaled for the screen
  const getSpacing = (token: keyof typeof SPACING_TOKENS): number => {
    const baseValue = SPACING_TOKENS[token];
    return Math.round(baseValue * scaleMultiplier);
  };

  // Typography Scaling Helper with Dynamic Type support
  const getFontSize = (baseSize: number): number => {
    // Sized for the screen width only. The phone's "Font size" setting is
    // applied by <Text> itself; multiplying by fontScale here as well applied
    // it twice (1.3x became 1.69x), which is what overflowed cards on phones
    // set to a larger font.
    return Math.round(moderateScaleSize(baseSize, width, 0.4));
  };

  // Get modal/sheet responsive width and height
  const maxContentWidth = isTablet ? 580 : width * 0.92;
  const isSplitScreen = isTablet && isLandscape;

  return {
    isLandscape,
    deviceClass,
    isTablet,
    isLargeTablet,
    gridColumns,
    scaleMultiplier,
    spacing: {
      xs: getSpacing('xs'),
      sm: getSpacing('sm'),
      md: getSpacing('md'),
      lg: getSpacing('lg'),
      xl: getSpacing('xl'),
      '2xl': getSpacing('2xl'),
      '3xl': getSpacing('3xl'),
    },
    // Sizes aligned to the typography spec's scale matrix (Hero Display
    // 32-36, Page Header H1 24-28, Section Title H2 18-20, Card Title H3
    // 15-16, Body-Small 13, Caption/Tiny 10-11) — adjusted the handful that
    // sat outside their matching range (titleLarge, title1, title3); the
    // rest already landed inside their bracket so were left as-is.
    typography: {
      titleLarge: getFontSize(34),
      title1: getFontSize(26),
      title2: getFontSize(20),
      title3: getFontSize(16),
      headline: getFontSize(16),
      subheadline: getFontSize(14),
      body: getFontSize(15),
      caption: getFontSize(12),
      small: getFontSize(11),
    },
    layout: {
      maxContentWidth,
      isSplitScreen,
      borderRadius: (baseRadius: number) => Math.round(baseRadius * scaleMultiplier),
      iconSize: (baseSize: number) => Math.round(baseSize * scaleMultiplier),
    }
  };
};
