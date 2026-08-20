import React from 'react';
import { View, Text, TouchableOpacity, Image } from 'react-native';
import { LucideIcon } from '../../../components/LucideIcon';
import Badge from './Badge';
import { resolveImageUrl } from '../../../api/client';

export default function PropertyCard({ property, onPress, onFavorite, isFavorited = false, style, flat = false }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      className={flat ? "mr-4" : "bg-white rounded-2xl mr-4 overflow-hidden"}
      style={[
        flat ? {
          width: 260,
          backgroundColor: 'transparent',
          shadowOpacity: 0,
          elevation: 0,
        } : {
          width: 260,
          shadowColor: '#083281',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.08,
          shadowRadius: 12,
          elevation: 4,
        },
        style
      ]}
    >
      <View className="relative">
        <Image
          source={{ uri: resolveImageUrl(property.images?.[0]) }}
          className="w-full h-40"
          style={flat ? { borderRadius: 16 } : {}}
          resizeMode="cover"
        />
        <TouchableOpacity
          onPress={onFavorite}
          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 items-center justify-center"
          activeOpacity={0.7}
        >
          <LucideIcon
            name="Heart"
            size={20}
            color={isFavorited ? '#EF4444' : '#6B7280'}
            {...(isFavorited ? { fill: '#EF4444' } : {})}
          />
        </TouchableOpacity>
        {property.verified && (
          <View className="absolute top-3 left-3">
            <Badge label="Verified" variant="success" />
          </View>
        )}
      </View>

      <View className={flat ? "pt-3 px-1 pb-1" : "p-3.5"}>
        <Text className="text-base font-bold text-text-primary" numberOfLines={1}>
          {property.title}
        </Text>
        <View className="flex-row items-center mt-1">
          <LucideIcon name="MapPin" size={14} color="#6B7280" />
          <Text className="text-xs text-text-secondary ml-1" numberOfLines={1}>
            {property.location}
          </Text>
        </View>

        <View className="flex-row items-center justify-between mt-3">
          <View>
            <Text className="text-lg font-bold text-primary">
              ₹{property.price.toLocaleString()}
              <Text className="text-xs font-normal text-text-secondary">/mo</Text>
            </Text>
          </View>
          <View className="flex-row items-center bg-warning/10 px-2 py-1 rounded-lg">
            <LucideIcon name="Star" size={14} color="#F59E0B" />
            <Text className="text-xs font-bold text-warning ml-1">{property.rating}</Text>
          </View>
        </View>

        <View className="flex-row mt-3 gap-3">
          <View className="flex-row items-center">
            <LucideIcon name="Maximize" size={14} color="#6B7280" />
            <Text className="text-xs text-text-secondary ml-1">{property.area}</Text>
          </View>
          <View className="flex-row items-center">
            <LucideIcon name="BedDouble" size={14} color="#6B7280" />
            <Text className="text-xs text-text-secondary ml-1">{property.furnishing}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}
