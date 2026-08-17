import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function Header({ location = 'Bangalore, India', onLocationPress, onSavedPress, onChatsPress, onMyPropertiesPress, onBackPress }) {
  return (
    <View className="flex-row items-center justify-between px-5 pt-2 pb-3">
      <View className="flex-row items-center">
        {onBackPress && (
          <TouchableOpacity
            onPress={onBackPress}
            style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#f3f4f6', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}
          >
            <Ionicons name="arrow-back" size={18} color="#111827" />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          onPress={onLocationPress}
          className="flex-row items-center"
          activeOpacity={0.7}
        >
          <View className="w-9 h-9 rounded-full bg-primary/10 items-center justify-center mr-2">
            <Ionicons name="location" size={18} color="#083281" />
          </View>
          <View>
            <Text className="text-[11px] text-text-secondary">Current Location</Text>
            <View className="flex-row items-center">
              <Text className="text-sm font-bold text-text-primary" numberOfLines={1} style={{ maxWidth: 130 }}>{location}</Text>
              <View style={{ marginLeft: 3 }}>
                <Ionicons name="chevron-down" size={14} color="#111827" />
              </View>
            </View>
          </View>
        </TouchableOpacity>
      </View>
 
      <View className="flex-row items-center">
        <TouchableOpacity
          onPress={onMyPropertiesPress}
          className="w-9 h-9 rounded-full bg-primary/10 items-center justify-center mr-1.5"
          activeOpacity={0.7}
        >
          <Ionicons name="key-outline" size={18} color="#083281" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onChatsPress}
          className="w-9 h-9 rounded-full bg-primary/10 items-center justify-center mr-1.5"
          activeOpacity={0.7}
        >
          <Ionicons name="chatbubbles-outline" size={18} color="#083281" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onSavedPress}
          className="w-9 h-9 rounded-full bg-primary/10 items-center justify-center"
          activeOpacity={0.7}
        >
          <Ionicons name="heart" size={18} color="#083281" />
        </TouchableOpacity>
      </View>
    </View>
  );
}
