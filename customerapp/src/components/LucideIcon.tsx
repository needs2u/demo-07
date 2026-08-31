import React from 'react';
import * as Icons from 'lucide-react-native';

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
  const IconComponent = (Icons as any)[name] || Icons.HelpCircle;

  return <IconComponent size={size} color={color} fill={fill} className={className} style={style} />;
};

export default LucideIcon;
