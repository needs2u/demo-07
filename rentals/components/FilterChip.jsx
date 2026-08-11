import React from 'react';
import { Text, TouchableOpacity } from 'react-native';

export default function FilterChip({ label, isActive = false, onPress }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      className={`px-4 py-2.5 rounded-xl mr-2 mb-2 border ${
        isActive
          ? 'bg-primary border-primary'
          : 'bg-white border-gray-200'
      }`}
    >
      <Text
        className={`text-sm font-semibold ${
          isActive ? 'text-white' : 'text-text-secondary'
        }`}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}
