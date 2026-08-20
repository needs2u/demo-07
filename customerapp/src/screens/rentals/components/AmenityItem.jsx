import React from 'react';
import { View, Text } from 'react-native';
import { LucideIcon } from '../../../components/LucideIcon';

const iconMapping = {
  'car': 'Car',
  'arrow-up-circle': 'ArrowUpCircle',
  'shield-checkmark': 'Shield',
  'flash': 'Zap',
  'water': 'Droplet',
  'fitness': 'Dumbbell',
  'wifi': 'Wifi',
  'restaurant': 'Utensils',
  'thermometer': 'Thermometer',
  'lock-closed': 'Lock'
};

export default function AmenityItem({ icon, label, available = true }) {
  const lucideIconName = iconMapping[icon] || icon || 'HelpCircle';
  
  return (
    <View className={`flex-row items-center py-2.5 px-3 rounded-xl bg-gray-50 mr-3 mb-3 ${!available ? 'opacity-40' : ''}`}>
      <View className="w-9 h-9 rounded-lg bg-primary/10 items-center justify-center mr-2.5">
        <LucideIcon name={lucideIconName} size={18} color="#083281" />
      </View>
      <Text className="text-sm font-medium text-text-primary">{label}</Text>
    </View>
  );
}
