import React from 'react';
import { View, TextInput, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

export default function SearchBar({ value, onChangeText, placeholder = 'Search properties, locations...', onPress, onFilterPress, editable = true }) {
  const router = useRouter();

  return (
    <View className="mx-5 mb-4 flex-row items-center bg-gray-50 rounded-2xl px-4 py-3.5 border border-gray-100">
      <Ionicons name="search" size={20} color="#6B7280" />
      {onPress ? (
        <TouchableOpacity
          onPress={onPress}
          activeOpacity={0.7}
          className="flex-1 ml-3"
        >
          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor="#9CA3AF"
            editable={false}
            pointerEvents="none"
            className="text-base text-text-primary"
            style={{ padding: 0 }}
          />
        </TouchableOpacity>
      ) : (
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#9CA3AF"
          editable={editable}
          className="flex-1 ml-3 text-base text-text-primary"
          style={{ padding: 0 }}
        />
      )}
      
      <TouchableOpacity 
        onPress={onFilterPress || (() => router.push('/search?openFilters=true'))}
        className="w-9 h-9 rounded-xl bg-primary items-center justify-center ml-2"
        activeOpacity={0.7}
      >
        <Ionicons name="options" size={18} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
}
