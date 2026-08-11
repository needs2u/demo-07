import React from 'react';
import * as Icons from 'lucide-react-native';
import { COLORS } from '../theme/colors';

interface LucideIconProps {
  name: string;
  size?: number;
  color?: string;
  className?: string;
}

export const LucideIcon: React.FC<LucideIconProps> = ({ 
  name, 
  size = 24, 
  color = COLORS.textPrimary, 
  className 
}) => {
  // Map icon strings to Lucide components
  // Fallback to HelpCircle if icon is not found
  const IconComponent = (Icons as any)[name] || Icons.HelpCircle;
  
  return <IconComponent size={size} color={color} className={className} />;
};

export default LucideIcon;
