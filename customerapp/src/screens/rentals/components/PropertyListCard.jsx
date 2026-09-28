import React, { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import Badge from './Badge';
import { getPropertyImage, DEFAULT_RENTAL_IMAGES } from '../utils/imageUtils';

export default function PropertyListCard({ property, onPress, onFavorite, isFavorited = false }) {
  const [imgError, setImgError] = useState(false);
  const imageUrl = imgError ? DEFAULT_RENTAL_IMAGES.default : getPropertyImage(property);

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      className="bg-white rounded-2xl mx-5 mb-4 flex-row overflow-hidden"
      style={{
        shadowColor: '#083281',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
      }}
    >
      <View style={{ width: 120, height: 140 }} className="relative bg-slate-100">
        <Image
          source={{ uri: imageUrl }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
          transition={200}
          onError={() => setImgError(true)}
        />
        {property.verified && (
          <View className="absolute top-2 left-2">
            <Badge label="Verified" variant="success" small />
          </View>
        )}
      </View>

      <View className="flex-1 p-3.5">
        <View className="flex-row items-start justify-between">
          <Text className="text-sm font-bold text-text-primary flex-1 mr-2" numberOfLines={1}>
            {property.title}
          </Text>
          <TouchableOpacity onPress={onFavorite} activeOpacity={0.7}>
            <Ionicons
              name={isFavorited ? 'heart' : 'heart-outline'}
              size={20}
              color={isFavorited ? '#EF4444' : '#6B7280'}
            />
          </TouchableOpacity>
        </View>

        <View className="flex-row items-center mt-1">
          <Ionicons name="location-outline" size={12} color="#6B7280" />
          <Text className="text-xs text-text-secondary ml-1" numberOfLines={1}>
            {property.location}
          </Text>
        </View>

        <Text className="text-base font-bold text-primary mt-2">
          ₹{Number(property.price || 0).toLocaleString()}
          <Text className="text-xs font-normal text-text-secondary">/month</Text>
        </Text>

        <View className="flex-row mt-2 gap-3">
          <View className="flex-row items-center">
            <Ionicons name="resize-outline" size={12} color="#6B7280" />
            <Text className="text-xs text-text-secondary ml-1">{property.area}</Text>
          </View>
          <View className="flex-row items-center">
            <Ionicons name="bed-outline" size={12} color="#6B7280" />
            <Text className="text-xs text-text-secondary ml-1">{property.furnishing}</Text>
          </View>
        </View>

        <View className="flex-row mt-2 gap-2">
          {property.noBrokerage && <Badge label="No Brokerage" variant="info" small />}
          {/* Hidden until there's a real rating — see PropertyCard.jsx for
              why (no real review system, 0 is the honest default now). */}
          {property.rating > 0 && (
            <View className="flex-row items-center bg-warning/10 px-1.5 py-0.5 rounded">
              <Ionicons name="star" size={10} color="#F59E0B" />
              <Text className="text-[10px] font-bold text-warning ml-0.5">{Number(property.rating || 0).toFixed(1)}</Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}
