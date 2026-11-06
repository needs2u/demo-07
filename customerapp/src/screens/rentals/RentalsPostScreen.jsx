import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Alert, ActivityIndicator, Linking } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { getDeviceLocation } from '../../lib/deviceLocation';

import { Ionicons } from '@expo/vector-icons';
import FilterChip from './components/FilterChip';
import PrimaryButton from './components/PrimaryButton';
import HomeDetailsFields, { LandmarkField, isHomeType, homeDetailsPayload } from './components/HomeDetailsFields';
import ListingCostCard from './components/ListingCostCard';
import { homeSizeOptions, inr, occupancyTotals, payForListing, rentalCostsApi, rentalTypeOf } from './utils/rentalCosts';
import { amenitiesList, filterOptions } from './data/mockData';
import { pickImages } from '../../lib/imagePicker';
import { uploadImage } from '../../api/client';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../../constants/translations';
import { formatGeocodedAddress, parseGoogleMapsCoordinates } from '../../utils/addressManager';
import { BackButton } from '../../components/BackButton';

// Used only if the admin-managed rentals subcategories haven't loaded yet —
// mirrors the same load/fallback pattern RentalsHomeScreen.jsx uses.
const FALLBACK_PROPERTY_TYPES = ['House', 'Apartment', 'PG/Hostel', 'Villa', 'Commercial Space', 'Coworking', 'Warehouse'];

