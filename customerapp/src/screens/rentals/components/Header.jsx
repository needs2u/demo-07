import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { LucideIcon } from '../../../components/LucideIcon';

export default function Header({ location = 'Bangalore, India', onLocationPress, onSavedPress, onBackPress }) {
  return (
    <View className="flex-row items-center justify-between px-5 pt-2 pb-3">
      <View className="flex-row items-center">
        {onBackPress && (
          <TouchableOpacity
            onPress={onBackPress}
            style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#f8fafc', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#e2e8f0', marginRight: 12 }}
            activeOpacity={0.7}
          >
            <LucideIcon name="ArrowLeft" size={20} color="#1e293b" />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          onPress={onLocationPress}
          className="flex-row items-center"
          activeOpacity={0.7}
        >
          <View className="w-10 h-10 rounded-full bg-primary/10 items-center justify-center mr-3">
            <LucideIcon name="MapPin" size={20} color="#083281" />
          </View>
          <View>
            <Text className="text-xs text-text-secondary">Current Location</Text>
            <View className="flex-row items-center">
              <Text className="text-base font-bold text-text-primary">{location}</Text>
              <LucideIcon name="ChevronDown" size={16} color="#111827" style={{ marginLeft: 4 }} />
            </View>
          </View>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        onPress={onSavedPress}
        className="w-11 h-11 rounded-full bg-primary/10 items-center justify-center"
        activeOpacity={0.7}
      >
        <LucideIcon name="Heart" size={22} color="#083281" />
      </TouchableOpacity>
    </View>
  );
}
