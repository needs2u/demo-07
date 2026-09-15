import React from 'react';
import { ICON_MAP } from '../constants/lucideIconMap';

interface LucideIconProps {
  name: string;
  size?: number;
  color?: string;
  className?: string;
  fill?: string;
  style?: any;
}

export const LucideIcon: React.FC<LucideIconProps> = ({
  name,
  size = 24,
  color = '#1e293b',
  className,
  fill = 'none',
  style
}) => {
  // Map icon strings to Lucide components
  // Fallback to HelpCircle if icon is not found
  const IconComponent = ICON_MAP[name] || ICON_MAP.HelpCircle;

  return <IconComponent size={size} color={color} fill={fill} className={className} style={style} />;
};

export default LucideIcon;
