import React from 'react';
import { View, TextInput, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { VoiceSearchButton } from '../../../components/VoiceSearchButton';

export default function SearchBar({ value, onChangeText, placeholder = 'Search properties, locations...', onPress, onFilterPress, onVoiceResult, editable = true }) {

  return (
    <View className="mx-5 mb-4 bg-white flex-row items-center px-4 py-2 rounded-[28px] border-2 border-[#083281]/30 shadow-lg shadow-slate-900/12">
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

      {onVoiceResult ? (
        <VoiceSearchButton
          onResult={onVoiceResult}
          size={18}
          placeholderHint="Say a locality or property type..."
          sampleSuggestions={['Madhapur', 'Gachibowli', 'Kondapur', '2 BHK', 'PG Hostel']}
        />
      ) : null}
      
      <TouchableOpacity 
        onPress={onFilterPress || (() => {})}
        className="w-9 h-9 rounded-full bg-primary items-center justify-center ml-2"
        activeOpacity={0.7}
      >
        <Ionicons name="options" size={18} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
}