export default function PostPropertyScreen({ navigation, route }) {
  const { user, addProperty, subcategories } = useStore(
    useShallow((state) => ({
      user: state.user,
      addProperty: state.addProperty,
      subcategories: state.subcategories
    }))
  );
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
    address: '',
    locationLink: '',
    lat: null,
    lng: null,
    bedrooms: '2',
    bathrooms: '1',
    sharing: ['1'],
    // PG and coliving: how many rooms of each sharing size, as { '2': '5' }.
    rooms: {},
    hostelType: 'Mens',
    area: '',
    seats: '',
    furnishing: 'Semi Furnished',
    description: '',
    ownerName: '',
    ownerMobile: '',
    ownerAltMobile: '',
    // Not asked on this form (the toggle was removed): every new listing is
    // posted as No Brokerage. It can still be changed afterwards from the
    // Edit Property screen, which keeps its own toggle.
    noBrokerage: true,
    // Backs RentalsSearchScreen's Tenants Type / Availability filters —
    // previously nothing on the post form ever collected these, so the
    // filters had no real data to match against.
    tenantPreference: 'Family',
    availability: 'Immediate',
    // Home (House / Apartment / Villa) details. Yes/No answers start
    // unanswered rather than assuming either.
    landmark: '',
    hasKitchen: null,
    hasDiningArea: null,
    hasBalcony: null,
    familyMembers: '',
  });
  const [useMyDetails, setUseMyDetails] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [selectedAmenities, setSelectedAmenities] = useState([]);
  const [customAmenities, setCustomAmenities] = useState([]);
  const [isAddingAmenity, setIsAddingAmenity] = useState(false);
  const [newAmenityName, setNewAmenityName] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  // What this listing costs (worked out by the server as the form changes),
  // and the plan chosen for a PG or coliving.
  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [rentalPlanId, setRentalPlanId] = useState(null);

  // Updates from the latest form state, not the copy captured when this
  // render started — two updates close together (or one made after an
  // awaited step, like reading the clipboard) no longer overwrite each other.
  const updateForm = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  // The store's `location` is just a short display label (e.g. a city name),
  // not a real address — prefill the address field with the last full
  // address the user actually selected/detected elsewhere in the app
  // instead, matching what HomeScreen/AddressScreen already save.
  useEffect(() => {
    (async () => {
      try {
        const savedFullAddress = await AsyncStorage.getItem('selected_full_address');
        if (savedFullAddress) {
          setForm((prev) => (prev.address ? prev : { ...prev, address: savedFullAddress }));
        }
      } catch (e) {
        console.log('Failed to load saved full address:', e);
      }
    })();
  }, []);

  const handleUseCurrentLocation = async () => {
    try {
      setIsLocating(true);
      const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        // Once denied, the OS never shows its permission dialog again —
        // requesting it just returns "denied" immediately. canAskAgain is
        // false in exactly that case, so send the user to Settings instead
        // of repeating an error this button could otherwise never recover
        // from.
        if (!canAskAgain) {
          Alert.alert(
            t('rentalspost_location_permission_title') || 'Location Access Needed',
            'Location access is turned off for this app. Please enable it in your phone\'s Settings to use this feature.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
            ]
          );
        } else {
          Alert.alert(t('rentalspost_location_permission_title') || 'Permission Denied', t('rentalspost_location_permission_body') || 'Allow location access to detect your current address.');
        }
        return;
      }

      // A recent cached fix from the OS returns near-instantly; only fall
      // back to a brand new GPS fix (can take several seconds) when there's
      // no cache at all.
      let loc = await getDeviceLocation();
      const geocode = await Location.reverseGeocodeAsync({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      });

      if (geocode && geocode.length > 0) {
        const item = geocode[0];
        const fullAddress = formatGeocodedAddress(item);

        if (fullAddress.trim().length > 0) {
          // GPS coords were already available from the fix above (used only
          // for reverse-geocoding into text) but were never actually saved —
          // "View on Map" had nothing but the free-text address to work
          // with, which fails or lands on the wrong spot for anything but a
          // perfectly clean address string.
          setForm((prev) => ({ ...prev, address: fullAddress, lat: loc.coords.latitude, lng: loc.coords.longitude }));
          await AsyncStorage.setItem('selected_full_address', fullAddress);
        } else {
          Alert.alert(t('rentalspost_location_failed_title') || 'Location Unavailable', t('rentalspost_location_failed_body') || 'Could not determine your address. Please enter it manually.');
        }
      } else {
        Alert.alert(t('rentalspost_location_failed_title') || 'Location Unavailable', t('rentalspost_location_failed_body') || 'Could not determine your address. Please enter it manually.');
      }
    } catch (e) {
      console.log('GPS locate error:', e);
      Alert.alert(t('rentalspost_location_failed_title') || 'Location Unavailable', t('rentalspost_location_failed_body') || 'Could not determine your address. Please enter it manually.');
    } finally {
      setIsLocating(false);
    }
  };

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

  const handleAddCustomAmenity = () => {
    const trimmed = newAmenityName.trim();
    if (!trimmed) {
      setIsAddingAmenity(false);
      return;
    }
    const alreadyExists = [...displayedAmenities, ...customAmenities].some(
      (a) => a.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (!alreadyExists) {
      const newAmenity = { id: `custom-${Date.now()}`, name: trimmed };
      setCustomAmenities((prev) => [...prev, newAmenity]);
      setSelectedAmenities((prev) => [...prev, trimmed]);
    } else if (!selectedAmenities.includes(trimmed)) {
      setSelectedAmenities((prev) => [...prev, trimmed]);
    }
    setNewAmenityName('');
    setIsAddingAmenity(false);
  };

  const toggleUseMyDetails = () => {
    const next = !useMyDetails;
    setUseMyDetails(next);
    setForm((prev) => ({
      ...prev,
      ownerName: next ? (user?.name || prev.ownerName) : '',
      ownerMobile: next ? (user?.phone || prev.ownerMobile) : '',
    }));
  };

  // A gallery multi-select had no cap at all — several full-resolution
  // photos could pile up in memory simultaneously before any of them were
  // uploaded, compounding the OOM crash risk this app has seen on lower-
  // RAM devices after a camera/gallery operation.
  const MAX_PHOTOS = 5;
  const pickImage = async () => {
    const uris = await pickImages({ multiple: true, quality: 0.7 });
    if (uris.length > 0) {
      setPhotos((prev) => {
        const remaining = MAX_PHOTOS - prev.length;
        if (remaining <= 0) {
          Alert.alert('Photo Limit Reached', `You can add up to ${MAX_PHOTOS} photos.`);
          return prev;
        }
        if (uris.length > remaining) {
          Alert.alert('Photo Limit Reached', `Only ${remaining} more photo${remaining === 1 ? '' : 's'} could be added (max ${MAX_PHOTOS}).`);
        }
        return [...prev, ...uris.slice(0, remaining)];
      });
    }
  };

  const handleSubmit = async () => {
    if (!form.title || !form.price || !form.address || !form.ownerName || !form.ownerMobile) {
      Alert.alert(t('error'), t('rentalspost_fill_required'));
      return;
    }
    // The alternative number was checked for 10 digits but the main one was
    // not, so a listing could be posted with an unreachable contact number.
    if (form.ownerMobile.replace(/[^0-9]/g, '').length !== 10) {
      Alert.alert(t('error'), 'Please enter a valid 10-digit mobile number');
      return;
    }
    if (form.ownerAltMobile && form.ownerAltMobile.replace(/[^0-9]/g, '').length !== 10) {
      Alert.alert(t('error'), t('rentals_invalid_alt_phone') || 'Please enter a valid 10-digit alternative number');
      return;
    }
    // "0" is truthy, so the check above alone let a ₹0 (or negative, via
    // parseFloat) listing through — nothing on the server rejected it
    // either (see properties.ts createProperty).
    if (!(parseFloat(form.price) > 0)) {
      Alert.alert(t('error'), t('rentalspost_invalid_price') || 'Please enter a valid price greater than 0.');
      return;
    }
    // At least one real photo. A listing with none used to be given a stock
    // image for its type, which made it look like it had a photo of the
    // actual property.
    if (photos.length === 0) {
      Alert.alert(t('error'), 'Please add at least one photo of the property.');
      return;
    }
    if (quote?.mode === 'perProperty' && quote.needsArea) {
      Alert.alert(t('error'), 'Please enter the area in sqft. The cost of this listing depends on it.');
      return;
    }
    if (quote?.mode === 'plan' && occupancyTotals(occupancy).rooms === 0) {
      Alert.alert(t('error'), 'Please enter how many rooms you have.');
      return;
    }
    if (quote?.mode === 'plan' && !rentalPlanId) {
      Alert.alert(t('error'), 'Please choose a plan for this property.');
      return;
    }
    setIsUploading(true);
    try {
      // Upload photos if any. A local device uri (file://...) that fails to
      // upload must NOT be kept as-is — it only resolves on this device, so
      // the listing would look correct to the poster while rendering broken
      // for every other viewer, with no indication anything went wrong.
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
        if (failedCount > 0 && uploadedUrls.length === 0) {
          Alert.alert(t('rentalsedit_upload_failed_title') || 'Upload Failed', t('rentalsedit_upload_failed_body') || 'Could not upload your photos. Please check your connection and try again.');
          setIsUploading(false);
          return;
        } else if (failedCount > 0) {
          Alert.alert(t('rentalsedit_photos_skipped_title') || 'Some Photos Skipped', (t('rentalsedit_photos_skipped_body') || '{count} photo(s) failed to upload and were skipped.').replace('{count}', failedCount));
        }
      }

      const finalImages = uploadedUrls;

      const propertyData = {
        title: form.title,
        location: form.address,
        locationLink: form.locationLink?.trim() || null,
        lat: form.lat ?? null,
        lng: form.lng ?? null,
        price: parseFloat(form.price) || 0,
        // Leave it unset rather than inventing a fake "1200 sqft" default —
        // area is optional (nullable) on the Property model, no reason to
        // present fabricated data as if the poster actually entered it.
        area: form.area ? `${form.area} sqft` : null,
        furnishing: isPGHostel ? 'Furnished' : form.furnishing,
        // No real review system exists for properties (no reviews field on
        // the model at all) — was sending a fabricated 5.0 here, which the
        // backend's createProperty doesn't even accept/store (dead field),
        // while every listing then rendered a broken-looking "★ 0" badge
        // from the real (honest) default. Just don't claim a rating.
        // parseInt(...) || 1 used to coerce a real, intentional 0 (set above
        // for Warehouse/Commercial Space/Coworking, which have no bedroom or
        // bathroom count at all) back into a fabricated "1" — since 0 is
        // falsy — making every non-residential listing show "1 BHK / 1
        // Bathroom" it never actually had.
        // 1 RK is saved as 1 bedroom, marked as a one-room kitchen.
        bedrooms: form.bedrooms === '1RK' ? 1 : (Number.isNaN(parseInt(form.bedrooms, 10)) ? null : parseInt(form.bedrooms, 10)),
        homeSize: form.bedrooms === '1RK' ? '1RK' : null,
        occupancy: isPGHostel ? occupancy : undefined,
        rentalPlanId: quote?.mode === 'plan' ? rentalPlanId : undefined,
        // PG/Hostel's bathroom picker is Common/Attached (a category), not a
        // count — form.bathrooms holds that string for this type. Routed to
        // its own bathroomType field instead of parseInt-ing 'Common' into
        // NaN/null here; the numeric `bathrooms` field doesn't apply to a
        // PG/Hostel unit at all, so it's left null rather than guessing.
        bathrooms: isPGHostel ? null : (Number.isNaN(parseInt(form.bathrooms, 10)) ? null : parseInt(form.bathrooms, 10)),
        bathroomType: isPGHostel ? (form.bathrooms || null) : null,
        // "Sharing Capacity" (which room-sharing sizes this PG/Hostel offers,
        // e.g. 2-sharing and 3-sharing) was collected by the UI above and
        // silently dropped here — never actually sent to the backend at all.
        sharing: isPGHostel ? (form.sharing || []) : [],
        type: form.type,
        // Both were being collected in the form and silently discarded
        // here — Coworking listings never actually saved a seat count, and
        // every listing was indistinguishable as "Rent" regardless of what
        // the poster picked on the Purpose toggle.
        seats: form.type === 'Coworking' ? (Number.isNaN(parseInt(form.seats, 10)) ? null : parseInt(form.seats, 10)) : null,
        purpose: form.purpose || 'Rent',
        noBrokerage: form.noBrokerage,
        tenantPreference: (!isSaleMode && !isPGHostel && !isCommercial) ? form.tenantPreference : null,
        availability: form.availability,
        ...homeDetailsPayload(form),
        images: finalImages,
        // Both used to fall back to invented content (a canned description
        // sentence, and a claim that Parking/Water Supply/Security exist)
        // whenever the poster left them blank — description is nullable on
        // the model, and an empty amenities list is a legitimate, honest
        // state, same reasoning as the area/rating fixes above.
        description: form.description || null,
        amenities: selectedAmenities,
        hostelType: isPGHostel ? form.hostelType : null,
        ownerId: user?.id || 'owner_user',
        ownerName: form.ownerName,
        ownerPhone: form.ownerMobile,
        ownerAltPhone: form.ownerAltMobile ? form.ownerAltMobile.trim() : null,
      };

      const { isOffline, property: created } = await addProperty(propertyData);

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

      // It is saved. Now it is paid for, and only then goes to admin for review.
      if (created?.listingPayment === 'Pending') {
        const payment = await payForListing(navigation, { propertyId: created.id, planId: created.rentalPlanId, amount: created.listingAmount });
        if (!payment.paid) {
          Alert.alert(
            'Saved, not paid yet',
            payment.message || 'Your property is saved. Pay for it from My Properties to send it for review.',
            [
              { text: t('done'), onPress: () => navigation.goBack() },
              { text: t('rentalspost_view_my_properties'), onPress: () => { navigation.goBack(); navigation.navigate('RentalsMyProperties'); } },
            ]
          );
          return;
        }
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
      Alert.alert(t('error'), error?.response?.data?.error || t('rentalspost_submit_failed'));
    } finally {
      setIsUploading(false);
    }
  };

  const bedroomOptions = homeSizeOptions(form.type);
  const bathroomOptions = ['1', '2', '3', '4+'];
  const furnishingOptions = ['Furnished', 'Semi Furnished', 'Unfurnished'];
  const sharingOptions = ['1', '2', '3', '4', '5'];
  const pgBathroomOptions = ['Common', 'Attached'];

  const rentalType = rentalTypeOf(form.type);
  const isPGHostel = rentalType === 'PG/Hostel';
  const isCommercial = rentalType === 'Commercial Space' || rentalType === 'Coworking' || rentalType === 'Warehouse';
  const isSaleMode = form.purpose === 'Sale';
  const occupancy = isPGHostel
    ? (form.sharing || []).map((size) => ({ sharing: Number(size), rooms: parseInt(form.rooms?.[size], 10) || 0 })).filter((r) => r.rooms > 0)
    : [];
  const occupancyKey = JSON.stringify(occupancy);
  const totalRoomsAndBeds = occupancyTotals(occupancy);

  // What this listing costs, asked for once the form has settled. A server from
  // before these costs has no answer, and then there is nothing to pay.
  useEffect(() => {
    if (!form.type) return undefined;
    let cancelled = false;
    setQuoteLoading(true);
    const timer = setTimeout(() => {
      rentalCostsApi.quote({
        type: form.type,
        hostelType: isPGHostel ? form.hostelType : null,
        bedrooms: form.bedrooms === '1RK' ? 1 : form.bedrooms,
        homeSize: form.bedrooms === '1RK' ? '1RK' : null,
        area: form.area,
        occupancy,
      })
        .then((next) => {
          if (cancelled) return;
          setQuote(next);
          if (next.mode === 'plan' && !next.plans.some((p) => p.id === rentalPlanId && p.fits)) setRentalPlanId(null);
        })
        .catch(() => { if (!cancelled) setQuote(null); })
        .finally(() => { if (!cancelled) setQuoteLoading(false); });
    }, 350);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [form.type, form.hostelType, form.bedrooms, form.area, occupancyKey]);

  // Default to the first admin-managed rentals type once the list is
  // available (form starts with type: '' so we never submit a type that
  // doesn't actually match a real subcategory).
  useEffect(() => {
    if (!form.type && propertyTypes.length > 0) {
      // Arriving from a plan on the Subscriptions page, this type is already chosen.
      const wanted = route?.params?.type;
      updateForm('type', (wanted && propertyTypes.find((type) => rentalTypeOf(type) === rentalTypeOf(wanted))) || propertyTypes[0]);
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
        rooms: {},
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
        // Coming from a commercial type, bedrooms is still that type's '0' —
        // not one of the options shown for a home, so no chip looked selected
        // and the listing was saved as "0 BHK". The same goes for a size this
        // type does not come in, like 1 RK on a villa.
        bedrooms: homeSizeOptions(prev.type).includes(prev.bedrooms) ? prev.bedrooms : '2',
        bathrooms: '1',
        area: '',
        seats: '',
      }));
      // Amenities are now shown for every property type, so switching to a
      // regular residential type shouldn't wipe out what the user already
      // picked — only the commercial branch above still needs to filter out
      // amenities that don't apply to it.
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
          <BackButton onPress={() => navigation.goBack()} style={{ marginRight: 12 }} />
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
              // Digits only: "12,000" used to be read as 12.
              onChangeText={(v) => updateForm('price', v.replace(/[^0-9]/g, ''))}
              placeholder={t('rentalspost_price_placeholder')}
              placeholderTextColor="#9CA3AF"
              keyboardType="numeric"
              className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100"
            />
          </View>

          {/* Address */}
          <View className="mb-5">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-sm font-bold text-text-primary">{t('rentalspost_address_label')}</Text>
              <TouchableOpacity
                onPress={handleUseCurrentLocation}
                disabled={isLocating}
                activeOpacity={0.7}
                className="flex-row items-center bg-primary-light px-3 py-1.5 rounded-full"
              >
                {isLocating ? (
                  <ActivityIndicator size="small" color="#083281" />
                ) : (
                  <Ionicons name="navigate" size={13} color="#083281" />
                )}
                <Text className="text-primary text-xs font-bold ml-1.5">
                  {isLocating ? (t('Locating') || 'Locating...') : (t('Current Location') || 'Use Current Location')}
                </Text>
              </TouchableOpacity>
            </View>
            <TextInput
              value={form.address}
              // Editing the text after using "Current Location" would
              // otherwise leave the old GPS lat/lng attached to a now-
              // different address, pointing "View on Map" at the wrong spot.
              onChangeText={(v) => setForm((prev) => ({ ...prev, address: v, lat: null, lng: null }))}
              placeholder={t('rentalspost_address_placeholder')}
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={3}
              className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100"
              style={{ minHeight: 80, textAlignVertical: 'top' }}
            />
          </View>

          {/* Google Maps Location Link (Paste Option) */}
          <View className="mb-5">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-sm font-bold text-text-primary">Google Maps Location Link</Text>
              <TouchableOpacity
                onPress={handlePasteLocationLink}
                activeOpacity={0.7}
                className="flex-row items-center bg-primary-light px-3 py-1.5 rounded-full"
              >
                <Ionicons name="clipboard" size={13} color="#083281" />
                <Text className="text-primary text-xs font-bold ml-1.5">Paste Link</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              value={form.locationLink}
              onChangeText={(v) => {
                updateForm('locationLink', v);
                const coords = parseGoogleMapsCoordinates(v);
                if (coords) {
                  setForm((prev) => ({ ...prev, lat: coords.lat, lng: coords.lng }));
                }
              }}
              placeholder="Paste Google Maps link (e.g. https://maps.app.goo.gl/...)"
              placeholderTextColor="#9CA3AF"
              className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100"
            />
          </View>

          {/* Landmark — homes only */}
          {isHomeType(form.type) && (
            <LandmarkField value={form.landmark} onChange={(v) => updateForm('landmark', v)} />
          )}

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
              onChangeText={(v) => updateForm('ownerMobile', v.replace(/[^0-9]/g, '').slice(0, 10))}
              placeholder={t('rentalspost_owner_mobile_placeholder')}
              placeholderTextColor="#7a808aff"
              keyboardType="phone-pad"
              maxLength={10}
              className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100 mb-3"
            />
            <TextInput
              value={form.ownerAltMobile}
              onChangeText={(v) => updateForm('ownerAltMobile', v.replace(/[^0-9]/g, '').slice(0, 10))}
              placeholder={t('rentalspost_owner_alt_mobile_placeholder') || 'Alternative mobile number'}
              placeholderTextColor="#7a808aff"
              keyboardType="phone-pad"
              maxLength={10}
              className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100"
            />
          </View>

          {/* Area (sqft) — asked for every type except PG/Hostel (a room in a
              shared building has no area of its own to quote). It used to be
              asked for commercial types only, so a house or apartment could
              never state its size even though the property page shows one. */}
          {!isPGHostel && (
            <View className="mb-5">
              <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalspost_area_label')}</Text>
              <TextInput
                value={form.area}
                onChangeText={(v) => updateForm('area', v.replace(/[^0-9]/g, ''))}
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

          {/* Rooms of each sharing size (PG and coliving): what decides the plan,
              and the start of the vacant beds buyers see. */}
          {isPGHostel && (form.sharing || []).length > 0 && (
            <View className="mb-5">
              <Text className="text-sm font-bold text-text-primary mb-2">How many rooms?</Text>
              {[...form.sharing].sort().map((size) => (
                <View key={size} className="flex-row items-center mb-2">
                  <Text className="text-sm text-text-secondary flex-1">{`${size}-sharing rooms`}</Text>
                  <TextInput
                    value={form.rooms?.[size] || ''}
                    onChangeText={(v) => setForm((prev) => ({ ...prev, rooms: { ...prev.rooms, [size]: v.replace(/[^0-9]/g, '') } }))}
                    placeholder="0"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="number-pad"
                    maxLength={4}
                    className="bg-gray-50 rounded-xl px-4 py-2.5 text-base text-text-primary border border-gray-100 w-24 text-center"
                  />
                </View>
              ))}
              {totalRoomsAndBeds.rooms > 0 && (
                <Text className="text-xs text-text-secondary mt-1">{`${totalRoomsAndBeds.rooms} rooms, ${totalRoomsAndBeds.beds} beds`}</Text>
              )}
            </View>
          )}

          {/* Kitchen / Dining Area / Balcony / family size — homes only */}
          {isHomeType(form.type) && (
            <HomeDetailsFields
              values={form}
              onChange={updateForm}
              familyLabel="Suitable for (number of family members)"
              familyPlaceholder="e.g. 4"
            />
          )}

          {/* Amenities Available */}
          <View className="mb-5">
            <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalspost_amenities_label') || 'Amenities Available'}</Text>
            <View className="flex-row flex-wrap items-center">
              {[...displayedAmenities, ...customAmenities].map((amenity) => {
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

              {isAddingAmenity ? (
                <View className="flex-row items-center bg-white border border-primary/40 rounded-xl mr-2 mb-2 pl-3 pr-1 py-1">
                  <TextInput
                    value={newAmenityName}
                    onChangeText={setNewAmenityName}
                    placeholder={t('rentalspost_amenity_name_placeholder') || 'Amenity name'}
                    placeholderTextColor="#9CA3AF"
                    autoFocus
                    onSubmitEditing={handleAddCustomAmenity}
                    returnKeyType="done"
                    className="text-sm text-text-primary font-semibold min-w-[100px]"
                  />
                  <TouchableOpacity
                    onPress={handleAddCustomAmenity}
                    className="w-7 h-7 rounded-lg bg-primary items-center justify-center ml-1.5"
                  >
                    <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => { setIsAddingAmenity(false); setNewAmenityName(''); }}
                    className="w-7 h-7 rounded-lg items-center justify-center ml-1"
                  >
                    <Ionicons name="close" size={16} color="#9CA3AF" />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={() => setIsAddingAmenity(true)}
                  activeOpacity={0.7}
                  className="w-10 h-10 rounded-xl bg-primary-light border border-primary/30 items-center justify-center mr-2 mb-2"
                >
                  <Ionicons name="add" size={20} color="#083281" />
                </TouchableOpacity>
              )}
            </View>
          </View>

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

          {/* Tenants Type — hidden for Sale/PG-Hostel/Commercial listings,
              same gating RentalsSearchScreen's filter already uses. Backs
              that filter, which previously had nothing to match against. */}
          {!isSaleMode && !isPGHostel && !isCommercial && (
            <View className="mb-5">
              <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalssearch_tenants_type')}</Text>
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

          {/* Availability — backs RentalsSearchScreen's Availability filter. */}
          <View className="mb-5">
            <Text className="text-sm font-bold text-text-primary mb-2">{t('rentalssearch_availability')}</Text>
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

          <ListingCostCard
            quote={quote}
            loading={quoteLoading}
            planId={rentalPlanId}
            onPlan={setRentalPlanId}
            onSeePlans={() => navigation.navigate('Subscriptions', { section: 'rentals' })}
          />

          {/* Submit */}
          <View className="mb-10">
            {isUploading ? (
              <View className="h-14 bg-primary rounded-xl items-center justify-center flex-row">
                <ActivityIndicator color="#fff" />
                <Text className="text-white font-bold text-base ml-2">{t('rentalspost_posting')}</Text>
              </View>
            ) : (
              <PrimaryButton
                title={(() => {
                  const plan = quote?.mode === 'plan' ? quote.plans.find((p) => p.id === rentalPlanId) : null;
                  const total = plan ? plan.charges.total : (quote?.mode === 'perProperty' ? quote.charges?.total : null);
                  return total ? `Post and pay ${inr(total)}` : t('rentalspost_title');
                })()}
                onPress={handleSubmit}
              />
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

