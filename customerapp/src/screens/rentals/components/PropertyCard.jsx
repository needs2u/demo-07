import React, { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import Badge from './Badge';
import { getPropertyImage, DEFAULT_RENTAL_IMAGES } from '../utils/imageUtils';

export default function PropertyCard({ property, onPress, onFavorite, isFavorited = false }) {
  const [imgError, setImgError] = useState(false);
  const imageUrl = imgError ? DEFAULT_RENTAL_IMAGES.default : getPropertyImage(property);

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      className="bg-white rounded-2xl mr-4 overflow-hidden"
      style={{
        width: 260,
        shadowColor: '#083281',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
        elevation: 4,
      }}
    >
      <View className="relative bg-slate-100">
        <Image
          source={{ uri: imageUrl }}
          className="w-full h-40"
          contentFit="cover"
          transition={200}
          onError={() => setImgError(true)}
        />
        <TouchableOpacity
          onPress={onFavorite}
          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 items-center justify-center"
          activeOpacity={0.7}
        >
          <Ionicons
            name={isFavorited ? 'heart' : 'heart-outline'}
            size={20}
            color={isFavorited ? '#EF4444' : '#6B7280'}
          />
        </TouchableOpacity>
        {property.verified && (
          <View className="absolute top-3 left-3">
            <Badge label="Verified" variant="success" />
          </View>
        )}
      </View>

      <View className="p-3.5">
        <Text className="text-base font-bold text-text-primary" numberOfLines={1}>
          {property.title}
        </Text>
        <View className="flex-row items-center mt-1">
          <Ionicons name="location-outline" size={14} color="#6B7280" />
          <Text className="text-xs text-text-secondary ml-1" numberOfLines={1}>
            {property.location}
          </Text>
        </View>

        <View className="flex-row items-center justify-between mt-3">
          <View>
            <Text className="text-lg font-bold text-primary">
              ₹{Number(property.price || 0).toLocaleString()}
              <Text className="text-xs font-normal text-text-secondary">/mo</Text>
            </Text>
          </View>
          {/* No real review system exists for properties — a 0 (the honest
              default, no fabricated fallback) used to still render here as
              if it were a real rating, showing every listing as "★ 0"
              instead of simply having no badge until a real rating exists. */}
          {property.rating > 0 && (
            <View className="flex-row items-center bg-warning/10 px-2 py-1 rounded-lg">
              <Ionicons name="star" size={14} color="#F59E0B" />
              <Text className="text-xs font-bold text-warning ml-1">{Number(property.rating || 0).toFixed(1)}</Text>
            </View>
          )}
        </View>

        <View className="flex-row mt-3 gap-3">
          <View className="flex-row items-center">
            <Ionicons name="resize-outline" size={14} color="#6B7280" />
            <Text className="text-xs text-text-secondary ml-1">{property.area}</Text>
          </View>
          <View className="flex-row items-center">
            <Ionicons name="bed-outline" size={14} color="#6B7280" />
            <Text className="text-xs text-text-secondary ml-1">{property.furnishing}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}
