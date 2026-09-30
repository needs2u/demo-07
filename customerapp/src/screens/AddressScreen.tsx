import React, { useState, useEffect, useRef } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, Platform, StyleSheet, Alert, ActivityIndicator, Linking } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { LinearGradient } from 'expo-linear-gradient';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import * as Location from 'expo-location';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import { useResponsive } from '../lib/useResponsive';
import { VoiceSearchModal } from '../components/VoiceSearchModal';
import { loadAddressesFromStorage, saveOrUpdateAddress, deleteAddressFromStorage, setDefaultAddressInStorage, AddressItem as ManagedAddressItem, formatGeocodedAddress } from '../utils/addressManager';

type AddressItem = {
  id: string;
  title: string;
  subtitle: string;
  type: 'home' | 'work' | 'friend' | 'other' | 'recent';
  isDefault?: boolean;
  flatNo?: string;
  apartmentName?: string;
  streetName?: string;
  locality?: string;
  landmark?: string;
  cityName?: string;
  stateName?: string;
  pinCode?: string;
};

export const AddressScreen: React.FC<RootStackScreenProps<'Address'>> = ({ navigation, route }) => {
  const { width: screenWidth, spacing, layout, typography, isTablet } = useResponsive();
  const { location, setLocation, setUserCoordinates, userCoordinates } = useStore(
    useShallow((state) => ({
      location: state.location,
      setLocation: state.setLocation,
      setUserCoordinates: state.setUserCoordinates,
      userCoordinates: state.userCoordinates,
    }))
  );
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  // Screen View States: 'overview' | 'form' | 'map' | 'search'
  const [currentView, setCurrentView] = useState<'overview' | 'form' | 'map' | 'search'>('overview');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);

  // Manual Form States
  const [flatNo, setFlatNo] = useState('');
  const [apartmentName, setApartmentName] = useState('');
  const [streetName, setStreetName] = useState('');
  const [locality, setLocality] = useState('');
  const [landmark, setLandmark] = useState('');
  const [cityName, setCityName] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [addressType, setAddressType] = useState<'home' | 'work' | 'friend' | 'other'>('home');
  const [customLabel, setCustomLabel] = useState('');
  const [showCustomLabelInput, setShowCustomLabelInput] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Saved Addresses State
  const [addresses, setAddresses] = useState<AddressItem[]>([]);

  // Map Region State — previously hardcoded to a specific real-world spot
  // (Inorbit Mall, Madhapur) as the starting point before any real location
  // was known. If GPS then failed or was slow, that landmark stayed on
  // screen looking like a real "current location" result. Now starts from
  // whatever location the rest of the app already knows (if any), or a
  // wide, zoomed-out, non-specific view of India otherwise.
  const [mapRegion, setMapRegion] = useState({
    latitude: userCoordinates?.latitude ?? 22.3511,
    longitude: userCoordinates?.longitude ?? 78.6677,
    latitudeDelta: userCoordinates ? 0.005 : 20,
    longitudeDelta: userCoordinates ? 0.005 : 20,
  });
  const [mapAddress, setMapAddress] = useState(location || '');
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
  // Whether mapRegion actually reflects a real, user-confirmed point (a GPS
  // fix, a manual pin drag, or a successful search geocode) rather than the
  // fallback India-center default (or a stale leftover from a previous
  // screen visit). "Add New Address" used to skip the map screen entirely
  // and still silently save whatever mapRegion happened to be — this gates
  // that: no confirmed real point means handleSaveAddress falls back to a
  // best-effort geocode of the typed address, or saves with no coordinates
  // at all rather than a wrong one.
  const [hasConfirmedRealPin, setHasConfirmedRealPin] = useState(!!userCoordinates);

  // Search autocomplete state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<string[]>([]);

  // Setting `region` on <MapView> programmatically (GPS locate, zoom
  // buttons, this effect) also fires onRegionChangeComplete once the map's
  // own animated transition settles, exactly like a real user drag would —
  // without this guard that meant a redundant reverse-geocode fired right
  // after every programmatic move, and "Selected Address" visibly flickered
  // between "Geocoding location..." and the resolved text.
  const isProgrammaticMoveRef = useRef(false);

  useEffect(() => {
    if (userCoordinates) {
      isProgrammaticMoveRef.current = true;
      setMapRegion(prev => ({
        ...prev,
        latitude: userCoordinates.latitude,
        longitude: userCoordinates.longitude,
        latitudeDelta: 0.005,
        longitudeDelta: 0.005,
      }));
    }
  }, [userCoordinates]);

  useEffect(() => {
    const loadSavedAddresses = async () => {
      const loaded = await loadAddressesFromStorage();
      if (loaded.length > 0) {
        setAddresses(loaded as any);
      }
    };
    loadSavedAddresses();
  }, []);

  useEffect(() => {
    const params = route?.params as any;
    if (params?.view) {
      setCurrentView(params.view);
    }
  }, [route?.params]);

  // Populates every address field a reverse-geocode result can plausibly
  // fill in — used by both GPS locate and dragging the pin, so however the
  // user lands on a location, Confirm Location carries all of it into the
  // form instead of just the locality.
  const applyGeocodedAddress = (item: Location.LocationGeocodedAddress) => {
    // Was dropping the state/region from the displayed preview entirely
    // (it was only ever captured into the separate stateName form field) —
    // "full address" should actually show the full address.
    const formatted = formatGeocodedAddress(item);
    setMapAddress(formatted);
    setStreetName(item.street || item.name || '');
    setLocality(item.district || item.subregion || item.city || '');
    setCityName(item.city || item.subregion || '');
    setStateName(item.region || '');
    setPinCode(item.postalCode || '');
  };

  // GPS Locate Action
  const handleGPSLocate = async () => {
    try {
      let { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        // Once denied, the OS never shows its permission dialog again —
        // requesting it just returns "denied" immediately. canAskAgain is
        // false in exactly that case, so send the user to Settings instead
        // of repeating an error this button could otherwise never recover
        // from.
        if (!canAskAgain) {
          Alert.alert(
            'Location Access Needed',
            'Location access is turned off for this app. Please enable it in your phone\'s Settings to use this feature.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
            ]
          );
        } else {
          Alert.alert('Permission Denied', 'Allow location permission to access GPS locator.');
        }
        return;
      }
      setIsReverseGeocoding(true);
      setCurrentView('map');

      // Same fast-path HomeScreen's location grant already uses: a recent
      // cached fix from the OS returns near-instantly, so only fall back to
      // requesting a brand new GPS fix (slower) when no cache exists at
      // all — previously this always requested a fresh fix, which is why
      // it felt much slower here than on Home for the same action.
      let loc: Location.LocationObject | null = null;
      try {
        loc = await Location.getLastKnownPositionAsync({ maxAge: 60000 });
        if (!loc) loc = await Location.getLastKnownPositionAsync({});
      } catch (cacheErr) {
        console.warn('Could not read cached position:', cacheErr);
      }
      if (!loc) {
        // getCurrentPositionAsync can hang indefinitely with no location fix
        // available (location services off, poor signal, some simulators) —
        // without this, the user was left staring at "Geocoding
        // location..." forever with no explanation.
        loc = await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('GPS location timed out')), 15000)
          ),
        ]);
      }
      const newRegion = {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        latitudeDelta: 0.003,
        longitudeDelta: 0.003,
      };
      isProgrammaticMoveRef.current = true;
      setMapRegion(newRegion);
      setHasConfirmedRealPin(true);

      let geocode = await Location.reverseGeocodeAsync({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude
      });

      if (geocode.length > 0) {
        applyGeocodedAddress(geocode[0]);
      } else {
        setMapAddress(location || 'Current Location');
      }
    } catch (e) {
      console.log('GPS locator error: ', e);
      Alert.alert(
        'Could not get your location',
        'We couldn\'t detect your current location. Please check that location services are turned on and try again, or enter your address manually.'
      );
    } finally {
      setIsReverseGeocoding(false);
    }
  };

  // Reverse Geocoding on Map Drag
  const handleRegionChangeComplete = async (newReg: any) => {
    if (isProgrammaticMoveRef.current) {
      isProgrammaticMoveRef.current = false;
      setMapRegion(newReg);
      return;
    }
    setIsReverseGeocoding(true);
    setMapRegion(newReg);
    setHasConfirmedRealPin(true);
    try {
      let geocode = await Location.reverseGeocodeAsync({
        latitude: newReg.latitude,
        longitude: newReg.longitude
      });
      if (geocode.length > 0) {
        applyGeocodedAddress(geocode[0]);
      } else {
        setMapAddress(location || 'Current Location');
      }
    } catch (e) {
      setMapAddress(location || 'Current Location');
    } finally {
      setIsReverseGeocoding(false);
    }
  };

  // Edit Saved Address
  const handleEditAddress = (item: AddressItem) => {
    setEditingId(item.id);
    setFlatNo(item.flatNo || item.title || '');
    setApartmentName(item.apartmentName || '');
    setStreetName(item.streetName || '');
    setLocality(item.locality || '');
    setLandmark(item.landmark || '');
    setCityName(item.cityName || '');
    setStateName(item.stateName || '');
    setPinCode(item.pinCode || '');
    setAddressType((item.type as any) || 'home');
    setCustomLabel(item.type === 'other' ? (item.title || '') : '');
    setShowCustomLabelInput(item.type === 'other');
    // Re-editing skips the map screen too, same as "Add New Address" — but
    // unlike a brand new entry, this item may already carry a real saved
    // pin from when it was first created. Seed mapRegion from that instead
    // of discarding it, so saving again (without visiting the map) keeps
    // the original real coordinates rather than falling through to the
    // fallback-geocode-or-drop-coordinates path meant for entries that
    // never had one.
    if ((item as any).lat != null && (item as any).lng != null) {
      setMapRegion((prev) => ({ ...prev, latitude: (item as any).lat, longitude: (item as any).lng }));
      setHasConfirmedRealPin(true);
    } else {
      setHasConfirmedRealPin(false);
    }
    setCurrentView('form');
  };

  // Delete Saved Address
  const handleDeleteAddress = async (id: string) => {
    Alert.alert(
      'Delete Address',
      'Are you sure you want to remove this delivery address?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const updated = await deleteAddressFromStorage(id, addresses as any);
            setAddresses(updated as any);
          }
        }
      ]
    );
  };

  const handleSetDefaultAddress = async (id: string) => {
    const updated = await setDefaultAddressInStorage(id, addresses as any);
    setAddresses(updated as any);
  };

  // Save Address Details Form
  const handleSaveAddress = async () => {
    const newErrors: Record<string, string> = {};
    if (!flatNo) newErrors.flatNo = 'House / Flat number is required';
    // All address fields are now mandatory (was just flatNo/locality/
    // cityName/pinCode) — a complete manually-entered address is the
    // fallback when Google Maps/location detection doesn't work, so a
    // partial one defeats that purpose.
    if (!apartmentName) newErrors.apartmentName = 'Apartment / Building name is required';
    if (!streetName) newErrors.streetName = 'Street is required';
    if (!locality) newErrors.locality = 'Locality is required';
    if (!landmark) newErrors.landmark = 'Landmark is required';
    if (!cityName) newErrors.cityName = 'City is required';
    if (!stateName) newErrors.stateName = 'State is required';
    if (!pinCode) newErrors.pinCode = 'Pincode is required';
    else if (!/^\d{6}$/.test(pinCode)) newErrors.pinCode = 'Enter a valid 6-digit pincode';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const fullFormattedLocation = `${locality.split(',')[0].trim()}, ${cityName}`;
    setLocation(fullFormattedLocation);

    // "Add New Address" can reach this form without ever visiting the map
    // (see the Plus-card shortcut), in which case mapRegion is still
    // whatever it defaulted to — the last real fix if there was one, or the
    // wide India-center fallback otherwise — and saving it as-is would claim
    // a precise pin that's actually just a coincidence or a placeholder.
    // One last best-effort geocode of the typed address text stands in for
    // the map interaction the user skipped; if that also fails, the address
    // is still saved (pincode/city/locality are enough to be usable) but
    // genuinely without coordinates, rather than a wrong one.
    let savedLat: number | undefined = hasConfirmedRealPin ? mapRegion.latitude : undefined;
    let savedLng: number | undefined = hasConfirmedRealPin ? mapRegion.longitude : undefined;
    if (!hasConfirmedRealPin) {
      try {
        const addressForGeocode = `${flatNo}, ${locality}, ${cityName}, ${stateName} ${pinCode}`.trim();
        const results = await Location.geocodeAsync(addressForGeocode);
        if (results.length > 0) {
          savedLat = results[0].latitude;
          savedLng = results[0].longitude;
        }
      } catch (e) {
        console.log('Fallback geocode on manual save failed:', e);
      }
    }
    setUserCoordinates(savedLat != null && savedLng != null ? { latitude: savedLat, longitude: savedLng } : null);

    const labelTitle = addressType === 'home' ? 'Home'
      : addressType === 'work' ? 'Office'
      : addressType === 'friend' ? 'Friend'
      : (customLabel.trim() || flatNo);

    const newAddr: ManagedAddressItem = {
      id: editingId || Date.now().toString(),
      title: labelTitle,
      // landmark was collected and saved on the item (below) but never
      // actually included in the address text shown to the worker/partner
      // — the whole point of typing one is to help them find the place.
      subtitle: `${flatNo}, ${apartmentName ? apartmentName + ', ' : ''}${locality}, ${cityName}${landmark ? ' (near ' + landmark + ')' : ''} - ${pinCode}`,
      type: addressType as any,
      flatNo,
      apartmentName,
      streetName,
      locality,
      landmark,
      cityName,
      stateName,
      pinCode,
      lat: savedLat,
      lng: savedLng
    };

    const updatedAddresses = await saveOrUpdateAddress(newAddr, addresses as any);
    setAddresses(updatedAddresses as any);

    setEditingId(null);
    setFlatNo('');
    setApartmentName('');
    setStreetName('');
    setLocality('');
    setLandmark('');
    setCityName('');
    setStateName('');
    setPinCode('');
    setAddressType('home');
    setCustomLabel('');
    setShowCustomLabelInput(false);
    setErrors({});
    setCurrentView('overview');
  };

  // No autocomplete provider is wired in yet — echo back exactly what the
  // user typed as the single selectable result, rather than fabricating
  // fake suburb suggestions.
  const handleSearchTextChange = (text: string) => {
    setSearchQuery(text);
    setSearchResults(text.trim() ? [text] : []);
  };

  const selectSearchResult = async (item: string) => {
    setLocality(item.split(',')[0].trim());
    setMapAddress(item);
    setCurrentView('map');

    // Previously this only updated the displayed text (locality/mapAddress)
    // and never touched mapRegion/coordinates at all — the pin (and
    // whatever got saved as lat/lng) stayed wherever it was before, so a
    // freshly-typed place and the saved coordinates could point to two
    // different locations with nothing on screen indicating the mismatch.
    // Best-effort forward-geocode of the typed text closes that gap; on
    // failure the map still opens on the previous region and the user is
    // told to drag the pin themselves rather than silently keeping a
    // mismatched point.
    try {
      const results = await Location.geocodeAsync(item);
      if (results.length > 0) {
        const { latitude, longitude } = results[0];
        isProgrammaticMoveRef.current = true;
        setMapRegion({ latitude, longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 });
        setHasConfirmedRealPin(true);
        setIsReverseGeocoding(true);
        try {
          const geocode = await Location.reverseGeocodeAsync({ latitude, longitude });
          if (geocode.length > 0) applyGeocodedAddress(geocode[0]);
        } finally {
          setIsReverseGeocoding(false);
        }
      } else {
        Alert.alert('Location Not Found', 'We couldn\'t pinpoint that place automatically. Please drag the pin on the map to your exact location.');
      }
    } catch (e) {
      console.log('Forward geocode error:', e);
      Alert.alert('Location Not Found', 'We couldn\'t pinpoint that place automatically. Please drag the pin on the map to your exact location.');
    }
  };

  const selectSavedAddress = async (item: AddressItem) => {
    // subtitle starts with the house/flat number, not something worth
    // showing as "your location" in the header — locality (falling back to
    // the subtitle only if an older saved address predates that field) is
    // the same short form handleSaveAddress already uses for this.
    const shortLabel = item.locality
      ? (item.cityName ? `${item.locality}, ${item.cityName}` : item.locality)
      : item.subtitle.split(',')[0].trim();
    setLocation(shortLabel);
    await AsyncStorage.setItem('selected_full_address', item.subtitle);
    navigation.navigate('Main', { screen: 'HomeTab' });
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      
      {/* ------------------- SCREEN 1: DELIVERY ADDRESS OVERVIEW ------------------- */}
      {currentView === 'overview' && (
        <View className="flex-1">
          {/* Header */}
          <View className="bg-[#F7F9FC] px-6 py-4 flex-row items-center">
            <TouchableOpacity 
              className="bg-white border border-slate-100 p-2.5 rounded-full mr-4 active:scale-95 shadow-sm"
              onPress={() => navigation.goBack()}
            >
              <LucideIcon name="ArrowLeft" size={18} color="#0F172A" />
            </TouchableOpacity>
            <Text className="text-[#0F172A] font-extrabold text-[20px] tracking-tight">Delivery Address</Text>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 110 }}>
            {/* Enable Location Hero Banner */}
            <LinearGradient
              colors={['#2CA01C', '#059669']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ borderRadius: 30, padding: 24, marginBottom: 24, position: 'relative', overflow: 'hidden' }}
            >
              {/* Vector/Decorative Background Shapes */}
              <View className="absolute -right-8 -bottom-8 opacity-20 pointer-events-none">
                <Svg width="120" height="120" viewBox="0 0 100 100">
                  <Circle cx="50" cy="50" r="40" fill="#ffffff" />
                  <Circle cx="50" cy="50" r="20" fill="#000000" />
                </Svg>
              </View>

              <Text className="text-white font-bold text-xl tracking-tight">Enable Location</Text>
              <Text className="text-emerald-50/90 font-semibold text-xs mt-2 leading-5">
                Allow location access to detect your address automatically and get faster, accurate service.
              </Text>
              <TouchableOpacity 
                onPress={handleGPSLocate}
                className="bg-white rounded-full py-3 px-5 items-center justify-between flex-row mt-5 shadow-sm active:scale-[0.98] w-48"
              >
                <Text className="text-[#059669] text-xs font-bold uppercase tracking-wider">Enable Location</Text>
                <LucideIcon name="ArrowRight" size={12} color="#059669" />
              </TouchableOpacity>
            </LinearGradient>

            {/* Saved Addresses Section — every saved address is already
                listed below, so there's nothing further a "View All" link
                would show; it used to just bounce back to Home. */}
            <View className="flex-row items-center justify-between mb-3 px-1">
              <Text className="text-slate-800 text-[15px] font-extrabold tracking-tight">Saved Addresses</Text>
            </View>

            {addresses.length === 0 ? (
              <View style={{ borderStyle: 'dashed', borderWidth: 1.5, borderColor: '#2CA01C', backgroundColor: '#ECFDF5' }} className="items-center py-8 rounded-[24px] p-6 mb-6">
                {/* Custom SVG Location Illustration */}
                <Svg width="80" height="60" viewBox="0 0 100 80" className="mb-3">
                  <Path d="M50 10 C30 10 20 25 20 40 C20 55 50 75 50 75 C50 75 80 55 80 40 C80 25 70 10 50 10 Z" fill="#D1FAE5" />
                  <Circle cx="50" cy="40" r="10" fill="#2CA01C" />
                </Svg>
                <Text className="text-slate-800 font-extrabold text-sm text-center">No Saved Addresses Yet</Text>
                <Text className="text-slate-400 font-bold text-[10.5px] mt-1.5 text-center leading-4">
                  Save your Home or Office address for faster booking and checkout.
                </Text>
                <TouchableOpacity
                  onPress={() => { setHasConfirmedRealPin(false); setCurrentView('form'); }}
                  className="bg-[#2CA01C] px-5 py-2.5 rounded-full mt-5 active:scale-95 shadow-sm"
                >
                  <Text className="text-white text-xs font-bold">+ Add Address</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View className="bg-white border border-slate-100/80 rounded-[24px] shadow-sm mb-6 overflow-hidden">
                {addresses.map((item, index) => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => selectSavedAddress(item)}
                    className={`flex-row items-center justify-between p-4 active:bg-slate-50 ${
                      index < addresses.length - 1 ? 'border-b border-slate-100/60' : ''
                    }`}
                  >
                    <View className="flex-row items-center flex-1 mr-4">
                      <View className={`${item.type === 'home' ? 'bg-[#eaf5e8]' : 'bg-primary-50'} w-11 h-11 rounded-2xl items-center justify-center mr-3.5 border border-slate-100/40`}>
                        <LucideIcon
                          name={item.type === 'home' ? 'Home' : item.type === 'work' ? 'Briefcase' : item.type === 'friend' ? 'Users' : 'MapPin'}
                          size={18}
                          color={item.type === 'home' ? '#2CA01C' : '#083281'}
                        />
                      </View>
                      <View className="flex-1">
                        <View className="flex-row items-center">
                          <Text className="text-[#0F172A] font-extrabold text-sm">{item.title}</Text>
                          {item.isDefault && (
                            <View className="bg-[#2CA01C]/70 border border-[#2CA01C]/50 rounded-md px-1.5 py-0.5 ml-2">
                              <Text className="text-[#047857] text-[8px] font-bold uppercase">Default</Text>
                            </View>
                          )}
                        </View>
                        <Text className="text-slate-400 font-semibold text-xxs mt-1">
                          {item.subtitle}
                        </Text>
                      </View>
                    </View>

                    <View className="flex-row items-center gap-1.5">
                      {!item.isDefault && (
                        <TouchableOpacity
                          onPress={(e) => { e.stopPropagation(); handleSetDefaultAddress(item.id); }}
                          className="p-2 bg-slate-100/80 rounded-xl active:scale-90"
                        >
                          <LucideIcon name="Star" size={13} color="#f59e0b" />
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        onPress={(e) => { e.stopPropagation(); handleEditAddress(item); }}
                        className="p-2 bg-slate-100/80 rounded-xl active:scale-90"
                      >
                        <LucideIcon name="Pencil" size={13} color="#083281" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={(e) => { e.stopPropagation(); handleDeleteAddress(item.id); }}
                        className="p-2 bg-red-50 rounded-xl active:scale-90"
                      >
                        <LucideIcon name="Trash2" size={13} color="#ef4444" />
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Quick Actions */}
            <Text className="text-slate-800 text-[15px] font-extrabold tracking-tight mb-3.5 px-1">Quick Actions</Text>
            <View className="flex-row justify-between mb-6" style={{ gap: 12 }}>
              {[
                { title: 'Use Current Location', subtitle: 'Detect instantly', icon: 'Navigation', color: '#2CA01C', bg: '#ECFDF5', action: handleGPSLocate },
                // "Search Address" quick action disabled — kept commented, not deleted.
                // { title: 'Search Address', subtitle: 'Search area, landmark or pincode', icon: 'Search', color: '#083281', bg: '#EFF6FF', action: () => setCurrentView('search') },
                { title: 'Add New Address', subtitle: 'Enter manually', icon: 'Plus', color: '#F59E0B', bg: '#FFFBEB', action: () => { setHasConfirmedRealPin(false); setCurrentView('form'); } }
              ].map((action, idx) => (
                <TouchableOpacity
                  key={idx}
                  onPress={action.action}
                  className="bg-white border border-slate-100/60 rounded-[24px] p-3.5 items-center justify-center shadow-sm flex-1 active:scale-95"
                >
                  <View style={{ backgroundColor: action.bg }} className="w-10 h-10 rounded-full items-center justify-center mb-2.5">
                    <LucideIcon name={action.icon} size={18} color={action.color} />
                  </View>
                  <Text className="text-slate-800 font-extrabold text-[10px] text-center" style={{ height: 30 }}>{action.title}</Text>
                  <Text className="text-slate-400 font-semibold text-[8px] text-center mt-1" numberOfLines={2}>{action.subtitle}</Text>
                </TouchableOpacity>
              ))}
            </View>

          </ScrollView>
        </View>
      )}

      {/* ------------------- SCREEN 2: ADD NEW ADDRESS FORM ------------------- */}
      {currentView === 'form' && (
        <View className="flex-1">
          {/* Header */}
          <View className="bg-[#F7F9FC] px-6 py-4 flex-row items-center">
            <TouchableOpacity
              className="bg-white border border-slate-100 p-2.5 rounded-full mr-4 active:scale-95 shadow-sm"
              onPress={() => setCurrentView('overview')}
            >
              <LucideIcon name="ArrowLeft" size={18} color="#0F172A" />
            </TouchableOpacity>
            <Text className="text-[#0F172A] font-extrabold text-[20px] tracking-tight">Add New Address</Text>
          </View>

          <KeyboardAwareScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 5, paddingBottom: 200 }}
            enableOnAndroid
            enableAutomaticScroll
            keyboardShouldPersistTaps="handled"
            extraScrollHeight={100}
            extraHeight={150}
          >
            {/* Header Details Widget Card */}
            <View className="bg-[#eaf5e8]/50 border border-[#2CA01C]/50 rounded-[28px] p-5 mb-5 flex-row items-center justify-between relative overflow-hidden">
              <View className="flex-row items-center flex-1 mr-4">
                <View className="bg-[#2CA01C]/10 w-11 h-11 rounded-2xl items-center justify-center mr-3.5">
                  <LucideIcon name="MapPin" size={20} color="#2CA01C" />
                </View>
                <View className="flex-1">
                  <Text className="text-slate-800 font-extrabold text-sm">Address Details</Text>
                  <Text className="text-slate-400 font-semibold text-[10px] mt-0.5">Enter your complete delivery address</Text>
                </View>
              </View>

              {/* Svg Buildings vector illustration */}
              <Svg width="55" height="40" viewBox="0 0 60 45" className="opacity-90">
                <Rect x="5" y="15" width="12" height="30" rx="1.5" fill="#a7f3d0" />
                <Rect x="20" y="5" width="15" height="40" rx="2" fill="#2CA01C" />
                <Rect x="38" y="20" width="12" height="25" rx="1.5" fill="#34d399" />
                {/* Tiny windows */}
                <Rect x="23" y="10" width="3" height="3" fill="#ffffff" />
                <Rect x="29" y="10" width="3" height="3" fill="#ffffff" />
                <Rect x="23" y="18" width="3" height="3" fill="#ffffff" />
                <Rect x="29" y="18" width="3" height="3" fill="#ffffff" />
                <Rect x="9" y="20" width="4" height="4" fill="#ffffff" opacity="0.6" />
                <Rect x="42" y="25" width="4" height="4" fill="#ffffff" opacity="0.6" />
              </Svg>
            </View>

            {/* Save Address As (Label) */}
            <View style={{ marginBottom: 16 }}>
              <Text className="text-slate-500 font-extrabold text-[11px] uppercase tracking-wider mb-1.5 ml-1">Save Address As</Text>
              <View className="flex-row items-center" style={{ gap: 8 }}>
                {([
                  { key: 'home', label: 'Home', icon: 'Home' },
                  { key: 'work', label: 'Office', icon: 'Briefcase' },
                  { key: 'friend', label: 'Friend', icon: 'Users' },
                ] as const).map((opt) => {
                  const isActive = addressType === opt.key;
                  return (
                    <TouchableOpacity
                      key={opt.key}
                      onPress={() => {
                        setAddressType(opt.key);
                        setShowCustomLabelInput(false);
                      }}
                      className={`flex-row items-center px-3.5 py-2.5 rounded-xl border ${isActive ? 'bg-[#2CA01C]/10 border-[#2CA01C]' : 'bg-white border-slate-200/80'}`}
                    >
                      <LucideIcon name={opt.icon} size={14} color={isActive ? '#2CA01C' : '#64748b'} className="mr-1.5" />
                      <Text className={`font-bold text-xs ${isActive ? 'text-[#2CA01C]' : 'text-slate-600'}`}>{opt.label}</Text>
                    </TouchableOpacity>
                  );
                })}
                <TouchableOpacity
                  onPress={() => {
                    setAddressType('other');
                    setShowCustomLabelInput(true);
                  }}
                  className={`w-10 h-10 rounded-xl border items-center justify-center ${addressType === 'other' ? 'bg-[#2CA01C]/10 border-[#2CA01C]' : 'bg-white border-slate-200/80'}`}
                >
                  <LucideIcon name="Plus" size={16} color={addressType === 'other' ? '#2CA01C' : '#64748b'} />
                </TouchableOpacity>
              </View>
              {showCustomLabelInput && (
                <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm mt-2.5">
                  <LucideIcon name="Tag" size={16} color="#94a3b8" className="mr-3" />
                  <TextInput
                    placeholder="e.g. Mom's House, Gym"
                    placeholderTextColor="#94a3b8"
                    className="text-slate-800 font-extrabold text-xs p-0 flex-1"
                    value={customLabel}
                    onChangeText={setCustomLabel}
                    autoFocus
                  />
                </View>
              )}
            </View>

            {/* Fields List */}
            <View style={isTablet ? { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start' } : {}} className={isTablet ? "" : "space-y-1.5"}>
              {/* House / Flat No */}
              <View style={isTablet ? { width: '48%', marginBottom: spacing.md } : { marginBottom: 8 }}>
                <Text className="text-slate-500 font-extrabold text-[11px] uppercase tracking-wider mb-1.5 ml-1">House / Flat No.</Text>
                <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm">
                  <View className="mr-3">
                    <LucideIcon name="Home" size={16} color="#94a3b8" />
                  </View>
                  <TextInput
                    placeholder="e.g. 302, A-101"
                    placeholderTextColor="#94a3b8"
                    className="text-slate-800 font-extrabold text-xs p-0 flex-1"
                    value={flatNo}
                    onChangeText={(val) => {
                      setFlatNo(val);
                      setErrors({ ...errors, flatNo: '' });
                    }}
                  />
                </View>
                {!!errors.flatNo && (
                  <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.flatNo}</Text>
                )}
              </View>

              {/* Apartment / Building */}
              <View style={isTablet ? { width: '48%', marginBottom: spacing.md } : { marginBottom: 8 }}>
                <Text className="text-slate-500 font-extrabold text-[11px] uppercase tracking-wider mb-1.5 ml-1">Apartment / Building</Text>
                <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm">
                  <View className="mr-3">
                    <LucideIcon name="Building2" size={16} color="#94a3b8" />
                  </View>
                  <TextInput
                    placeholder="e.g. Green Residency"
                    placeholderTextColor="#94a3b8"
                    className="text-slate-800 font-extrabold text-xs p-0 flex-1"
                    value={apartmentName}
                    onChangeText={(val) => {
                      setApartmentName(val);
                      setErrors({ ...errors, apartmentName: '' });
                    }}
                  />
                </View>
                {!!errors.apartmentName && (
                  <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.apartmentName}</Text>
                )}
              </View>

              {/* Street */}
              <View style={isTablet ? { width: '48%', marginBottom: spacing.md } : { marginBottom: 8 }}>
                <Text className="text-slate-500 font-extrabold text-[11px] uppercase tracking-wider mb-1.5 ml-1">Street</Text>
                <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm">
                  <View className="mr-3">
                    <LucideIcon name="Navigation" size={16} color="#94a3b8" />
                  </View>
                  <TextInput
                    placeholder="e.g. Road No. 45"
                    placeholderTextColor="#94a3b8"
                    className="text-slate-800 font-extrabold text-xs p-0 flex-1"
                    value={streetName}
                    onChangeText={(val) => {
                      setStreetName(val);
                      setErrors({ ...errors, streetName: '' });
                    }}
                  />
                </View>
                {!!errors.streetName && (
                  <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.streetName}</Text>
                )}
              </View>

              {/* Area / Locality */}
              <View style={isTablet ? { width: '48%', marginBottom: spacing.md } : { marginBottom: 8 }}>
                <Text className="text-slate-500 font-extrabold text-[11px] uppercase tracking-wider mb-1.5 ml-1">Area / Locality</Text>
                <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm">
                  <View className="mr-3">
                    <LucideIcon name="MapPin" size={16} color="#94a3b8" />
                  </View>
                  <TextInput
                    placeholder="e.g. Madhapur"
                    placeholderTextColor="#94a3b8"
                    className="text-slate-800 font-extrabold text-xs p-0 flex-1"
                    value={locality}
                    onChangeText={(val) => {
                      setLocality(val);
                      setErrors({ ...errors, locality: '' });
                    }}
                  />
                </View>
                {!!errors.locality && (
                  <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.locality}</Text>
                )}
              </View>

              {/* Landmark */}
              <View style={isTablet ? { width: '48%', marginBottom: spacing.md } : { marginBottom: 8 }}>
                <Text className="text-slate-500 font-extrabold text-[11px] uppercase tracking-wider mb-1.5 ml-1">Landmark</Text>
                <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm">
                  <View className="mr-3">
                    <LucideIcon name="Sparkles" size={16} color="#94a3b8" />
                  </View>
                  <TextInput
                    placeholder="e.g. Opp. Metro Station"
                    placeholderTextColor="#94a3b8"
                    className="text-slate-800 font-extrabold text-xs p-0 flex-1"
                    value={landmark}
                    onChangeText={(val) => {
                      setLandmark(val);
                      setErrors({ ...errors, landmark: '' });
                    }}
                  />
                </View>
                {!!errors.landmark && (
                  <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.landmark}</Text>
                )}
              </View>

              {/* City */}
              <View style={isTablet ? { width: '48%', marginBottom: spacing.md } : { marginBottom: 8 }}>
                <Text className="text-slate-500 font-extrabold text-[11px] uppercase tracking-wider mb-1.5 ml-1">City</Text>
                <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm">
                  <View className="mr-3">
                    <LucideIcon name="Building" size={16} color="#94a3b8" />
                  </View>
                  <TextInput
                    placeholder="City"
                    placeholderTextColor="#94a3b8"
                    className="text-slate-800 font-extrabold text-xs p-0 flex-1"
                    value={cityName}
                    onChangeText={(val) => {
                      setCityName(val);
                      setErrors({ ...errors, cityName: '' });
                    }}
                  />
                </View>
                {!!errors.cityName && (
                  <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.cityName}</Text>
                )}
              </View>

              {/* State & Pincode side-by-side */}
              <View style={isTablet ? { width: '48%', marginBottom: spacing.md } : { marginBottom: 8 }} className="flex-row space-x-3">
                <View className="flex-1 mr-2">
                  <Text className="text-slate-500 font-extrabold text-[11px] uppercase tracking-wider mb-1.5 ml-1">State</Text>
                  <View className="bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm flex-row items-center">
                    <TextInput
                      placeholder="State"
                      placeholderTextColor="#94a3b8"
                      className="text-slate-800 font-extrabold text-xs p-0 flex-1"
                      value={stateName}
                      onChangeText={(val) => {
                        setStateName(val);
                        setErrors({ ...errors, stateName: '' });
                      }}
                    />
                  </View>
                  {!!errors.stateName && (
                    <Text className="text-red-500 text-xxs font-bold mt-1 ml-1">{errors.stateName}</Text>
                  )}
                </View>

                <View className="flex-1">
                  <Text className="text-slate-500 font-extrabold text-[11px] uppercase tracking-wider mb-1.5 ml-1">Pincode</Text>
                  <View className="bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm flex-row items-center">
                    <TextInput
                      placeholder="500081"
                      placeholderTextColor="#94a3b8"
                      keyboardType="number-pad"
                      maxLength={6}
                      className="text-slate-800 font-extrabold text-xs p-0 flex-1"
                      value={pinCode}
                      onChangeText={(val) => {
                        setPinCode(val);
                        setErrors({ ...errors, pinCode: '' });
                      }}
                    />
                  </View>
                </View>
              </View>

              {/* Buttons Grid View (Cancel & Save) */}
              <View className="flex-row items-center justify-between mt-4 mb-2">
                <TouchableOpacity
                  onPress={() => {
                    setFlatNo('');
                    setApartmentName('');
                    setStreetName('');
                    setLocality('');
                    setLandmark('');
                    setPinCode('');
                    setAddressType('home');
                    setCustomLabel('');
                    setShowCustomLabelInput(false);
                    setErrors({});
                    setCurrentView('overview');
                  }}
                  className="bg-white border border-slate-200 rounded-full py-3.5 items-center justify-center flex-1 mr-3 active:scale-95 shadow-sm"
                >
                  <Text className="text-slate-500 font-bold text-sm uppercase tracking-wider">Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleSaveAddress}
                  className="bg-[#2CA01C] rounded-full py-3.5 items-center justify-center flex-row shadow-md shadow-emerald-100/40 active:scale-95 flex-1"
                >
                  <Text className="text-white font-bold text-sm uppercase tracking-wider">Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAwareScrollView>
        </View>
      )}

      {/* ------------------- SCREEN 3: SELECT LOCATION ON MAP ------------------- */}
      {currentView === 'map' && (
        <View className="flex-1 relative bg-slate-100">
          {/* Google Map */}
          <MapView
            provider={PROVIDER_DEFAULT}
            style={StyleSheet.absoluteFill}
            region={mapRegion}
            onRegionChangeComplete={handleRegionChangeComplete}
          />

          {/* Top Search bar overlay */}
          <View style={{ top: 16 + insets.top }} className="absolute left-4 right-4 z-10 space-y-2.5">
            <View className="flex-row items-center">
              <TouchableOpacity 
                className="bg-white p-3 rounded-full shadow-md mr-3.5 active:scale-90"
                onPress={() => setCurrentView('overview')}
              >
                <LucideIcon name="ArrowLeft" size={18} color="#0F172A" />
              </TouchableOpacity>
              <Text className="text-[#0F172A] font-extrabold text-lg bg-white/95 px-4 py-2.5 rounded-full shadow-sm">Select Location</Text>
            </View>

            {/* Autocomplete Input */}
            <TouchableOpacity 
              onPress={() => setCurrentView('search')}
              className="bg-white rounded-full px-5 py-3.5 flex-row items-center shadow-md border border-slate-100/50"
            >
              <LucideIcon name="Search" size={15} color="#94a3b8" className="mr-2.5" />
              <Text className="text-slate-400 font-bold text-xs flex-1">Search area, landmark or pincode...</Text>
              {/* Mic (voice search) button disabled — kept commented, not deleted.
              <TouchableOpacity onPress={(e) => { e.stopPropagation(); setVoiceModalOpen(true); setCurrentView('search'); }}>
                <LucideIcon name="Mic" size={15} color="#083281" />
              </TouchableOpacity>
              */}
            </TouchableOpacity>

            {/* Use Current Location pill */}
            <TouchableOpacity 
              onPress={handleGPSLocate}
              className="bg-white self-center px-4 py-2 rounded-full shadow-sm flex-row items-center border border-[#2CA01C]"
            >
              <View className="w-2.5 h-2.5 rounded-full bg-[#2CA01C] mr-2" />
              <Text className="text-[#2CA01C] font-bold text-xxs uppercase tracking-wider">Use Current Location</Text>
            </TouchableOpacity>
          </View>

          {/* Branded Center Marker Pin */}
          <View className="absolute top-1/2 left-1/2 -mt-10 -ml-5 z-10 pointer-events-none items-center justify-center">
            <View className="bg-[#2CA01C] px-3 py-1 rounded-full border border-white shadow-sm mb-1">
              <Text className="text-white font-extrabold text-[8px] uppercase tracking-wider" numberOfLines={1}>
                {(mapAddress.split(',')[1]?.trim() || mapAddress.split(',')[0]?.trim() || 'Selected Location')}
              </Text>
            </View>
            <View className="relative items-center">
              <LucideIcon name="MapPin" size={38} color="#2CA01C" />
              <View className="w-2 h-1 bg-black/25 rounded-full mt-0.5 filter blur-xs" />
            </View>
          </View>

          {/* Floating Map Actions (Zoom & Locate) */}
          <View className="absolute right-4 bottom-[230px] z-10 space-y-2">
            <TouchableOpacity 
              onPress={handleGPSLocate}
              className="bg-white p-3.5 rounded-full shadow-md active:scale-90 border border-slate-50"
            >
              <LucideIcon name="Locate" size={18} color="#2CA01C" />
            </TouchableOpacity>

            <View className="bg-white rounded-full shadow-md border border-slate-50 overflow-hidden">
              <TouchableOpacity
                onPress={() => { isProgrammaticMoveRef.current = true; setMapRegion(prev => ({ ...prev, latitudeDelta: prev.latitudeDelta / 2, longitudeDelta: prev.longitudeDelta / 2 })); }}
                className="p-3.5 items-center justify-center border-b border-slate-100 active:bg-slate-50"
              >
                <LucideIcon name="Plus" size={16} color="#334155" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => { isProgrammaticMoveRef.current = true; setMapRegion(prev => ({ ...prev, latitudeDelta: prev.latitudeDelta * 2, longitudeDelta: prev.longitudeDelta * 2 })); }}
                className="p-3.5 items-center justify-center active:bg-slate-50"
              >
                <LucideIcon name="Minus" size={16} color="#334155" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Bottom Floating Drawer Sheet */}
          <View style={{ bottom: 16 + Math.max(insets.bottom, 20) }} className="absolute left-4 right-4 bg-white rounded-[28px] p-5 shadow-lg border border-slate-100/50 z-10">
            <View className="w-10 h-1 bg-slate-200 rounded-full self-center mb-3" />
            
            <View className="pb-3.5 border-b border-slate-50">
              <Text className="text-slate-400 font-extrabold text-[9px] uppercase tracking-wider">Selected Address</Text>
              {isReverseGeocoding ? (
                <View className="flex-row items-center mt-1">
                  <ActivityIndicator size="small" color="#2CA01C" className="mr-1.5" />
                  <Text className="text-slate-400 font-semibold text-[11px]">Geocoding location...</Text>
                </View>
              ) : (
                <Text className="text-slate-800 font-extrabold text-xs mt-1">
                  {mapAddress}
                </Text>
              )}
            </View>

            {/* Repositioning the pin already happens live by dragging the
                map (see onRegionChangeComplete) — a separate "Change Pin"
                button here used to do the exact same thing as Confirm
                Location instead of anything distinct, so it's gone. */}
            <View className="flex-row space-x-3 mt-1">
              <TouchableOpacity
                // locality/city/state/pincode are already filled in by
                // applyGeocodedAddress the moment a location is picked
                // (GPS or drag) — this just carries them into the form.
                onPress={() => setCurrentView('form')}
                disabled={isReverseGeocoding}
                className="bg-[#2CA01C] flex-1 rounded-full py-3.5 items-center justify-center flex-row shadow-md active:scale-95"
                style={isReverseGeocoding ? { opacity: 0.6 } : undefined}
              >
                <Text className="text-white font-bold text-xs uppercase tracking-wider mr-1.5">Confirm Location</Text>
                <View className="bg-white/20 p-1.5 rounded-full">
                  <LucideIcon name="ArrowRight" size={10} color="#ffffff" />
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* ------------------- SCREEN 4: SEARCH ADDRESS AUTOCOMPLETE ------------------- */}
      {currentView === 'search' && (
        <View className="flex-1">
          {/* Header */}
          <View className="bg-[#F7F9FC] px-6 py-4 flex-row items-center">
            <TouchableOpacity 
              className="bg-white border border-slate-100 p-2.5 rounded-full mr-4 active:scale-95 shadow-sm"
              onPress={() => setCurrentView('overview')}
            >
              <LucideIcon name="ArrowLeft" size={18} color="#0F172A" />
            </TouchableOpacity>
            <Text className="text-[#0F172A] font-extrabold text-[20px] tracking-tight">Search Address</Text>
          </View>

          {/* Search bar input */}
          <View className="px-5 mb-4">
            <View className="bg-white flex-row items-center px-4 py-3 rounded-[28px] border-2 border-[#083281]/30 shadow-lg shadow-slate-900/12">
              <LucideIcon name="Search" size={16} color="#94a3b8" className="mr-2.5" />
              <TextInput
                placeholder="Search area, landmark or pincode..."
                placeholderTextColor="#94a3b8"
                className="flex-1 text-slate-800 text-xs font-bold p-0"
                value={searchQuery}
                onChangeText={handleSearchTextChange}
                autoFocus
              />
              {searchQuery ? (
                <TouchableOpacity onPress={() => handleSearchTextChange('')} className="mr-1">
                  <LucideIcon name="X" size={14} color="#94a3b8" />
                </TouchableOpacity>
              ) : null}
              {/* Mic (voice search) button disabled — kept commented, not deleted.
              <TouchableOpacity onPress={() => setVoiceModalOpen(true)}>
                <LucideIcon name="Mic" size={16} color="#083281" />
              </TouchableOpacity>
              */}
            </View>
          </View>
          {/*
          <VoiceSearchModal
            visible={voiceModalOpen}
            onClose={() => setVoiceModalOpen(false)}
            onSpeechResult={(result) => handleSearchTextChange(result)}
            placeholderHint="Say area, city or pincode e.g. Madhapur"
            sampleSuggestions={['Madhapur', 'Banjara Hills', 'Gachibowli', 'Kondapur', 'Hitech City']}
          />
          */}

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>
            {searchResults.length > 0 ? (
              <View className="bg-white rounded-[24px] border border-slate-100 p-2 shadow-sm">
                {searchResults.map((item, idx) => (
                  <TouchableOpacity
                    key={idx}
                    onPress={() => selectSearchResult(item)}
                    className={`flex-row items-center p-3.5 ${idx !== searchResults.length - 1 ? 'border-b border-slate-50' : ''}`}
                  >
                    <View className="bg-[#eaf5e8] p-2 rounded-full mr-3">
                      <LucideIcon name="MapPin" size={14} color="#2CA01C" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-slate-800 font-extrabold text-xs">{item.split(',')[0]}</Text>
                      <Text className="text-slate-400 font-semibold text-[10px] mt-0.5">{item}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <View>
                {/* No search text yet and no real places/autocomplete provider
                    wired in — offer GPS detection instead of fabricated
                    suggestions. */}
                <TouchableOpacity
                  onPress={handleGPSLocate}
                  className="bg-white rounded-[24px] border border-slate-100 p-4 shadow-sm flex-row items-center active:scale-95"
                >
                  <View className="bg-[#eaf5e8] p-2.5 rounded-full mr-3.5">
                    <LucideIcon name="Navigation" size={16} color="#2CA01C" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-slate-800 font-extrabold text-xs">Use Current Location</Text>
                    <Text className="text-slate-400 font-semibold text-[10px] mt-0.5">Detect using GPS</Text>
                  </View>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({});

export default AddressScreen;
