import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, ActivityIndicator, Platform, useWindowDimensions } from 'react-native';
import { LucideIcon } from '../../components/LucideIcon';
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

  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = windowWidth >= 1024;

  return (
    <View style={{ flex: 1, backgroundColor: '#ffffff' }}>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ alignSelf: 'center', width: '100%', maxWidth: 1200, paddingBottom: 60, paddingHorizontal: 24, paddingTop: isDesktop ? 32 : 0 }}>
        
        {/* Back Button for Desktop */}
        {isDesktop && (
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 24 }}
            activeOpacity={0.7}
          >
            <LucideIcon name="ArrowLeft" size={20} color="#083281" />
            <Text style={{ marginLeft: 8, fontSize: 15, fontWeight: '600', color: '#083281' }}>Back to Listings</Text>
          </TouchableOpacity>
        )}

        {isDesktop ? (
          /* Desktop Layout: Side-by-Side Split columns */
          <View style={{ flexDirection: 'row', gap: 48, alignItems: 'flex-start' }}>
            
            {/* Left Column (50%): Image Carousel, Description, Amenities */}
            <View style={{ flex: 1.1, gap: 32 }}>
              {/* Image Carousel (Flat on white page) */}
              <View style={{ width: '100%', height: 380, overflow: 'hidden', backgroundColor: '#ffffff', position: 'relative' }}>
                <PropertyCarousel 
                  images={property.images} 
                  style={{ width: '100%', height: '100%' }} 
                />
                
                {/* Favorite & Share Button Overlay */}
                <View style={{ position: 'absolute', top: 16, right: 16, flexDirection: 'row', gap: 10, zIndex: 10 }}>
                  <TouchableOpacity className="w-9 h-9 rounded-full bg-white/90 items-center justify-center shadow-sm" activeOpacity={0.7}>
                    <LucideIcon name="Share2" size={18} color="#111827" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setIsFavorited(!isFavorited)}
                    className="w-9 h-9 rounded-full bg-white/90 items-center justify-center shadow-sm"
                    activeOpacity={0.7}
                  >
                    <LucideIcon
                      name="Heart"
                      size={18}
                      color={isFavorited ? '#EF4444' : '#111827'}
                      {...(isFavorited ? { fill: '#EF4444' } : {})}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Description */}
              <View>
                <Text style={{ fontSize: 20, fontWeight: '700', color: '#0f172a', marginBottom: 12 }}>Description</Text>
                <Text style={{ fontSize: 15, color: '#475569', lineHeight: 24 }}>
                  {property.description}
                </Text>
              </View>

              {/* Amenities */}
              <View>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                  <Text style={{ fontSize: 20, fontWeight: '700', color: '#0f172a' }}>Amenities</Text>
                  <TouchableOpacity onPress={() => navigation.navigate('RentalsAmenities', { id: property.id })}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: '#083281' }}>See All</Text>
                  </TouchableOpacity>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {propertyAmenities.slice(0, 4).map((amenity) => (
                    <AmenityItem
                      key={amenity.id}
                      icon={amenity.icon}
                      label={amenity.name}
                    />
                  ))}
                </View>
              </View>
            </View>

            {/* Right Column (50%): Info, Pricing & Actions */}
            <View style={{ flex: 1, gap: 24 }}>
              {/* Badges & Title Box */}
              <View>
                <View className="flex-row items-center gap-2 mb-3">
                  {property.verified && <Badge label="Verified" variant="success" />}
                  {property.noBrokerage && <Badge label="No Brokerage" variant="info" />}
                </View>

                <Text style={{ fontSize: 32, fontWeight: '800', color: '#0f172a', lineHeight: 40, marginBottom: 8 }}>{property.title}</Text>

                <View className="flex-row items-center">
                  <LucideIcon name="MapPin" size={18} color="#083281" />
                  <Text style={{ marginLeft: 6, fontSize: 15, color: '#64748b' }}>{property.location}</Text>
                </View>
              </View>

              {/* Price & Booking Card */}
              <View style={{ borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 24, padding: 28, backgroundColor: '#ffffff', shadowColor: '#083281', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.05, shadowRadius: 16, elevation: 4 }}>
                <Text style={{ fontSize: 14, color: '#64748b', marginBottom: 4 }}>Rental Price</Text>
                <Text style={{ fontSize: 36, fontWeight: '800', color: '#083281', marginBottom: 24 }}>
                  ₹{property.price.toLocaleString()}
                  <Text style={{ fontSize: 16, fontWeight: '400', color: '#64748b' }}>/month</Text>
                </Text>

                <TouchableOpacity
                  onPress={() => navigation.navigate('RentalsSchedule', { id: property.id })}
                  activeOpacity={0.8}
                  style={{ height: 50, backgroundColor: '#083281', borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginBottom: 14 }}
                >
                  <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 16 }}>Schedule Visit</Text>
                </TouchableOpacity>

                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <TouchableOpacity
                    onPress={() => Alert.alert('Calling Owner', `Connecting to ${property.owner.name} (${property.owner.phone})...`)}
                    style={{ flex: 1, height: 46, backgroundColor: '#f8fafc', borderRadius: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#cbd5e1' }}
                  >
                    <LucideIcon name="Phone" size={18} color="#083281" />
                    <Text style={{ marginLeft: 8, color: '#083281', fontWeight: '600', fontSize: 14 }}>Call Owner</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleStartChat}
                    disabled={startingChat}
                    style={{ flex: 1, height: 46, backgroundColor: '#f8fafc', borderRadius: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#cbd5e1' }}
                  >
                    {startingChat ? (
                      <ActivityIndicator size="small" color="#083281" />
                    ) : (
                      <>
                        <LucideIcon name="MessageSquare" size={18} color="#083281" />
                        <Text style={{ marginLeft: 8, color: '#083281', fontWeight: '600', fontSize: 14 }}>Chat</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>

              {/* Stats Grid */}
              <View className="flex-row bg-primary-light rounded-2xl p-5 gap-2">
                <View className="flex-1 items-center">
                  <View className="w-12 h-12 rounded-xl bg-white items-center justify-center mb-1.5 shadow-sm">
                    <LucideIcon name="Maximize" size={22} color="#083281" />
                  </View>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#0f172a' }}>{property.area}</Text>
                  <Text className="text-xs text-text-secondary mt-0.5">Area</Text>
                </View>
                <View className="flex-1 items-center">
                  <View className="w-12 h-12 rounded-xl bg-white items-center justify-center mb-1.5 shadow-sm">
                    <LucideIcon name="BedDouble" size={22} color="#083281" />
                  </View>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#0f172a' }}>{property.bedrooms}</Text>
                  <Text className="text-xs text-text-secondary mt-0.5">Bedrooms</Text>
                </View>
                <View className="flex-1 items-center">
                  <View className="w-12 h-12 rounded-xl bg-white items-center justify-center mb-1.5 shadow-sm">
                    <LucideIcon name="Droplet" size={22} color="#083281" />
                  </View>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#0f172a' }}>{property.bathrooms}</Text>
                  <Text className="text-xs text-text-secondary mt-0.5">Bathrooms</Text>
                </View>
                <View className="flex-1 items-center">
                  <View className="w-12 h-12 rounded-xl bg-white items-center justify-center mb-1.5 shadow-sm">
                    <LucideIcon name="Home" size={22} color="#083281" />
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#0f172a' }} numberOfLines={1}>{property.furnishing.split(' ')[0]}</Text>
                  <Text className="text-xs text-text-secondary mt-0.5">Furnish</Text>
                </View>
              </View>

            </View>

          </View>
        ) : (
          /* Mobile Layout: Single Column */
          <View style={{ paddingHorizontal: 0, paddingTop: 0 }}>
            {/* Top Carousel Section for Mobile is already rendered on top of ScrollView */}
            
            {/* Mobile Property Info */}
            <View style={{ paddingHorizontal: 20, paddingTop: 20 }}>
              <View className="mb-4">
                <View className="flex-row items-center gap-2 mb-2">
                  {property.verified && <Badge label="Verified" variant="success" />}
                  {property.noBrokerage && <Badge label="No Brokerage" variant="info" />}
                </View>

                <Text className="text-2xl font-bold text-text-primary">{property.title}</Text>

                <View className="flex-row items-center mt-2">
                  <LucideIcon name="MapPin" size={16} color="#083281" />
                  <Text style={{ marginLeft: 4 }} className="text-sm text-text-secondary ml-1">{property.location}</Text>
                </View>

                <Text className="text-3xl font-bold text-primary mt-4">
                  ₹{property.price.toLocaleString()}
                  <Text className="text-base font-normal text-text-secondary">/month</Text>
                </Text>
              </View>

              {/* Stats Grid */}
              <View className="flex-row mb-5 bg-primary-light rounded-2xl p-4 gap-1">
                <View className="flex-1 items-center">
                  <View className="w-10 h-10 rounded-xl bg-white items-center justify-center mb-1.5">
                    <LucideIcon name="Maximize" size={20} color="#083281" />
                  </View>
                  <Text className="text-sm font-bold text-text-primary">{property.area}</Text>
                  <Text className="text-xs text-text-secondary">Area</Text>
                </View>
                <View className="flex-1 items-center">
                  <View className="w-10 h-10 rounded-xl bg-white items-center justify-center mb-1.5">
                    <LucideIcon name="BedDouble" size={20} color="#083281" />
                  </View>
                  <Text className="text-sm font-bold text-text-primary">{property.bedrooms}</Text>
                  <Text className="text-xs text-text-secondary">Bedrooms</Text>
                </View>
                <View className="flex-1 items-center">
                  <View className="w-10 h-10 rounded-xl bg-white items-center justify-center mb-1.5">
                    <LucideIcon name="Droplet" size={20} color="#083281" />
                  </View>
                  <Text className="text-sm font-bold text-text-primary">{property.bathrooms}</Text>
                  <Text className="text-xs text-text-secondary">Bathrooms</Text>
                </View>
                <View className="flex-1 items-center">
                  <View className="w-10 h-10 rounded-xl bg-white items-center justify-center mb-1.5">
                    <LucideIcon name="Home" size={20} color="#083281" />
                  </View>
                  <Text className="text-xs font-bold text-text-primary" numberOfLines={1}>{property.furnishing.split(' ')[0]}</Text>
                  <Text className="text-xs text-text-secondary">Furnish</Text>
                </View>
              </View>

              {/* Description */}
              <View className="mb-5">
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
              <View className="mb-5">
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
            </View>
          </View>
        )}

      </ScrollView>

      {/* Sticky Bottom Action Bar (Only for Mobile View) */}
      {!isDesktop && (
        <View 
          style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}
          className="bg-white px-5 pt-3 pb-8 border-t border-gray-100 flex-row gap-3"
        >
          <TouchableOpacity
            onPress={() => Alert.alert('Calling Owner', `Connecting to ${property.owner.name} (${property.owner.phone})...`)}
            className="w-12 h-12 rounded-xl bg-gray-50 items-center justify-center border border-gray-100"
            style={{ borderRadius: 12 }}
          >
            <LucideIcon name="Phone" size={20} color="#083281" />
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
              <LucideIcon name="MessageSquare" size={20} color="#083281" />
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
      )}
    </View>
  );
}
