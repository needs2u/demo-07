import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Linking, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { amenitiesList } from './data/mockData';
import { useStore } from '../../store/useStore';

const iconMapping = {
  // Amenities
  'car': 'Car',
  'arrow-up-circle': 'ArrowUpCircle',
  'shield-checkmark': 'Shield',
  'flash': 'Zap',
  'water': 'Droplet',
  'fitness': 'Dumbbell',
  'wifi': 'Wifi',
  'restaurant': 'Utensils',
  'thermometer': 'Thermometer',
  'lock-closed': 'Lock',
  // Nearby places
  'subway-outline': 'Train',
  'medical-outline': 'Activity',
  'cafe-outline': 'Coffee',
  'cart-outline': 'ShoppingCart',
  'trophy-outline': 'Trophy'
};

export default function AmenitiesScreen({ navigation, route }) {
  const { id } = route.params || {};

  // Find property by ID, or fallback to first  const { properties } = useStore();
  const property = properties.find((p) => p.id === id) || properties[0];

  // List of nearby places with icons and distances
  const nearbyPlaces = [
    { name: 'Khar Metro Station', distance: '1.2 km', icon: 'subway-outline' },
    { name: 'Lilavati Hospital', distance: '1.8 km', icon: 'medical-outline' },
    { name: 'Starbucks Cafe', distance: '500 m', icon: 'cafe-outline' },
    { name: 'D Mart Grocery', distance: '300 m', icon: 'cart-outline' },
    { name: 'Khar Gymkhana', distance: '1.1 km', icon: 'trophy-outline' },
  ];

  // Check if an amenity is available in this property
  const hasAmenity = (name) => {
    return property.amenities.some(a => a.toLowerCase() === name.toLowerCase());
  };

  const handleCall = () => {
    Alert.alert('Calling Owner', `Connecting you to ${property.owner.name} (${property.owner.phone})...`);
  };

  const handleChat = () => {
    navigation.navigate('RentalsChats');
  };

  const handleSchedule = () => {
    navigation.navigate('RentalsSchedule', { id: property.id });
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      {/* Header */}
      <View className="flex-row items-center px-5 py-3 border-b border-gray-100">
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          className="w-10 h-10 rounded-full bg-gray-50 items-center justify-center mr-3"
        >
          <LucideIcon name="ArrowLeft" size={20} color="#111827" />
        </TouchableOpacity>
        <Text className="text-lg font-bold text-text-primary">Amenities</Text>
      </View>

      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} className="px-5 pt-4">
        {/* Amenities Section */}
        <Text className="text-base font-bold text-text-primary mb-3">Amenities Grid</Text>
        <View className="flex-row flex-wrap justify-between mb-6">
          {amenitiesList.map((item) => {
            const active = hasAmenity(item.name);
            const mappedIcon = iconMapping[item.icon] || item.icon || 'HelpCircle';
            return (
              <View
                key={item.id}
                style={{ width: '47%' }}
                className={`flex-row items-center p-3.5 rounded-xl mb-3 border ${
                  active
                    ? 'bg-primary-light border-primary/20'
                    : 'bg-gray-50/50 border-gray-100 opacity-60'
                }`}
              >
                <View className={`w-9 h-9 rounded-lg items-center justify-center mr-3 ${
                  active ? 'bg-primary' : 'bg-gray-200'
                }`}>
                  <LucideIcon
                    name={mappedIcon}
                    size={18}
                    color={active ? '#FFFFFF' : '#6B7280'}
                  />
                </View>
                <View className="flex-1">
                  <Text className={`text-xs font-bold ${active ? 'text-primary' : 'text-text-secondary'}`}>
                    {item.name}
                  </Text>
                  <Text className="text-[10px] text-text-secondary mt-0.5">
                    {active ? 'Available' : 'N/A'}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* Nearby Places Section */}
        <Text className="text-base font-bold text-text-primary mb-3">Nearby Places</Text>
        <View className="bg-gray-50 rounded-2xl p-4 mb-6 border border-gray-100/50">
          {nearbyPlaces.map((place, idx) => (
            <View
              key={idx}
              className={`flex-row items-center justify-between py-3 ${
                idx !== nearbyPlaces.length - 1 ? 'border-b border-gray-200/50' : ''
              }`}
            >
              <View className="flex-row items-center">
                <View className="w-8 h-8 rounded-lg bg-primary/10 items-center justify-center mr-3">
                  <LucideIcon name={iconMapping[place.icon] || 'HelpCircle'} size={16} color="#083281" />
                </View>
                <Text className="text-sm font-semibold text-text-primary">{place.name}</Text>
              </View>
              <Text className="text-xs font-bold text-text-secondary">{place.distance}</Text>
            </View>
          ))}
        </View>

        {/* View on Map Button */}
        <TouchableOpacity
          onPress={() => Alert.alert('View on Map', 'Opening Google Maps...')}
          activeOpacity={0.7}
          className="border border-primary rounded-xl py-3 items-center justify-center mb-10"
          style={{ borderRadius: 12 }}
        >
          <Text className="text-primary font-bold text-sm">View on Map</Text>
        </TouchableOpacity>
        
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Sticky Bottom Actions */}
      <View 
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}
        className="bg-white px-5 pt-3 pb-8 border-t border-gray-100 flex-row gap-3"
      >
        <TouchableOpacity
          onPress={handleCall}
          className="w-12 h-12 rounded-xl bg-gray-50 items-center justify-center border border-gray-100"
          style={{ borderRadius: 12 }}
        >
          <LucideIcon name="Phone" size={20} color="#083281" />
        </TouchableOpacity>
        
        <TouchableOpacity
          onPress={handleChat}
          className="w-12 h-12 rounded-xl bg-gray-50 items-center justify-center border border-gray-100"
          style={{ borderRadius: 12 }}
        >
          <LucideIcon name="MessageSquare" size={20} color="#083281" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleSchedule}
          activeOpacity={0.8}
          className="flex-1 bg-primary rounded-xl items-center justify-center"
          style={{ borderRadius: 12 }}
        >
          <Text className="text-white font-bold text-sm">Schedule Visit</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
