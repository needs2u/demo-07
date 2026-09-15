import React from 'react';
import { MessageSquare, ArrowLeft, Headphones, Paperclip, Send, FileText, X, HelpCircle } from 'lucide-react-native';
import { COLORS } from '../theme/colors';

interface LucideIconProps {
  name: string;
  size?: number;
  color?: string;
  className?: string;
}

// Named imports of only the icons actually used here, instead of
// `import * as Icons from 'lucide-react-native'` — that barrel import
// pulled the entire icon set (thousands of components) into the bundle.
const ICON_MAP: Record<string, React.ComponentType<any>> = {
  MessageSquare,
  ArrowLeft,
  Headphones,
  Paperclip,
  Send,
  FileText,
  X,
  HelpCircle,
};

export const LucideIcon: React.FC<LucideIconProps> = ({
  name,
  size = 24,
  color = COLORS.textPrimary,
  className
}) => {
  // Map icon strings to Lucide components
  // Fallback to HelpCircle if icon is not found
  const IconComponent = ICON_MAP[name] || HelpCircle;

  return <IconComponent size={size} color={color} className={className} />;
};

export default LucideIcon;
