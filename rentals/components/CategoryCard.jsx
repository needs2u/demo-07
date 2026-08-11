import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function CategoryCard({ icon, label, onPress, isActive = false }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      className={`items-center justify-center py-4 px-2 rounded-2xl m-1.5 ${
        isActive ? 'bg-primary' : 'bg-primary-light'
      }`}
      style={{ width: '22%' }}
    >
      <View
        className={`w-12 h-12 rounded-xl items-center justify-center mb-2 ${
          isActive ? 'bg-white/20' : 'bg-white'
        }`}
      >
        <Ionicons
          name={icon}
          size={24}
          color={isActive ? '#FFFFFF' : '#5B3DF5'}
        />
      </View>
      <Text
        className={`text-xs font-semibold text-center ${
          isActive ? 'text-white' : 'text-text-primary'
        }`}
        numberOfLines={1}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}
