import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function Header({ location = 'Bangalore, India', onLocationPress, onSavedPress }) {
  return (
    <View className="flex-row items-center justify-between px-5 pt-2 pb-3">
      <TouchableOpacity
        onPress={onLocationPress}
        className="flex-row items-center"
        activeOpacity={0.7}
      >
        <View className="w-10 h-10 rounded-full bg-primary/10 items-center justify-center mr-3">
          <Ionicons name="location" size={20} color="#5B3DF5" />
        </View>
        <View>
          <Text className="text-xs text-text-secondary">Current Location</Text>
          <View className="flex-row items-center">
            <Text className="text-base font-bold text-text-primary">{location}</Text>
            <View style={{ marginLeft: 4 }}>
              <Ionicons name="chevron-down" size={16} color="#111827" />
            </View>
          </View>
        </View>
      </TouchableOpacity>
 
      <TouchableOpacity
        onPress={onSavedPress}
        className="w-11 h-11 rounded-full bg-primary/10 items-center justify-center"
        activeOpacity={0.7}
      >
        <Ionicons name="heart" size={22} color="#5B3DF5" />
      </TouchableOpacity>
    </View>
  );
}
