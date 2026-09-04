import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, Platform, StyleSheet, Alert, Image, ActivityIndicator } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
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
import { loadAddressesFromStorage, saveOrUpdateAddress, deleteAddressFromStorage, setDefaultAddressInStorage, AddressItem as ManagedAddressItem } from '../utils/addressManager';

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
  pinCode?: string;
};

export const AddressScreen: React.FC<RootStackScreenProps<'Address'>> = ({ navigation, route }) => {
  const { width: screenWidth, spacing, layout, typography, isTablet } = useResponsive();
  const { location, setLocation, setUserCoordinates, userCoordinates } = useStore();
  const { t } = useTranslation();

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
  const [cityName, setCityName] = useState('Hyderabad');
  const [stateName, setStateName] = useState('Telangana');
  const [pinCode, setPinCode] = useState('');
  const [addressType, setAddressType] = useState<'home' | 'work' | 'friend' | 'other'>('home');
  const [customLabel, setCustomLabel] = useState('');
  const [showCustomLabelInput, setShowCustomLabelInput] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Saved Addresses State
  const [addresses, setAddresses] = useState<AddressItem[]>([]);

  // Map Region State
  const [mapRegion, setMapRegion] = useState({
    latitude: 17.4400,
    longitude: 78.3800,
    latitudeDelta: 0.005,
    longitudeDelta: 0.005,
  });
  const [mapAddress, setMapAddress] = useState(location || '');
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);

  // Search autocomplete state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<string[]>([]);
  const popularAreas = ['Madhapur', 'Hitech City', 'Gachibowli', 'Kondapur', 'Jubilee Hills', 'Banjara Hills'];

  useEffect(() => {
    if (userCoordinates) {
      setMapRegion(prev => ({
        ...prev,
        latitude: userCoordinates.latitude,
        longitude: userCoordinates.longitude,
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

  // GPS Locate Action
  const handleGPSLocate = async () => {
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Allow location permission to access GPS locator.');
        return;
      }
      setIsReverseGeocoding(true);
      setCurrentView('map');

      let loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const newRegion = {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        latitudeDelta: 0.003,
        longitudeDelta: 0.003,
      };
      setMapRegion(newRegion);

      let geocode = await Location.reverseGeocodeAsync({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude
      });

      if (geocode.length > 0) {
        const item = geocode[0];
        const formatted = `${item.name || ''} ${item.street || ''}, ${item.city || item.district || ''}, ${item.postalCode || ''}`.trim();
        setMapAddress(formatted);
        setLocality(item.city || item.district || '');
        setPinCode(item.postalCode || '');
      } else {
        setMapAddress(location || 'Current Location');
      }
    } catch (e) {
      console.log('GPS locator error: ', e);
      setMapAddress(location || 'Current Location');
    } finally {
      setIsReverseGeocoding(false);
    }
  };

  // Reverse Geocoding on Map Drag
  const handleRegionChangeComplete = async (newReg: any) => {
    setIsReverseGeocoding(true);
    setMapRegion(newReg);
    try {
      let geocode = await Location.reverseGeocodeAsync({
        latitude: newReg.latitude,
        longitude: newReg.longitude
      });
      if (geocode.length > 0) {
        const item = geocode[0];
        const formatted = `${item.name || ''} ${item.street || ''}, ${item.city || item.district || ''}, ${item.postalCode || ''}`.trim();
        setMapAddress(formatted);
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
    setPinCode(item.pinCode || '');
    setAddressType((item.type as any) || 'home');
    setCustomLabel(item.type === 'other' ? (item.title || '') : '');
    setShowCustomLabelInput(item.type === 'other');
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

  // Save Address Details Form
  const handleSaveAddress = async () => {
    const newErrors: Record<string, string> = {};
    if (!flatNo) newErrors.flatNo = 'House / Flat number is required';
    if (!locality) newErrors.locality = 'Locality is required';
    if (!pinCode) newErrors.pinCode = 'Pincode is required';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const fullFormattedLocation = `${locality.split(',')[0].trim()}, Hyderabad`;
    setLocation(fullFormattedLocation);
    setUserCoordinates({ latitude: mapRegion.latitude, longitude: mapRegion.longitude });

    const labelTitle = addressType === 'home' ? 'Home'
      : addressType === 'work' ? 'Office'
      : addressType === 'friend' ? 'Friend'
      : (customLabel.trim() || flatNo);

    const newAddr: ManagedAddressItem = {
      id: editingId || Date.now().toString(),
      title: labelTitle,
      subtitle: `${flatNo}, ${apartmentName ? apartmentName + ', ' : ''}${locality}, Hyderabad - ${pinCode}`,
      type: addressType as any,
      flatNo,
      apartmentName,
      streetName,
      locality,
      landmark,
      pinCode,
      lat: mapRegion.latitude,
      lng: mapRegion.longitude
    };

    const updatedAddresses = await saveOrUpdateAddress(newAddr, addresses as any);
    setAddresses(updatedAddresses as any);

    setEditingId(null);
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
  };

  // Autocomplete suggestions
  const handleSearchTextChange = (text: string) => {
    setSearchQuery(text);
    if (!text) {
      setSearchResults([]);
      return;
    }
    const results = [
      `${text}, Madhapur, Hyderabad`,
      `${text}, Hitech City, Hyderabad`,
      `${text}, Kondapur, Hyderabad`,
      `${text}, Gachibowli, Hyderabad`,
      `${text}, Jubilee Hills, Hyderabad`,
    ];
    setSearchResults(results);
  };

  const selectSearchResult = (item: string) => {
    setLocality(item.split(',')[0].trim());
    setMapAddress(item);
    setCurrentView('map');
  };

  const selectSavedAddress = async (item: AddressItem) => {
    setLocation(item.subtitle.split(',')[0].trim());
    await AsyncStorage.setItem('selected_full_address', item.subtitle);
    navigation.navigate('Main', { screen: 'HomeTab' });
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F7F9FC]" edges={['top', 'left', 'right']}>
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

            {/* Saved Addresses Section */}
            <View className="flex-row items-center justify-between mb-3 px-1">
              <Text className="text-slate-800 text-[15px] font-extrabold tracking-tight">Saved Addresses</Text>
              <TouchableOpacity onPress={() => navigation.navigate('Main', { screen: 'HomeTab' })}>
                <Text className="text-[#2CA01C] text-xs font-bold">View All</Text>
              </TouchableOpacity>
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
                  onPress={() => setCurrentView('form')}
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
                        <Text className="text-slate-400 font-semibold text-xxs mt-1" numberOfLines={1}>
                          {item.subtitle}
                        </Text>
                      </View>
                    </View>

                    <View className="flex-row items-center gap-1.5">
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
                { title: 'Add New Address', subtitle: 'Enter manually', icon: 'Plus', color: '#F59E0B', bg: '#FFFBEB', action: () => setCurrentView('form') }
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

            {/* Recent Addresses */}
            <View className="flex-row items-center justify-between mb-3 px-1">
              <Text className="text-slate-800 text-[15px] font-extrabold tracking-tight">Recent Addresses</Text>
              <TouchableOpacity>
                <Text className="text-[#2CA01C] text-xs font-bold">See All</Text>
              </TouchableOpacity>
            </View>

            <View className="mb-4">
              {addresses.map((item) => (
                <TouchableOpacity
                  key={'recent-' + item.id}
                  onPress={() => selectSavedAddress(item)}
                  className="bg-white border border-slate-100/50 p-4 rounded-[20px] flex-row items-center justify-between shadow-sm mb-2.5 active:opacity-90"
                >
                  <View className="flex-row items-center flex-1 mr-4">
                    <View className="bg-slate-50 w-9 h-9 rounded-xl items-center justify-center mr-3 border border-slate-100">
                      <LucideIcon name="Clock" size={14} color="#64748B" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-slate-800 font-extrabold text-xs">{item.title}</Text>
                      <Text className="text-slate-400 font-semibold text-[10px] mt-0.5" numberOfLines={1}>{item.subtitle}</Text>
                    </View>
                  </View>
                  <LucideIcon name="ChevronRight" size={12} color="#94a3b8" />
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
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 5, paddingBottom: 40 }}
            enableOnAndroid
            keyboardShouldPersistTaps="handled"
            extraScrollHeight={20}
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
                    onChangeText={setApartmentName}
                  />
                </View>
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
                    onChangeText={setStreetName}
                  />
                </View>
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

              {/* Landmark (Optional) */}
              <View style={isTablet ? { width: '48%', marginBottom: spacing.md } : { marginBottom: 8 }}>
                <Text className="text-slate-500 font-extrabold text-[11px] uppercase tracking-wider mb-1.5 ml-1">Landmark (Optional)</Text>
                <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm">
                  <View className="mr-3">
                    <LucideIcon name="Sparkles" size={16} color="#94a3b8" />
                  </View>
                  <TextInput
                    placeholder="e.g. Opp. Metro Station"
                    placeholderTextColor="#94a3b8"
                    className="text-slate-800 font-extrabold text-xs p-0 flex-1"
                    value={landmark}
                    onChangeText={setLandmark}
                  />
                </View>
              </View>

              {/* City */}
              <View style={isTablet ? { width: '48%', marginBottom: spacing.md } : { marginBottom: 8 }}>
                <Text className="text-slate-500 font-extrabold text-[11px] uppercase tracking-wider mb-1.5 ml-1">City</Text>
                <View className="flex-row items-center bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm">
                  <View className="mr-3">
                    <LucideIcon name="Building" size={16} color="#94a3b8" />
                  </View>
                  <TextInput
                    placeholder="e.g. Hyderabad"
                    placeholderTextColor="#94a3b8"
                    className="text-slate-800 font-extrabold text-xs p-0 flex-1"
                    value={cityName}
                    onChangeText={setCityName}
                  />
                </View>
              </View>

              {/* State & Pincode side-by-side */}
              <View style={isTablet ? { width: '48%', marginBottom: spacing.md } : { marginBottom: 8 }} className="flex-row space-x-3">
                <View className="flex-1 mr-2">
                  <Text className="text-slate-500 font-extrabold text-[11px] uppercase tracking-wider mb-1.5 ml-1">State</Text>
                  <View className="bg-white border border-slate-200/80 rounded-2xl px-4 py-3.5 shadow-sm flex-row items-center justify-between">
                    <Text className="text-slate-800 font-extrabold text-xs">{stateName}</Text>
                    <LucideIcon name="ChevronDown" size={14} color="#64748B" />
                  </View>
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
          <View className="absolute top-4 left-4 right-4 z-10 space-y-2.5">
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
              <Text className="text-white font-extrabold text-[8px] uppercase tracking-wider">Madhapur</Text>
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
                onPress={() => setMapRegion(prev => ({ ...prev, latitudeDelta: prev.latitudeDelta / 2, longitudeDelta: prev.longitudeDelta / 2 }))}
                className="p-3.5 items-center justify-center border-b border-slate-100 active:bg-slate-50"
              >
                <LucideIcon name="Plus" size={16} color="#334155" />
              </TouchableOpacity>
              <TouchableOpacity 
                onPress={() => setMapRegion(prev => ({ ...prev, latitudeDelta: prev.latitudeDelta * 2, longitudeDelta: prev.longitudeDelta * 2 }))}
                className="p-3.5 items-center justify-center active:bg-slate-50"
              >
                <LucideIcon name="Minus" size={16} color="#334155" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Bottom Floating Drawer Sheet */}
          <View className="absolute bottom-4 left-4 right-4 bg-white rounded-[28px] p-5 shadow-lg border border-slate-100/50 z-10">
            <View className="w-10 h-1 bg-slate-200 rounded-full self-center mb-3" />
            
            <View className="flex-row items-center justify-between pb-3.5 border-b border-slate-50">
              <View className="flex-1 pr-3">
                <Text className="text-slate-400 font-extrabold text-[9px] uppercase tracking-wider">Selected Address</Text>
                {isReverseGeocoding ? (
                  <View className="flex-row items-center mt-1">
                    <ActivityIndicator size="small" color="#2CA01C" className="mr-1.5" />
                    <Text className="text-slate-400 font-semibold text-[11px]">Geocoding location...</Text>
                  </View>
                ) : (
                  <Text className="text-slate-800 font-extrabold text-xs mt-1" numberOfLines={2}>
                    {mapAddress}
                  </Text>
                )}

                <View className="flex-row items-center mt-2.5">
                  <View className="bg-[#eaf5e8] px-2.5 py-0.5 rounded-full mr-2 border border-[#2CA01C]/30">
                    <Text className="text-[#047857] text-[8.5px] font-bold uppercase">In Service Area</Text>
                  </View>
                </View>
              </View>

              {/* Mock Street Thumbnail */}
              <Image
                source={{ uri: 'https://images.unsplash.com/photo-1524813686514-a57563d77d61?q=80&w=100&auto=format&fit=crop' }}
                className="w-14 h-14 rounded-2xl shadow-inner border border-slate-100"
                resizeMode="cover"
              />
            </View>

            <View className="flex-row justify-between items-center py-3.5">
              <View className="flex-row items-center">
                <LucideIcon name="MapPin" size={13} color="#2CA01C" className="mr-1.5" />
                <Text className="text-slate-500 font-bold text-xxs">1.2 km away</Text>
              </View>
              <View className="flex-row items-center">
                <LucideIcon name="Clock" size={13} color="#64748B" className="mr-1.5" />
                <Text className="text-slate-500 font-bold text-xxs">20 - 25 mins</Text>
              </View>
            </View>

            <View className="flex-row space-x-3 mt-1">
              <TouchableOpacity
                onPress={() => {
                  setLocality(mapAddress.split(',')[1]?.trim() || mapAddress.split(',')[0]?.trim() || 'Madhapur');
                  setCurrentView('form');
                }}
                className="border border-slate-200 bg-slate-50/50 rounded-full px-4 py-3 flex-row items-center justify-center mr-2 active:scale-95"
              >
                <LucideIcon name="MapPin" size={13} color="#64748B" className="mr-1.5" />
                <Text className="text-slate-700 font-extrabold text-[11px] uppercase tracking-wide">Change Pin</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setLocality(mapAddress.split(',')[1]?.trim() || mapAddress.split(',')[0]?.trim() || 'Madhapur');
                  setCurrentView('form');
                }}
                className="bg-[#2CA01C] flex-1 rounded-full py-3.5 items-center justify-center flex-row shadow-md active:scale-95"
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
                {/* Recent Searches */}
                <View className="flex-row items-center justify-between mb-3 px-1">
                  <Text className="text-slate-800 text-[13px] font-extrabold tracking-tight">Recent Searches</Text>
                  <TouchableOpacity>
                    <Text className="text-[#2CA01C] text-xs font-bold">Clear All</Text>
                  </TouchableOpacity>
                </View>
                <View className="bg-white rounded-[24px] border border-slate-100 p-2 shadow-sm mb-6">
                  {['Madhapur, Hyderabad', 'Hitech City, Hyderabad', 'Jubilee Hills, Hyderabad'].map((item, idx) => (
                    <TouchableOpacity
                      key={idx}
                      onPress={() => selectSearchResult(item)}
                      className={`flex-row items-center p-3.5 ${idx !== 2 ? 'border-b border-slate-50' : ''}`}
                    >
                      <LucideIcon name="Clock" size={14} color="#94a3b8" className="mr-3" />
                      <Text className="text-slate-700 font-extrabold text-xs">{item}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Popular Locations */}
                <View className="flex-row items-center justify-between mb-3 px-1">
                  <Text className="text-slate-800 text-[13px] font-extrabold tracking-tight">Popular Locations</Text>
                  <TouchableOpacity>
                    <Text className="text-[#2CA01C] text-xs font-bold">View All</Text>
                  </TouchableOpacity>
                </View>
                <View className="flex-row flex-wrap gap-2.5 mb-6">
                  {[
                    { name: 'Madhapur', color: '#2CA01C', bg: '#ECFDF5' },
                    { name: 'Hitech City', color: '#8B5CF6', bg: '#F5F3FF' },
                    { name: 'Gachibowli', color: '#F59E0B', bg: '#FFFBEB' }
                  ].map((area, idx) => (
                    <TouchableOpacity
                      key={idx}
                      onPress={() => selectSearchResult(`${area.name}, Hyderabad`)}
                      className="bg-white border border-slate-100 px-4 py-2.5 rounded-[16px] shadow-sm flex-row items-center active:scale-95"
                    >
                      <View style={{ backgroundColor: area.bg }} className="w-5 h-5 rounded-full items-center justify-center mr-2">
                        <LucideIcon name="MapPin" size={10} color={area.color} />
                      </View>
                      <Text className="text-slate-700 font-extrabold text-xs">{area.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Nearby Places */}
                <Text className="text-slate-800 text-[13px] font-extrabold tracking-tight mb-3 px-1">Nearby Places</Text>
                <View className="bg-white rounded-[24px] border border-slate-100 p-2 shadow-sm">
                  {[
                    { name: 'Raheja Mindspace', address: 'Madhapur, Hyderabad', distance: '1.1 km' },
                    { name: 'Inorbit Mall', address: 'Madhapur, Hyderabad', distance: '1.3 km' },
                    { name: 'Durgam Cheruvu Lake', address: 'Madhapur, Hyderabad', distance: '1.5 km' },
                  ].map((place, idx) => (
                    <TouchableOpacity
                      key={idx}
                      onPress={() => selectSearchResult(`${place.name}, ${place.address}`)}
                      className={`flex-row items-center p-3.5 justify-between ${idx !== 2 ? 'border-b border-slate-50' : ''}`}
                    >
                      <View className="flex-row items-center flex-1 mr-4">
                        <View className="bg-[#eaf5e8] p-2 rounded-full mr-3.5">
                          <LucideIcon name="MapPin" size={13} color="#2CA01C" />
                        </View>
                        <View className="flex-1">
                          <Text className="text-slate-800 font-extrabold text-xs">{place.name}</Text>
                          <Text className="text-slate-400 font-semibold text-[10px] mt-0.5">{place.address}</Text>
                        </View>
                      </View>
                      <Text className="text-slate-400 font-bold text-xxs">{place.distance}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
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
