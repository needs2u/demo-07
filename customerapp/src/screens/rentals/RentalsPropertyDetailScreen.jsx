import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import PropertyCarousel from './components/PropertyCarousel';
import Badge from './components/Badge';
import AmenityItem from './components/AmenityItem';
import { amenitiesList } from './data/mockData';
import { useStore } from '../../store/useStore';
import apiClient from '../../api/client';
import { getPropertyImages } from './utils/imageUtils';

export default function PropertyDetailScreen({ navigation, route }) {
  const { properties, user } = useStore();
  const { id, property: initialProperty } = route.params || {};
  const [isFavorited, setIsFavorited] = useState(false);
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [startingChat, setStartingChat] = useState(false);

  const property =
    initialProperty ||
    properties.find((p) => p.id === id || p._id === id) ||
    null;

  if (!property) {
    return (
      <View style={{ flex: 1 }} className="bg-bg items-center justify-center p-5">
        <Text className="text-base font-bold text-text-primary mb-4">Property details unavailable</Text>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          className="px-5 py-2.5 bg-primary rounded-xl"
        >
          <Text className="text-white font-bold">Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const propertyAmenities = property?.amenities 
    ? amenitiesList.filter((a) => (property.amenities || []).includes(a.name))
    : [];

  const handleStartChat = async () => {
    if (!user) {
      Alert.alert('Login Required', 'Please log in to chat with the owner.');
      return;
    }

    // Backend returns owner.id (not owner._id)
    const ownerId = property.ownerId || property.owner?.id || property.owner?._id;
    const myId = user.id || user._id;

    if (!ownerId) {
      Alert.alert('Unavailable', 'Owner contact details are not available for this listing.');
      return;
    }
    if (myId === ownerId) {
      Alert.alert('Invalid Action', 'You cannot chat with yourself on your own property.');
      return;
    }

    setStartingChat(true);
    try {
      const response = await apiClient.post('/chat/property/start', {
        propertyId: property.id || property._id,
        enquirerId: myId,
        ownerId,
      });
      const responseData = response.data;
      const chatObj = responseData?.chat || responseData?.data || responseData;
      const targetChatId = chatObj?.id || chatObj?._id || chatObj?.chatId || responseData?.chatId || responseData?.id || responseData?._id;
      if (!targetChatId) throw new Error('Invalid chat response');
      navigation.navigate('RentalsChatRoom', {
        chatId: targetChatId,
        property,
        otherUser: property.owner,
      });
    } catch (error) {
      console.error('[Chat] Failed to start:', error?.response?.data || error?.message);
      Alert.alert('Error', 'Could not open chat. Please try again later.');
    } finally {
      setStartingChat(false);
    }
  };

  const isOwner =
    user &&
    (property.isLocalOwner ||
      property.ownerId === user.id ||
      property.ownerId === user._id ||
      (user.phone && property.owner?.phone === user.phone) ||
      (user.phoneNumber && property.owner?.phone === user.phoneNumber));

  const propertyPrice = Number(property.price || 0);
  const furnishingLabel = property.furnishing ? String(property.furnishing).split(' ')[0] : 'Semi';

  return (
    <View style={{ flex: 1 }} className="bg-bg">
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        {/* Image Carousel */}
        <View className="relative">
          <PropertyCarousel images={getPropertyImages(property)} />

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
              {isOwner && (
                <TouchableOpacity
                  onPress={() => navigation.navigate('RentalsEditProperty', { property })}
                  className="w-10 h-10 rounded-full bg-white/90 items-center justify-center"
                  activeOpacity={0.7}
                >
                  <Ionicons name="create-outline" size={20} color="#083281" />
                </TouchableOpacity>
              )}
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
            {property.type && <Badge label={property.type} variant="info" />}
          </View>

          <Text className="text-2xl font-bold text-text-primary">{property.title || 'Rental Property'}</Text>

          <View className="flex-row items-center mt-2">
            <Ionicons name="location" size={16} color="#083281" />
            <Text className="text-sm text-text-secondary ml-1">{property.location || 'Bangalore'}</Text>
          </View>

          <Text className="text-3xl font-bold text-primary mt-4">
            ₹{propertyPrice.toLocaleString('en-IN')}
            <Text className="text-base font-normal text-text-secondary">/month</Text>
          </Text>
        </View>

        {/* Stats Grid */}
        <View className="flex-row mx-5 mb-5 bg-primary-light rounded-2xl p-4 gap-1">
          <View className="flex-1 items-center">
            <View className="w-10 h-10 rounded-xl bg-white items-center justify-center mb-1.5">
              <Ionicons name="resize-outline" size={20} color="#083281" />
            </View>
            <Text className="text-sm font-bold text-text-primary">{property.area || '1,200 sqft'}</Text>
            <Text className="text-xs text-text-secondary">Area</Text>
          </View>
          <View className="flex-1 items-center">
            <View className="w-10 h-10 rounded-xl bg-white items-center justify-center mb-1.5">
              <Ionicons name="bed-outline" size={20} color="#083281" />
            </View>
            <Text className="text-sm font-bold text-text-primary">{property.bedrooms || '2'} BHK</Text>
            <Text className="text-xs text-text-secondary">Bedrooms</Text>
          </View>
          <View className="flex-1 items-center">
            <View className="w-10 h-10 rounded-xl bg-white items-center justify-center mb-1.5">
              <Ionicons name="water-outline" size={20} color="#083281" />
            </View>
            <Text className="text-sm font-bold text-text-primary">{property.bathrooms || '2'}</Text>
            <Text className="text-xs text-text-secondary">Bathrooms</Text>
          </View>
          <View className="flex-1 items-center">
            <View className="w-10 h-10 rounded-xl bg-white items-center justify-center mb-1.5">
              <Ionicons name="home-outline" size={20} color="#083281" />
            </View>
            <Text className="text-xs font-bold text-text-primary" numberOfLines={1}>{furnishingLabel}</Text>
            <Text className="text-xs text-text-secondary">Furnish</Text>
          </View>
        </View>

        {/* Description */}
        <View className="px-5 mb-5">
          <Text className="text-base font-bold text-text-primary mb-2">Description</Text>
          <Text className="text-sm text-text-secondary leading-5" numberOfLines={showFullDescription ? undefined : 3}>
            {property.description || 'Spacious, well-ventilated property located in a prime neighborhood with close proximity to transit hubs, daily necessities, and schools.'}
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
            <TouchableOpacity onPress={() => navigation.navigate('RentalsAmenities', { id: property.id || property._id })}>
              <Text className="text-sm font-semibold text-primary">See All</Text>
            </TouchableOpacity>
          </View>
          <View className="flex-row flex-wrap">
            {propertyAmenities.length > 0 ? (
              propertyAmenities.slice(0, 4).map((amenity, idx) => (
                <AmenityItem
                  key={amenity.id || idx}
                  icon={amenity.icon}
                  label={amenity.name}
                />
              ))
            ) : (
              (property.amenities || ['Parking', 'Water Supply', 'Security', 'Power Backup']).slice(0, 4).map((name, idx) => (
                <AmenityItem
                  key={idx}
                  icon="checkmark-circle-outline"
                  label={name}
                />
              ))
            )}
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Sticky Bottom Action Bar */}
      <View 
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}
        className="bg-white px-5 pt-3 pb-8 border-t border-gray-100 flex-row gap-3"
      >
        {isOwner ? (
          <View className="flex-1 flex-row gap-3">
            <TouchableOpacity
              onPress={() => navigation.navigate('RentalsEditProperty', { property })}
              activeOpacity={0.8}
              className="flex-1 bg-[#083281] py-3.5 rounded-xl items-center justify-center flex-row shadow-sm"
              style={{ borderRadius: 12 }}
            >
              <Ionicons name="create-outline" size={18} color="#FFFFFF" />
              <Text className="text-white font-bold text-sm ml-2">Edit My Listing</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate('RentalsMyProperties')}
              activeOpacity={0.8}
              className="bg-slate-100 py-3.5 px-4 rounded-xl items-center justify-center flex-row"
              style={{ borderRadius: 12 }}
            >
              <Ionicons name="key-outline" size={18} color="#083281" />
              <Text className="text-[#083281] font-bold text-sm ml-1.5">My Listings</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View className="flex-1 flex-row gap-3">
            <TouchableOpacity
              onPress={() => {
                if (property.owner?.phone) {
                  Alert.alert('Calling Owner', `Connecting to ${property.owner.name || 'Owner'} (${property.owner.phone})...`);
                } else {
                  Alert.alert('Contact Locked', 'Owner contact details unlock after you schedule and pay for a visit.');
                }
              }}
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
              onPress={() => navigation.navigate('RentalsSchedule', { id: property.id || property._id })}
              activeOpacity={0.8}
              className="flex-1 bg-primary rounded-xl items-center justify-center"
              style={{ borderRadius: 12 }}
            >
              <Text className="text-white font-bold text-sm">Schedule Visit</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}
