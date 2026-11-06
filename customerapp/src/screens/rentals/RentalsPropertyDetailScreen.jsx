import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, ActivityIndicator, Linking, Share } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import PropertyCarousel from './components/PropertyCarousel';
import Badge from './components/Badge';
import AmenityItem from './components/AmenityItem';
import { amenitiesList } from './data/mockData';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import apiClient from '../../api/client';
import { getPropertyImages } from './utils/imageUtils';
import { bhkText } from './utils/rentalCosts';
import { useTranslation } from '../../constants/translations';
import { BackButton } from '../../components/BackButton';

export default function PropertyDetailScreen({ navigation, route }) {
  const { properties, user, favoritePropertyIds, toggleFavorite } = useStore(
    useShallow((state) => ({
      properties: state.properties,
      user: state.user,
      favoritePropertyIds: state.favoritePropertyIds,
      toggleFavorite: state.toggleFavorite,
    }))
  );
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { id, property: initialProperty } = route.params || {};
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [startingChat, setStartingChat] = useState(false);

  const property =
    initialProperty ||
    properties.find((p) => p.id === id || p._id === id) ||
    null;

  const isFavorited = property ? favoritePropertyIds.includes(property.id || property._id) : false;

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

  const propertyAmenities = property?.amenities 
    ? amenitiesList.filter((a) => (property.amenities || []).includes(a.name))
    : [];

  const handleStartChat = async () => {
    if (!user) {
      Alert.alert(t('rentalsamenities_login_required_title'), t('rentalsamenities_login_required_body'));
      return;
    }

    // Agent-posted listings have no real point of contact — ownerId is the
    // agent's own account, not someone who should field enquiries about
    // this specific property. Backend enforces this too (chat.ts), this
    // just avoids a round-trip for a request that's always rejected.
    if (property.postedByAgent) {
      Alert.alert(t('rentalsamenities_unavailable_title'), t('rentalsamenities_unavailable_body'));
      return;
    }

    // Backend returns owner.id (not owner._id)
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

    // Same unlock signal the Call button uses — property.ownerPhone/owner.phone
    // are only present once redactOwnerContact (properties.ts) sees a paid
    // booking for this property, so their presence here already means "this
    // customer has paid to schedule a visit."
    if (!(property.ownerPhone || property.owner?.phone)) {
      Alert.alert(t('rentalsamenities_contact_locked_title'), t('rentalsamenities_chat_locked_body'));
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
      Alert.alert(t('error'), error?.response?.data?.message || t('rentalsamenities_chat_error_fallback'));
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

  // A pending/rejected listing is only visible in full to its own owner —
  // everyone else (a stale deep link, a favorited-before-rejection id, or
  // anything else that got an unverified property's id in front of them)
  // sees the same "unavailable" state as a missing property, not the
  // listing's real details, photos, or a way to book/contact the owner.
  if (!isOwner && (!property.verified || property.rejected)) {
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

  const propertyPrice = Number(property.price || 0);
  // Was `: 'Semi'` — fabricated a specific furnishing state for listings
  // that never actually specified one, the same anti-pattern as the
  // bedrooms/bathrooms fallback fixed below.
  const furnishingLabel = property.furnishing ? String(property.furnishing).split(' ')[0] : '-';
  // Warehouse/Commercial Space/Coworking have no bedroom or bathroom count
  // at all — the post form already hides those inputs for these types (see
  // RentalsPostScreen's isCommercial), but this Stats Grid rendered them
  // unconditionally, and even fabricated a "2" whenever the stored value was
  // falsy (0/null), so every listing of these types showed a made-up "2 BHK
  // / 2 Bathroom" it never had.
  const isCommercial = property.type === 'Commercial Space' || property.type === 'Coworking' || property.type === 'Warehouse';
  const isPGHostel = property.type === 'PG/Hostel';
  // Furnishing specifically doesn't apply to Warehouse (RentalsSearchScreen's
  // own filters already hide the Furnishing option only for this type, not
  // for Commercial Space/Coworking) — this Furnish tile rendered unconditionally
  // for every property type, showing a furnishing status a warehouse never had.
  const isWarehouse = property.type === 'Warehouse';

  const handleShareProperty = async () => {
    const title = property.title || t('rentalsdetail_default_title');
    const location = property.location || t('rentalsdetail_default_location');
    try {
      await Share.share({
        message: `${title} — ₹${propertyPrice.toFixed(2)}/mo\n${location}\n\nCheck out this property on needs2u!`,
        title,
      });
    } catch (error) {
      console.error('[Share] Failed to open share sheet:', error?.message);
    }
  };

  return (
    <View style={{ flex: 1 }} className="bg-bg">
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        {/* Image Carousel */}
        <View className="relative">
          <PropertyCarousel images={getPropertyImages(property)} />

          {/* Back & Favorite Overlay */}
          <View style={{ top: 12 + insets.top }} className="absolute left-5 right-5 flex-row justify-between">
            <BackButton onPress={() => navigation.goBack()} />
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
              <TouchableOpacity
                onPress={handleShareProperty}
                className="w-10 h-10 rounded-full bg-white/90 items-center justify-center"
                activeOpacity={0.7}
              >
                <Ionicons name="share-outline" size={20} color="#111827" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => toggleFavorite(property.id || property._id)}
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
            {property.verified && <Badge label={t('rentalsdetail_verified')} variant="success" />}
            {property.noBrokerage && <Badge label={t('rentalsdetail_no_brokerage')} variant="info" />}
            {property.type && <Badge label={property.type} variant="info" />}
          </View>

          <Text className="text-2xl font-bold text-text-primary">{property.title || t('rentalsdetail_default_title')}</Text>

          <View className="flex-row items-center mt-2">
            <Ionicons name="location" size={16} color="#083281" />
            <Text className="text-sm text-text-secondary ml-1">{property.location || t('rentalsdetail_default_location')}</Text>
          </View>

          <Text className="text-3xl font-bold text-primary mt-4">
            ₹{propertyPrice.toLocaleString('en-IN')}
            <Text className="text-base font-normal text-text-secondary">{t('rentalsapply_per_month')}</Text>
          </Text>
        </View>

        {/* Stats Grid */}
        <View className="flex-row mx-5 mb-5 bg-primary-light rounded-2xl p-4 gap-1">
          <View className="flex-1 items-center">
            <View className="w-10 h-10 rounded-xl bg-white items-center justify-center mb-1.5">
              <Ionicons name="resize-outline" size={20} color="#083281" />
            </View>
            <Text className="text-sm font-bold text-text-primary">{property.area || t('rentalsdetail_default_area')}</Text>
            <Text className="text-xs text-text-secondary">{t('rentalsdetail_area')}</Text>
          </View>
          {!isCommercial && (
            <View className="flex-1 items-center">
              <View className="w-10 h-10 rounded-xl bg-white items-center justify-center mb-1.5">
                <Ionicons name="bed-outline" size={20} color="#083281" />
              </View>
              {/* PG/Hostel doesn't really have a "BHK" — each unit is one
                  room, and what actually varies is how many people share it
                  (property.sharing, e.g. offers both 2- and 3-sharing). */}
              {isPGHostel ? (
                <Text className="text-sm font-bold text-text-primary">
                  {(property.sharing || []).length > 0 ? property.sharing.join(', ') : '-'}
                </Text>
              ) : (
                <Text className="text-sm font-bold text-text-primary">{bhkText(property)}</Text>
              )}
              <Text className="text-xs text-text-secondary">{isPGHostel ? (t('rentalspost_sharing_label') || 'Sharing') : t('rentalsdetail_bedrooms')}</Text>
            </View>
          )}
          {!isCommercial && (
            <View className="flex-1 items-center">
              <View className="w-10 h-10 rounded-xl bg-white items-center justify-center mb-1.5">
                <Ionicons name="water-outline" size={20} color="#083281" />
              </View>
              {/* PG/Hostel's bathroom is Common/Attached (a category), stored
                  separately from the numeric bathrooms count everyone else uses. */}
              <Text className="text-sm font-bold text-text-primary">{isPGHostel ? (property.bathroomType || '-') : (property.bathrooms ?? '-')}</Text>
              <Text className="text-xs text-text-secondary">{t('rentalsdetail_bathrooms')}</Text>
            </View>
          )}
          {!isWarehouse && (
            <View className="flex-1 items-center">
              <View className="w-10 h-10 rounded-xl bg-white items-center justify-center mb-1.5">
                <Ionicons name="home-outline" size={20} color="#083281" />
              </View>
              <Text className="text-xs font-bold text-text-primary" numberOfLines={1}>{furnishingLabel}</Text>
              <Text className="text-xs text-text-secondary">{t('rentalsdetail_furnish')}</Text>
            </View>
          )}
        </View>

        {/* Vacant beds (PG and coliving), which the owner keeps up to date. */}
        {isPGHostel && (property.occupancy || []).length > 0 && (
          <View className="px-5 mb-5">
            <Text className="text-base font-bold text-text-primary mb-2">Vacant beds</Text>
            {property.occupancy.map((row) => (
              <View key={row.sharing} className="flex-row justify-between py-2 border-b border-gray-100">
                <Text className="text-sm text-text-secondary mr-4">{`${row.sharing}-sharing`}</Text>
                <Text className={`text-sm font-bold ${row.vacantBeds > 0 ? 'text-text-primary' : 'text-red-600'}`}>
                  {row.vacantBeds > 0 ? `${row.vacantBeds} of ${row.rooms * row.sharing} vacant` : 'Full'}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Home details (House / Apartment / Villa) — only the ones the
            poster actually filled in. */}
        {(() => {
          if (isCommercial || isPGHostel) return null;
          const yesNo = (v) => (v === true ? 'Yes' : v === false ? 'No' : null);
          const rows = [
            ['Landmark', property.landmark || null],
            ['Kitchen', yesNo(property.hasKitchen)],
            ['Dining Area', yesNo(property.hasDiningArea)],
            ['Balcony', yesNo(property.hasBalcony)],
            ['Suitable for', property.familyMembers ? `${property.familyMembers} family member${property.familyMembers > 1 ? 's' : ''}` : null],
          ].filter(([, value]) => value !== null);
          if (rows.length === 0) return null;
          return (
            <View className="px-5 mb-5">
              <Text className="text-base font-bold text-text-primary mb-2">Home Details</Text>
              {rows.map(([label, value]) => (
                <View key={label} className="flex-row justify-between py-2 border-b border-gray-100">
                  <Text className="text-sm text-text-secondary mr-4">{label}</Text>
                  <Text className="text-sm font-bold text-text-primary flex-1 text-right">{value}</Text>
                </View>
              ))}
            </View>
          );
        })()}

        {/* Description */}
        <View className="px-5 mb-5">
          <Text className="text-base font-bold text-text-primary mb-2">{t('rentalsdetail_description')}</Text>
          <Text className="text-sm text-text-secondary leading-5" numberOfLines={showFullDescription ? undefined : 3}>
            {property.description || t('rentalsdetail_default_description')}
          </Text>
          <TouchableOpacity onPress={() => setShowFullDescription(!showFullDescription)} className="mt-1.5">
            <Text className="text-sm font-semibold text-primary">
              {showFullDescription ? t('rentalsdetail_show_less') : t('rentalsdetail_read_more')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Amenities */}
        <View className="px-5 mb-5">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-base font-bold text-text-primary">{t('rentalsamenities_title')}</Text>
            <TouchableOpacity onPress={() => navigation.navigate('RentalsAmenities', { id: property.id || property._id })}>
              <Text className="text-sm font-semibold text-primary">{t('rentalsdetail_see_all')}</Text>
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
              (property.amenities || []).slice(0, 4).map((name, idx) => (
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
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0, paddingBottom: 20 + Math.max(insets.bottom, 20) }}
        className="bg-white px-5 pt-3 border-t border-gray-100 flex-row gap-3"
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
              <Text className="text-white font-bold text-sm ml-2">{t('rentalsdetail_edit_listing')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate('RentalsMyProperties')}
              activeOpacity={0.8}
              className="bg-slate-100 py-3.5 px-4 rounded-xl items-center justify-center flex-row"
              style={{ borderRadius: 12 }}
            >
              <Ionicons name="key-outline" size={18} color="#083281" />
              <Text className="text-[#083281] font-bold text-sm ml-1.5">{t('rentalsdetail_my_listings')}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View className="flex-1 flex-row gap-3">
            <TouchableOpacity
              onPress={() => {
                const displayPhone = property.ownerPhone || property.owner?.phone;
                const altPhone = property.ownerAltPhone;
                if (!displayPhone && !altPhone) {
                  Alert.alert(t('rentalsamenities_contact_locked_title'), t('rentalsamenities_contact_locked_body'));
                  return;
                }
                if (displayPhone && altPhone) {
                  Alert.alert(
                    'Contact Owner',
                    'Choose a number to call:',
                    [
                      { text: `Primary: ${displayPhone}`, onPress: () => Linking.openURL(`tel:${displayPhone}`) },
                      { text: `Alternative: ${altPhone}`, onPress: () => Linking.openURL(`tel:${altPhone}`) },
                      { text: t('cancel') || 'Cancel', style: 'cancel' },
                    ]
                  );
                } else {
                  Linking.openURL(`tel:${displayPhone || altPhone}`);
                }
              }}
              className="w-12 h-12 rounded-xl bg-gray-50 items-center justify-center border border-gray-100"
              style={{ borderRadius: 12 }}
            >
              <Ionicons name="call" size={20} color="#083281" />
            </TouchableOpacity>

            {!property.postedByAgent && (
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
            )}

            <TouchableOpacity
              onPress={() => navigation.navigate('RentalsSchedule', { id: property.id || property._id })}
              activeOpacity={0.8}
              className="flex-1 bg-primary rounded-xl items-center justify-center"
              style={{ borderRadius: 12 }}
            >
              <Text className="text-white font-bold text-sm">{t('rentalsamenities_schedule_visit')}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}
