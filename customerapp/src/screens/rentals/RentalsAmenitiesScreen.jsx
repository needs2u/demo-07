import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Linking, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { amenitiesList } from './data/mockData';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import apiClient from '../../api/client';
import { useTranslation } from '../../constants/translations';
import { useResponsive } from '../../lib/useResponsive';

export default function AmenitiesScreen({ navigation, route }) {
  const { id } = route.params || {};
  const { properties, user } = useStore(
    useShallow((state) => ({ properties: state.properties, user: state.user }))
  );
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { isTablet, gridColumns } = useResponsive();
  const amenityColumns = isTablet ? gridColumns : 2;
  const amenityItemWidth = `${100 / amenityColumns - 3}%`;
  const [startingChat, setStartingChat] = useState(false);

  // Was `properties.find(...) || properties[0]` — a stale/unmatched id (or
  // empty properties array) silently fell through to a DIFFERENT property,
  // showing its amenities/contact/schedule actions as if for the one the
  // user actually opened. Same not-found guard RentalsPropertyDetailScreen
  // already has. All hooks above are called unconditionally regardless.
  const property = properties.find((p) => p.id === id || p._id === id) || null;

  if (!property) {
    return (
      <View style={{ flex: 1 }} className="bg-bg items-center justify-center p-5">
        <Text className="text-base font-bold text-text-primary mb-4">{t('rentalsdetail_unavailable')}</Text>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          className="px-5 py-2.5 bg-primary rounded-xl"
        >
          <Text className="text-white font-bold">{t('rentalsdetail_go_back')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Check if an amenity is available in this property
  const hasAmenity = (name) => {
    return (property.amenities || []).some(a => a.toLowerCase() === name.toLowerCase());
  };

  const handleCall = () => {
    const phone = property.ownerPhone || property.owner?.phone;
    const altPhone = property.ownerAltPhone;
    if (!phone && !altPhone) {
      Alert.alert(t('rentalsamenities_contact_locked_title'), t('rentalsamenities_contact_locked_body'));
      return;
    }
    if (phone && altPhone) {
      Alert.alert(
        'Contact Owner',
        'Choose a number to call:',
        [
          { text: `Primary: ${phone}`, onPress: () => Linking.openURL(`tel:${phone}`) },
          { text: `Alternative: ${altPhone}`, onPress: () => Linking.openURL(`tel:${altPhone}`) },
          { text: t('cancel') || 'Cancel', style: 'cancel' },
        ]
      );
    } else {
      Linking.openURL(`tel:${phone || altPhone}`);
    }
  };

  // Mirrors RentalsPropertyDetailScreen's handleStartChat — this button
  // previously just dumped the user on the generic all-chats inbox instead
  // of actually starting/opening a chat with this property's owner.
  const handleChat = async () => {
    if (!user) {
      Alert.alert(t('rentalsamenities_login_required_title'), t('rentalsamenities_login_required_body'));
      return;
    }

    // Agent-posted listings have no real point of contact — ownerId is the
    // agent's own account. Backend enforces this too (chat.ts).
    if (property.postedByAgent) {
      Alert.alert(t('rentalsamenities_unavailable_title'), t('rentalsamenities_unavailable_body'));
      return;
    }
    const ownerId = property.ownerId || property.owner?.id || property.owner?._id;
    const myId = user.id || user._id;
    if (!ownerId) {
      Alert.alert(t('rentalsamenities_unavailable_title'), t('rentalsamenities_unavailable_body'));
      return;
    }
    if (myId === ownerId) {
      Alert.alert(t('rentalsamenities_invalid_action_title'), t('rentalsamenities_invalid_action_body'));
      return;
    }

    // Same unlock signal handleCall above uses — only present once a paid
    // booking for this property exists (see redactOwnerContact).
    if (!(property.ownerPhone || property.owner?.phone)) {
      Alert.alert(t('rentalsamenities_contact_locked_title'), t('rentalsamenities_chat_locked_body'));
      return;
    }

    setStartingChat(true);
    try {
      const response = await apiClient.post('/chat/property/start', { propertyId: property.id || property._id });
      const chatObj = response.data;
      const chatId = chatObj?.id || chatObj?._id;
      if (!chatId) throw new Error('Invalid chat response');
      navigation.navigate('RentalsChatRoom', { chatId, property, otherUser: property.owner });
    } catch (error) {
      console.error('[Chat] Failed to start:', error?.response?.data || error?.message);
      Alert.alert(t('error'), error?.response?.data?.message || t('rentalsamenities_chat_error_fallback'));
    } finally {
      setStartingChat(false);
    }
  };

  const handleSchedule = () => {
    navigation.navigate('RentalsSchedule', { id: property.id });
  };

  const handleViewOnMap = () => {
    if (property.lat != null && property.lng != null) {
      // Real coordinates from the poster's GPS fix — opens Maps right at
      // the actual pin instead of Maps having to guess from free text.
      Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${property.lat},${property.lng}`);
      return;
    }
    if (!property.location) {
      Alert.alert(t('rentalsamenities_location_unavailable_title'), t('rentalsamenities_location_unavailable_body'));
      return;
    }
    const query = encodeURIComponent(property.location);
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`);
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      {/* Header */}
      <View className="flex-row items-center px-5 py-3 border-b border-gray-100">
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          className="w-10 h-10 rounded-full bg-gray-50 items-center justify-center mr-3"
        >
          <Ionicons name="arrow-back" size={20} color="#111827" />
        </TouchableOpacity>
        <Text className="text-lg font-bold text-text-primary">{t('rentalsamenities_title')}</Text>
      </View>

      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} className="px-5 pt-4">
        {/* Amenities Section */}
        <Text className="text-base font-bold text-text-primary mb-3">{t('rentalsamenities_grid_heading')}</Text>
        <View className="flex-row flex-wrap justify-between mb-6">
          {amenitiesList.map((item) => {
            const active = hasAmenity(item.name);
            return (
              <View
                key={item.id}
                style={{ width: amenityItemWidth }}
                className={`flex-row items-center p-3.5 rounded-xl mb-3 border ${
                  active
                    ? 'bg-primary-light border-primary/20'
                    : 'bg-gray-50/50 border-gray-100 opacity-60'
                }`}
              >
                <View className={`w-9 h-9 rounded-lg items-center justify-center mr-3 ${
                  active ? 'bg-primary' : 'bg-gray-200'
                }`}>
                  <Ionicons
                    name={item.icon}
                    size={18}
                    color={active ? '#FFFFFF' : '#6B7280'}
                  />
                </View>
                <View className="flex-1">
                  <Text className={`text-xs font-bold ${active ? 'text-primary' : 'text-text-secondary'}`}>
                    {item.name}
                  </Text>
                  <Text className="text-[10px] text-text-secondary mt-0.5">
                    {active ? t('rentalsamenities_available') : t('rentalsamenities_na')}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* View on Map Button */}
        <TouchableOpacity
          onPress={handleViewOnMap}
          activeOpacity={0.7}
          className="border border-primary rounded-xl py-3 items-center justify-center mb-10"
          style={{ borderRadius: 12 }}
        >
          <Text className="text-primary font-bold text-sm">{t('rentalsamenities_view_on_map')}</Text>
        </TouchableOpacity>
        
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Sticky Bottom Actions */}
      <View
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0, paddingBottom: 20 + Math.max(insets.bottom, 20) }}
        className="bg-white px-5 pt-3 border-t border-gray-100 flex-row gap-3"
      >
        <TouchableOpacity
          onPress={handleCall}
          className="w-12 h-12 rounded-xl bg-gray-50 items-center justify-center border border-gray-100"
          style={{ borderRadius: 12 }}
        >
          <Ionicons name="call" size={20} color="#083281" />
        </TouchableOpacity>
        
        {!property.postedByAgent && (
          <TouchableOpacity
            onPress={handleChat}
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
        )}

        <TouchableOpacity
          onPress={handleSchedule}
          activeOpacity={0.8}
          className="flex-1 bg-primary rounded-xl items-center justify-center"
          style={{ borderRadius: 12 }}
        >
          <Text className="text-white font-bold text-sm">{t('rentalsamenities_schedule_visit')}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
