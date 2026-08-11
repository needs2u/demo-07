import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import PropertyCarousel from './components/PropertyCarousel';
import Badge from './components/Badge';
import AmenityItem from './components/AmenityItem';
import OwnerCard from './components/OwnerCard';
import { amenitiesList } from './data/mockData';
import { useStore } from '../../store/useStore';
import apiClient from '../../api/client';

export default function PropertyDetailScreen({ navigation, route }) {
  const { properties, user } = useStore();
  const { id } = route.params || {};
  const [isFavorited, setIsFavorited] = useState(false);
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [startingChat, setStartingChat] = useState(false);

  const property = properties.find((p) => p.id === id) || properties[0];

  const propertyAmenities = amenitiesList.filter((a) =>
    property.amenities.includes(a.name)
  );

  const handleStartChat = async () => {
    if (!user) {
      Alert.alert('Login Required', 'Please login to chat with the owner.');
      return;
    }
    if (user.id === property.ownerId) {
      Alert.alert('Invalid Action', 'You cannot chat with yourself on your own property.');
      return;
    }

    setStartingChat(true);
    try {
      const response = await apiClient.post('/chat/property/start', {
        propertyId: property.id,
        enquirerId: user.id,
        ownerId: property.ownerId,
      });
      const chat = response.data;
      navigation.navigate('RentalsChatRoom', { 
        chatId: chat.id, 
        property: property, 
        otherUser: property.owner 
      });
    } catch (error) {
      console.error('Failed to start chat:', error);
      Alert.alert('Error', 'Failed to start chat. Please try again.');
    } finally {
      setStartingChat(false);
    }
  };

  return (
    <View style={{ flex: 1 }} className="bg-bg">
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        {/* Image Carousel */}
        <View className="relative">
          <PropertyCarousel images={property.images} />

          {/* Back & Favorite Overlay */}
          <View className="absolute top-12 left-5 right-5 flex-row justify-between">
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              className="w-10 h-10 rounded-full bg-white/90 items-center justify-center"
              activeOpacity={0.7}
            >
              <Ionicons name="arrow-back" size={20} color="#111827" />
            </TouchableOpacity>
            <View className="flex-row gap-2">
              <TouchableOpacity className="w-10 h-10 rounded-full bg-white/90 items-center justify-center" activeOpacity={0.7}>
                <Ionicons name="share-outline" size={20} color="#111827" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setIsFavorited(!isFavorited)}
                className="w-10 h-10 rounded-full bg-white/90 items-center justify-center"
                activeOpacity={0.7}
              >
                <Ionicons
                  name={isFavorited ? 'heart' : 'heart-outline'}
                  size={20}
                  color={isFavorited ? '#EF4444' : '#111827'}
                />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Property Info */}
        <View className="px-5 pt-5 pb-3">
          <View className="flex-row items-center gap-2 mb-2">
            {property.verified && <Badge label="Verified" variant="success" />}
            {property.noBrokerage && <Badge label="No Brokerage" variant="info" />}
          </View>

          <Text className="text-2xl font-bold text-text-primary">{property.title}</Text>

          <View className="flex-row items-center mt-2">
            <Ionicons name="location" size={16} color="#083281" />
            <Text className="text-sm text-text-secondary ml-1">{property.location}</Text>
          </View>

          <Text className="text-3xl font-bold text-primary mt-4">
            ₹{property.price.toLocaleString()}
            <Text className="text-base font-normal text-text-secondary">/month</Text>
          </Text>
        </View>

        {/* Stats Grid */}
        <View className="flex-row mx-5 mb-5 bg-primary-light rounded-2xl p-4 gap-1">
          <View className="flex-1 items-center">
            <View className="w-10 h-10 rounded-xl bg-white items-center justify-center mb-1.5">
              <Ionicons name="resize-outline" size={20} color="#083281" />
            </View>
            <Text className="text-sm font-bold text-text-primary">{property.area}</Text>
            <Text className="text-xs text-text-secondary">Area</Text>
          </View>
          <View className="flex-1 items-center">
            <View className="w-10 h-10 rounded-xl bg-white items-center justify-center mb-1.5">
              <Ionicons name="bed-outline" size={20} color="#083281" />
            </View>
            <Text className="text-sm font-bold text-text-primary">{property.bedrooms}</Text>
            <Text className="text-xs text-text-secondary">Bedrooms</Text>
          </View>
          <View className="flex-1 items-center">
            <View className="w-10 h-10 rounded-xl bg-white items-center justify-center mb-1.5">
              <Ionicons name="water-outline" size={20} color="#083281" />
            </View>
            <Text className="text-sm font-bold text-text-primary">{property.bathrooms}</Text>
            <Text className="text-xs text-text-secondary">Bathrooms</Text>
          </View>
          <View className="flex-1 items-center">
            <View className="w-10 h-10 rounded-xl bg-white items-center justify-center mb-1.5">
              <Ionicons name="home-outline" size={20} color="#083281" />
            </View>
            <Text className="text-xs font-bold text-text-primary" numberOfLines={1}>{property.furnishing.split(' ')[0]}</Text>
            <Text className="text-xs text-text-secondary">Furnish</Text>
          </View>
        </View>

        {/* Description */}
        <View className="px-5 mb-5">
          <Text className="text-base font-bold text-text-primary mb-2">Description</Text>
          <Text className="text-sm text-text-secondary leading-5" numberOfLines={showFullDescription ? undefined : 3}>
            {property.description}
          </Text>
          <TouchableOpacity onPress={() => setShowFullDescription(!showFullDescription)} className="mt-1.5">
            <Text className="text-sm font-semibold text-primary">
              {showFullDescription ? 'Show Less' : 'Read More'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Amenities */}
        <View className="px-5 mb-5">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-base font-bold text-text-primary">Amenities</Text>
            <TouchableOpacity onPress={() => navigation.navigate('RentalsAmenities', { id: property.id })}>
              <Text className="text-sm font-semibold text-primary">See All</Text>
            </TouchableOpacity>
          </View>
          <View className="flex-row flex-wrap">
            {propertyAmenities.slice(0, 4).map((amenity) => (
              <AmenityItem
                key={amenity.id}
                icon={amenity.icon}
                label={amenity.name}
              />
            ))}
          </View>
        </View>

        {/* Owner Card */}
        {/* <OwnerCard owner={property.owner} /> */}

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Sticky Bottom Action Bar */}
      <View 
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}
        className="bg-white px-5 pt-3 pb-8 border-t border-gray-100 flex-row gap-3"
      >
        <TouchableOpacity
          onPress={() => Alert.alert('Calling Owner', `Connecting to ${property.owner.name} (${property.owner.phone})...`)}
          className="w-12 h-12 rounded-xl bg-gray-50 items-center justify-center border border-gray-100"
          style={{ borderRadius: 12 }}
        >
          <Ionicons name="call" size={20} color="#083281" />
        </TouchableOpacity>
        
        <TouchableOpacity
          onPress={handleStartChat}
          disabled={startingChat}
          className="w-12 h-12 rounded-xl bg-gray-50 items-center justify-center border border-gray-100"
          style={{ borderRadius: 12 }}
        >
          {startingChat ? (
            <ActivityIndicator size="small" color="#083281" />
          ) : (
            <Ionicons name="chatbubble-ellipses" size={20} color="#083281" />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => navigation.navigate('RentalsSchedule', { id: property.id })}
          activeOpacity={0.8}
          className="flex-1 bg-primary rounded-xl items-center justify-center"
          style={{ borderRadius: 12 }}
        >
          <Text className="text-white font-bold text-sm">Schedule Visit</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
