import React from 'react';
import { View, TextInput, TouchableOpacity } from 'react-native';
import { LucideIcon } from '../../../components/LucideIcon';

export default function SearchBar({ value, onChangeText, placeholder = 'Search properties, locations...', onPress, onFilterPress, editable = true }) {

  return (
    <View className="mx-5 mb-4 flex-row items-center bg-gray-50 rounded-2xl px-4 py-3.5 border border-gray-100">
      <LucideIcon name="Search" size={20} color="#6B7280" />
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
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            importantForAutofill="no"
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
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          importantForAutofill="no"
          className="flex-1 ml-3 text-base text-text-primary"
          style={{ padding: 0 }}
        />
      )}
      
      <TouchableOpacity 
        onPress={onFilterPress || (() => {})}
        className="w-9 h-9 rounded-xl bg-primary items-center justify-center ml-2"
        activeOpacity={0.7}
      >
        <LucideIcon name="SlidersHorizontal" size={18} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
}
