import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

export default function PromoBanner({ onExplore }) {
  return (
    <View className="mx-5 mb-5 rounded-2xl overflow-hidden">
      <LinearGradient
        colors={['#5B3DF5', '#8B5CF6', '#A78BFA']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        className="p-5 flex-row"
      >
        <View className="flex-1 pr-3">
          <Text className="text-white text-lg font-bold mb-3">
            Find Your Perfect{'\n'}Property Today
          </Text>

          <View className="flex-row gap-3 mb-4">
            <View className="items-center">
              <Text className="text-white font-bold text-base">500+</Text>
              <Text className="text-white/70 text-[10px]">Verified</Text>
            </View>
            <View className="w-px bg-white/30" />
            <View className="items-center">
              <Text className="text-white font-bold text-base">1200+</Text>
              <Text className="text-white/70 text-[10px]">Owners</Text>
            </View>
            <View className="w-px bg-white/30" />
            <View className="items-center">
              <Text className="text-white font-bold text-base">0%</Text>
              <Text className="text-white/70 text-[10px]">Brokerage</Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={onExplore}
            activeOpacity={0.8}
            className="bg-white self-start px-5 py-2.5 rounded-xl flex-row items-center"
          >
            <Text className="text-primary font-bold text-sm mr-1">Explore Now</Text>
            <Ionicons name="arrow-forward" size={16} color="#5B3DF5" />
          </TouchableOpacity>
        </View>

        <View className="items-center justify-center">
          <View className="w-28 h-28 rounded-2xl bg-white/15 items-center justify-center">
            <Ionicons name="home" size={56} color="rgba(255,255,255,0.9)" />
            <View className="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-white items-center justify-center">
              <Ionicons name="shield-checkmark" size={16} color="#5B3DF5" />
            </View>
          </View>
        </View>
      </LinearGradient>
    </View>
  );
}
