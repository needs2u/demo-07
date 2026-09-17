import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import FilterChip from './components/FilterChip';
import PrimaryButton from './components/PrimaryButton';
import { amenitiesList, filterOptions } from './data/mockData';
import { pickImages } from '../../lib/imagePicker';
import apiClient, { uploadImage, resolveImageUrl } from '../../api/client';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../../constants/translations';
import { parseGoogleMapsCoordinates } from '../../utils/addressManager';

// Used only if the admin-managed rentals subcategories haven't loaded yet —
// mirrors the same load/fallback pattern RentalsHomeScreen.jsx uses.
const FALLBACK_PROPERTY_TYPES = ['House', 'Apartment', 'PG/Hostel', 'Villa', 'Commercial Space', 'Coworking', 'Warehouse'];

export default function RentalsEditPropertyScreen({ navigation, route }) {
  const { property: initialProperty, id } = route.params || {};
  const { properties, updateProperty, user, subcategories } = useStore(
    useShallow((state) => ({
      properties: state.properties,
      updateProperty: state.updateProperty,
      user: state.user,
      subcategories: state.subcategories
    }))
  );
  const { t } = useTranslation();

  const property =
    initialProperty ||
    properties.find((p) => (p.id === id || p._id === id)) ||
    {};

  const propertyId = property.id || property._id;

  const rentalTypeSubcats = subcategories.filter(s => s.categoryId === 'rentals');
  const propertyTypes = rentalTypeSubcats.length > 0
    ? rentalTypeSubcats.map(s => s.name)
    : FALLBACK_PROPERTY_TYPES;

  const [isUpdating, setIsUpdating] = useState(false);

  const [form, setForm] = useState({
    title: property.title || '',
    // Preserve whatever this property is already stored as (even a stale
    // admin-renamed value) rather than silently normalizing it on open —
    // only a genuinely new/typeless property falls back, and even then to
    // the live list below, not a hardcoded guess.
    type: property.type || '',
    purpose: property.purpose || 'Rent',
    price: property.price ? String(property.price) : '',
    address: property.location || property.address || '',
    locationLink: property.locationLink || '',
    lat: property.lat ?? null,
    lng: property.lng ?? null,
    bedrooms: property.bedrooms ? String(property.bedrooms) : '2',
    bathrooms: property.bathrooms ? String(property.bathrooms) : '1',
    sharing: property.sharing || ['1'],
    hostelType: property.hostelType || 'Mens',
    area: property.area ? String(property.area).replace(' sqft', '') : '',
    furnishing: property.furnishing || 'Semi Furnished',
    description: property.description || '',
    isRented: !!property.isRented,
    ownerName: property.ownerName || '',
    ownerPhone: property.ownerPhone || '',
    // Was never included in updatedData below at all — a listing's
    // noBrokerage value (hardcoded true at creation, see RentalsPostScreen)
    // could never actually be changed via edit.
    noBrokerage: property.noBrokerage !== undefined ? !!property.noBrokerage : true,
    // Same gap as noBrokerage above — never editable here at all.
    tenantPreference: property.tenantPreference || 'Family',
    availability: property.availability || 'Immediate',
  });

  // Existing photos can be stored as relative paths — resolve to absolute URLs
  // up front so they both display correctly here and are correctly recognized
  // as "already uploaded" (vs. a fresh local picker uri) when saving below.
  const [photos, setPhotos] = useState(
    (property.images || []).map((uri) => resolveImageUrl(uri)).filter(Boolean)
  );
  const [selectedAmenities, setSelectedAmenities] = useState(property.amenities || []);

  const [useMyDetails, setUseMyDetails] = useState(false);

  const updateForm = (key, value) => setForm({ ...form, [key]: value });

  const handlePasteLocationLink = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (text && text.trim()) {
        const link = text.trim();
        updateForm('locationLink', link);
        const coords = parseGoogleMapsCoordinates(link);
        if (coords) {
          setForm((prev) => ({ ...prev, lat: coords.lat, lng: coords.lng }));
        }
      } else {
        Alert.alert('Clipboard Empty', 'No Google Maps link found in clipboard.');
      }
    } catch (e) {
      console.warn('Failed to paste location link:', e);
    }
  };

  const toggleUseMyDetails = () => {
    const next = !useMyDetails;
    setUseMyDetails(next);
    setForm((prev) => ({
      ...prev,
      ownerName: next ? (user?.name || prev.ownerName) : '',
      ownerPhone: next ? (user?.phone || prev.ownerPhone) : '',
    }));
  };

  const pickImage = async () => {
    const uris = await pickImages({ allowsEditing: true, aspect: [4, 3], quality: 0.7 });
    if (uris.length > 0) {
      setPhotos((prev) => [...prev, uris[0]]);
    }
  };

  const removePhoto = (index) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdate = async () => {
    if (!form.title || !form.price || !form.address || !form.ownerName || !form.ownerPhone) {
      Alert.alert(t('error'), t('rentalspost_fill_required'));
      return;
    }
    if (!(parseFloat(form.price) > 0)) {
      Alert.alert(t('error'), t('rentalspost_invalid_price') || 'Please enter a valid price greater than 0.');
      return;
    }
    setIsUpdating(true);
    try {
      // Upload new local photos if any. A local device uri (file://...) that
      // fails to upload must NOT be kept as-is — it only resolves on this
      // device, so it would look correct to the owner while rendering broken
      // (and falling back to a generic stock photo) for every other viewer.
      let uploadedUrls = [];
      if (photos.length > 0) {
        const results = await Promise.all(
          photos.map(async (uri) => {
            if (uri.startsWith('http')) return uri;
            try {
              return await uploadImage(uri);
            } catch (e) {
              return null;
            }
          })
        );
        uploadedUrls = results.filter(Boolean);
        const failedCount = results.length - uploadedUrls.length;
        if (failedCount > 0) {
          if (uploadedUrls.length === 0 && photos.every((uri) => !uri.startsWith('http'))) {
            Alert.alert(t('rentalsedit_upload_failed_title'), t('rentalsedit_upload_failed_body'));
            setIsUpdating(false);
            return;
          }
          Alert.alert(t('rentalsedit_photos_skipped_title'), t('rentalsedit_photos_skipped_body').replace('{count}', failedCount));
        }
      }

      const updatedData = {
        title: form.title,
        location: form.address,
        locationLink: form.locationLink?.trim() || null,
        lat: form.lat ?? null,
        lng: form.lng ?? null,
        price: parseFloat(form.price) || 0,
        // Leave it unset rather than inventing a fake "1200 sqft" default —
        // area is optional (nullable) on the Property model.
        area: form.area ? `${form.area} sqft` : null,
        furnishing: isPGHostel ? 'Furnished' : form.furnishing,
        bedrooms: parseInt(form.bedrooms) || 1,
        bathrooms: parseInt(form.bathrooms) || 1,
        type: form.type,
        // Was read into the initial form state (line 62) but never sent
        // back here — editing a listing silently reverted its purpose to
        // whatever the backend's default was, discarding the actual value.
        purpose: form.purpose,
        noBrokerage: form.noBrokerage,
        tenantPreference: (!isSaleMode && !isPGHostel && !isCommercial) ? form.tenantPreference : null,
        availability: form.availability,
        images: uploadedUrls,
        description: form.description,
        amenities: selectedAmenities,
        hostelType: isPGHostel ? form.hostelType : null,
        isRented: form.isRented,
        ownerName: form.ownerName,
        ownerPhone: form.ownerPhone,
      };

      const result = await updateProperty(propertyId, updatedData);
      if (result?.success === false) {
        Alert.alert(t('rentalsedit_save_failed_title'), result.error || t('rentalsedit_save_failed_body'));
        return;
      }

      Alert.alert(t('rentalsedit_success_title'), t('rentalsedit_success_body'), [
        { text: t('ok'), onPress: () => navigation.goBack() },
      ]);
    } catch (error) {
      console.error('Error updating property:', error);
      Alert.alert(t('error'), t('rentalsedit_save_failed_body'));
    } finally {
      setIsUpdating(false);
    }
  };

  const bedroomOptions = ['1', '2', '3', '4', '5+'];
  const bathroomOptions = ['1', '2', '3', '4+'];
  const furnishingOptions = ['Furnished', 'Semi Furnished', 'Unfurnished'];
  const sharingOptions = ['1', '2', '3', '4', '5'];
  const isPGHostel = form.type === 'PG/Hostel';
  const isCommercial = form.type === 'Commercial Space' || form.type === 'Coworking' || form.type === 'Warehouse';
  const isSaleMode = form.purpose === 'Sale';

  useEffect(() => {
    if (!form.type && propertyTypes.length > 0) {
      updateForm('type', propertyTypes[0]);
    }
  }, [propertyTypes.join('|'), form.type]);

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-white">
      {/* Header */}
      <View className="bg-white px-5 pt-3 pb-4 border-b border-slate-100 flex-row items-center justify-between">
        <View className="flex-row items-center">
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#f3f4f6', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={20} color="#111827" />
          </TouchableOpacity>
          <View>
            <Text className="text-xl font-black text-slate-900">{t('rentalsedit_title')}</Text>
            <Text className="text-xs text-slate-500 font-medium">{form.title || t('rentalsedit_update_listing')}</Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={handleUpdate}
          disabled={isUpdating}
          className="bg-[#083281] px-4 py-2 rounded-full shadow-sm"
          activeOpacity={0.8}
        >
          {isUpdating ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text className="text-white text-xs font-black">{t('rentalsedit_save_changes')}</Text>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 16, paddingBottom: 60 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Status Switch Card */}
          <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
            <Text className="text-sm font-black text-slate-900 mb-2">{t('rentalsedit_listing_status')}</Text>
            <View className="flex-row gap-2.5">
              <TouchableOpacity
                onPress={() => updateForm('isRented', false)}
                className={`flex-1 py-2.5 rounded-xl border flex-row items-center justify-center ${!form.isRented ? 'bg-emerald-50 border-emerald-600' : 'bg-slate-50 border-slate-200'}`}
              >
                <Ionicons name="checkmark-circle" size={16} color={!form.isRented ? '#059669' : '#94A3B8'} />
                <Text className={`text-xs font-bold ml-1.5 ${!form.isRented ? 'text-emerald-800' : 'text-slate-600'}`}>{t('rentalsedit_available_live')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => updateForm('isRented', true)}
                className={`flex-1 py-2.5 rounded-xl border flex-row items-center justify-center ${form.isRented ? 'bg-amber-50 border-amber-600' : 'bg-slate-50 border-slate-200'}`}
              >
                <Ionicons name="key" size={16} color={form.isRented ? '#D97706' : '#94A3B8'} />
                <Text className={`text-xs font-bold ml-1.5 ${form.isRented ? 'text-amber-800' : 'text-slate-600'}`}>{t('rentalsedit_mark_rented_out')}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Property Type Selection */}
          <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
            <Text className="text-sm font-black text-slate-900 mb-2.5">{t('rentalspost_property_type_label')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
              {propertyTypes.map((type) => (
                <FilterChip
                  key={type}
                  label={type}
                  isActive={form.type === type}
                  onPress={() => updateForm('type', type)}
                />
              ))}
            </ScrollView>
          </View>

          {/* Basic Details */}
          <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
            <Text className="text-sm font-black text-slate-900 mb-3">{t('rentalsedit_property_details')}</Text>

            <View className="mb-3">
              <Text className="text-xs font-bold text-slate-600 mb-1">{t('rentalsedit_property_title_required')}</Text>
              <TextInput
                className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 font-medium"
                value={form.title}
                onChangeText={(val) => updateForm('title', val)}
                placeholder={t('rentalsedit_property_title_placeholder')}
              />
            </View>

            <View className="flex-row gap-3 mb-3">
              <View className="flex-1">
                <Text className="text-xs font-bold text-slate-600 mb-1">{t('rentalsedit_price_required')}</Text>
                <TextInput
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 font-bold"
                  value={form.price}
                  onChangeText={(val) => updateForm('price', val)}
                  keyboardType="numeric"
                  placeholder={t('rentalsedit_price_placeholder')}
                />
              </View>

              <View className="flex-1">
                <Text className="text-xs font-bold text-slate-600 mb-1">{t('rentalsedit_area_label')}</Text>
                <TextInput
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 font-medium"
                  value={form.area}
                  onChangeText={(val) => updateForm('area', val)}
                  keyboardType="numeric"
                  placeholder={t('rentalsedit_area_placeholder')}
                />
              </View>
            </View>

            <View className="mb-1">
              <Text className="text-xs font-bold text-slate-600 mb-1">{t('rentalsedit_address_required')}</Text>
              <TextInput
                className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 font-medium"
                value={form.address}
                // Clears the preserved lat/lng once the address text no
                // longer matches them — otherwise "View on Map" would keep
                // pointing at the original spot after the text is edited.
                onChangeText={(val) => setForm((prev) => ({ ...prev, address: val, lat: null, lng: null }))}
                placeholder={t('rentalsedit_address_placeholder')}
              />
            </View>

            <View className="mt-3 mb-1">
              <View className="flex-row items-center justify-between mb-1">
                <Text className="text-xs font-bold text-slate-600">Google Maps Location Link (Optional)</Text>
                <TouchableOpacity
                  onPress={handlePasteLocationLink}
                  activeOpacity={0.7}
                  className="flex-row items-center bg-blue-50 px-2.5 py-1 rounded-full"
                >
                  <Ionicons name="clipboard" size={12} color="#083281" />
                  <Text className="text-[#083281] text-[11px] font-bold ml-1">Paste Link</Text>
                </TouchableOpacity>
              </View>
              <TextInput
                className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 font-medium"
                value={form.locationLink}
                onChangeText={(val) => {
                  updateForm('locationLink', val);
                  const coords = parseGoogleMapsCoordinates(val);
                  if (coords) {
                    setForm((prev) => ({ ...prev, lat: coords.lat, lng: coords.lng }));
                  }
                }}
                placeholder="Paste Google Maps link (e.g. https://maps.app.goo.gl/...)"
              />
            </View>
          </View>

          {/* Owner Details */}
          <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
            <Text className="text-sm font-black text-slate-900 mb-3">{t('rentalspost_owner_details_label')}</Text>

            <TouchableOpacity
              onPress={toggleUseMyDetails}
              activeOpacity={0.7}
              className="flex-row items-center mb-3"
            >
              <View
                className={`w-5 h-5 rounded-md items-center justify-center mr-2 border ${
                  useMyDetails ? 'bg-primary border-primary' : 'bg-slate-50 border-slate-300'
                }`}
              >
                {useMyDetails && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
              </View>
              <Text className="text-xs font-semibold text-slate-600">{t('rentalspost_use_my_details')}</Text>
            </TouchableOpacity>

            <View className="mb-3">
              <Text className="text-xs font-bold text-slate-600 mb-1">{t('rentalsedit_owner_name_required')}</Text>
              <TextInput
                className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 font-medium"
                value={form.ownerName}
                onChangeText={(val) => updateForm('ownerName', val)}
                placeholder={t('rentalspost_owner_name_placeholder')}
              />
            </View>
            <View>
              <Text className="text-xs font-bold text-slate-600 mb-1">{t('rentalsedit_owner_mobile_required')}</Text>
              <TextInput
                className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 font-medium"
                value={form.ownerPhone}
                onChangeText={(val) => updateForm('ownerPhone', val)}
                keyboardType="phone-pad"
                placeholder={t('rentalspost_owner_mobile_placeholder')}
              />
            </View>
          </View>

          {/* Rooms and Furnishing */}
          {!isCommercial && (
            <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
              <Text className="text-sm font-black text-slate-900 mb-3">{t('rentalsedit_configuration_furnishing')}</Text>

              {!isPGHostel && (
                <View>
                  <Text className="text-xs font-bold text-slate-600 mb-2">{t('rentalspost_bedrooms_label')}</Text>
                  <View className="flex-row flex-wrap mb-3">
                    {bedroomOptions.map((opt) => (
                      <FilterChip
                        key={opt}
                        label={`${opt} BHK`}
                        isActive={form.bedrooms === opt}
                        onPress={() => updateForm('bedrooms', opt)}
                      />
                    ))}
                  </View>

                  <Text className="text-xs font-bold text-slate-600 mb-2">{t('rentalspost_bathrooms_label')}</Text>
                  <View className="flex-row flex-wrap mb-3">
                    {bathroomOptions.map((opt) => (
                      <FilterChip
                        key={opt}
                        label={`${opt} ${t('rentalsmyprops_bath_suffix')}`}
                        isActive={form.bathrooms === opt}
                        onPress={() => updateForm('bathrooms', opt)}
                      />
                    ))}
                  </View>

                  {/* Furnishing status is only meaningful (and only shown)
                      for non-PG/Hostel listings — a PG/Hostel is always
                      saved as 'Furnished' regardless (see handleUpdate).
                      This picker used to render unconditionally here, so a
                      PG/Hostel edit could select Unfurnished/Semi Furnished
                      and have it silently discarded on save. */}
                  <Text className="text-xs font-bold text-slate-600 mb-2">{t('rentalsedit_furnishing_status')}</Text>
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
            </View>
          )}

          {/* No Brokerage — was never editable here at all, so a listing's
              value (hardcoded true at creation) could never be changed. */}
          <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm flex-row items-center justify-between">
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text className="text-sm font-black text-slate-900">{t('rentalspost_no_brokerage_label') || 'No Brokerage'}</Text>
              <Text className="text-xs text-text-secondary mt-0.5">{t('rentalspost_no_brokerage_hint') || "Turn off if a broker's fee applies to this listing."}</Text>
            </View>
            <TouchableOpacity
              onPress={() => updateForm('noBrokerage', !form.noBrokerage)}
              activeOpacity={0.8}
              className={`w-12 h-7 rounded-full justify-center px-0.5 ${form.noBrokerage ? 'bg-primary' : 'bg-gray-300'}`}
            >
              <View
                className="w-6 h-6 rounded-full bg-white"
                style={{ alignSelf: form.noBrokerage ? 'flex-end' : 'flex-start', elevation: 1, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } }}
              />
            </TouchableOpacity>
          </View>

          {/* Tenants Type — same gating as RentalsSearchScreen's filter and
              RentalsPostScreen's own copy of this section. */}
          {!isSaleMode && !isPGHostel && !isCommercial && (
            <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
              <Text className="text-sm font-black text-slate-900 mb-2.5">{t('rentalssearch_tenants_type')}</Text>
              <View className="flex-row flex-wrap">
                {filterOptions.tenantOptions.map((opt) => (
                  <FilterChip
                    key={opt}
                    label={opt}
                    isActive={form.tenantPreference === opt}
                    onPress={() => updateForm('tenantPreference', opt)}
                  />
                ))}
              </View>
            </View>
          )}

          {/* Availability */}
          <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
            <Text className="text-sm font-black text-slate-900 mb-2.5">{t('rentalssearch_availability')}</Text>
            <View className="flex-row flex-wrap">
              {filterOptions.availabilityOptions.map((opt) => (
                <FilterChip
                  key={opt}
                  label={opt}
                  isActive={form.availability === opt}
                  onPress={() => updateForm('availability', opt)}
                />
              ))}
            </View>
          </View>

          {/* Amenities */}
          <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
            <Text className="text-sm font-black text-slate-900 mb-2.5">{t('rentalsedit_amenities_available')}</Text>
            <View className="flex-row flex-wrap">
              {amenitiesList.map((item) => {
                const isSelected = selectedAmenities.includes(item.name);
                return (
                  <FilterChip
                    key={item.name}
                    label={item.name}
                    isActive={isSelected}
                    onPress={() => {
                      if (isSelected) {
                        setSelectedAmenities((prev) => prev.filter((a) => a !== item.name));
                      } else {
                        setSelectedAmenities((prev) => [...prev, item.name]);
                      }
                    }}
                  />
                );
              })}
            </View>
          </View>

          {/* Photos */}
          <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
            <View className="flex-row justify-between items-center mb-2.5">
              <Text className="text-sm font-black text-slate-900">{t('rentalsedit_property_photos')}</Text>
              <TouchableOpacity onPress={pickImage} className="flex-row items-center">
                <Ionicons name="camera-outline" size={16} color="#083281" />
                <Text className="text-xs font-bold text-[#083281] ml-1">{t('rentalsedit_add_photo')}</Text>
              </TouchableOpacity>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row gap-2.5">
              {photos.map((uri, index) => (
                <View key={index} className="relative w-24 h-24 rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                  <Image source={{ uri }} className="w-full h-full object-cover" />
                  <TouchableOpacity
                    onPress={() => removePhoto(index)}
                    className="absolute top-1 right-1 bg-black/70 w-6 h-6 rounded-full items-center justify-center"
                  >
                    <Ionicons name="close" size={14} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              ))}

              <TouchableOpacity
                onPress={pickImage}
                className="w-24 h-24 rounded-xl border-2 border-dashed border-slate-300 items-center justify-center bg-slate-50"
              >
                <Ionicons name="add" size={24} color="#94A3B8" />
                <Text className="text-[10px] font-bold text-slate-500 mt-1">{t('rentalsedit_upload')}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>

          {/* Description */}
          <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-6 shadow-sm">
            <Text className="text-sm font-black text-slate-900 mb-2">{t('rentalsdetail_description')}</Text>
            <TextInput
              className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm text-slate-900 min-h-[90px]"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              value={form.description}
              onChangeText={(val) => updateForm('description', val)}
              placeholder={t('rentalsedit_description_placeholder')}
            />
          </View>

          {/* Save Button */}
          <PrimaryButton
            title={isUpdating ? t('rentalsedit_saving_changes') : t('rentalsedit_save_update_property')}
            onPress={handleUpdate}
            disabled={isUpdating}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
