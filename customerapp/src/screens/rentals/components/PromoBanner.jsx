import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
// expo-image instead of RN's plain Image — real disk/memory caching,
// consistent with the rest of the app's image usage.
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

export default function PromoBanner({ onExplore, verifiedCount = 0, ownerCount = 0 }) {
  return (
    <View className="mx-5 mb-5 rounded-2xl overflow-hidden relative">
      <LinearGradient
        colors={['#083281', '#8B5CF6', '#A78BFA']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ padding: 20, flexDirection: 'row' }}
      >
        <View className="flex-1" style={{ marginRight: 115 }}>
          <Text className="text-white text-lg font-bold mb-3">
            Find Your Perfect{'\n'}Property Today
          </Text>

          <View className="flex-row gap-3 mb-4">
            <View className="items-center">
              <Text className="text-white font-bold text-base">{verifiedCount}</Text>
              <Text className="text-white/70 text-[10px]">Verified</Text>
            </View>
            <View className="w-px bg-white/30" />
            <View className="items-center">
              <Text className="text-white font-bold text-base">{ownerCount}</Text>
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
            <Ionicons name="arrow-forward" size={16} color="#083281" />
          </TouchableOpacity>
        </View>

        <View style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: 150, overflow: 'hidden' }}>
          <Image
            source={require('../../../../assets/n2pics/rent.png')}
            style={{ width: '115%', height: '100%', position: 'absolute', left: -20 }}
            contentFit="cover"
          />
          <View className="absolute top-3 right-3 w-7 h-7 rounded-full bg-white items-center justify-center shadow-sm">
            <Ionicons name="shield-checkmark" size={16} color="#083281" />
          </View>
        </View>
      </LinearGradient>
    </View>
  );
}
