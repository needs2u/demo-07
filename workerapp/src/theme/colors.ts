// Design system color tokens for Needs2U Partner App
export const COLORS = {
  // Primary Brand Colors
  primary: '#14336B', // Deep navy — main brand color, headers, primary buttons
  primaryDark: '#0F2A5C', // Pressed states, gradients
  primaryLight: '#dce5f4', // Soft blue tint for light fills
  primaryLightHover: '#b8cbe5', // Hover/Active Blue
  
  // Secondary / Accent Colors
  secondary: '#0F172A', // Deep Slate / Dark mode background elements
  accent: '#2E63E7', // Links, active tabs, secondary CTAs
  accentLight: '#e4ecfd',
  
  // Neutral Colors (Backgrounds, Cards, Borders)
  background: '#F4F7FC', // Screen background instead of white
  surface: '#FFFFFF', // Cards sitting on top of background
  border: '#E6ECF5', // Card borders, dividers
  borderLight: '#F0F3FA', // Very soft border
  
  // Status Colors
  success: '#16A34A', // Earnings, confirmations, "verified" badges
  successLight: '#d1f0db',
  warning: '#EA7A2E', // Pending states, alerts
  warningLight: '#fde8d3',
  danger: '#E4483D', // Delete actions, errors
  dangerLight: '#fce0de',
  info: '#2E63E7',
  infoLight: '#e4ecfd',
  
  // Text Colors
  textPrimary: '#16233B', // Replace pure black text
  textSecondary: '#7A869C', // Subtitles, captions, placeholder text
  textMuted: '#9AA8BF', // Very secondary details
  textLight: '#FFFFFF', // White text / text on navy backgrounds
  textOnPrimary: '#FFFFFF', // Text on primary-colored backgrounds
  
  // Custom Shadows
  shadowSm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
  shadowMd: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
  shadowLg: '0 10px 15px -3px rgba(0, 0, 0, 0.05), 0 4px 6px -2px rgba(0, 0, 0, 0.02)',
  shadowGreen: '0 10px 15px -3px rgba(20, 51, 107, 0.15), 0 4px 6px -2px rgba(20, 51, 107, 0.10)',
};

export const TYPOGRAPHY = {
  fontFamily: 'Montserrat_400Regular',
  sizes: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    xxl: 24,
    heading: 32,
  },
};
