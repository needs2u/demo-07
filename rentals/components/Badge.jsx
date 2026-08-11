import React from 'react';
import { View, Text } from 'react-native';

const variantStyles = {
  success: { bg: 'bg-success/15', text: 'text-success' },
  info: { bg: 'bg-primary/15', text: 'text-primary' },
  warning: { bg: 'bg-warning/15', text: 'text-warning' },
};

export default function Badge({ label, variant = 'info', small = false }) {
  const styles = variantStyles[variant] || variantStyles.info;

  return (
    <View className={`${styles.bg} px-2 py-0.5 rounded-md`}>
      <Text
        className={`${styles.text} font-bold ${small ? 'text-[10px]' : 'text-xs'}`}
      >
        {label}
      </Text>
    </View>
  );
}
