import React from 'react';
import { View, Text, TouchableOpacity, Image } from 'react-native';
import { LucideIcon } from '../../../components/LucideIcon';
import Badge from './Badge';
import { resolveImageUrl } from '../../../api/client';

export default function PropertyListCard({ property, onPress, onFavorite, isFavorited = false }) {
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
      <View style={{ width: 120, height: 140 }} className="relative">
        <Image
          source={{ uri: resolveImageUrl(property.images?.[0]) }}
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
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
            <LucideIcon
              name="Heart"
              size={20}
              color={isFavorited ? '#EF4444' : '#6B7280'}
              {...(isFavorited ? { fill: '#EF4444' } : {})}
            />
          </TouchableOpacity>
        </View>

        <View className="flex-row items-center mt-1">
          <LucideIcon name="MapPin" size={12} color="#6B7280" />
          <Text className="text-xs text-text-secondary ml-1" numberOfLines={1}>
            {property.location}
          </Text>
        </View>

        <Text className="text-base font-bold text-primary mt-2">
          ₹{property.price.toLocaleString()}
          <Text className="text-xs font-normal text-text-secondary">/month</Text>
        </Text>

        <View className="flex-row mt-2 gap-3">
          <View className="flex-row items-center">
            <LucideIcon name="Maximize" size={12} color="#6B7280" />
            <Text className="text-xs text-text-secondary ml-1">{property.area}</Text>
          </View>
          <View className="flex-row items-center">
            <LucideIcon name="BedDouble" size={12} color="#6B7280" />
            <Text className="text-xs text-text-secondary ml-1">{property.furnishing}</Text>
          </View>
        </View>

        <View className="flex-row mt-2 gap-2">
          {property.noBrokerage && <Badge label="No Brokerage" variant="info" small />}
          <View className="flex-row items-center bg-warning/10 px-1.5 py-0.5 rounded">
            <LucideIcon name="Star" size={10} color="#F59E0B" />
            <Text className="text-[10px] font-bold text-warning ml-0.5">{property.rating}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}
