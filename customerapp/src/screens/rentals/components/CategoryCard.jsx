import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

export default function CategoryCard({ 
  icon, 
  iconFamily = 'Ionicons', 
  image,
  label, 
  onPress, 
  isActive = false,
  color = '#083281',
  bgLight = '#F3F0FF',
  dashed = false
}) {
  const IconComponent = iconFamily === 'MaterialCommunityIcons' ? MaterialCommunityIcons : Ionicons;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      className="items-center justify-center py-3.5 px-1 rounded-2xl m-1"
      style={{ 
        width: '22%', 
        backgroundColor: isActive ? color : bgLight,
        borderWidth: dashed ? 1.5 : 0,
        borderColor: color,
        borderStyle: dashed ? 'dashed' : 'solid',
      }}
    >
      <View
        className="w-12 h-12 rounded-full items-center justify-center mb-1 overflow-hidden"
        style={{
          backgroundColor: dashed 
            ? (isActive ? 'rgba(255, 255, 255, 0.2)' : color) 
            : 'transparent',
        }}
      >
        {image ? (
          <Image
            source={typeof image === 'string' ? { uri: image } : (image.uri ? image : image)}
            style={{ width: 44, height: 44, borderRadius: 22 }}
            contentFit="cover"
            transition={200}
          />
        ) : (
          <IconComponent
            name={icon}
            size={dashed ? 20 : 26}
            color={isActive ? '#FFFFFF' : (dashed ? '#FFFFFF' : color)}
          />
        )}
      </View>
      <Text
        className="text-[10px] font-bold text-center mt-1 px-1"
        style={{
          color: isActive ? '#FFFFFF' : '#1E293B',
        }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}
