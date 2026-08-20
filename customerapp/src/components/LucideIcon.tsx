import React from 'react';
import { View } from 'react-native';
import Svg, { Path, G } from 'react-native-svg';
import * as Icons from 'lucide-react-native';

interface LucideIconProps {
  name: string;
  size?: number;
  color?: string;
  className?: string;
}

export const LucideIcon: React.FC<LucideIconProps> = ({ 
  name, 
  size = 24, 
  color = '#1e293b', 
  className 
}) => {
  if (name === 'ReorderBag') {
    const arrowSize = Math.round(size * 0.4);
    const arrowTop = Math.round(size * 0.48);

    // Draw a clean bag: a rounded rectangle body + a small arch handle on top, no inner marks
    const s = size;
    // All values relative to a 24x24 viewBox scaled to `s`
    // Bag body: rounded rect from (3,7) to (21,22) r=2
    // Handle: arch from (9,7) up to (15,7) via (9,3) (15,3)
    const bagPath = [
      // Outer rounded rect body
      'M5 8 Q5 7 6 7 L18 7 Q19 7 19 8 L21 21 Q21 22 20 22 L4 22 Q3 22 3 21 Z',
      // Handle arch (no fill line inside bag)
      'M9 7 Q9 3 12 3 Q15 3 15 7',
    ].join(' ');

    return (
      <View style={{ width: s, height: s, position: 'relative' }}>
        {/* Clean bag outline using SVG */}
        <Svg width={s} height={s} viewBox="0 0 24 24" fill="none">
          {/* Bag body */}
          <Path
            d="M5 8 Q5 7 6 7 L18 7 Q19 7 19 8 L21 21 Q21 22 20 22 L4 22 Q3 22 3 21 Z"
            stroke={color}
            strokeWidth={2}
            strokeLinejoin="round"
            fill="none"
          />
          {/* Bag handle */}
          <Path
            d="M9 7 C9 4 15 4 15 7"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            fill="none"
          />
        </Svg>

        {/* RotateCcw arrow centered in lower portion of bag */}
        <View style={{ position: 'absolute', top: arrowTop, left: 0, right: 0, alignItems: 'center' }}>
          <Icons.RotateCcw size={arrowSize} color={color} strokeWidth={2.5} />
        </View>
      </View>
    );
  }

  // Map icon strings to Lucide components
  // Fallback to HelpCircle if icon is not found
  const IconComponent = (Icons as any)[name] || Icons.HelpCircle;
  
  return <IconComponent size={size} color={color} className={className} />;
};

export default LucideIcon;
