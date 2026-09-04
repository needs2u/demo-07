import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Alert, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Ionicons } from '@expo/vector-icons';
import FilterChip from './components/FilterChip';
import PrimaryButton from './components/PrimaryButton';
import { amenitiesList } from './data/mockData';
import * as ImagePicker from 'expo-image-picker';
import { uploadImage } from '../../api/client';
import { useStore } from '../../store/useStore';
import { useTranslation } from '../../constants/translations';

// Used only if the admin-managed rentals subcategories haven't loaded yet —
// mirrors the same load/fallback pattern RentalsHomeScreen.jsx uses.
const FALLBACK_PROPERTY_TYPES = ['House', 'Apartment', 'PG/Hostel', 'Villa', 'Commercial Space', 'Coworking', 'Warehouse'];

export default function PostPropertyScreen({ navigation }) {
  const { user, location, addProperty, subcategories } = useStore();
  const { t } = useTranslation();
  const [isUploading, setIsUploading] = useState(false);

  const rentalTypeSubcats = subcategories.filter(s => s.categoryId === 'rentals');
  const propertyTypes = rentalTypeSubcats.length > 0
    ? rentalTypeSubcats.map(s => s.name)
    : FALLBACK_PROPERTY_TYPES;

  const [form, setForm] = useState({
    title: '',
    type: '',
    purpose: 'Rent',
    price: '',
    address: location || '',
    bedrooms: '2',
    bathrooms: '1',
    sharing: ['1'],
    hostelType: 'Mens',
    area: '',
    seats: '',
    furnishing: 'Semi Furnished',
    description: '',
    ownerName: '',
    ownerMobile: '',
  });
  const [useMyDetails, setUseMyDetails] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [selectedAmenities, setSelectedAmenities] = useState([]);

  const updateForm = (key, value) => setForm({ ...form, [key]: value });

  const toggleUseMyDetails = () => {
    const next = !useMyDetails;
    setUseMyDetails(next);
    setForm((prev) => ({
      ...prev,
      ownerName: next ? (user?.name || prev.ownerName) : '',
      ownerMobile: next ? (user?.phone || prev.ownerMobile) : '',
    }));
  };

  const pickImage = async () => {
    // allowsEditing (crop UI) isn't supported alongside multi-select in
    // expo-image-picker, so it's dropped here in favor of picking several
    // photos at once.
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.7,
    });
    if (!result.canceled) {
      setPhotos((prev) => [...prev, ...result.assets.map((a) => a.uri)]);
    }
  };

  const handleSubmit = async () => {
    if (!form.title || !form.price || !form.address || !form.ownerName || !form.ownerMobile) {
      Alert.alert(t('error'), t('rentalspost_fill_required'));
      return;
    }
    setIsUploading(true);
    try {
      // Upload photos if any
      let uploadedUrls = [];
      if (photos.length > 0) {
        uploadedUrls = await Promise.all(
          photos.map(async (uri) => {
            if (uri.startsWith('http')) return uri;
            try {
              return await uploadImage(uri);
            } catch (e) {
              return uri;
            }
          })
        );
      }

      // Keyed by the subcategory's stable id, not its admin-editable name —
      // the name can be renamed in the admin panel at any time (it already
      // has been, see 'Apartmants'), which would silently break a name-keyed
      // lookup the same way it broke visit-booking pricing.
      const defaultImagesById = {
        'rental-house': 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800',
        'rental-apartment': 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800',
        'rental-pg': 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=800',
        'rental-commercial': 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800',
        'rental-warehouse': 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=800',
        'rental-coworking': 'https://images.unsplash.com/photo-1527192491265-7e15c55b1ed2?w=800',
      };
      const selectedTypeId = rentalTypeSubcats.find(s => s.name === form.type)?.id;

      const finalImages = uploadedUrls.length > 0 ? uploadedUrls : [
        defaultImagesById[selectedTypeId] || 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800'
      ];

      const propertyData = {
        title: form.title,
        location: form.address,
        price: parseFloat(form.price) || 0,
        area: form.area ? `${form.area} sqft` : '1200 sqft',
        furnishing: isPGHostel ? 'Furnished' : form.furnishing,
        rating: 5.0,
        bedrooms: parseInt(form.bedrooms) || 1,
        bathrooms: parseInt(form.bathrooms) || 1,
        type: form.type,
        // The backend forces this false for a regular customer regardless
        // of what's sent — a listing only goes live once admin verifies it.
        noBrokerage: true,
        images: finalImages,
        description: form.description || 'Modern and spacious property with high connectivity and essential amenities.',
        amenities: selectedAmenities.length > 0 ? selectedAmenities : ['Parking', 'Water Supply', 'Security'],
        hostelType: isPGHostel ? form.hostelType : null,
        ownerId: user?.id || 'owner_user',
        ownerName: form.ownerName,
        ownerPhone: form.ownerMobile,
      };

      const { isOffline } = await addProperty(propertyData);

      if (isOffline) {
        // Never reached the real backend — saved only on this device, so
        // admin can't see it and it can never actually get verified until
        // it's resubmitted with a working connection. Don't claim success.
        Alert.alert(
          t('rentalspost_offline_title'),
          t('rentalspost_offline_body'),
          [{ text: t('ok') }]
        );
        return;
      }

      Alert.alert(
        t('rentalspost_submitted_title'),
        t('rentalspost_submitted_body'),
        [
          { text: t('done'), onPress: () => navigation.goBack() },
          {
            text: t('rentalspost_view_my_properties'),
            onPress: () => {
              navigation.goBack();
              navigation.navigate('RentalsMyProperties');
            },
          },
        ]
      );
    } catch (error) {
      console.error('Error posting property:', error);
      Alert.alert(t('error'), t('rentalspost_submit_failed'));
    } finally {
      setIsUploading(false);
    }
  };

  const bedroomOptions = ['1', '2', '3', '4', '5+'];
  const bathroomOptions = ['1', '2', '3', '4+'];
  const furnishingOptions = ['Furnished', 'Semi Furnished', 'Unfurnished'];
  const sharingOptions = ['1', '2', '3', '4', '5'];
  const pgBathroomOptions = ['Common', 'Attached'];

  const isPGHostel = form.type === 'PG/Hostel';
  const isCommercial = form.type === 'Commercial Space' || form.type === 'Coworking' || form.type === 'Warehouse';

  // Default to the first admin-managed rentals type once the list is
  // available (form starts with type: '' so we never submit a type that
  // doesn't actually match a real subcategory).
  useEffect(() => {
    if (!form.type && propertyTypes.length > 0) {
      updateForm('type', propertyTypes[0]);
    }
  }, [propertyTypes.join('|'), form.type]);

  // Synchronize form fields when property type switches
  useEffect(() => {
    if (isPGHostel) {
      setForm(prev => ({
        ...prev,
        bedrooms: '1',
        bathrooms: 'Common',
        sharing: ['1'],
        hostelType: 'Mens',
        area: '',
        seats: '',
      }));
    } else if (isCommercial) {
      setForm(prev => ({
        ...prev,
        bedrooms: '0',
        bathrooms: '0',
        sharing: [],
        area: '',
        seats: prev.type === 'Coworking' ? prev.seats || '' : '',
      }));
      // Filter out Water Supply, Gym, Meals, Hot Water, Locker from selection
      setSelectedAmenities(prev => prev.filter(name => name !== 'Water Supply' && name !== 'Gym' && name !== 'Meals' && name !== 'Hot Water' && name !== 'Locker'));
    } else {
      setForm(prev => ({
        ...prev,
        bathrooms: '1',
        area: '',
        seats: '',
      }));
      setSelectedAmenities([]);
    }
  }, [form.type]);

  const toggleSharingForm = (opt) => {
    const currentSharing = form.sharing || [];
    const newSharing = currentSharing.includes(opt)
      ? currentSharing.filter(s => s !== opt)
      : [...currentSharing, opt];
    setForm(prev => ({ ...prev, sharing: newSharing }));
  };

  const toggleAmenity = (name) => {
    setSelectedAmenities(prev =>
      prev.includes(name) ? prev.filter(a => a !== name) : [...prev, name]
    );
  };

  const displayedAmenities = isCommercial
    ? amenitiesList.filter(a => a.name !== 'Water Supply' && a.name !== 'Gym' && a.name !== 'Meals' && a.name !== 'Hot Water' && a.name !== 'Locker')
    : amenitiesList;

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        {/* Header */}
        <View className="flex-row items-center px-5 py-3">
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            className="w-10 h-10 rounded-full bg-gray-50 items-center justify-center mr-3"
          >
            <Ionicons name="arrow-back" size={20} color="#111827" />
          </TouchableOpacity>
          <Text className="text-lg font-bold text-text-primary">{t('rentalspost_title')}</Text>
        </View>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} className="px-5" keyboardShouldPersistTaps="handled">
          {/* Property Title */}
          <View className="mb-5">
            <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalspost_property_title_label')}</Text>
            <TextInput
              value={form.title}
              onChangeText={(v) => updateForm('title', v)}
              placeholder={t('rentalspost_property_title_placeholder')}
              placeholderTextColor="#9CA3AF"
              className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100"
            />
          </View>

          {/* Property Type */}
          <View className="mb-5">
            <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalspost_property_type_label')}</Text>
            <View className="flex-row flex-wrap">
              {propertyTypes.map((type) => (
                <FilterChip
                  key={type}
                  label={type}
                  isActive={form.type === type}
                  onPress={() => updateForm('type', type)}
                />
              ))}
            </View>
          </View>

          {/* Purpose */}
          <View className="mb-5">
            <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalspost_purpose_label')}</Text>
            <View className="flex-row bg-gray-50 rounded-xl p-1">
              {['Rent', 'Sale'].map((p) => (
                <TouchableOpacity
                  key={p}
                  onPress={() => updateForm('purpose', p)}
                  className={`flex-1 py-3 rounded-lg items-center ${form.purpose === p ? 'bg-primary' : ''}`}
                >
                  <Text className={`font-bold text-sm ${form.purpose === p ? 'text-white' : 'text-text-secondary'}`}>
                    {p}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Price */}
          <View className="mb-5">
            <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalspost_price_label')}</Text>
            <TextInput
              value={form.price}
              onChangeText={(v) => updateForm('price', v)}
              placeholder={t('rentalspost_price_placeholder')}
              placeholderTextColor="#9CA3AF"
              keyboardType="numeric"
              className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100"
            />
          </View>

          {/* Address */}
          <View className="mb-5">
            <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalspost_address_label')}</Text>
            <TextInput
              value={form.address}
              onChangeText={(v) => updateForm('address', v)}
              placeholder={t('rentalspost_address_placeholder')}
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={3}
              className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100"
              style={{ minHeight: 80, textAlignVertical: 'top' }}
            />
          </View>

          {/* Owner Details */}
          <View className="mb-5">
            <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalspost_owner_details_label')}</Text>

            <TouchableOpacity
              onPress={toggleUseMyDetails}
              activeOpacity={0.7}
              className="flex-row items-center mb-3"
            >
              <View
                className={`w-5 h-5 rounded-md items-center justify-center mr-2 border ${
                  useMyDetails ? 'bg-primary border-primary' : 'bg-gray-50 border-gray-300'
                }`}
              >
                {useMyDetails && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
              </View>
              <Text className="text-xs font-semibold text-text-secondary">{t('rentalspost_use_my_details')}</Text>
            </TouchableOpacity>

            <TextInput
              value={form.ownerName}
              onChangeText={(v) => updateForm('ownerName', v)}
              placeholder={t('rentalspost_owner_name_placeholder')}
              placeholderTextColor="#7a808aff"
              className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100 mb-3"
            />
            <TextInput
              value={form.ownerMobile}
              onChangeText={(v) => updateForm('ownerMobile', v)}
              placeholder={t('rentalspost_owner_mobile_placeholder')}
              placeholderTextColor="#7a808aff"
              keyboardType="phone-pad"
              className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100"
            />
          </View>

          {/* Area (sqft) - Visible only for Office */}
          {isCommercial && (
            <View className="mb-5">
              <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalspost_area_label')}</Text>
              <TextInput
                value={form.area}
                onChangeText={(v) => updateForm('area', v)}
                placeholder={t('rentalspost_area_placeholder')}
                placeholderTextColor="#9CA3AF"
                keyboardType="numeric"
                className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100"
              />
            </View>
          )}

          {/* Number of Seats - Visible only for Coworking */}
          {form.type === 'Coworking' && (
            <View className="mb-5">
              <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalspost_seats_label')}</Text>
              <TextInput
                value={form.seats}
                onChangeText={(v) => updateForm('seats', v)}
                placeholder={t('rentalspost_seats_placeholder')}
                placeholderTextColor="#9CA3AF"
                keyboardType="numeric"
                className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100"
              />
            </View>
          )}

          {/* Bedrooms/Sharing & Bathrooms - Hidden if Office */}
          {!isCommercial && (
            <View className="flex-row gap-4 mb-5">
              {isPGHostel ? (
                /* Sharing Capacity */
                <View className="flex-1">
                  <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalspost_sharing_label')}</Text>
                  <View className="flex-row flex-wrap">
                    {sharingOptions.map((opt) => {
                      const isSelected = form.sharing && form.sharing.includes(opt);
                      return (
                        <TouchableOpacity
                          key={opt}
                          onPress={() => toggleSharingForm(opt)}
                          className={`w-11 h-11 rounded-xl items-center justify-center mr-2 mb-2 ${
                            isSelected ? 'bg-primary' : 'bg-gray-50 border border-gray-100'
                          }`}
                        >
                          <Text className={`text-sm font-bold ${isSelected ? 'text-white' : 'text-text-secondary'}`}>
                            {opt}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : (
                /* Bedrooms Selection */
                <View className="flex-1">
                  <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalspost_bedrooms_label')}</Text>
                  <View className="flex-row flex-wrap">
                    {bedroomOptions.map((opt) => (
                      <TouchableOpacity
                        key={opt}
                        onPress={() => updateForm('bedrooms', opt)}
                        className={`w-11 h-11 rounded-xl items-center justify-center mr-2 mb-2 ${
                          form.bedrooms === opt ? 'bg-primary' : 'bg-gray-50 border border-gray-100'
                        }`}
                      >
                        <Text className={`text-sm font-bold ${form.bedrooms === opt ? 'text-white' : 'text-text-secondary'}`}>
                          {opt}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}
              
              <View className="flex-1">
                <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalspost_bathrooms_label')}</Text>
                <View className="flex-row flex-wrap">
                  {isPGHostel ? (
                    /* Common vs Attached Bathrooms for PG/Hostel */
                    pgBathroomOptions.map((opt) => (
                      <TouchableOpacity
                        key={opt}
                        onPress={() => updateForm('bathrooms', opt)}
                        className={`px-4 py-2.5 rounded-xl items-center justify-center mr-2 mb-2 ${
                          form.bathrooms === opt ? 'bg-primary' : 'bg-gray-50 border border-gray-100'
                        }`}
                      >
                        <Text className={`text-sm font-bold ${form.bathrooms === opt ? 'text-white' : 'text-text-secondary'}`}>
                          {opt}
                        </Text>
                      </TouchableOpacity>
                    ))
                  ) : (
                    /* Bathroom count for standard residential */
                    bathroomOptions.map((opt) => (
                      <TouchableOpacity
                        key={opt}
                        onPress={() => updateForm('bathrooms', opt)}
                        className={`w-11 h-11 rounded-xl items-center justify-center mr-2 mb-2 ${
                          form.bathrooms === opt ? 'bg-primary' : 'bg-gray-50 border border-gray-100'
                        }`}
                      >
                        <Text className={`text-sm font-bold ${form.bathrooms === opt ? 'text-white' : 'text-text-secondary'}`}>
                          {opt}
                        </Text>
                      </TouchableOpacity>
                    ))
                  )}
                </View>
              </View>
            </View>
          )}

          {/* Hostel Type (Only for PG/Hostel) */}
          {isPGHostel && (
            <View className="mb-5">
              <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalspost_hostel_type_label')}</Text>
              <View className="flex-row flex-wrap">
                {['Mens', 'Womens', 'Co-living'].map((opt) => (
                  <FilterChip
                    key={opt}
                    label={opt}
                    isActive={form.hostelType === opt}
                    onPress={() => updateForm('hostelType', opt)}
                  />
                ))}
              </View>
            </View>
          )}

          {/* Amenities (Visible for PG/Hostel or Office) */}
          {(isPGHostel || isCommercial) && (
            <View className="mb-5">
              <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalspost_amenities_label')}</Text>
              <View className="flex-row flex-wrap">
                {displayedAmenities && displayedAmenities.map((amenity) => {
                  const isSelected = selectedAmenities.includes(amenity.name);
                  return (
                    <FilterChip
                      key={amenity.id}
                      label={amenity.name}
                      isActive={isSelected}
                      onPress={() => toggleAmenity(amenity.name)}
                    />
                  );
                })}
              </View>
            </View>
          )}

          {/* Furnishing */}
          {!isPGHostel && (
            <View className="mb-5">
              <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalspost_furnishing_label')}</Text>
              <View className="flex-row flex-wrap">
                {furnishingOptions.map((opt) => (
                  <FilterChip
                    key={opt}
                    label={opt}
                    isActive={form.furnishing === opt}
                    onPress={() => updateForm('furnishing', opt)}
                  />
                ))}
              </View>
            </View>
          )}

          {/* Description */}
          <View className="mb-5">
            <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalspost_description_label')}</Text>
            <TextInput
              value={form.description}
              onChangeText={(v) => updateForm('description', v)}
              placeholder={t('rentalspost_description_placeholder')}
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={5}
              className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100"
              style={{ minHeight: 120, textAlignVertical: 'top' }}
            />
          </View>

          {/* Photo Upload */}
          <View className="mb-8">
            <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalspost_photos_label')}</Text>
            <View className="flex-row flex-wrap">
              {photos.map((uri, index) => (
                <View key={index} className="w-20 h-20 rounded-xl mr-3 mb-3 relative overflow-hidden border border-gray-200">
                  <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                  <TouchableOpacity
                    onPress={() => setPhotos(prev => prev.filter((_, i) => i !== index))}
                    className="absolute top-1 right-1 bg-black/50 rounded-full w-5 h-5 items-center justify-center"
                  >
                    <Ionicons name="close" size={14} color="#FFF" />
                  </TouchableOpacity>
                </View>
              ))}
              <TouchableOpacity
                onPress={pickImage}
                className="w-20 h-20 rounded-xl bg-primary-light border-2 border-dashed border-primary/30 items-center justify-center mr-3 mb-3"
                activeOpacity={0.7}
              >
                <Ionicons name="camera-outline" size={24} color="#083281" />
                <Text className="text-[10px] text-primary mt-0.5">{t('rentalspost_add_photo')}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Submit */}
          <View className="mb-10">
            {isUploading ? (
              <View className="h-14 bg-primary rounded-xl items-center justify-center flex-row">
                <ActivityIndicator color="#fff" />
                <Text className="text-white font-bold text-base ml-2">{t('rentalspost_posting')}</Text>
              </View>
            ) : (
              <PrimaryButton
                title={t('rentalspost_title')}
                onPress={handleSubmit}
              />
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

