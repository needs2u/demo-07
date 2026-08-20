import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { LucideIcon } from '../../../components/LucideIcon';

export default function CategoryCard({ 
  icon, 
  label, 
  onPress, 
  isActive = false,
  color = '#083281',
  bgLight = '#F3F0FF',
  dashed = false
}) {

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={{ 
        width: 98, 
        paddingVertical: 10,
        paddingHorizontal: 4,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: isActive ? color : bgLight,
        borderWidth: dashed ? 1.5 : 0,
        borderColor: color,
        borderStyle: dashed ? 'dashed' : 'solid',
      }}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 2,
          backgroundColor: dashed 
            ? (isActive ? 'rgba(255, 255, 255, 0.2)' : color) 
            : 'transparent',
        }}
      >
        <LucideIcon
          name={icon || 'Home'}
          size={dashed ? 18 : 22}
          color={isActive ? '#FFFFFF' : (dashed ? '#FFFFFF' : color)}
        />
      </View>
      <Text
        style={{
          fontSize: 11,
          fontWeight: '600',
          textAlign: 'center',
          color: isActive ? '#FFFFFF' : '#1E293B',
        }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}
