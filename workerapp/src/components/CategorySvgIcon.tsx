import React from 'react';
import Svg, { Path, Rect, Circle, Ellipse, G } from 'react-native-svg';

// Ported from customerapp/src/screens/HomeScreen.tsx's CategorySvgIcon so the
// worker app's category picker matches the exact illustrations customers see
// for the same 7 top-level categories, instead of generic line icons.
export type CategoryIconType = 'house' | 'skilled' | 'daily' | 'apartment' | 'rentals' | 'delivery' | 'briefcase';

export const CATEGORY_ICON_TYPE_MAP: Record<string, CategoryIconType> = {
  'house-workers': 'house',
  'house_workers': 'house',
  'skilled-professionals': 'skilled',
  'skilled_professionals': 'skilled',
  'daily-workers': 'daily',
  'daily_workers': 'daily',
  'apartment-community': 'apartment',
  'apartment_community': 'apartment',
  'rentals': 'rentals',
  'delivery-logistics': 'delivery',
  'delivery_logistics': 'delivery',
  'cat_delivery_logistics': 'delivery',
  'b2b': 'briefcase',
};

export const getCategoryIconType = (id: string): CategoryIconType => CATEGORY_ICON_TYPE_MAP[id] || 'briefcase';

export const CategorySvgIcon: React.FC<{ type: CategoryIconType; color: string; size?: number }> = ({ type, color, size = 32 }) => {
  switch (type) {
    case 'house':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Path d="M12,22 C12,13 36,13 36,22" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
          <Path d="M28,14 L34,14 L32,22 L26,22 Z" fill="#94A3B8" />
          <Path d="M30,14 L32,10 L35,12 L33,14 Z" fill="#64748B" />
          <Path d="M29,12 L26,14" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
          <Path d="M15,22 L33,22 L30,40 L18,40 Z" fill={color} />
          <Ellipse cx="24" cy="22" rx="9" ry="2.2" fill="#D97706" />
          <Circle cx="16" cy="16" r="2.5" fill="#38BDF8" opacity={0.7} />
          <Circle cx="22" cy="14" r="1.5" fill="#38BDF8" opacity={0.6} />
        </Svg>
      );
    case 'skilled':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <G transform="rotate(45 24 24)">
            <Rect x="8" y="21" width="14" height="6" rx="2" fill="#1E293B" />
            <Rect x="22" y="23" width="14" height="2" fill="#94A3B8" />
            <Path d="M36,22.5 L38,24 L36,25.5 Z" fill="#475569" />
          </G>
          <G transform="rotate(-45 24 24)">
            <Rect x="12" y="22.5" width="24" height="3" rx="1" fill={color} />
            <Circle cx="12" cy="24" r="5.5" fill={color} />
            <Rect x="8" y="22" width="4" height="4" fill="#EFF6FF" />
            <Circle cx="36" cy="24" r="4.5" fill={color} />
          </G>
        </Svg>
      );
    case 'daily':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Path d="M12,42 C12,33 16,31 24,31 C32,31 36,33 36,42" fill={color} />
          <Rect x="22" y="27" width="4" height="4" fill="#FDBA74" />
          <Circle cx="24" cy="22" r="7" fill="#FDBA74" />
          <Path d="M15,18 C15,10 20,9 24,9 C28,9 33,10 33,18 Z" fill="#F59E0B" />
          <Path d="M12,18 C12,17.5 36,17.5 36,18 C36,19 12,19 12,18 Z" fill="#D97706" />
          <Rect x="22" y="10" width="4" height="4" rx="0.5" fill="#D97706" />
        </Svg>
      );
    case 'apartment':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Rect x="12" y="20" width="10" height="20" rx="1.5" fill="#94A3B8" />
          <Rect x="24" y="12" width="12" height="28" rx="2" fill={color} />
          <Rect x="15" y="24" width="4" height="2" rx="0.5" fill="#FFFFFF" />
          <Rect x="15" y="28" width="4" height="2" rx="0.5" fill="#FFFFFF" />
          <Rect x="15" y="32" width="4" height="2" rx="0.5" fill="#FFFFFF" />
          <Rect x="28" y="17" width="4" height="3.5" rx="0.5" fill="#FFFFFF" />
          <Rect x="28" y="23" width="4" height="3.5" rx="0.5" fill="#FFFFFF" />
          <Rect x="28" y="29" width="4" height="3.5" rx="0.5" fill="#FFFFFF" />
          <Rect x="28" y="35" width="4" height="3.5" rx="0.5" fill="#FFFFFF" />
        </Svg>
      );
    case 'rentals':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Path d="M14,24 L24,14 L34,24 L34,40 L14,40 Z" fill={color} />
          <Path d="M11,24 L24,11 L37,24" fill="none" stroke="#7C3AED" strokeWidth="3" strokeLinecap="round" />
          <Rect x="21" y="30" width="6" height="10" rx="1" fill="#FFFFFF" />
          <Rect x="22" y="20" width="4" height="4" rx="0.5" fill="#FFFFFF" />
        </Svg>
      );
    case 'delivery':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Path d="M30,22 L37,25 L37,34 L30,34 Z" fill="#047857" />
          <Rect x="30" y="25" width="5" height="4" fill="#E2E8F0" />
          <Rect x="10" y="18" width="22" height="16" rx="2" fill={color} />
          <Circle cx="16" cy="34" r="3.5" fill="#1E293B" />
          <Circle cx="31" cy="34" r="3.5" fill="#1E293B" />
          <Path d="M6,22 L8,22" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
          <Path d="M4,27 L7,27" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
        </Svg>
      );
    case 'briefcase':
    default:
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Rect x="10" y="16" width="28" height="20" rx="3" fill={color} />
          <Path d="M18,16 L18,12 C18,10.5 19.5,9 21,9 L27,9 C28.5,9 30,10.5 30,12 L30,16" fill="none" stroke={color} strokeWidth="3" />
          <Rect x="21" y="24" width="6" height="4" rx="1" fill="#FFFFFF" />
        </Svg>
      );
  }
};
