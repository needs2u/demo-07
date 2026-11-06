import React, { useState, useEffect, useRef } from 'react';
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
import { homeSizeOptions } from './utils/rentalCosts';
import PrimaryButton from './components/PrimaryButton';
import HomeDetailsFields, { LandmarkField, isHomeType, homeDetailsPayload } from './components/HomeDetailsFields';
import { amenitiesList, filterOptions } from './data/mockData';
import { pickImages } from '../../lib/imagePicker';
import apiClient, { uploadImage, resolveImageUrl } from '../../api/client';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../../constants/translations';
import { parseGoogleMapsCoordinates } from '../../utils/addressManager';
import { BackButton } from '../../components/BackButton';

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
    // Was `property.bedrooms ? ... : '2'` — 0 is a real, intentional value
    // for Warehouse/Commercial Space/Coworking (no bedroom/bathroom count at
    // all), but 0 is falsy, so opening the edit screen for any such listing
    // silently reloaded it as if it had 2 bedrooms / 1 bathroom, and saving
    // without touching either field would then corrupt the real 0 back to
    // that fabricated value. `lat`/`lng` above already use the correct `??`
    // pattern for the same reason.
    bedrooms: property.homeSize === '1RK' ? '1RK' : (property.bedrooms != null ? String(property.bedrooms) : '2'),
    // PG/Hostel stores its Common/Attached bathroom choice in bathroomType,
    // not the numeric bathrooms field (which is null for this type) — the
    // form's single bathrooms slot holds whichever one actually applies,
    // matching how the picker UI below writes to it either way.
    bathrooms: property.type === 'PG/Hostel'
      ? (property.bathroomType || 'Common')
      : (property.bathrooms != null ? String(property.bathrooms) : '1'),
    // Was `|| ['1']` — a fabricated default for a field that didn't even
    // exist on the backend until now; a real (possibly genuinely empty)
    // array is the honest state for every listing saved before this fix.
    sharing: property.sharing || [],
    hostelType: property.hostelType || 'Mens',
    area: property.area ? String(property.area).replace(' sqft', '') : '',
    furnishing: property.furnishing || 'Semi Furnished',
    description: property.description || '',
    isRented: !!property.isRented,
    ownerName: property.ownerName || '',
    ownerPhone: property.ownerPhone || '',
    ownerAltPhone: property.ownerAltPhone || '',
    // Was never included in updatedData below at all — a listing's
    // noBrokerage value (hardcoded true at creation, see RentalsPostScreen)
    // could never actually be changed via edit.
    noBrokerage: property.noBrokerage !== undefined ? !!property.noBrokerage : true,
    // Same gap as noBrokerage above — never editable here at all.
    tenantPreference: property.tenantPreference || 'Family',
    availability: property.availability || 'Immediate',
    // Home (House / Apartment / Villa) details.
    landmark: property.landmark || '',
    hasKitchen: property.hasKitchen ?? null,
    hasDiningArea: property.hasDiningArea ?? null,
    hasBalcony: property.hasBalcony ?? null,
    familyMembers: property.familyMembers ? String(property.familyMembers) : '',
  });

  // Existing photos can be stored as relative paths — resolve to absolute URLs
  // up front so they both display correctly here and are correctly recognized
  // as "already uploaded" (vs. a fresh local picker uri) when saving below.
  const [photos, setPhotos] = useState(
    (property.images || []).map((uri) => resolveImageUrl(uri)).filter(Boolean)
  );
  const [selectedAmenities, setSelectedAmenities] = useState(property.amenities || []);

  const [useMyDetails, setUseMyDetails] = useState(false);

  // Updates from the latest form state, so two updates close together (or
  // one made after an awaited step) do not overwrite each other.
  const updateForm = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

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

  // No cap at all previously — one photo picked at a time, but nothing
  // stopped repeated taps from piling up several full-resolution photos in
  // memory before any were uploaded, compounding the OOM crash risk this
  // app has seen on lower-RAM devices after a camera/gallery operation.
  const MAX_PHOTOS = 5;
  const pickImage = async () => {
    if (photos.length >= MAX_PHOTOS) {
      Alert.alert('Photo Limit Reached', `You can add up to ${MAX_PHOTOS} photos.`);
      return;
    }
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
    if (String(form.ownerPhone).replace(/[^0-9]/g, '').length !== 10) {
      Alert.alert(t('error'), 'Please enter a valid 10-digit mobile number');
      return;
    }
    if (form.ownerAltPhone && form.ownerAltPhone.replace(/[^0-9]/g, '').length !== 10) {
      Alert.alert(t('error'), t('rentals_invalid_alt_phone') || 'Please enter a valid 10-digit alternative number');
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

      // Unlike RentalsPostScreen (which falls back to a stock photo by
      // property type when none were uploaded), this screen had no fallback
      // and no guard at all — a user who removed every existing photo
      // without adding a replacement silently saved a listing with images:
      // [], rendering broken/blank everywhere it's shown.
      if (uploadedUrls.length === 0) {
        Alert.alert(t('rentalspost_add_photo_title') || 'Photo Required', t('rentalspost_add_photo_body') || 'Please add at least one photo before saving.');
        setIsUpdating(false);
        return;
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
        // parseInt(...) || 1 used to coerce a real, intentional 0 (set for
        // Warehouse/Commercial Space/Coworking, which have no bedroom or
        // bathroom count at all) back into a fabricated "1" — since 0 is
        // falsy — making every non-residential listing show "1 BHK / 1
        // Bathroom" it never actually had.
        bedrooms: form.bedrooms === '1RK' ? 1 : (Number.isNaN(parseInt(form.bedrooms, 10)) ? null : parseInt(form.bedrooms, 10)),
        homeSize: form.bedrooms === '1RK' ? '1RK' : null,
        // Mirrors RentalsPostScreen: PG/Hostel's bathrooms slot holds the
        // Common/Attached string, routed to its own field instead of being
        // parseInt-ed into NaN/null here.
        bathrooms: isPGHostel ? null : (Number.isNaN(parseInt(form.bathrooms, 10)) ? null : parseInt(form.bathrooms, 10)),
        bathroomType: isPGHostel ? (form.bathrooms || null) : null,
        sharing: isPGHostel ? (form.sharing || []) : [],
        type: form.type,
        // Was read into the initial form state (line 62) but never sent
        // back here — editing a listing silently reverted its purpose to
        // whatever the backend's default was, discarding the actual value.
        purpose: form.purpose,
        noBrokerage: form.noBrokerage,
        tenantPreference: (!isSaleMode && !isPGHostel && !isCommercial) ? form.tenantPreference : null,
        availability: form.availability,
        ...homeDetailsPayload(form),
        images: uploadedUrls,
        description: form.description,
        amenities: selectedAmenities,
        hostelType: isPGHostel ? form.hostelType : null,
        isRented: form.isRented,
        ownerName: form.ownerName,
        ownerPhone: form.ownerPhone,
        ownerAltPhone: form.ownerAltPhone ? form.ownerAltPhone.trim() : null,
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

  const bedroomOptions = homeSizeOptions(form.type);
  const bathroomOptions = ['1', '2', '3', '4+'];
  const furnishingOptions = ['Furnished', 'Semi Furnished', 'Unfurnished'];
  const sharingOptions = ['1', '2', '3', '4', '5'];
  const pgBathroomOptions = ['Common', 'Attached'];
  const isPGHostel = form.type === 'PG/Hostel';
  const isCommercial = form.type === 'Commercial Space' || form.type === 'Coworking' || form.type === 'Warehouse';
  const isSaleMode = form.purpose === 'Sale';

  // Was completely missing — this screen had `sharingOptions` declared but
  // no picker UI and no toggle function at all, so a PG/Hostel listing's
  // Sharing Capacity (and its Common/Attached bathroom choice, which the
  // Bedrooms/Bathrooms card below hides entirely for `isPGHostel`) could
  // never actually be edited after creation.
  const toggleSharingForm = (opt) => {
    const currentSharing = form.sharing || [];
    const newSharing = currentSharing.includes(opt)
      ? currentSharing.filter(s => s !== opt)
      : [...currentSharing, opt];
    setForm(prev => ({ ...prev, sharing: newSharing }));
  };

  useEffect(() => {
    if (!form.type && propertyTypes.length > 0) {
      updateForm('type', propertyTypes[0]);
    }
  }, [propertyTypes.join('|'), form.type]);

  // RentalsPostScreen resets bedrooms/bathrooms/sharing/area/seats whenever
  // form.type changes (so switching to a commercial type clears fields that
  // no longer apply) — this screen had no equivalent at all. Editing a House
  // (bedrooms '3') and switching its type to Warehouse left form.bedrooms
  // stuck at '3' even though the Bedrooms input is now hidden (isCommercial
  // gate below), so saving submitted a real bedroom count for a property
  // type that shouldn't have one. Skips the very first run (the type this
  // form was already loaded with) so opening the screen doesn't immediately
  // stomp the real, just-loaded values before the user changes anything.
  const skipFirstTypeSync = useRef(true);
  useEffect(() => {
    if (skipFirstTypeSync.current) {
      skipFirstTypeSync.current = false;
      return;
    }
    if (isPGHostel) {
      setForm(prev => ({ ...prev, bedrooms: '1', bathrooms: 'Common', sharing: ['1'], area: '', seats: '' }));
    } else if (isCommercial) {
      setForm(prev => ({ ...prev, bedrooms: '0', bathrooms: '0', sharing: [], area: '', seats: prev.type === 'Coworking' ? (prev.seats || '') : '' }));
    } else {
      setForm(prev => ({ ...prev, bathrooms: prev.bathrooms === 'Common' || prev.bathrooms === '0' ? '1' : prev.bathrooms, bedrooms: prev.bedrooms === '0' ? '2' : prev.bedrooms, area: '', seats: '' }));
    }
  }, [form.type]);

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-white">
      {/* Header */}
      <View className="bg-white px-5 pt-3 pb-4 border-b border-slate-100 flex-row items-center justify-between">
        <View className="flex-row items-center">
          <BackButton onPress={() => navigation.goBack()} style={{ marginRight: 12 }} />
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
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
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
                  // Digits only: "12,000" used to be read as 12.
                  onChangeText={(val) => updateForm('price', val.replace(/[^0-9]/g, ''))}
                  keyboardType="numeric"
                  placeholder={t('rentalsedit_price_placeholder')}
                />
              </View>

              <View className="flex-1">
                <Text className="text-xs font-bold text-slate-600 mb-1">{t('rentalsedit_area_label')}</Text>
                <TextInput
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 font-medium"
                  value={form.area}
                  onChangeText={(val) => updateForm('area', val.replace(/[^0-9]/g, ''))}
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
                <Text className="text-xs font-bold text-slate-600">Google Maps Location Link</Text>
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
                onChangeText={(val) => updateForm('ownerPhone', val.replace(/[^0-9]/g, '').slice(0, 10))}
                keyboardType="phone-pad"
                maxLength={10}
                placeholder={t('rentalspost_owner_mobile_placeholder')}
              />
            </View>
            <View className="mt-3">
              <Text className="text-xs font-bold text-slate-600 mb-1">{t('rentalsedit_owner_alt_mobile_optional') || 'Alternative Number'}</Text>
              <TextInput
                className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 font-medium"
                value={form.ownerAltPhone}
                onChangeText={(val) => updateForm('ownerAltPhone', val.replace(/[^0-9]/g, '').slice(0, 10))}
                keyboardType="phone-pad"
                maxLength={10}
                placeholder={t('rentalspost_owner_alt_mobile_placeholder') || 'Alternative mobile number'}
              />
            </View>
          </View>

          {/* Rooms and Furnishing */}
          {!isCommercial && (
            <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
              <Text className="text-sm font-black text-slate-900 mb-3">{t('rentalsedit_configuration_furnishing')}</Text>

              {!isPGHostel ? (
                <View>
                  <Text className="text-xs font-bold text-slate-600 mb-2">{t('rentalspost_bedrooms_label')}</Text>
                  <View className="flex-row flex-wrap mb-3">
                    {bedroomOptions.map((opt) => (
                      <FilterChip
                        key={opt}
                        label={opt === '1RK' ? '1 RK' : `${opt} BHK`}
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
              ) : (
                /* This entire branch was missing — PG/Hostel listings had no
                   way to edit Sharing Capacity or their Common/Attached
                   bathroom choice after creation at all (see RentalsPostScreen
                   for the matching create-time UI this mirrors). */
                <View>
                  <Text className="text-xs font-bold text-slate-600 mb-2">{t('rentalspost_sharing_label')}</Text>
                  <View className="flex-row flex-wrap mb-3">
                    {sharingOptions.map((opt) => (
                      <FilterChip
                        key={opt}
                        label={opt}
                        isActive={(form.sharing || []).includes(opt)}
                        onPress={() => toggleSharingForm(opt)}
                      />
                    ))}
                  </View>

                  <Text className="text-xs font-bold text-slate-600 mb-2">{t('rentalspost_bathrooms_label')}</Text>
                  <View className="flex-row flex-wrap">
                    {pgBathroomOptions.map((opt) => (
                      <FilterChip
                        key={opt}
                        label={opt}
                        isActive={form.bathrooms === opt}
                        onPress={() => updateForm('bathrooms', opt)}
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

          {/* Landmark, Kitchen / Dining Area / Balcony, family size — homes only */}
          {isHomeType(form.type) && (
            <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
              <LandmarkField value={form.landmark} onChange={(v) => updateForm('landmark', v)} />
              <HomeDetailsFields
                values={form}
                onChange={updateForm}
                familyLabel="Suitable for (number of family members)"
                familyPlaceholder="e.g. 4"
              />
            </View>
          )}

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
