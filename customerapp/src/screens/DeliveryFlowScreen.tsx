import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  Platform,
  Modal,
  Animated,
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking
} from 'react-native';
// expo-image instead of RN's plain Image — real disk/memory caching and
// lazy/progressive loading, which matters here since the vehicle picker
// renders one card per vehicle in a list.
import { Image } from 'expo-image';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { RootStackScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { VoiceSearchButton } from '../components/VoiceSearchButton';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../constants/translations';
import { LinearGradient } from 'expo-linear-gradient';
import { useResponsive } from '../lib/useResponsive';
import MapView, { Marker, Polyline, PROVIDER_DEFAULT } from 'react-native-maps';
import { useRoadRoute } from '../lib/roadRoute';

// Where a map opens when no real position is known yet (no pickup, no drop,
// no GPS): the whole country, rather than a particular place that would be a
// guess. The customer moves the map to the right spot from there.
const WHOLE_COUNTRY = { latitude: 22.5, longitude: 79 };
const WHOLE_COUNTRY_SPAN = 28;
import { loadAddressesFromStorage, AddressItem, formatGeocodedAddress } from '../utils/addressManager';
import { resolveFeeAmount } from '../lib/subServiceCatalog';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { getDeviceLocation } from '../lib/deviceLocation';
import { MapCustomerMarker } from '../components/MapCustomerMarker';
import { MapWorkerMarker } from '../components/MapWorkerMarker';
import apiClient from '../api/client';
import { BackButton } from '../components/BackButton';
import { ProhibitedItemsSlider } from '../components/ProhibitedItemsSlider';
import { useWalletOffers } from '../lib/useWalletOffers';
import { pickWalletOffer, walletDiscountFor, walletOfferLabel } from '../lib/walletOffers';
import { resolveAdvanceAmount } from '../lib/advancePayment';
import { newCheckoutId } from '../lib/coupons';
import { paymentChargeFor, paymentChargeBadge, paymentChargeLabel } from '../lib/paymentCharges';
import { GOOGLE_PLACES_API_KEY, GOOGLE_PLACES_HEADERS } from '../lib/googlePlaces';

function calculateDistanceKm(
  lat1?: number, lon1?: number,
  lat2?: number, lon2?: number
): number {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return 5;
  const R = 6371; // Earth radius in KM
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  return Math.max(1, Math.round(distance * 10) / 10);
}

type DeliveryType = 'within-city' | 'out-of-station' | null;
type VehicleType = 'bike' | 'auto' | 'tata-ace' | 'bolero-pickup' | 'eicher-14ft' | 'container-20ft' | null;

const VEHICLES = [
  {
    id: 'bike' as const,
    name: '2 Wheeler',
    subtitle: 'Documents, food, medicine & small parcels',
    capacity: 'Up to 20 kg',
    dimensions: '40 x 40 x 40 cm',
    basePrice: 99,
    time: '15–20 mins',
    icon: 'Bike',
    image: require('../../assets/n2pics/bike.png')
  },
  {
    id: 'auto' as const,
    name: '3 Wheeler',
    subtitle: 'Ideal for appliances, cartons and medium goods',
    capacity: 'Up to 500 kg',
    dimensions: '5.5 x 4.5 x 4 ft',
    basePrice: 249,
    time: '20–30 mins',
    icon: 'Car',
    image: require('../../assets/n2pics/autocargo.png')
  },
  {
    id: 'tata-ace' as const,
    name: 'Mini Truck',
    subtitle: 'Perfect for furniture, shifting and commercial load',
    capacity: 'Up to 1 Ton',
    dimensions: '7.2 x 4.8 x 4.8 ft',
    basePrice: 499,
    time: '30–45 mins',
    icon: 'Truck',
    image: require('../../assets/n2pics/8ft.png')
  },
  {
    id: 'bolero-pickup' as const,
    name: 'Truck',
    subtitle: 'Best for complete shifting and heavy transport',
    capacity: 'Up to 3 Ton',
    dimensions: '10 x 5.2 x 5.2 ft',
    basePrice: 999,
    time: '45–60 mins',
    icon: 'Truck',
    image: require('../../assets/n2pics/10open.png')
  },
  {
    id: 'eicher-14ft' as const,
    name: '14ft Truck (Pro)',
    subtitle: 'Heavy factory goods & bulk cargo shifting',
    capacity: 'Up to 4.5 Ton',
    dimensions: '14 x 6 x 6.5 ft',
    basePrice: 1450,
    time: '50–70 mins',
    icon: 'Truck',
    image: require('../../assets/n2pics/14ftopen.png')
  },
  {
    id: 'container-20ft' as const,
    name: '20ft Container (Max)',
    subtitle: 'Industrial transport & heavy machinery logistics',
    capacity: 'Up to 7 Ton',
    dimensions: '20 x 7 x 7.5 ft',
    basePrice: 2450,
    time: '60–90 mins',
    icon: 'Truck',
    image: require('../../assets/n2pics/14ftclosed.png')
  }
];

// The most each vehicle can carry, in kg, smallest vehicle first (the same
// order as VEHICLES). Used to check the weight entered and to suggest the
// right vehicle when it is too much for the one chosen.
const VEHICLE_MAX_KG: Record<string, number> = {
  bike: 20,
  auto: 500,
  'tata-ace': 1000,
  'bolero-pickup': 3000,
  'eicher-14ft': 4500,
  'container-20ft': 7000,
};

// The white cards on the delivery review step.
const reviewCard = {
  backgroundColor: '#ffffff',
  borderRadius: 20,
  borderWidth: 1,
  borderColor: '#E2E8F0',
  padding: 16,
  marginBottom: 14,
} as const;
const reviewCardTitle = { color: '#0f172a', fontSize: 14.5, fontWeight: '700' } as const;

const GOODS_TYPES = [
  { name: 'Building Materials', icon: 'Grid' },
  { name: 'Documents & Books', icon: 'BookOpen' },
  { name: 'Clothes & Apparels', icon: 'Shirt' },
  { name: 'Electronics & Appliances', icon: 'Tv' },
  { name: 'Food & Groceries', icon: 'Utensils' },
  { name: 'House Shifting Items', icon: 'Home' },
  { name: 'Furniture & Woodwork', icon: 'Layers' },
  { name: 'Others', icon: 'Package' }
];

const BANNERS = [
  {
    title: "Fast, Safe & Reliable Logistics",
    subtitle: "Verified transport partners for every delivery.",
    gradient: ['#2CA01C', '#059669'] as const,
    badge: "EXPRESS"
  },
  {
    title: "Safe Packers & Movers",
    subtitle: "Hassle-free household & office shifting services.",
    gradient: ['#059669', '#047857'] as const,
    badge: "PREMIUM"
  },
  {
    title: "Secure Shipping Insurance",
    subtitle: "Every parcel is covered by logistics protection.",
    gradient: ['#0D9488', '#0F766E'] as const,
    badge: "INSURED"
  }
] as const;

export const DeliveryFlowScreen: React.FC<RootStackScreenProps<'DeliveryFlow'>> = ({ navigation }) => {
  const { layout, isTablet } = useResponsive();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { cart, user, location: storeLocation, userCoordinates, addBooking, walletBalance, subcategories, paymentCharges, codEnabled } = useStore(
    useShallow((state) => ({
      cart: state.cart,
      user: state.user,
      location: state.location,
      userCoordinates: state.userCoordinates,
      addBooking: state.addBooking,
      walletBalance: state.walletBalance,
      subcategories: state.subcategories,
      paymentCharges: state.paymentCharges,
      codEnabled: state.codEnabled,
    }))
  );

  // 6 Steps: 1. Vehicle, 2. Address, 3. Date & Time, 4. Details, 5. Review, 6. Payment
  const [step, setStep] = useState<number>(1);
  const [deliveryType, setDeliveryType] = useState<DeliveryType>(null);
  const [pickupAddress, setPickupAddress] = useState<string>('');
  const [dropAddress, setDropAddress] = useState<string>('');
  const [savedAddressesList, setSavedAddressesList] = useState<AddressItem[]>([]);

  // Receiver
  const [receiverName, setReceiverName] = useState<string>('');
  const [receiverMobile, setReceiverMobile] = useState<string>('');

  // Cargo
  const [packages, setPackages] = useState<number>(1);
  // Empty until the customer types it: the weight decides the vehicle.
  const [weight, setWeight] = useState<number>(0);
  // The customer's tick that nothing prohibited is being sent.
  const [declaredNoProhibited, setDeclaredNoProhibited] = useState<boolean>(false);
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleType>(null);
  const [goodsType, setGoodsType] = useState<string | null>(null);
  const [customMaterialName, setCustomMaterialName] = useState<string>('');
  const [goodsValue, setGoodsValue] = useState<string>('');

  // Shifting / Helpers
  const [isPackersAndMovers, setIsPackersAndMovers] = useState<boolean>(false);
  const [numWorkers, setNumWorkers] = useState<number>(2);
  const [] = useState<boolean>(false);

  // New simulated states for Redesign Steps
  // Format dates dynamically
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const getDynamicDateInfo = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return `${d.getDate()} ${months[d.getMonth()]}`;
  };

  const getDynamicOtherDayLabel = () => {
    const d = new Date();
    d.setDate(d.getDate() + 2); // Day after tomorrow (offset 2)
    return `${daysOfWeek[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]}`;
  };

  const [deliveryDate, setDeliveryDate] = useState<string>(`Today (${getDynamicDateInfo(0)})`);
  const [deliveryTimeSlot, setDeliveryTimeSlot] = useState<string>('Immediate (10-15 mins)');
  const [paymentMethod, setPaymentMethod] = useState<string>('wallet');
  const walletOffers = useWalletOffers();
  const [isProcessingPayment, setIsProcessingPayment] = useState<boolean>(false);
  const [paymentStep, setPaymentStep] = useState<'init' | 'processing' | 'success' | ''>('');

  // Dropdown states
  const [showGoodsDropdown, setShowGoodsDropdown] = useState<boolean>(false);

  // Same details checkbox state
  const [useSameDetails, setUseSameDetails] = useState<boolean>(false);

  const handleSameDetailsToggle = () => {
    const newVal = !useSameDetails;
    setUseSameDetails(newVal);
    if (newVal && user) {
      setReceiverName(user.name || '');
      setReceiverMobile(user.phone || '');
    } else {
      setReceiverName('');
      setReceiverMobile('');
    }
  };

  // Map coordinates states
  const [pickupCoords, setPickupCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [dropoffCoords, setDropoffCoords] = useState<{ latitude: number; longitude: number } | null>(null);

  // Auto-fetch Live GPS Location & Prefill Address on mount
  useEffect(() => {
    let isMounted = true;

    const initializePickupLocation = async () => {
      try {
        setIsLocating(true);
        // 1. Check if location permission is granted & fetch live GPS
        // location — checks only, never prompts. This used to call
        // requestForegroundPermissionsAsync() here, which pops the native
        // OS permission dialog unprompted on mount, before the user has
        // done anything. Deny that and the real "Use Current Location"
        // button below breaks permanently, since the OS won't show its
        // dialog again — it just returns "denied" immediately from then on.
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status === 'granted') {
          // A recent cached fix from the OS returns near-instantly; only
          // fall back to a brand new GPS fix (can take several seconds)
          // when there's no cache at all.
          let loc = await getDeviceLocation();
          if (isMounted && loc?.coords) {
            const currentCoords = {
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
            };
            setPickupCoords(currentCoords);

            // Reverse geocode to get current live street address
            const geocode = await Location.reverseGeocodeAsync(currentCoords);
            if (isMounted && geocode && geocode.length > 0) {
              const item = geocode[0];
              const fullAddr = formatGeocodedAddress(item);

              if (fullAddr && fullAddr.trim().length > 0) {
                setPickupAddress(fullAddr);
                setIsLocating(false);
                return;
              }
            }
          }
        }
      } catch (e) {
        console.log('Error fetching live GPS location on mount:', e);
      }

      // 2. Fallback to saved addresses or store location if GPS is unavailable/denied
      try {
        const list = await loadAddressesFromStorage();
        if (isMounted) setSavedAddressesList(list);
        if (list.length > 0) {
          const defaultAddr = list.find(a => a.isDefault) || list[0];
          if (defaultAddr && defaultAddr.subtitle && isMounted) {
            setPickupAddress(defaultAddr.subtitle);
            if (userCoordinates) setPickupCoords(userCoordinates);
            setIsLocating(false);
            return;
          }
        }
      } catch (err) {
        console.log('Error loading saved addresses fallback:', err);
      }

      if (storeLocation && storeLocation.trim().length > 0 && isMounted) {
        setPickupAddress(storeLocation);
        if (userCoordinates) setPickupCoords(userCoordinates);
      }
      if (isMounted) setIsLocating(false);
    };

    initializePickupLocation();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (pickupAddress && pickupAddress.trim().length > 0) {
      if (!pickupCoords && userCoordinates) {
        setPickupCoords(userCoordinates);
      }
    } else {
      setPickupCoords(null);
    }
  }, [pickupAddress]);

  const [isLocating, setIsLocating] = useState<boolean>(false);

  const handleUseCurrentLocation = async () => {
    try {
      setIsLocating(true);
      let { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        // Fallback to default saved address
        const saved = await AsyncStorage.getItem('saved_addresses');
        if (saved) {
          const list = JSON.parse(saved);
          const defaultAddr = list.find((a: any) => a.isDefault) || list[0];
          if (defaultAddr) {
            setPickupAddress(defaultAddr.subtitle);
            if (userCoordinates) {
              setPickupCoords(userCoordinates);
            }
            setIsLocating(false);
            return;
          }
        }
        if (storeLocation) {
          setPickupAddress(storeLocation);
          if (userCoordinates) {
            setPickupCoords(userCoordinates);
          }
        } else if (!canAskAgain) {
          // Once denied, the OS never shows its permission dialog again —
          // requesting it just returns "denied" immediately. Send the user
          // to Settings instead of repeating an error this button could
          // otherwise never recover from.
          Alert.alert(
            'Location Access Needed',
            'Location access is turned off for this app. Please enable it in your phone\'s Settings to use this feature.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
            ]
          );
        } else {
          Alert.alert('Permission Denied', 'Please grant location permission to fetch GPS location.');
        }
        setIsLocating(false);
        return;
      }

      // A recent cached fix from the OS returns near-instantly; only fall
      // back to a brand new GPS fix (can take several seconds) when there's
      // no cache at all.
      let loc = await getDeviceLocation();
      const coords = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
      setPickupCoords(coords);

      let geocode = await Location.reverseGeocodeAsync(coords);
      if (geocode.length > 0) {
        const item = geocode[0];
        const formatted = formatGeocodedAddress(item);
        // pickupCoords is already the real GPS position regardless of
        // whether reverse geocoding produced readable text — label it
        // generically rather than a fabricated, unrelated city name.
        setPickupAddress(formatted || storeLocation || 'Current Location');
      } else {
        setPickupAddress(storeLocation || 'Current Location');
      }
    } catch (e) {
      console.log('Error getting current location:', e);
      if (storeLocation) {
        setPickupAddress(storeLocation);
      }
    } finally {
      setIsLocating(false);
    }
  };

  // Interface for location search suggestions
  interface LocationSuggestion {
    id: string;
    placeId?: string;
    title: string;
    subtitle: string;
    latitude: number;
    longitude: number;
    type: 'saved' | 'popular' | 'search';
    isGooglePlace?: boolean;
  }

  // State for Dropoff Address Instant Search
  const [dropSuggestions, setDropSuggestions] = useState<LocationSuggestion[]>([]);
  const [isSearchingDrop, setIsSearchingDrop] = useState<boolean>(false);
  const [showDropDropdown, setShowDropDropdown] = useState<boolean>(false);
  const dropSearchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Guards against an older in-flight fetch (a debounce timeout already fired
  // before the user kept typing) resolving after a newer one and merging in
  // stale/duplicate results — only the response matching the latest query is applied.
  const latestDropQueryRef = useRef<string>('');

  // State for Pickup Address Instant Search
  const [pickupSuggestions, setPickupSuggestions] = useState<LocationSuggestion[]>([]);
  const [isSearchingPickup, setIsSearchingPickup] = useState<boolean>(false);
  const [showPickupDropdown, setShowPickupDropdown] = useState<boolean>(false);
  const pickupSearchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestPickupQueryRef = useRef<string>('');

  // Interactive Map Pin Picker state
  const [isMapPickerOpen, setIsMapPickerOpen] = useState<boolean>(false);
  const [mapPickerTarget, setMapPickerTarget] = useState<'dropoff' | 'pickup'>('dropoff');
  const [pickerRegion, setPickerRegion] = useState<{ latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number }>({
    latitude: userCoordinates?.latitude ?? WHOLE_COUNTRY.latitude,
    longitude: userCoordinates?.longitude ?? WHOLE_COUNTRY.longitude,
    latitudeDelta: userCoordinates ? 0.008 : WHOLE_COUNTRY_SPAN,
    longitudeDelta: userCoordinates ? 0.008 : WHOLE_COUNTRY_SPAN,
  });
  const [pickerAddressText, setPickerAddressText] = useState<string>('');
  const [isGeocodingPin, setIsGeocodingPin] = useState<boolean>(false);
  const pinGeocodeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Session Token ref for Google Places billing optimization
  const googleSessionTokenRef = useRef<string>(Math.random().toString(36).substring(2, 15));

  const refreshGoogleSessionToken = () => {
    googleSessionTokenRef.current = Math.random().toString(36).substring(2, 15);
  };

  // Preview Map Ref & Auto-Fit
  const previewMapRef = useRef<MapView | null>(null);

  // The map only exists on the address step, and it is only safe to move its
  // camera once the native map has reported itself ready. The camera fit used
  // to fire 300ms after any coordinate change whether or not the map had
  // finished loading, and its timer was never cancelled, so it could run
  // against a map that was still initialising or already gone.
  const [previewMapReady, setPreviewMapReady] = useState(false);

  useEffect(() => {
    if (!previewMapReady) return;
    const points = [pickupCoords, dropoffCoords].filter(Boolean) as { latitude: number; longitude: number }[];
    if (points.length === 0) return;
    const timer = setTimeout(() => {
      try {
        previewMapRef.current?.fitToCoordinates(points, {
          edgePadding: { top: 65, right: 65, bottom: 65, left: 65 },
          animated: true,
        });
      } catch (e) {
        console.warn('Preview map fitToCoordinates failed:', e);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [pickupCoords, dropoffCoords, previewMapReady]);

  // Distance Pricing Settings (Fetched from Admin DB)
  const [pricingSettings, setPricingSettings] = useState({
    baseKm: 2,
    bikeBase: 40,
    bikePerKm: 12,
    autoBase: 90,
    autoPerKm: 22,
    trolleyBase: 250,
    trolleyPerKm: 40,
    truckBase: 500,
    truckPerKm: 70,
    outStationSurcharge: 300,
  });

  useEffect(() => {
    apiClient.get('/settings').then(res => {
      if (Array.isArray(res.data)) {
        const mapped: Record<string, string> = {};
        res.data.forEach((s: any) => mapped[s.key] = s.value);
        setPricingSettings(prev => ({
          ...prev,
          baseKm: mapped.DELIVERY_BASE_KM ? Number(mapped.DELIVERY_BASE_KM) : prev.baseKm,
          bikeBase: mapped.DELIVERY_BIKE_BASE_PRICE ? Number(mapped.DELIVERY_BIKE_BASE_PRICE) : prev.bikeBase,
          bikePerKm: mapped.DELIVERY_BIKE_PER_KM ? Number(mapped.DELIVERY_BIKE_PER_KM) : prev.bikePerKm,
          autoBase: mapped.DELIVERY_AUTO_BASE_PRICE ? Number(mapped.DELIVERY_AUTO_BASE_PRICE) : prev.autoBase,
          autoPerKm: mapped.DELIVERY_AUTO_PER_KM ? Number(mapped.DELIVERY_AUTO_PER_KM) : prev.autoPerKm,
          trolleyBase: mapped.DELIVERY_TROLLEY_BASE_PRICE ? Number(mapped.DELIVERY_TROLLEY_BASE_PRICE) : prev.trolleyBase,
          trolleyPerKm: mapped.DELIVERY_TROLLEY_PER_KM ? Number(mapped.DELIVERY_TROLLEY_PER_KM) : prev.trolleyPerKm,
          truckBase: mapped.DELIVERY_TRUCK_BASE_PRICE ? Number(mapped.DELIVERY_TRUCK_BASE_PRICE) : prev.truckBase,
          truckPerKm: mapped.DELIVERY_TRUCK_PER_KM ? Number(mapped.DELIVERY_TRUCK_PER_KM) : prev.truckPerKm,
          outStationSurcharge: mapped.DELIVERY_OUT_STATION_SURCHARGE ? Number(mapped.DELIVERY_OUT_STATION_SURCHARGE) : prev.outStationSurcharge,
        }));
      }
    }).catch(err => {
    });
  }, []);

  // Trip distance. The real one is the driving distance by road. It is asked
  // from our own server (GET /maps/road-distance), which gets it from
  // Google's Routes API with the server's key (GOOGLE_ROUTES_API_KEY); the
  // Maps key inside the app is only for drawing maps and is not used here.
  // Until the answer arrives, or when there is none (no network, an older
  // server, the key not set up), the direct distance between the two points
  // is used instead, which is always shorter than the road.
  const [roadDistanceKm, setRoadDistanceKm] = useState<number | null>(null);
  const pickupLat = pickupCoords?.latitude;
  const pickupLng = pickupCoords?.longitude;
  const dropLat = dropoffCoords?.latitude;
  const dropLng = dropoffCoords?.longitude;

  useEffect(() => {
    setRoadDistanceKm(null);
    if (pickupLat == null || pickupLng == null || dropLat == null || dropLng == null) return;
    let cancelled = false;
    apiClient
      .get('/maps/road-distance', { params: { fromLat: pickupLat, fromLng: pickupLng, toLat: dropLat, toLng: dropLng } })
      .then((res) => {
        const km = Number(res.data?.distanceKm);
        if (cancelled) return;
        if (km > 0) setRoadDistanceKm(km);
        else console.warn(`No road distance from the server (${res.data?.reason || 'unknown'}); using the direct distance.`);
      })
      .catch((err) => console.warn('Road distance lookup failed, using the direct distance:', err?.message || err));
    return () => {
      cancelled = true;
    };
  }, [pickupLat, pickupLng, dropLat, dropLng]);

  // The same trip as a line along the roads, for the map. Null when there
  // is none; no straight line is drawn in its place.
  const tripRoute = useRoadRoute(pickupCoords, dropoffCoords);

  const straightLineDistanceKm = calculateDistanceKm(pickupLat, pickupLng, dropLat, dropLng);
  const calculatedDistance = roadDistanceKm ?? straightLineDistanceKm;

  // Admin's base fare and per-km rate for a vehicle (Settings > delivery
  // rates). The per-km rate is what the customer is shown while choosing;
  // the fare itself is only worked out once the real trip distance is known.
  const getVehicleRates = (vehicleId: VehicleType) => {
    if (vehicleId === 'auto') {
      return { basePrice: pricingSettings.autoBase, perKmRate: pricingSettings.autoPerKm };
    }
    if (vehicleId === 'tata-ace') {
      return { basePrice: pricingSettings.trolleyBase, perKmRate: pricingSettings.trolleyPerKm };
    }
    if (vehicleId === 'bolero-pickup' || vehicleId === 'eicher-14ft' || vehicleId === 'container-20ft') {
      return { basePrice: pricingSettings.truckBase, perKmRate: pricingSettings.truckPerKm };
    }
    return { basePrice: pricingSettings.bikeBase, perKmRate: pricingSettings.bikePerKm };
  };

  const getVehiclePrice = (vehicleId: VehicleType, distanceKm: number = calculatedDistance) => {
    if (!vehicleId) return 0;

    const { basePrice, perKmRate } = getVehicleRates(vehicleId);

    const extraKm = Math.max(0, distanceKm - pricingSettings.baseKm);
    const distanceCharge = Number((extraKm * perKmRate).toFixed(2));
    const rangeSurcharge = deliveryType === 'out-of-station' ? pricingSettings.outStationSurcharge : 0;
    const workerSurcharge = isPackersAndMovers ? numWorkers * 500 : 0;

    return Number((basePrice + distanceCharge + rangeSurcharge + workerSurcharge).toFixed(2));
  };

  // Open Map Pin Picker Modal
  const openMapPicker = (target: 'dropoff' | 'pickup') => {
    setMapPickerTarget(target);
    const knownCoords = target === 'dropoff'
      ? (dropoffCoords || pickupCoords || userCoordinates)
      : (pickupCoords || userCoordinates);
    const initialCoords = knownCoords || WHOLE_COUNTRY;

    setPickerRegion({
      latitude: initialCoords.latitude,
      longitude: initialCoords.longitude,
      latitudeDelta: knownCoords ? 0.008 : WHOLE_COUNTRY_SPAN,
      longitudeDelta: knownCoords ? 0.008 : WHOLE_COUNTRY_SPAN,
    });

    setPickerAddressText(target === 'dropoff' ? (dropAddress || 'Locating address...') : (pickupAddress || 'Locating address...'));
    setIsMapPickerOpen(true);
    if (knownCoords) reverseGeocodePickerCoords(initialCoords.latitude, initialCoords.longitude);
    else setPickerAddressText('Move the map to your location');
  };

  // Reverse geocode map pin coordinates as user drags map
  const reverseGeocodePickerCoords = (latitude: number, longitude: number) => {
    if (pinGeocodeTimeoutRef.current) clearTimeout(pinGeocodeTimeoutRef.current);
    setIsGeocodingPin(true);

    pinGeocodeTimeoutRef.current = setTimeout(async () => {
      try {
        const geocode = await Location.reverseGeocodeAsync({ latitude, longitude });
        if (geocode && geocode.length > 0) {
          const item = geocode[0];
          const formatted = formatGeocodedAddress(item);
          setPickerAddressText(formatted || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
        } else {
          setPickerAddressText(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
        }
      } catch (err) {
        console.log('Reverse geocoding error:', err);
        setPickerAddressText(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
      } finally {
        setIsGeocodingPin(false);
      }
    }, 400);
  };

  // Confirm selected pin location
  const handleConfirmPinLocation = () => {
    const coords = { latitude: pickerRegion.latitude, longitude: pickerRegion.longitude };
    if (mapPickerTarget === 'dropoff') {
      setDropoffCoords(coords);
      setDropAddress(pickerAddressText);
    } else {
      setPickupCoords(coords);
      setPickupAddress(pickerAddressText);
    }
    setIsMapPickerOpen(false);
  };

  // There used to be a fixed list of places in one city here, offered to
  // every customer as "popular". Suggestions now come only from the
  // customer's own saved addresses and from the live search.
  const POPULAR_HUBS: LocationSuggestion[] = [];

  // Fetch Google Place Details (Lat/Lng) when user selects a Google suggestion
  const fetchGooglePlaceDetails = async (placeId: string): Promise<{ latitude: number; longitude: number; formattedAddress?: string } | null> => {
    const googleApiKey = GOOGLE_PLACES_API_KEY;
    if (!googleApiKey) return null;

    try {
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=geometry,formatted_address,name&sessiontoken=${googleSessionTokenRef.current}&key=${googleApiKey}`,
        { headers: GOOGLE_PLACES_HEADERS }
      );
      if (response.ok) {
        const data = await response.json();
        refreshGoogleSessionToken();
        if (data.status === 'OK' && data.result?.geometry?.location) {
          return {
            latitude: data.result.geometry.location.lat,
            longitude: data.result.geometry.location.lng,
            formattedAddress: data.result.formatted_address || data.result.name,
          };
        }
      }
    } catch (err) {
      console.log('Error fetching Google Place Details:', err);
    }
    return null;
  };

  // A selected suggestion's own `latitude`/`longitude` are only real for
  // 'saved' and non-Google 'search' results (LocationIQ/OSM already resolve
  // real coordinates). A Google Places suggestion is given a fixed
  // placeholder coordinate purely so it has *something* to satisfy the
  // LocationSuggestion type before selection — using it as a fallback here
  // previously meant any Place Details failure (bad/missing API key,
  // network blip, quota) silently placed the pin at that same fixed point
  // while still showing the correct address text, with no indication
  // anything went wrong. This resolves the real coordinates properly (via
  // Place Details, then the device's own geocoder as a second attempt) and
  // returns null — never the placeholder — if both fail, so the caller can
  // tell the user to pin the location manually instead of silently booking
  // the wrong spot.
  const resolveCoordsForSuggestion = async (
    item: LocationSuggestion
  ): Promise<{ latitude: number; longitude: number; formattedAddress?: string } | null> => {
    if (!item.isGooglePlace) {
      return { latitude: item.latitude, longitude: item.longitude };
    }
    if (item.placeId) {
      const details = await fetchGooglePlaceDetails(item.placeId);
      if (details) return details;
    }
    try {
      const geocoded = await Location.geocodeAsync(item.subtitle);
      if (geocoded && geocoded.length > 0) {
        return { latitude: geocoded[0].latitude, longitude: geocoded[0].longitude };
      }
    } catch (err) {
      console.log('Device geocoder fallback failed:', err);
    }
    return null;
  };

  // Multi-Provider Online Search Helper (Google Places API -> LocationIQ -> OpenStreetMap)
  const fetchOnlineAddressSuggestions = async (text: string): Promise<LocationSuggestion[]> => {
    const googleApiKey = GOOGLE_PLACES_API_KEY;
    // Bias (not restrict) results toward the user's current city — without
    // this, "components=country:in" alone ranks matches across all of India
    // with no sense of distance, so a search like "mall" surfaces malls from
    // any state. See hasBias below for when the position is not known yet;
    // Results lean toward where the customer is. When that is not known yet
    // the search is simply country-wide; it is not pointed at any one city.
    const biasLat = userCoordinates?.latitude ?? 0;
    const biasLng = userCoordinates?.longitude ?? 0;
    const hasBias = !!userCoordinates;
    const biasRadiusMeters = 50000; // 50km — soft preference, not a hard filter

    // 1. Google Places Autocomplete API — primary provider.
    if (googleApiKey && googleApiKey.trim().length > 5) {
      try {
        const response = await fetch(
          `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(text)}&components=country:in${hasBias ? `&location=${biasLat},${biasLng}&radius=${biasRadiusMeters}` : ''}&sessiontoken=${googleSessionTokenRef.current}&key=${googleApiKey}`,
          { headers: GOOGLE_PLACES_HEADERS }
        );
        if (response.ok) {
          const data = await response.json();
          if (data.status === 'OK' && Array.isArray(data.predictions) && data.predictions.length > 0) {
            return data.predictions.map((p: any) => ({
              id: `gplace-${p.place_id}`,
              placeId: p.place_id,
              title: p.structured_formatting?.main_text || p.description.split(',')[0],
              subtitle: p.description,
              // Not a position: the real one is looked up when the
              // suggestion is chosen (resolveCoordsForSuggestion).
              latitude: 0,
              longitude: 0,
              type: 'search' as const,
              isGooglePlace: true
            }));
          }
          if (data.status !== 'ZERO_RESULTS') {
            // Surfaced so a misconfigured key (REQUEST_DENIED, INVALID_REQUEST,
            // OVER_QUERY_LIMIT, ...) is visible instead of silently falling
            // through to the next provider with no trace of why.
            console.warn(`Google Places Autocomplete returned "${data.status}": ${data.error_message || 'no details'}`);
          }
        } else {
          console.warn('Google Places Autocomplete HTTP error:', response.status);
        }
      } catch (err) {
        console.warn('Google Places Autocomplete request failed, trying LocationIQ:', err);
      }
    } else {
      console.warn('No Google Maps key configured — skipping Google Places, trying LocationIQ.');
    }

    // 2. LocationIQ Autocomplete API — secondary provider, only if configured.
    // (No hardcoded fallback key: a shared key baked into the app bundle is a
    // security/quota liability and was part of why results were unreliable.)
    const locationIqKey = process.env.EXPO_PUBLIC_LOCATIONIQ_API_KEY;
    if (locationIqKey && locationIqKey.trim().length > 5) {
      try {
        // ~0.5 degrees (~55km) box around the same bias point used for Google,
        // without &bounded=1 so it's a soft preference, not a hard filter.
        const viewbox = hasBias ? `&viewbox=${biasLng - 0.5},${biasLat + 0.5},${biasLng + 0.5},${biasLat - 0.5}` : '';
        const response = await fetch(
          `https://api.locationiq.com/v1/autocomplete?key=${locationIqKey}&q=${encodeURIComponent(text)}&countrycodes=in${viewbox}&limit=6`,
          { headers: { 'Accept-Language': 'en' } }
        );
        if (response.ok) {
          const data = await response.json();
          if (Array.isArray(data) && data.length > 0) {
            return data.map((item: any) => {
              const mainTitle = item.display_place || item.address?.name || item.address?.building || item.address?.road || item.display_name.split(',')[0];
              return {
                id: `liq-${item.place_id || Math.random()}`,
                title: mainTitle || 'Location',
                subtitle: item.display_name,
                latitude: parseFloat(item.lat),
                longitude: parseFloat(item.lon),
                type: 'search' as const
              };
            });
          }
        } else {
          console.warn('LocationIQ HTTP error:', response.status);
        }
      } catch (err) {
        console.warn('LocationIQ fetch error, using OSM fallback:', err);
      }
    }

    // 3. OpenStreetMap Nominatim Fallback
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(text)}&countrycodes=in&limit=6`,
        { headers: { 'User-Agent': 'Needs2uCustomerApp/1.0', 'Accept-Language': 'en' } }
      );
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data) && data.length > 0) {
          return data.map((item: any) => ({
            id: `osm-${item.place_id}`,
            title: item.display_name.split(',')[0] || item.display_name,
            subtitle: item.display_name,
            latitude: parseFloat(item.lat),
            longitude: parseFloat(item.lon),
            type: 'search' as const
          }));
        }
      }
    } catch (err) {
      console.log('Nominatim fallback fetch error:', err);
    }

    return [];
  };

  // Handler for Dropoff Address TextInput Change
  const handleDropAddressChange = (text: string) => {
    setDropAddress(text);

    if (dropSearchTimeoutRef.current) {
      clearTimeout(dropSearchTimeoutRef.current);
    }

    if (!text || text.trim().length < 2) {
      setDropSuggestions([]);
      setShowDropDropdown(false);
      return;
    }

    const query = text.toLowerCase().trim();

    // 1. Instant local matching (0ms)
    const savedMatches: LocationSuggestion[] = savedAddressesList
      .filter(addr =>
        (addr.title && addr.title.toLowerCase().includes(query)) ||
        (addr.subtitle && addr.subtitle.toLowerCase().includes(query))
      )
      .map((addr, idx) => ({
        id: `saved-drop-${idx}`,
        title: addr.title || 'Saved Address',
        subtitle: addr.subtitle,
        latitude: addr.lat || 0,
        longitude: addr.lng || 0,
        type: 'saved' as const,
        // A saved address with no position of its own is looked up from its
        // text when chosen, like a search result; it is not given a made-up one.
        isGooglePlace: !(addr.lat && addr.lng),
      }));

    const hubMatches: LocationSuggestion[] = POPULAR_HUBS.filter(hub =>
      hub.title.toLowerCase().includes(query) ||
      hub.subtitle.toLowerCase().includes(query)
    );

    const instantResults = [...savedMatches, ...hubMatches];
    setDropSuggestions(instantResults);
    setShowDropDropdown(true);

    // 2. Debounced Online API search (300ms)
    latestDropQueryRef.current = text;
    dropSearchTimeoutRef.current = setTimeout(async () => {
      setIsSearchingDrop(true);
      try {
        const apiResults = await fetchOnlineAddressSuggestions(text);
        // The user may have kept typing while this was in flight — an older
        // request resolving after a newer one must not overwrite/duplicate
        // its results.
        if (apiResults.length > 0 && latestDropQueryRef.current === text) {
          setDropSuggestions(prev => {
            const combined = [...prev];
            apiResults.forEach(res => {
              if (!combined.some(c => c.id === res.id)) {
                combined.push(res);
              }
            });
            return combined;
          });
        }
      } finally {
        setIsSearchingDrop(false);
      }
    }, 300);
  };

  const handleSelectDropSuggestion = async (item: LocationSuggestion) => {
    setDropAddress(item.subtitle);
    setShowDropDropdown(false);
    setDropSuggestions([]);
    setIsSearchingDrop(true);
    const resolved = await resolveCoordsForSuggestion(item);
    setIsSearchingDrop(false);

    if (resolved) {
      setDropoffCoords({ latitude: resolved.latitude, longitude: resolved.longitude });
      if (resolved.formattedAddress) {
        setDropAddress(resolved.formattedAddress);
      }
    } else {
      // Never fall back to the suggestion's own coordinates here for a
      // Google Place — those are a fixed placeholder, not a real position.
      // Leaving dropoffCoords unset (rather than wrong) means the booking
      // can't proceed with a silently incorrect location; "Pin on Map" is
      // the reliable way to set it exactly.
      setDropoffCoords(null);
      Alert.alert(
        'Could not confirm exact location',
        'We couldn\'t pinpoint this address precisely. Please use "Pin on Map" to set the drop-off location exactly.'
      );
    }
  };

  // Handler for Pickup Address TextInput Change
  const handlePickupAddressChange = (text: string) => {
    setPickupAddress(text);

    if (pickupSearchTimeoutRef.current) {
      clearTimeout(pickupSearchTimeoutRef.current);
    }

    if (!text || text.trim().length < 2) {
      setPickupSuggestions([]);
      setShowPickupDropdown(false);
      return;
    }

    const query = text.toLowerCase().trim();

    // 1. Instant local matching (0ms)
    const savedMatches: LocationSuggestion[] = savedAddressesList
      .filter(addr =>
        (addr.title && addr.title.toLowerCase().includes(query)) ||
        (addr.subtitle && addr.subtitle.toLowerCase().includes(query))
      )
      .map((addr, idx) => ({
        id: `saved-pick-${idx}`,
        title: addr.title || 'Saved Address',
        subtitle: addr.subtitle,
        latitude: addr.lat || 0,
        longitude: addr.lng || 0,
        type: 'saved' as const,
        isGooglePlace: !(addr.lat && addr.lng),
      }));

    const hubMatches: LocationSuggestion[] = POPULAR_HUBS.filter(hub =>
      hub.title.toLowerCase().includes(query) ||
      hub.subtitle.toLowerCase().includes(query)
    );

    const instantResults = [...savedMatches, ...hubMatches];
    setPickupSuggestions(instantResults);
    setShowPickupDropdown(true);

    // 2. Debounced Online API search (300ms)
    latestPickupQueryRef.current = text;
    pickupSearchTimeoutRef.current = setTimeout(async () => {
      setIsSearchingPickup(true);
      try {
        const apiResults = await fetchOnlineAddressSuggestions(text);
        // The user may have kept typing while this was in flight — an older
        // request resolving after a newer one must not overwrite/duplicate
        // its results.
        if (apiResults.length > 0 && latestPickupQueryRef.current === text) {
          setPickupSuggestions(prev => {
            const combined = [...prev];
            apiResults.forEach(res => {
              if (!combined.some(c => c.id === res.id)) {
                combined.push(res);
              }
            });
            return combined;
          });
        }
      } finally {
        setIsSearchingPickup(false);
      }
    }, 300);
  };

  const handleSelectPickupSuggestion = async (item: LocationSuggestion) => {
    setPickupAddress(item.subtitle);
    setShowPickupDropdown(false);
    setPickupSuggestions([]);
    setIsSearchingPickup(true);
    const resolved = await resolveCoordsForSuggestion(item);
    setIsSearchingPickup(false);

    if (resolved) {
      setPickupCoords({ latitude: resolved.latitude, longitude: resolved.longitude });
      if (resolved.formattedAddress) {
        setPickupAddress(resolved.formattedAddress);
      }
    } else {
      setPickupCoords(null);
      Alert.alert(
        'Could not confirm exact location',
        'We couldn\'t pinpoint this address precisely. Please use "Pin on Map" to set the pickup location exactly.'
      );
    }
  };

  useEffect(() => {
    if (!dropAddress || dropAddress.trim().length === 0) {
      setDropoffCoords(null);
      return;
    }
    // Coords already resolved (either the user tapped a suggestion, which sets
    // address + coords together, or "Pin on Map"). Nothing to do.
    if (dropoffCoords) return;

    // User typed a full address by hand without picking a suggestion — geocode
    // what they actually typed instead of leaving/using a fixed placeholder pin.
    const timeout = setTimeout(async () => {
      try {
        const results = await fetchOnlineAddressSuggestions(dropAddress);
        if (results.length === 0) return;
        const resolved = await resolveCoordsForSuggestion(results[0]);
        // Leave dropoffCoords unset (not a placeholder) if resolution fails —
        // "Pin on Map" or picking an actual suggestion remain available.
        if (resolved) {
          setDropoffCoords({ latitude: resolved.latitude, longitude: resolved.longitude });
        }
      } catch (err) {
        console.log('Error geocoding typed dropoff address:', err);
      }
    }, 600);

    return () => clearTimeout(timeout);
  }, [dropAddress, dropoffCoords]);

  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  // True once the current step has finished fading in.
  const [stepSettled, setStepSettled] = useState(false);
  // Review step: the bill is one "Total Bill" row until it is tapped open.
  const [isReviewBillOpen, setIsReviewBillOpen] = useState(false);
  const progressAnim = useRef(new Animated.Value(0)).current;
  const [activeBanner, setActiveBanner] = useState<number>(0);
  const [showAllVehicles, setShowAllVehicles] = useState<boolean>(false);

  // Screen entrance / transition fade effect
  useEffect(() => {
    // The preview map is unmounted on every step but the address one.
    if (step !== 2) setPreviewMapReady(false);
    // The step fades in from fully transparent. A map created inside a
    // transparent view can stay blank on Android, so the preview map is
    // only put on screen once the fade has finished.
    setStepSettled(false);
    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 350,
      useNativeDriver: true,
    }).start(() => setStepSettled(true));

    // Animate progress line width
    Animated.timing(progressAnim, {
      toValue: step - 1,
      duration: 400,
      useNativeDriver: false
    }).start();
  }, [step]);

  // Auto-sliding banner
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveBanner((prev) => (prev + 1) % BANNERS.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  const getVehicleDisplayName = (id: VehicleType) => {
    if (!id) return '';
    const found = VEHICLES.find(v => v.id === id);
    return found ? found.name : id;
  };

  const getVehicleImage = (id: VehicleType) => {
    if (!id) return null;
    const found = VEHICLES.find(v => v.id === id);
    return found ? found.image : null;
  };

  const getVehicleCapacity = (id: VehicleType) => {
    if (!id) return '';
    const found = VEHICLES.find(v => v.id === id);
    return found ? found.capacity : '';
  };


  // Calculate pricing dynamically based on real trip distance and admin rates
  const calculatePrice = () => {
    if (!selectedVehicle) return 0;
    return getVehiclePrice(selectedVehicle);
  };

  const handleNextStep = () => {
    if (step === 1) {
      if (!selectedVehicle) {
        Alert.alert('Selection Required', 'Please select a vehicle.');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!deliveryType) {
        Alert.alert('Selection Required', 'Please select a delivery range option.');
        return;
      }
      if (!pickupAddress.trim() || !dropAddress.trim()) {
        Alert.alert('Addresses Required', 'Please enter both pickup and drop-off addresses.');
        return;
      }
      setStep(3);
    } else if (step === 3) {
      // Date & Time selected automatically or explicitly
      setStep(4);
    } else if (step === 4) {
      if (!receiverName.trim()) {
        Alert.alert('Name Required', "Please enter the receiver's name.");
        return;
      }
      if (receiverMobile.length !== 10) {
        Alert.alert('Invalid Mobile Number', 'Please enter a valid 10-digit mobile number.');
        return;
      }
      if (!goodsType) {
        Alert.alert('Goods Type Required', 'Please select the type of goods.');
        return;
      }
      if (goodsType === 'Others' && !customMaterialName.trim()) {
        Alert.alert('Specification Required', 'Please specify the custom material name.');
        return;
      }
      if (weight <= 0) {
        Alert.alert('Invalid Weight', 'Please specify a valid cargo weight.');
        return;
      }
      if (packages <= 0) {
        Alert.alert('Invalid Packages', 'Please specify a valid number of packages.');
        return;
      }
      if (!goodsValue || isNaN(parseFloat(goodsValue)) || parseFloat(goodsValue) <= 0) {
        Alert.alert('Invalid Value', 'Please specify a valid goods valuation amount.');
        return;
      }

      // Too heavy for the vehicle chosen: the form already shows the vehicle
      // to upgrade to; this stops the booking going further without it.
      if (isOverweight && selectedVehicleInfo) {
        if (suggestedVehicle) {
          Alert.alert(
            'Vehicle Too Small',
            `${weight} kg is more than a ${selectedVehicleInfo.name} can carry (${selectedVehicleInfo.capacity}).\n\nUpgrade to ${suggestedVehicle.name} (${suggestedVehicle.capacity})?`,
            [
              { text: 'Not now', style: 'cancel' },
              { text: `Upgrade to ${suggestedVehicle.name}`, onPress: upgradeToSuggestedVehicle },
            ]
          );
        } else {
          Alert.alert('Load Too Heavy', `${weight} kg is more than our largest vehicle can carry (7 Ton). Please split the load into more than one booking.`);
        }
        return;
      }
      if (!declaredNoProhibited) {
        Alert.alert('Declaration Required', 'Please confirm that your consignment has no illegal or prohibited items.');
        return;
      }
      setStep(5);
    } else if (step === 5) {
      setStep(6);
    }
  };

  // The offer admin set for paying this delivery by wallet (Settings >
  // Wallet): shown next to the wallet in the payment list, and taken off
  // the fare when the wallet is the method chosen.
  const walletOfferVehicleName = (selectedVehicle && VEHICLES.find(v => v.id === selectedVehicle)?.name) || '';
  const walletOfferSubcat: any = walletOfferVehicleName
    ? subcategories.find((sc: any) => (sc.name || '').trim().toLowerCase() === walletOfferVehicleName.toLowerCase())
    : null;
  const walletOfferFare = selectedVehicle ? Number(calculatePrice() || 0) : 0;
  const walletOffer = walletOfferSubcat
    ? pickWalletOffer(walletOffers, { categoryId: walletOfferSubcat.categoryId, subcategoryId: walletOfferSubcat.id || walletOfferSubcat._id }, walletOfferFare)
    : null;
  const walletOfferSaving = walletDiscountFor(walletOffer, walletOfferFare);
  const walletDiscount = paymentMethod === 'wallet' ? walletOfferSaving : 0;
  // Admin's charge for the payment method chosen (Settings > Payments), on
  // top of the fare — the same setting every other booking uses. Cash on
  // Delivery's is its COD fee (₹20 unless changed).
  const methodCharge = paymentChargeFor(paymentCharges, paymentMethod, walletOfferFare);
  // A payment option's line, with its charge when admin set one.
  const withCharge = (method: string, line: string) => {
    const badge = paymentChargeBadge(paymentCharges, method);
    return badge ? `${line} · ${badge} charge` : line;
  };

  // The advance admin set for this vehicle (Catalog). With Cash on Delivery
  // it is paid online now and the rest in cash on delivery; the other
  // methods pay the whole fare now, which covers it.
  const vehicleAdvance = resolveAdvanceAmount(walletOfferSubcat);
  const codAdvance = paymentMethod === 'cod'
    ? Math.min(vehicleAdvance, Math.round((walletOfferFare + methodCharge) * 100) / 100)
    : 0;
  const codAfterDelivery = Math.max(0, Math.round((walletOfferFare + methodCharge - codAdvance) * 100) / 100);

  // The weight entered against the vehicle chosen. When it is too much, the
  // smallest vehicle that can carry it is suggested.
  const selectedVehicleInfo = VEHICLES.find(v => v.id === selectedVehicle) || null;
  const selectedVehicleMaxKg = selectedVehicle ? VEHICLE_MAX_KG[selectedVehicle] : 0;
  const isOverweight = !!selectedVehicle && weight > selectedVehicleMaxKg;
  const suggestedVehicle = isOverweight ? VEHICLES.find(v => VEHICLE_MAX_KG[v.id] >= weight) || null : null;
  const upgradeToSuggestedVehicle = () => {
    if (suggestedVehicle) setSelectedVehicle(suggestedVehicle.id);
  };

  // The review step's price details: the delivery amount as one figure,
  // and the shifting helpers on their own line when the booking has them.
  const helpersCharge = isPackersAndMovers ? numWorkers * 500 : 0;
  const fareLines = [
    { label: 'Delivery amount', amount: Math.max(0, Number(calculatePrice() || 0) - helpersCharge) },
    { label: `Shifting helpers (${numWorkers} × ₹500)`, amount: helpersCharge },
  ].filter((line) => Number(line.amount) > 0);

  const handleBackStep = () => {
    if (step > 1) {
      setStep(step - 1);
    } else {
      navigation.goBack();
    }
  };

  const handleFinalizeBooking = async () => {
    // Previously fell back to a hardcoded Madhapur, Hyderabad coordinate
    // when GPS/geocoding never resolved, silently submitting the wrong
    // pickup location under whatever address text happened to be showing.
    // Block submission instead — the user needs to actually set a real
    // pickup point (GPS, search, or Pin on Map) before a booking is created.
    const resolvedPickupCoords = pickupCoords || userCoordinates;
    if (!resolvedPickupCoords) {
      Alert.alert(
        'Pickup Location Required',
        'We could not determine your pickup location. Please use "Pin on Map" or search for your pickup address before continuing.'
      );
      return;
    }
    if (!dropoffCoords) {
      Alert.alert(
        'Drop-off Location Required',
        'Please set an exact drop-off location (search or "Pin on Map") before continuing — it\'s needed for the delivery to reach the right place.'
      );
      return;
    }

    // Wallet balance must be checked client-side too: the backend only rejects
    // insufficient balance when paymentMethod is exactly 'Wallet' (see mapping below).
    if (paymentMethod === 'wallet' && walletBalance < calculatePrice() + methodCharge - walletDiscount) {
      Alert.alert(
        'Insufficient Wallet Balance',
        `Your wallet balance (₹${Number(walletBalance || 0).toFixed(2)}) is less than the booking amount (₹${(Number(calculatePrice() || 0) + methodCharge - walletDiscount).toFixed(2)}). Please add funds or choose another payment method.`
      );
      return;
    }

    // Match by the vehicle's own display name — the admin panel gives these
    // subcategories real UUIDs (no stable slug to key off), and it's the
    // name the admin keeps in sync with what's shown here, so it's the only
    // reliable link back to the real subcategory row.
    const expectedName = (selectedVehicle && VEHICLES.find(v => v.id === selectedVehicle)?.name) || '';
    const resolvedVehicleSubcat = subcategories.find(
      (s: any) => (s.name || '').trim().toLowerCase() === expectedName.toLowerCase()
    );
    if (!resolvedVehicleSubcat) {
      Alert.alert('Error', 'This delivery service is currently unavailable. Please try again later.');
      return;
    }

    setIsProcessingPayment(true);
    setPaymentStep('init');

    // Creates the actual booking — called immediately for Wallet/Cash, or
    // only after a real online payment for UPI/Card (see below). Was
    // previously called unconditionally BEFORE any online checkout,
    // which made UPI booking always fail outright (the backend rejects any
    // non-zero UPI booking with no signed payment proof attached) and left
    // Card bookings permanently stuck at paymentStatus 'Pending' even after
    // a real successful charge, since nothing ever reported the proof back.
    const createDeliveryBooking = async (proof?: { orderId?: string; paymentId?: string; signature?: string }): Promise<string | null> => {
     try {
      const vehicleSubcatId = resolvedVehicleSubcat.id;
      // Backend only special-cases the exact string 'Wallet' for balance validation/deduction
      // (see backend/src/routes/bookings.ts). Any other casing silently skips payment.
      const backendPaymentMethod =
        paymentMethod === 'wallet' ? 'Wallet' : paymentMethod.toUpperCase();
      // Previously a flat ₹25/₹25 split of the total regardless of fare —
      // on the cheapest vehicle (bike, ₹99 base) that took over half the
      // worker's payout, and could consume a cheap fare entirely. Every
      // other category deducts GST/convenience as a percentage of the fare
      // via the subcategory's admin-configurable rates (BookingScreen.tsx
      // uses this same pattern); delivery bookings now do too, so the
      // deduction scales with trip value instead of eating short trips
      // whole, and stays adjustable from the admin panel like everywhere
      // else.
      const totalPrice = calculatePrice();
      const gstRate = resolvedVehicleSubcat.gstRate ?? 18;
      const gstType = resolvedVehicleSubcat.gstType ?? 'percent';
      const convenienceRate = resolvedVehicleSubcat.convenienceRate ?? 10;
      const convenienceType = resolvedVehicleSubcat.convenienceType ?? 'percent';
      const platformFeeRate = resolvedVehicleSubcat.platformFee ?? 0;
      const platformFeeType = resolvedVehicleSubcat.platformFeeType ?? 'flat';
      // Same "Inclusive" convention as every other category (chargesType
      // below) — GST/convenience/platform fee are computed as a share of the
      // quoted total rather than added on top of it, then baseAmount is
      // whatever's left, so the customer's total never moves when a rate
      // changes admin-side; only how it's broken down does.
      const gstAmount = Number(resolveFeeAmount(gstRate, gstType, totalPrice).toFixed(2));
      const convenienceFee = Number(resolveFeeAmount(convenienceRate, convenienceType, totalPrice).toFixed(2));
      const platformFee = Number(resolveFeeAmount(platformFeeRate, platformFeeType, totalPrice).toFixed(2));
      const newBooking = {
        subcategoryId: vehicleSubcatId,
        // Lets a booking re-sent after no answer be recognised as this one
        // (see addBooking in the store).
        checkoutId: newCheckoutId(),
        workerId: null, // Let the system assign one or show assignment loader
        date: deliveryDate,
        time: deliveryTimeSlot,
        address: pickupAddress,
        // The payment method's charge is added on top of the fare, not
        // carved out of it — same as BookingScreen's total.
        totalAmount: Math.round((totalPrice + methodCharge - walletDiscount) * 100) / 100,
        walletDiscount,
        baseAmount: totalPrice - gstAmount - convenienceFee - platformFee,
        gstAmount,
        convenienceFee,
        platformFee,
        insuranceFee: 0,
        chargesType: 'Inclusive',
        priorityFee: 0,
        codFee: paymentMethod === 'cod' ? methodCharge : 0,
        paymentFee: paymentMethod === 'cod' ? 0 : methodCharge,
        lat: resolvedPickupCoords.latitude,
        lng: resolvedPickupCoords.longitude,
        dropAddress: dropAddress || undefined,
        dropLat: dropoffCoords.latitude,
        dropLng: dropoffCoords.longitude,
        notes: 'Customer declared: no illegal or prohibited items in this consignment.',
        paymentMethod: backendPaymentMethod,
        // Cash on Delivery only: the part paid online now (proof is its payment).
        advanceAmount: codAdvance,
        razorpayOrderId: proof?.orderId,
        razorpayPaymentId: proof?.paymentId,
        razorpaySignature: proof?.signature,
      };

      const created = await addBooking(newBooking);
      if (!created) {
        setIsProcessingPayment(false);
        setPaymentStep('');
        Alert.alert('Booking Failed', 'We could not create your booking. Please try again.');
        return null;
      }
      return created.id;
     } catch (e: any) {
      console.log('Error creating logistics booking:', e);
      setIsProcessingPayment(false);
      setPaymentStep('');
      Alert.alert(
        'Booking Failed',
        e?.response?.data?.message || 'We could not create your booking. Please check your details and try again.'
      );
      return null;
     }
    };

    // Cash on Delivery for a vehicle that needs an advance pays that part
    // online first, through the same checkout as UPI/Card.
    if (paymentMethod === 'upi' || paymentMethod === 'card' || codAdvance > 0) {
      // Booking is only ever created AFTER the online checkout reports a real success
      // (see the listener below) — the order id here is purely a
      // client-side correlation id for the checkout session, not a real
      // booking yet, matching the same pattern Cart/Booking use.
      const orderId = `delivery_${Date.now()}`;
      import('react-native').then(({ DeviceEventEmitter }) => {
        const cleanup = () => {
          successSub.remove();
          failSub.remove();
          cancelSub.remove();
        };
        const successSub = DeviceEventEmitter.addListener(`PAYMENT_SUCCESS_${orderId}`, async (proof: any) => {
          cleanup();
          const finalId = await createDeliveryBooking({ orderId: proof?.orderId, paymentId: proof?.paymentId, signature: proof?.signature });
          if (finalId) {
            setIsProcessingPayment(false);
            navigation.navigate('LiveTracking', { bookingId: finalId });
          }
        });
        const failSub = DeviceEventEmitter.addListener(`PAYMENT_FAILED_${orderId}`, () => {
          cleanup();
          setIsProcessingPayment(false);
          setPaymentStep('');
        });
        const cancelSub = DeviceEventEmitter.addListener(`PAYMENT_CANCELLED_${orderId}`, () => {
          cleanup();
          setIsProcessingPayment(false);
          setPaymentStep('');
        });
      });

      navigation.navigate('PaymentCheckout', {
        amount: Math.round((codAdvance > 0 ? codAdvance : calculatePrice() + methodCharge) * 100),
        bookingId: orderId,
      });
    } else {
      const finalId = await createDeliveryBooking();
      if (!finalId) return;

      setTimeout(() => {
        setPaymentStep('processing');
        setTimeout(() => {
          setPaymentStep('success');
          setTimeout(() => {
            setIsProcessingPayment(false);
            navigation.navigate('LiveTracking', { bookingId: finalId });
          }, 1200);
        }, 1500);
      }, 1000);
    }
  };

  const renderProgressBar = () => {
    const steps = [
      { label: 'Vehicle' },
      { label: 'Address' },
      { label: 'Date & Time' },
      { label: 'Details' },
      { label: 'Review' },
      { label: 'Payment' }
    ];

    const lineWidth = progressAnim.interpolate({
      inputRange: [0, 5],
      outputRange: ['0%', '100%']
    });

    return (
      <View className="mb-5 bg-white rounded-3xl p-4 shadow-sm border border-slate-100/50">
        <View className="flex-row justify-between items-center relative px-2">
          {/* Connecting Line Container */}
          <View className="absolute left-5 right-5 h-[2px] top-[13.5px] z-0">
            {/* Background Line */}
            <View className="w-full h-full bg-slate-100" />

            {/* Active Progress Line */}
            <Animated.View
              style={{
                width: lineWidth,
                height: '100%',
                backgroundColor: '#2CA01C',
              }}
            />
          </View>

          {steps.map((s, i) => {
            const stepNum = i + 1;
            const isCompleted = step > stepNum;
            const isActive = step === stepNum;

            return (
              <View key={i} className="items-center z-10">
                <TouchableOpacity
                  disabled={stepNum > step}
                  onPress={() => setStep(stepNum)}
                  className={`w-7 h-7 rounded-full items-center justify-center border ${isCompleted
                    ? 'bg-[#2CA01C] border-[#2CA01C]'
                    : isActive
                      ? 'bg-white border-[#2CA01C] border-2'
                      : 'bg-white border-slate-200'
                    }`}
                  style={{
                    shadowColor: isActive ? '#2CA01C' : '#000',
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: isActive ? 0.15 : 0.02,
                    shadowRadius: 2,
                    elevation: isActive ? 2 : 0,
                  }}
                >
                  {isCompleted ? (
                    <LucideIcon name="Check" size={13} color="#ffffff" />
                  ) : (
                    <Text className={`font-bold text-[10px] ${isActive ? 'text-[#2CA01C]' : 'text-slate-400'}`}>
                      {stepNum}
                    </Text>
                  )}
                </TouchableOpacity>
                <Text
                  className={`text-[9px] mt-1.5 font-bold ${isActive ? 'text-[#2CA01C]' : 'text-slate-400'
                    }`}
                >
                  {s.label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  const renderHeroBanner = () => {
    const banner = BANNERS[activeBanner];
    return (
      <View className="mb-6 rounded-[24px] overflow-hidden shadow-sm shadow-emerald-50">
        <LinearGradient
          colors={banner.gradient as any}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', position: 'relative', height: 155 }}
        >
          <View className="z-10 flex-1 pr-4">
            <View className="bg-white/20 px-2 py-0.5 rounded-full self-start mb-2">
              <Text className="text-white text-[8px] font-bold tracking-widest">{banner.badge}</Text>
            </View>
            <Text className="text-white text-lg font-bold leading-6 mb-1">
              {banner.title}
            </Text>
            <Text className="text-emerald-50 text-[11px] font-medium leading-4 mb-3">
              {banner.subtitle}
            </Text>

            <View className="flex-row items-center mb-1">
              <View className="flex-row items-center bg-white/10 px-2 py-0.5 rounded-md mr-1">
                <LucideIcon name="Check" size={10} color="#ffffff" className="mr-1" />
                <Text className="text-white text-[8px] font-bold">Verified Partners</Text>
              </View>
              <View className="flex-row items-center bg-white/10 px-2 py-0.5 rounded-md">
                <LucideIcon name="Check" size={10} color="#ffffff" className="mr-1" />
                <Text className="text-white text-[8px] font-bold">On-Time</Text>
              </View>
            </View>
          </View>

          <View className="relative">
            <Image
              source={require('../../assets/n2pics/largeimage.png')}
              style={{
                width: 125,
                height: 125,
              }}
              contentFit="contain"
            />
          </View>
        </LinearGradient>

        {/* Banner dots */}
        <View className="absolute bottom-3 right-6 flex-row space-x-1">
          {BANNERS.map((_, idx) => (
            <View
              key={idx}
              className={`h-1.5 rounded-full ${activeBanner === idx ? 'w-4 bg-white' : 'w-1.5 bg-white/40'
                }`}
            />
          ))}
        </View>
      </View>
    );
  };

  // Overlay whatever image/description the admin has actually set on the
  // matching subcategory, so uploading a new photo or editing the copy in
  // the admin panel shows up here instead of always showing the bundled
  // launch-time placeholders.
  const vehiclesWithAdminData = VEHICLES.map((v) => {
    const subcat: any = subcategories.find(
      (s: any) => (s.name || '').trim().toLowerCase() === v.name.trim().toLowerCase()
    );
    if (!subcat) return v;

    const rawImg = (subcat.images && subcat.images.length > 0) ? subcat.images[0] : subcat.imageKey;
    const image = rawImg && rawImg.startsWith('http') ? { uri: rawImg } : v.image;
    const subtitle = subcat.description || v.subtitle;

    return { ...v, image, subtitle };
  });

  const displayedVehicles = showAllVehicles ? vehiclesWithAdminData : vehiclesWithAdminData.slice(0, 4);

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar style="dark" />

      {/* Header */}
      <View className="bg-white px-5 py-4 border-b border-slate-100 flex-row items-center justify-between shadow-sm sticky top-0 z-50">
        <View className="flex-row items-center flex-1">
          <BackButton onPress={handleBackStep} style={{ marginRight: 16 }} />
          <View className="flex-1">
            <Text className="text-slate-800 font-extrabold text-lg leading-6" style={{ fontSize: 20 }}>
              {t('delivery-logistics') || 'Delivery & Logistics'}
            </Text>
            {/* <Text className="text-slate-400 text-[11px] font-semibold mt-0.5" style={{ fontSize: 11 }}>
              Choose the perfect vehicle for your transport
            </Text> */}
          </View>
        </View>

        <View className="flex-row items-center space-x-2">
          <TouchableOpacity
            className="bg-slate-50 p-2 rounded-full border border-slate-100 active:bg-slate-100"
            onPress={() => navigation.navigate('SupportFAQ')}
          >
            <LucideIcon name="HelpCircle" size={20} color="#64748B" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('Cart')}
            className="p-2 rounded-full relative active:scale-95"
            style={{ backgroundColor: '#1D4ED8' }}
          >
            <LucideIcon name="ShoppingCart" size={20} color="#FFFFFF" />
            {cart.length > 0 && (
              <View className="absolute -top-0.5 -right-0.5 bg-[#083281] w-5 h-5 rounded-full items-center justify-center border-2 border-white">
                <Text className="text-white text-[9px] font-bold">{cart.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <KeyboardAwareScrollView
          showsVerticalScrollIndicator={false}
          className="flex-1 px-5 pt-4"
          style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}
          contentContainerStyle={{ paddingBottom: selectedVehicle ? 220 : 80 }}
          enableOnAndroid
          keyboardShouldPersistTaps="handled"
          extraScrollHeight={20}
        >
          {renderProgressBar()}

          <Animated.View style={{ opacity: fadeAnim }} className="flex-1">
            {/* ================= STEP 1: VEHICLE SELECTION ================= */}
            {step === 1 && (
              <View>
                {renderHeroBanner()}

                {/* Popular Vehicles Section */}
                {pickupCoords && dropoffCoords && (
                  <View className="bg-[#eaf5e8] border border-[#2CA01C]/30 rounded-2xl p-3.5 mb-4 flex-row items-center justify-between shadow-sm">
                    <View className="flex-row items-center flex-1 pr-2">
                      <View className="w-8 h-8 rounded-full bg-[#2CA01C]/15 items-center justify-center mr-2.5">
                        <LucideIcon name="Navigation" size={16} color="#2CA01C" />
                      </View>
                      <View className="flex-1">
                        <Text className="text-slate-800 font-extrabold text-xs">
                          Calculated Distance: <Text className="text-[#2CA01C]">{calculatedDistance} km</Text>
                        </Text>
                        <Text className="text-slate-500 text-[10px] font-medium">
                          First {pricingSettings.baseKm} km included in base fare
                        </Text>
                      </View>
                    </View>
                    <View className="bg-white px-2.5 py-1 rounded-full border border-slate-200">
                      <Text className="text-slate-700 font-bold text-[10px]">
                        Admin Rates
                      </Text>
                    </View>
                  </View>
                )}

                <View className="flex-row justify-between items-center mb-4">
                  <Text className="text-slate-800 font-bold" style={{ fontSize: 18, fontWeight: '700' }}>
                    Popular Vehicles
                  </Text>
                  <TouchableOpacity
                    onPress={() => setShowAllVehicles(!showAllVehicles)}
                    className="flex-row items-center"
                  >
                    <Text className="text-[#2CA01C] font-bold text-xs pr-1">
                      {showAllVehicles ? 'Show Less' : 'View All'}
                    </Text>
                    <LucideIcon name={showAllVehicles ? 'ChevronUp' : 'ChevronDown'} size={14} color="#2CA01C" />
                  </TouchableOpacity>
                </View>

                {/* Vehicle Cards Grid */}
                <View className="mb-4" style={{ gap: 6 }}>
                  {displayedVehicles.map((vehicle) => {
                    const isSelected = selectedVehicle === vehicle.id;
                    return (
                      <TouchableOpacity
                        key={vehicle.id}
                        activeOpacity={0.9}
                        onPress={() => {
                          setSelectedVehicle(vehicle.id);
                          if (vehicle.id === 'bike') {
                            setIsPackersAndMovers(false);
                            setNumWorkers(0);
                          } else {
                            setIsPackersAndMovers(true);
                            if (numWorkers === 0) setNumWorkers(2);
                          }
                        }}
                        style={{
                          transform: [{ scale: isSelected ? 1.012 : 1.0 }],
                          shadowColor: isSelected ? '#2CA01C' : '#000',
                          shadowOffset: { width: 0, height: 2 },
                          shadowOpacity: isSelected ? 0.08 : 0.02,
                          shadowRadius: 6,
                          elevation: isSelected ? 3 : 1,
                        }}
                        className={`rounded-[24px] border overflow-hidden flex-row items-center ${isSelected ? 'border-[#2CA01C] border-2 bg-white' : 'border-slate-100 bg-white'
                          }`}
                      >
                        {/* Left Side: Vehicle Image — flush against the card edges, no gap */}
                        <Image
                          source={vehicle.image}
                          style={{ width: 100, alignSelf: 'stretch' }}
                          contentFit="cover"
                          recyclingKey={vehicle.id}
                        />

                        <View className="flex-1 flex-row items-center justify-between p-3.5">
                          {/* Center Column: Vehicle Information */}
                          <View className="flex-1 pr-2 justify-center">
                            {/* Title & Badge */}
                            <View className="flex-row flex-wrap items-center gap-1.5 mb-0.5">
                              <Text className="text-slate-800 font-extrabold text-[15px] leading-5">
                                {vehicle.name}
                              </Text>
                              <View className="bg-[#eaf5e8] border border-[#2CA01C]/30 px-1.5 py-0.5 rounded-full">
                                <Text className="text-[#2CA01C] text-[8.5px] font-bold">
                                  {vehicle.capacity}
                                </Text>
                              </View>
                            </View>

                            {/* Subtitle */}
                            <Text className="text-slate-400 text-[11px] font-medium leading-4" numberOfLines={2}>
                              {vehicle.subtitle}
                            </Text>

                            {/* ETA Badge */}
                            <View className="flex-row items-center mt-2 bg-slate-50 border border-slate-100 self-start px-2 py-0.5 rounded-md">
                              <LucideIcon name="Clock" size={10} color="#64748B" className="mr-1" />
                              <Text className="text-slate-500 text-[9px] font-bold">ETA: {vehicle.time}</Text>
                            </View>
                          </View>

                          {/* Right Column: Pricing & Radio Button */}
                          {/* No price here: the fare is worked out from the trip and shown on the summary. */}
                          <View className="items-end justify-center self-stretch py-0.5 pl-2">
                            {/* Radio Button Custom Selector */}
                            <View
                              className={`w-5 h-5 rounded-full border items-center justify-center mt-2 ${isSelected ? 'border-[#2CA01C] bg-[#2CA01C]' : 'border-slate-300 bg-white'
                                }`}
                            >
                              {isSelected && (
                                <View className="w-2 h-2 rounded-full bg-white" />
                              )}
                            </View>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Packers & Movers Section */}
                <Text className="text-slate-800 font-bold mb-4" style={{ fontSize: 18, fontWeight: '700' }}>
                  Premium Shifting Services
                </Text>

                <View className="flex-row space-x-3 mb-6">
                  {/* Packers Card */}
                  <View
                    style={{ width: '48%', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.02, shadowRadius: 4, elevation: 1 }}
                    className="bg-white rounded-[24px] border border-slate-100 p-4 justify-between"
                  >
                    <Image
                      source={require('../../assets/n2pics/packunpack.png')}
                      style={{ width: '100%', height: 75 }}
                      contentFit="contain"
                    />
                    <View className="mt-3">
                      <Text className="text-slate-800 font-bold" style={{ fontSize: 14, fontWeight: '600' }}>
                        Packers & Movers
                      </Text>
                      <Text className="text-slate-400 text-[10px] font-semibold mt-0.5">
                        Home & Office Shifting
                      </Text>
                      <View className="flex-row items-center mt-2.5 justify-between">
                        <View className="flex-row items-center">
                          <LucideIcon name="Star" size={10} color="#FBBF24" className="mr-0.5" />
                          <Text className="text-slate-600 text-[9px] font-bold">4.9 (120+)</Text>
                        </View>
                      </View>
                    </View>
                  </View>

                </View>

                {/* Why Choose Section */}
                <Text className="text-slate-800 font-bold mb-4" style={{ fontSize: 18, fontWeight: '700' }}>
                  Why Choose Needs2U?
                </Text>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingRight: 20 }}
                  className="flex-row mb-6"
                >
                  {[
                    { title: 'Verified Partners', desc: 'Secure deliveries', icon: 'ShieldCheck' },
                    { title: 'Insurance Coverage', desc: 'Full transit cover', icon: 'FileText' },
                    { title: 'Live Tracking', desc: 'Real-time location', icon: 'MapPin' },
                    { title: 'Secure Payments', desc: 'Encrypted gateways', icon: 'Lock' },
                    { title: '24x7 Support', desc: 'Quick resolutions', icon: 'PhoneCall' }
                  ].map((item, idx) => (
                    <View
                      key={idx}
                      className="bg-white border border-slate-100/50 rounded-2xl p-3.5 mr-3 items-center text-center shadow-sm"
                      style={{ width: 115 }}
                    >
                      <View className="bg-[#eaf5e8] p-2.5 rounded-full mb-2">
                        <LucideIcon name={item.icon} size={18} color="#2CA01C" />
                      </View>
                      <Text className="text-slate-800 font-bold text-[10px] text-center" numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text className="text-slate-400 text-[8px] text-center mt-0.5" numberOfLines={1}>
                        {item.desc}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* ================= STEP 2: ADDRESS & RANGE ================= */}
            {step === 2 && (
              <View>
                <Text className="text-slate-800 font-bold mb-1" style={{ fontSize: 20, fontWeight: '700' }}>
                  Select Service Range
                </Text>
                <Text className="text-slate-400 text-xs font-semibold mb-5">
                  Choose the delivery coverage distance option
                </Text>

                <View className="flex-row mb-6" style={{ gap: 12 }}>
                  {/* Within City Card */}
                  <TouchableOpacity
                    activeOpacity={0.88}
                    onPress={() => setDeliveryType('within-city')}
                    style={{
                      shadowColor: deliveryType === 'within-city' ? '#2CA01C' : '#000',
                      shadowOffset: { width: 0, height: deliveryType === 'within-city' ? 4 : 1 },
                      shadowOpacity: deliveryType === 'within-city' ? 0.12 : 0.03,
                      shadowRadius: deliveryType === 'within-city' ? 8 : 4,
                      elevation: deliveryType === 'within-city' ? 4 : 1,
                    }}
                    className={`flex-1 p-4 pt-5 pb-4 rounded-[24px] items-center relative overflow-hidden transition-all ${
                      deliveryType === 'within-city'
                        ? 'border-2 border-[#2CA01C] bg-emerald-50/70'
                        : 'border-2 border-slate-200/90 bg-white'
                    }`}
                  >
                    {/* Left Side Accent Color Bar */}
                    <View
                      className={`absolute left-0 top-0 bottom-0 w-2 ${
                        deliveryType === 'within-city' ? 'bg-[#2CA01C]' : 'bg-emerald-400'
                      }`}
                    />

                    {/* Icon Circle */}
                    <View
                      className={`w-12 h-12 rounded-2xl items-center justify-center mb-3 ${
                        deliveryType === 'within-city'
                          ? 'bg-[#2CA01C] shadow-md shadow-emerald-600/30'
                          : 'bg-emerald-50 border border-emerald-100'
                      }`}
                    >
                      <LucideIcon
                        name="Building2"
                        size={22}
                        color={deliveryType === 'within-city' ? '#ffffff' : '#059669'}
                      />
                    </View>

                    {/* Title */}
                    <Text
                      className={`text-center font-extrabold text-[15px] ${
                        deliveryType === 'within-city' ? 'text-slate-900' : 'text-slate-700'
                      }`}
                    >
                      Within City
                    </Text>

                    {/* Description */}
                    <Text
                      className={`text-[10.5px] text-center mt-1 font-medium leading-4 ${
                        deliveryType === 'within-city' ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      Same-day local courier deliveries
                    </Text>
                  </TouchableOpacity>

                  {/* Out of Station Card */}
                  <TouchableOpacity
                    activeOpacity={0.88}
                    onPress={() => setDeliveryType('out-of-station')}
                    style={{
                      shadowColor: deliveryType === 'out-of-station' ? '#2CA01C' : '#000',
                      shadowOffset: { width: 0, height: deliveryType === 'out-of-station' ? 4 : 1 },
                      shadowOpacity: deliveryType === 'out-of-station' ? 0.12 : 0.03,
                      shadowRadius: deliveryType === 'out-of-station' ? 8 : 4,
                      elevation: deliveryType === 'out-of-station' ? 4 : 1,
                    }}
                    className={`flex-1 p-4 pt-5 pb-4 rounded-[24px] items-center relative overflow-hidden transition-all ${
                      deliveryType === 'out-of-station'
                        ? 'border-2 border-[#2CA01C] bg-emerald-50/70'
                        : 'border-2 border-slate-200/90 bg-white'
                    }`}
                  >
                    {/* Left Side Accent Color Bar */}
                    <View
                      className={`absolute left-0 top-0 bottom-0 w-2 ${
                        deliveryType === 'out-of-station' ? 'bg-[#2CA01C]' : 'bg-emerald-400'
                      }`}
                    />

                    {/* Icon Circle */}
                    <View
                      className={`w-12 h-12 rounded-2xl items-center justify-center mb-3 ${
                        deliveryType === 'out-of-station'
                          ? 'bg-[#2CA01C] shadow-md shadow-emerald-600/30'
                          : 'bg-emerald-50 border border-emerald-100'
                      }`}
                    >
                      <LucideIcon
                        name="Compass"
                        size={22}
                        color={deliveryType === 'out-of-station' ? '#ffffff' : '#059669'}
                      />
                    </View>

                    {/* Title */}
                    <Text
                      className={`text-center font-extrabold text-[15px] ${
                        deliveryType === 'out-of-station' ? 'text-slate-900' : 'text-slate-700'
                      }`}
                    >
                      Out of Station
                    </Text>

                    {/* Description */}
                    <Text
                      className={`text-[10.5px] text-center mt-1 font-medium leading-4 ${
                        deliveryType === 'out-of-station' ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      Long-distance cargo shipping
                    </Text>

                    {/* Price Badge */}
                    <View
                      className={`mt-1.5 px-2 py-0.5 rounded-full border ${
                        deliveryType === 'out-of-station'
                          ? 'bg-emerald-100 border-emerald-300'
                          : 'bg-slate-100 border-slate-200'
                      }`}
                    >
                      <Text
                        className={`text-[9px] font-bold ${
                          deliveryType === 'out-of-station' ? 'text-emerald-800' : 'text-slate-500'
                        }`}
                      >
                        +₹300
                      </Text>
                    </View>
                  </TouchableOpacity>
                </View>

                <Text className="text-slate-800 font-bold mb-4" style={{ fontSize: 18, fontWeight: '700' }}>
                  Delivery Addresses
                </Text>

                {/* Saved Address Quick Selector Pills */}
                {savedAddressesList.length > 0 && (
                  <View className="mb-4">
                    <Text className="text-slate-400 font-bold text-[10px] uppercase tracking-wider mb-2">
                      QUICK SELECT SAVED ADDRESS:
                    </Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
                      {savedAddressesList.map((addr, idx) => (
                        <TouchableOpacity
                          key={idx}
                          onPress={() => {
                            if (!pickupAddress) {
                              setPickupAddress(addr.subtitle);
                            } else {
                              setDropAddress(addr.subtitle);
                            }
                          }}
                          className="bg-white border border-slate-200 px-3 py-2 rounded-full mr-2 flex-row items-center shadow-xs active:scale-95"
                        >
                          <LucideIcon name={addr.type === 'home' ? 'Home' : addr.type === 'work' ? 'Briefcase' : addr.type === 'friend' ? 'Users' : 'MapPin'} size={12} color="#083281" className="mr-1.5" />
                          <Text className="text-[#083281] font-bold text-xs mr-1">{addr.title}:</Text>
                          <Text className="text-slate-600 font-semibold text-xs max-w-[140px]" numberOfLines={1}>{addr.subtitle}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {/* Pickup & Dropoff unified container */}
                <View className="bg-white rounded-[24px] p-5 mb-6 border border-slate-100 shadow-sm" style={{ zIndex: 100 }}>
                  {/* Pickup Address Field */}
                  <View className="relative" style={{ zIndex: 60 }}>
                    <Text className="text-slate-700 font-bold text-xs mb-3">
                      PICKUP ADDRESS
                    </Text>
                    <View className="bg-white flex-row items-center px-4 py-2 mb-3 rounded-[28px] border-2 border-[#083281]/30 shadow-lg shadow-slate-900/12">
                      <LucideIcon name="MapPin" size={18} color="#2CA01C" className="mr-3" />
                      <TextInput
                        value={pickupAddress}
                        onChangeText={handlePickupAddressChange}
                        onFocus={() => pickupAddress.length >= 2 && setShowPickupDropdown(true)}
                        placeholder="Search or enter pickup location"
                        placeholderTextColor="#94A3B8"
                        className="flex-1 text-slate-800 text-xs py-2 font-bold"
                      />
                      {isSearchingPickup && (
                        <ActivityIndicator size="small" color="#083281" className="ml-2" />
                      )}
                      {pickupAddress.length > 0 && (
                        <TouchableOpacity
                          onPress={() => {
                            setPickupAddress('');
                            setPickupCoords(null);
                            setShowPickupDropdown(false);
                          }}
                          className="ml-2 p-1"
                        >
                          <LucideIcon name="X" size={14} color="#94A3B8" />
                        </TouchableOpacity>
                      )}
                      <VoiceSearchButton
                        onResult={handlePickupAddressChange}
                      />
                    </View>

                    {/* Instant Pickup Address Dropdown */}
                    {showPickupDropdown && pickupSuggestions.length > 0 && (
                      <View className="bg-white rounded-2xl border border-slate-200 shadow-2xl mb-4 max-h-[220px] overflow-hidden">
                        <ScrollView keyboardShouldPersistTaps="handled">
                          {pickupSuggestions.map((item) => (
                            <TouchableOpacity
                              key={item.id}
                              onPress={() => handleSelectPickupSuggestion(item)}
                              className="flex-row items-center px-4 py-3 border-b border-slate-100 active:bg-slate-50"
                            >
                              <View className={`w-8 h-8 rounded-full items-center justify-center mr-3 ${
                                item.type === 'saved' ? 'bg-[#083281]/10' : item.type === 'popular' ? 'bg-amber-50' : 'bg-emerald-50'
                              }`}>
                                <LucideIcon
                                  name={item.type === 'saved' ? 'Bookmark' : item.type === 'popular' ? 'Sparkles' : 'MapPin'}
                                  size={15}
                                  color={item.type === 'saved' ? '#083281' : item.type === 'popular' ? '#D97706' : '#10B981'}
                                />
                              </View>
                              <View className="flex-1 pr-2">
                                <Text className="text-slate-800 font-bold text-xs" numberOfLines={1}>
                                  {item.title}
                                </Text>
                                <Text className="text-slate-500 text-[11px]">
                                  {item.subtitle}
                                </Text>
                              </View>
                              <Text className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                item.type === 'saved' ? 'bg-[#083281]/10 text-[#083281]' : item.type === 'popular' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
                              }`}>
                                {item.type === 'saved' ? 'SAVED' : item.type === 'popular' ? 'POPULAR' : 'LOCATION'}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      </View>
                    )}

                    <View className="flex-row items-center space-x-4 mt-2">
                      <TouchableOpacity
                        onPress={handleUseCurrentLocation}
                        disabled={isLocating}
                        className="flex-row items-center"
                      >
                        <LucideIcon name="Navigation" size={12} color="#2CA01C" className="mr-1.5" />
                        <Text className="text-[#2CA01C] text-xs font-bold">
                          {isLocating ? 'Locating...' : 'Use Current Location'}
                        </Text>
                      </TouchableOpacity>

                      <Text className="text-slate-300">|</Text>

                      <TouchableOpacity
                        onPress={() => openMapPicker('pickup')}
                        className="flex-row items-center"
                      >
                        <LucideIcon name="MapPin" size={12} color="#083281" className="mr-1.5" />
                        <Text className="text-[#083281] text-xs font-bold">
                          Pin on Map
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Horizontal Divider Line */}
                  <View className="h-[1px] bg-slate-100 my-6" />

                  {/* Drop Address Field */}
                  <View className="relative" style={{ zIndex: 50 }}>
                    <Text className="text-slate-700 font-bold text-xs mb-3">
                      DROPOFF ADDRESS
                    </Text>
                    <View className="bg-white flex-row items-center px-4 py-2 rounded-[28px] border-2 border-[#083281]/30 shadow-lg shadow-slate-900/12">
                      <LucideIcon name="MapPin" size={18} color="#EF4444" className="mr-3" />
                      <TextInput
                        value={dropAddress}
                        onChangeText={handleDropAddressChange}
                        onFocus={() => dropAddress.length >= 2 && setShowDropDropdown(true)}
                        placeholder="Search or enter dropoff destination"
                        placeholderTextColor="#94A3B8"
                        className="flex-1 text-slate-800 text-xs py-2 font-bold"
                      />
                      {isSearchingDrop && (
                        <ActivityIndicator size="small" color="#083281" className="ml-2" />
                      )}
                      {dropAddress.length > 0 && (
                        <TouchableOpacity
                          onPress={() => {
                            setDropAddress('');
                            setDropoffCoords(null);
                            setShowDropDropdown(false);
                          }}
                          className="ml-2 p-1"
                        >
                          <LucideIcon name="X" size={14} color="#94A3B8" />
                        </TouchableOpacity>
                      )}
                      <VoiceSearchButton
                        onResult={handleDropAddressChange}
                      />
                    </View>

                    {/* Instant Dropoff Address Dropdown */}
                    {showDropDropdown && dropSuggestions.length > 0 && (
                      <View className="bg-white rounded-2xl border border-slate-200 shadow-2xl mt-2 max-h-[220px] overflow-hidden">
                        <ScrollView keyboardShouldPersistTaps="handled">
                          {dropSuggestions.map((item) => (
                            <TouchableOpacity
                              key={item.id}
                              onPress={() => handleSelectDropSuggestion(item)}
                              className="flex-row items-center px-4 py-3 border-b border-slate-100 active:bg-slate-50"
                            >
                              <View className={`w-8 h-8 rounded-full items-center justify-center mr-3 ${
                                item.type === 'saved' ? 'bg-[#083281]/10' : item.type === 'popular' ? 'bg-amber-50' : 'bg-red-50'
                              }`}>
                                <LucideIcon
                                  name={item.type === 'saved' ? 'Bookmark' : item.type === 'popular' ? 'Sparkles' : 'MapPin'}
                                  size={15}
                                  color={item.type === 'saved' ? '#083281' : item.type === 'popular' ? '#D97706' : '#EF4444'}
                                />
                              </View>
                              <View className="flex-1 pr-2">
                                <Text className="text-slate-800 font-bold text-xs" numberOfLines={1}>
                                  {item.title}
                                </Text>
                                <Text className="text-slate-500 text-[11px]">
                                  {item.subtitle}
                                </Text>
                              </View>
                              <Text className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                item.type === 'saved' ? 'bg-[#083281]/10 text-[#083281]' : item.type === 'popular' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
                              }`}>
                                {item.type === 'saved' ? 'SAVED' : item.type === 'popular' ? 'POPULAR' : 'LOCATION'}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      </View>
                    )}

                    <TouchableOpacity
                      onPress={() => openMapPicker('dropoff')}
                      className="flex-row items-center mt-2.5 self-start"
                    >
                      <LucideIcon name="MapPin" size={13} color="#EF4444" className="mr-1.5" />
                      <Text className="text-[#EF4444] text-xs font-bold">
                        Pin Dropoff Location on Map
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Map View Section */}
                <View className="bg-white border border-slate-100 shadow-sm rounded-[24px] overflow-hidden mb-6 relative" style={{ height: isTablet ? Math.min(260, layout.maxContentWidth * 0.5) : 260 }}>
                  {!stepSettled ? (
                    <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' }]}>
                      <ActivityIndicator color="#2CA01C" />
                    </View>
                  ) : (
                  <MapView
                    ref={previewMapRef}
                    onMapReady={() => setPreviewMapReady(true)}
                    provider={PROVIDER_DEFAULT}
                    style={StyleSheet.absoluteFill}
                    mapPadding={{ top: 0, right: 0, bottom: 0, left: 0 }}
                    initialRegion={{
                      latitude: pickupCoords?.latitude ?? dropoffCoords?.latitude ?? WHOLE_COUNTRY.latitude,
                      longitude: pickupCoords?.longitude ?? dropoffCoords?.longitude ?? WHOLE_COUNTRY.longitude,
                      latitudeDelta: pickupCoords || dropoffCoords ? 0.04 : WHOLE_COUNTRY_SPAN,
                      longitudeDelta: pickupCoords || dropoffCoords ? 0.04 : WHOLE_COUNTRY_SPAN,
                    }}
                  >
                    {pickupCoords && (
                      <Marker
                        coordinate={pickupCoords}
                        title="Pickup Location"
                        description={pickupAddress}
                        anchor={{ x: 0.5, y: 1.0 }}
                        tracksViewChanges={true}
                      >
                        <MapCustomerMarker label="Pickup" type="pickup" />
                      </Marker>
                    )}
                    {dropoffCoords && (
                      <Marker
                        coordinate={dropoffCoords}
                        title="Dropoff Location"
                        description={dropAddress}
                        anchor={{ x: 0.5, y: 1.0 }}
                        tracksViewChanges={true}
                      >
                        <MapWorkerMarker
                          serviceName={selectedVehicle ? (VEHICLES.find(v => v.id === selectedVehicle)?.name || 'Bike Delivery') : 'Bike Delivery'}
                          categoryName="Delivery & Logistics"
                          vehicleType={selectedVehicle || 'bike'}
                        />
                      </Marker>
                    )}
                    {pickupCoords && dropoffCoords && tripRoute && (
                      <Polyline
                        coordinates={tripRoute.points}
                        strokeColor="#2CA01C"
                        strokeWidth={4}
                      />
                    )}
                  </MapView>
                  )}

                  {/* Overlay Pin Button on Map */}
                  <TouchableOpacity
                    onPress={() => openMapPicker('dropoff')}
                    className="absolute bottom-3 right-3 bg-white/95 px-3.5 py-2 rounded-full border border-slate-200 flex-row items-center shadow-md z-10 active:scale-95"
                  >
                    <LucideIcon name="MapPin" size={14} color="#EF4444" className="mr-1.5" />
                    <Text className="text-slate-800 font-bold text-xs">Pin on Map</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* ================= STEP 3: DATE & TIME ================= */}
            {step === 3 && (
              <View>
                <Text className="text-slate-800 font-bold mb-1" style={{ fontSize: 20, fontWeight: '700' }}>
                  Choose Date & Time
                </Text>
                <Text className="text-slate-400 text-xs font-semibold mb-5">
                  Schedule the pickup time for logistics partner
                </Text>

                <View className="bg-white rounded-[24px] p-5 border border-slate-100 shadow-sm mb-6">
                  {/* Select Date options */}
                  <Text className="text-slate-700 font-bold text-xs mb-3.5">PICKUP DATE</Text>
                  <View className="flex-row mb-6">
                    {[
                      { key: 'Today', label: 'Today', sub: getDynamicDateInfo(0) },
                      { key: 'Tomorrow', label: 'Tomorrow', sub: getDynamicDateInfo(1) },
                      { key: 'Scheduled', label: 'Other Day', sub: getDynamicOtherDayLabel() }
                    ].map((d) => {
                      const isSelected = (d.key === 'Today' && deliveryDate.startsWith('Today')) ||
                                         (d.key === 'Tomorrow' && deliveryDate.startsWith('Tomorrow')) ||
                                         (d.key === 'Scheduled' && !deliveryDate.startsWith('Today') && !deliveryDate.startsWith('Tomorrow'));
                      return (
                        <TouchableOpacity
                          key={d.key}
                          onPress={() => {
                            if (d.key === 'Scheduled') {
                              setDeliveryDate(getDynamicOtherDayLabel());
                            } else if (d.key === 'Today') {
                              setDeliveryDate(`Today (${getDynamicDateInfo(0)})`);
                            } else {
                              setDeliveryDate(`Tomorrow (${getDynamicDateInfo(1)})`);
                            }
                          }}
                          className={`flex-1 p-3 rounded-2xl border items-center mr-2.5 last:mr-0 ${isSelected ? 'border-[#2CA01C] bg-[#eaf5e8]/5 border-2' : 'border-slate-200'
                            }`}
                        >
                          <Text className={`font-bold text-xs ${isSelected ? 'text-[#2CA01C]' : 'text-slate-700'}`}>
                            {d.label}
                          </Text>
                          <Text className="text-slate-400 text-[9px] font-semibold mt-1">
                            {d.key === 'Scheduled' && !deliveryDate.startsWith('Today') && !deliveryDate.startsWith('Tomorrow') ? deliveryDate : d.sub}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Select Time Slots */}
                  <Text className="text-slate-700 font-bold text-xs mb-3.5">TIME SLOT</Text>
                  <View className="space-y-3">
                    {[
                      { key: 'Immediate (10-15 mins)', title: 'Immediate Dispatch', desc: 'Driver will head to your location instantly' },
                      { key: 'Morning (08:00 AM - 12:00 PM)', title: 'Morning (8 AM - 12 PM)', desc: 'Best for standard office deliveries' },
                      { key: 'Afternoon (12:00 PM - 04:00 PM)', title: 'Afternoon (12 PM - 4 PM)', desc: 'Standard business cargo shift' },
                      { key: 'Evening (04:00 PM - 08:00 PM)', title: 'Evening (4 PM - 8 PM)', desc: 'Best for home shifting and unloading' }
                    ].map((t) => {
                      const isSelected = deliveryTimeSlot === t.key;
                      return (
                        <TouchableOpacity
                          key={t.key}
                          onPress={() => setDeliveryTimeSlot(t.key)}
                          className={`p-4 rounded-[18px] border flex-row items-center justify-between ${isSelected ? 'border-[#2CA01C] bg-[#eaf5e8]/5 border-2' : 'border-slate-200'
                            }`}
                        >
                          <View className="flex-1 mr-2">
                            <Text className={`font-bold text-xs ${isSelected ? 'text-[#2CA01C]' : 'text-slate-800'}`}>
                              {t.title}
                            </Text>
                            <Text className="text-slate-400 text-[10px] font-medium mt-0.5">
                              {t.desc}
                            </Text>
                          </View>
                          <View
                            className={`w-4 h-4 rounded-full border items-center justify-center ${isSelected ? 'border-[#2CA01C] bg-[#2CA01C]' : 'border-slate-300'
                              }`}
                          >
                            {isSelected && <View className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </View>
            )}

            {/* ================= STEP 4: CARGO DETAILS & RECEIVER ================= */}
            {step === 4 && (
              <View>
                {/* What cannot be sent, as a slider. The declaration for it
                    is at the end of the goods details below. */}
                <ProhibitedItemsSlider />

                {/* Receiver Info */}
                <Text className="text-slate-800 font-bold mb-4" style={{ fontSize: 18, fontWeight: '700' }}>
                  Receiver Details
                </Text>

                <View className="bg-white rounded-[24px] p-5 mb-5 border border-slate-100 shadow-sm">
                  {/* Same Details Checkbox */}
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={handleSameDetailsToggle}
                    className="flex-row items-center mb-4"
                  >
                    <View className={`w-5 h-5 rounded border items-center justify-center mr-2.5 ${
                      useSameDetails ? 'bg-[#2CA01C] border-[#2CA01C]' : 'border-slate-300 bg-white'
                    }`}>
                      {useSameDetails && (
                        <LucideIcon name="Check" size={12} color="#ffffff" />
                      )}
                    </View>
                    <Text className="text-slate-700 font-bold text-xs">
                      Receiver is same as sender (me)
                    </Text>
                  </TouchableOpacity>

                  {/* Horizontal Divider Line */}
                  <View className="h-[1px] bg-slate-100 mb-5" />

                  {/* Receiver Name Field */}
                  <View>
                    <Text className="text-slate-700 font-bold text-xs mb-3">
                      RECEIVER NAME
                    </Text>
                    <View className="flex-row items-center bg-slate-50 border border-slate-200/60 rounded-2xl px-4 py-1.5">
                      <LucideIcon name="User" size={16} color="#64748B" className="mr-2.5" />
                      <TextInput
                        value={receiverName}
                        onChangeText={setReceiverName}
                        placeholder="Enter receiver's name"
                        placeholderTextColor="#94A3B8"
                        className="flex-1 text-slate-800 text-xs py-2 font-bold"
                      />
                    </View>
                  </View>

                  {/* Horizontal Divider Line */}
                  <View className="h-[1px] bg-slate-100 my-5" />

                  {/* Mobile Number Field */}
                  <View>
                    <Text className="text-slate-700 font-bold text-xs mb-3">
                      MOBILE NUMBER
                    </Text>
                    <View className="flex-row items-center bg-slate-50 border border-slate-200/60 rounded-2xl px-4 py-1.5">
                      <LucideIcon name="Phone" size={16} color="#64748B" className="mr-2.5" />
                      <TextInput
                        value={receiverMobile}
                        onChangeText={(text) => setReceiverMobile(text.replace(/[^0-9]/g, ''))}
                        placeholder="10-digit mobile number"
                        placeholderTextColor="#94A3B8"
                        keyboardType="phone-pad"
                        maxLength={10}
                        className="flex-1 text-slate-800 text-xs py-2 font-bold"
                      />
                    </View>
                  </View>
                </View>

                {/* Cargo Info */}
                <Text className="text-slate-800 font-bold mb-4" style={{ fontSize: 18, fontWeight: '700' }}>
                  Cargo Details
                </Text>

                <View className="bg-white rounded-[24px] p-5 mb-6 border border-slate-100 shadow-sm">
                  {/* Select Goods Type */}
                  <Text className="text-slate-700 font-bold text-xs mb-3">GOODS TYPE</Text>
                  {/* Trigger Button */}
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => setShowGoodsDropdown(!showGoodsDropdown)}
                    className="flex-row items-center justify-between bg-slate-50 border border-slate-200/60 rounded-2xl px-4 py-3.5 mb-4 active:scale-[0.99]"
                  >
                    <View className="flex-row items-center" style={{ gap: 10 }}>
                      <LucideIcon
                        name={GOODS_TYPES.find((x) => x.name === goodsType)?.icon || 'Package'}
                        size={16}
                        color="#64748B"
                      />
                      <Text className={`font-bold text-xs ${goodsType ? 'text-slate-800' : 'text-slate-400'}`}>
                        {goodsType || 'Select Goods Type'}
                      </Text>
                    </View>
                    <LucideIcon
                      name={showGoodsDropdown ? 'ChevronUp' : 'ChevronDown'}
                      size={16}
                      color="#64748B"
                    />
                  </TouchableOpacity>

                  {/* Dropdown Options List */}
                  {showGoodsDropdown && (
                    <View className="bg-white border border-slate-100/80 rounded-2xl p-2.5 mb-4 shadow-lg shadow-slate-100/10">
                      {GOODS_TYPES.map((type) => {
                        const isSelected = goodsType === type.name;
                        return (
                          <TouchableOpacity
                            key={type.name}
                            onPress={() => {
                              setGoodsType(type.name);
                              setShowGoodsDropdown(false);
                            }}
                            className={`flex-row items-center justify-between px-3.5 py-2.5 rounded-xl ${
                              isSelected ? 'bg-[#eaf5e8]/50' : 'bg-transparent'
                            }`}
                          >
                            <View className="flex-row items-center" style={{ gap: 10 }}>
                              <LucideIcon
                                name={type.icon}
                                size={14}
                                color={isSelected ? '#2CA01C' : '#64748B'}
                              />
                              <Text className={`font-bold text-xs ${isSelected ? 'text-[#2CA01C]' : 'text-slate-700'}`}>
                                {type.name}
                              </Text>
                            </View>
                            {isSelected && (
                              <LucideIcon name="Check" size={14} color="#2CA01C" />
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}

                  {goodsType === 'Others' && (
                    <View className="mb-4">
                      <Text className="text-slate-700 font-bold text-xs mb-2">SPECIFY GOODS TYPE</Text>
                      <View className="flex-row items-center bg-slate-50 border border-slate-200/60 rounded-2xl px-4 py-1.5">
                        <LucideIcon name="Edit" size={14} color="#64748B" className="mr-2" />
                        <TextInput
                          value={customMaterialName}
                          onChangeText={setCustomMaterialName}
                          placeholder="e.g. Books, Steel Plates, etc."
                          placeholderTextColor="#94A3B8"
                          className="flex-1 text-slate-800 text-xs py-2 font-bold"
                        />
                      </View>
                    </View>
                  )}

                  {/* Weight and Packages */}
                  <View className="flex-row space-x-3 mb-4">
                    <View className="flex-1">
                      <Text className="text-slate-700 font-bold text-xs mb-2">WEIGHT (KG)</Text>
                      <View className="flex-row items-center bg-slate-50 border border-slate-200/60 rounded-2xl px-4 py-1.5">
                        <LucideIcon name="Scale" size={14} color="#64748B" className="mr-2" />
                        <TextInput
                          value={weight ? weight.toString() : ''}
                          onChangeText={(val) => {
                            const parsed = parseFloat(val);
                            setWeight(isNaN(parsed) ? 0 : parsed);
                          }}
                          keyboardType="numeric"
                          placeholder="e.g. 90"
                          placeholderTextColor="#94A3B8"
                          className="flex-1 text-slate-800 text-xs py-2 font-bold"
                        />
                      </View>
                    </View>
                    <View className="flex-1">
                      <Text className="text-slate-700 font-bold text-xs mb-2">PACKAGES</Text>
                      <View className="flex-row items-center bg-slate-50 border border-slate-200/60 rounded-2xl px-4 py-1.5">
                        <LucideIcon name="Package" size={14} color="#64748B" className="mr-2" />
                        <TextInput
                          value={packages ? packages.toString() : ''}
                          onChangeText={(val) => {
                            const parsed = parseInt(val);
                            setPackages(isNaN(parsed) ? 0 : parsed);
                          }}
                          keyboardType="numeric"
                          placeholder="e.g. 1"
                          placeholderTextColor="#94A3B8"
                          className="flex-1 text-slate-800 text-xs py-2 font-bold"
                        />
                      </View>
                    </View>
                  </View>

                  {/* Too heavy for the vehicle chosen: what to upgrade to. */}
                  {isOverweight && selectedVehicleInfo && (
                    <View className="bg-red-50 border border-red-200 rounded-2xl p-3.5 mb-4">
                      <View className="flex-row items-start">
                        <LucideIcon name="AlertTriangle" size={16} color="#DC2626" className="mr-2.5 mt-0.5" />
                        <View className="flex-1">
                          <Text className="text-red-700 font-extrabold text-xs">
                            Too heavy for {selectedVehicleInfo.name}
                          </Text>
                          <Text className="text-red-600 text-[11px] font-semibold mt-1 leading-4">
                            {suggestedVehicle
                              ? `${weight} kg is over its limit (${selectedVehicleInfo.capacity}). We suggest ${suggestedVehicle.name}, which carries ${suggestedVehicle.capacity.toLowerCase()}.`
                              : `${weight} kg is more than our largest vehicle can carry (7 Ton). Please split the load into more than one booking.`}
                          </Text>
                        </View>
                      </View>
                      {suggestedVehicle && (
                        <TouchableOpacity
                          onPress={upgradeToSuggestedVehicle}
                          accessibilityRole="button"
                          className="flex-row items-center bg-white border border-red-200 rounded-xl p-2.5 mt-3"
                        >
                          <Image source={suggestedVehicle.image} style={{ width: 46, height: 30, marginRight: 10 }} contentFit="contain" />
                          <View className="flex-1">
                            <Text className="text-slate-800 font-extrabold text-xs">Upgrade to {suggestedVehicle.name}</Text>
                            <Text className="text-slate-400 text-[10px] font-bold mt-0.5">{suggestedVehicle.capacity}</Text>
                          </View>
                          <LucideIcon name="ArrowUpCircle" size={20} color="#2CA01C" />
                        </TouchableOpacity>
                      )}
                    </View>
                  )}

                  {/* Valuation */}
                  <View className="mb-4">
                    <Text className="text-slate-700 font-bold text-xs mb-2">DECLARED CARGO VALUE</Text>
                    <View className="flex-row items-center bg-slate-50 border border-slate-200/60 rounded-2xl px-4 py-1.5">
                      <Text className="text-slate-500 font-bold text-xs mr-2">₹</Text>
                      <TextInput
                        value={goodsValue}
                        onChangeText={setGoodsValue}
                        keyboardType="numeric"
                        placeholder="e.g. 5000"
                        placeholderTextColor="#94A3B8"
                        className="flex-1 text-slate-800 text-xs py-2 font-bold"
                      />
                    </View>
                  </View>

                  {/* Declaration: needed before the booking can go on. */}
                  <TouchableOpacity
                    onPress={() => setDeclaredNoProhibited(!declaredNoProhibited)}
                    activeOpacity={0.8}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: declaredNoProhibited }}
                    className={`flex-row items-start rounded-2xl p-3.5 border ${declaredNoProhibited ? 'bg-[#eaf5e8] border-[#2CA01C]' : 'bg-slate-50 border-slate-200'}`}
                  >
                    <View className={`w-5 h-5 rounded-md border-2 items-center justify-center mr-3 mt-0.5 ${declaredNoProhibited ? 'bg-[#2CA01C] border-[#2CA01C]' : 'bg-white border-slate-300'}`}>
                      {declaredNoProhibited && <LucideIcon name="Check" size={13} color="#ffffff" />}
                    </View>
                    <View className="flex-1">
                      <Text className="text-slate-800 font-extrabold text-xs">I declare there are no illegal or prohibited items</Text>
                      <Text className="text-slate-500 text-[10px] font-medium mt-1 leading-4">
                        My consignment has none of the items shown above, and what I have entered about the goods is true. I am responsible for what I send.
                      </Text>
                    </View>
                  </TouchableOpacity>
                </View>

                {/* Shifting Helpers (optional counter) */}
                {selectedVehicle && selectedVehicle !== 'bike' && (
                  <View className="mb-6 bg-white rounded-[24px] p-5 border border-slate-100 shadow-sm">
                    <View className="flex-row justify-between items-center mb-3">
                      <Text className="text-slate-800 font-bold text-sm">Shifting Helpers</Text>
                      <View className="bg-[#eaf5e8] border border-[#2CA01C] px-2 py-0.5 rounded-full">
                        <Text className="text-[#2CA01C] text-[9px] font-bold">₹500 / Helper</Text>
                      </View>
                    </View>
                    <Text className="text-slate-400 text-xs leading-4 mb-4">
                      Add verified loaders/packers to assist in loading and unloading goods.
                    </Text>

                    <View className="flex-row items-center justify-between">
                      <View className="flex-row items-center bg-slate-50 border border-slate-100 rounded-full p-1 shadow-inner">
                        <TouchableOpacity
                          onPress={() => {
                            if (numWorkers > 0) {
                              setNumWorkers(prev => prev - 1);
                              if (numWorkers === 1) setIsPackersAndMovers(false);
                            }
                          }}
                          className="bg-white border border-slate-200 w-8 h-8 rounded-full items-center justify-center active:bg-slate-100 shadow-sm"
                        >
                          <LucideIcon name="Minus" size={14} color="#1E293B" />
                        </TouchableOpacity>
                        <Text className="text-slate-800 font-bold text-base mx-3 w-6 text-center">
                          {numWorkers}
                        </Text>
                        <TouchableOpacity
                          onPress={() => {
                            setNumWorkers(prev => prev + 1);
                            setIsPackersAndMovers(true);
                          }}
                          className="bg-[#2CA01C] w-8 h-8 rounded-full items-center justify-center active:bg-[#248817] shadow-md shadow-emerald-200"
                        >
                          <LucideIcon name="Plus" size={14} color="#FFFFFF" />
                        </TouchableOpacity>
                      </View>

                      <Text className="text-[#2CA01C] font-bold text-sm">
                        ₹{(numWorkers * 500).toFixed(2)}
                      </Text>
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* ================= STEP 5: BOOKING REVIEW ================= */}
            {step === 5 && (
              <View>
                <Text style={{ color: '#0f172a', fontSize: 20, fontWeight: '700' }}>Review Booking</Text>
                <Text style={{ color: '#64748b', fontSize: 12.5, fontWeight: '500', marginTop: 3, marginBottom: 18 }}>
                  Check the details below before you pay
                </Text>

                {/* Route: pickup to drop, with the trip distance */}
                <View style={reviewCard}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                    <Text style={reviewCardTitle}>Route</Text>
                    <View style={{ backgroundColor: '#F1F5F9', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                      <Text style={{ color: '#334155', fontSize: 11, fontWeight: '700' }}>{calculatedDistance} km</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row' }}>
                    {/* Pickup dot, line, drop dot */}
                    <View style={{ alignItems: 'center', marginRight: 12, paddingTop: 3 }}>
                      <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: '#2CA01C', borderWidth: 2.5, borderColor: '#D5EFD0' }} />
                      <View style={{ flex: 1, width: 2, backgroundColor: '#E2E8F0', marginVertical: 3 }} />
                      <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: '#EF4444', borderWidth: 2.5, borderColor: '#FBD5D5' }} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#94a3b8', fontSize: 11, fontWeight: '600' }}>Pickup</Text>
                      <Text style={{ color: '#0f172a', fontSize: 13.5, fontWeight: '600', marginTop: 2, lineHeight: 19 }}>{pickupAddress}</Text>
                      <View style={{ height: 16 }} />
                      <Text style={{ color: '#94a3b8', fontSize: 11, fontWeight: '600' }}>Drop</Text>
                      <Text style={{ color: '#0f172a', fontSize: 13.5, fontWeight: '600', marginTop: 2, lineHeight: 19 }}>{dropAddress}</Text>
                    </View>
                  </View>
                </View>

                {/* Everything else about the booking */}
                <View style={[reviewCard, { paddingVertical: 5 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}>
                    <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                      <LucideIcon name="UserCheck" size={16} color="#475569" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#94a3b8', fontSize: 11, fontWeight: '600' }}>Receiver</Text>
                      <Text style={{ color: '#0f172a', fontSize: 13.5, fontWeight: '600', marginTop: 2 }}>{receiverName}</Text>
                      <Text style={{ color: '#94a3b8', fontSize: 11, fontWeight: '500', marginTop: 2 }}>{receiverMobile}</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}>
                    <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                      <LucideIcon name="Clock" size={16} color="#475569" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#94a3b8', fontSize: 11, fontWeight: '600' }}>Pickup time</Text>
                      <Text style={{ color: '#0f172a', fontSize: 13.5, fontWeight: '600', marginTop: 2 }}>{deliveryDate}</Text>
                      <Text style={{ color: '#94a3b8', fontSize: 11, fontWeight: '500', marginTop: 2 }}>{deliveryTimeSlot}</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}>
                    <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                      <LucideIcon name="Package" size={16} color="#475569" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#94a3b8', fontSize: 11, fontWeight: '600' }}>Goods</Text>
                      <Text style={{ color: '#0f172a', fontSize: 13.5, fontWeight: '600', marginTop: 2 }}>{goodsType === 'Others' ? customMaterialName : goodsType}</Text>
                      <Text style={{ color: '#94a3b8', fontSize: 11, fontWeight: '500', marginTop: 2 }}>{weight} kg · {packages} {packages === 1 ? 'package' : 'packages'} · Declared value ₹{Number(goodsValue || 0).toFixed(2)}</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 13, borderBottomWidth: isPackersAndMovers && numWorkers > 0 ? 1 : 0, borderBottomColor: '#F1F5F9' }}>
                    <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                      <LucideIcon name="Truck" size={16} color="#475569" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#94a3b8', fontSize: 11, fontWeight: '600' }}>Vehicle</Text>
                      <Text style={{ color: '#0f172a', fontSize: 13.5, fontWeight: '600', marginTop: 2 }}>{getVehicleDisplayName(selectedVehicle)}</Text>
                      <Text style={{ color: '#94a3b8', fontSize: 11, fontWeight: '500', marginTop: 2 }}>{getVehicleCapacity(selectedVehicle)}</Text>
                    </View>
                  </View>
                  {isPackersAndMovers && numWorkers > 0 && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 13 }}>
                      <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                        <LucideIcon name="Users" size={16} color="#475569" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: '#94a3b8', fontSize: 11, fontWeight: '600' }}>Shifting helpers</Text>
                        <Text style={{ color: '#0f172a', fontSize: 13.5, fontWeight: '600', marginTop: 2 }}>{numWorkers} {numWorkers === 1 ? 'helper' : 'helpers'}</Text>
                      </View>
                    </View>
                  )}
                </View>

                {/* The bill, below the details, as on a normal booking: one
                    "Total Bill" row that opens the price details when tapped. */}
                <TouchableOpacity
                  onPress={() => setIsReviewBillOpen(!isReviewBillOpen)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={isReviewBillOpen ? 'Hide price details' : 'Show price details'}
                  style={[reviewCard, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: isReviewBillOpen ? 0 : 24, borderBottomLeftRadius: isReviewBillOpen ? 0 : 20, borderBottomRightRadius: isReviewBillOpen ? 0 : 20 }]}
                >
                  <View>
                    <Text style={{ color: '#0f172a', fontSize: 14.5, fontWeight: '700' }}>Total Bill</Text>
                    <Text style={{ color: '#94a3b8', fontSize: 10.5, fontWeight: '600', marginTop: 2 }}>{isReviewBillOpen ? 'Tap to hide price details' : 'Tap to view price details'}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={{ color: '#083281', fontSize: 19, fontWeight: '800', marginRight: 6 }}>₹{Number(calculatePrice() || 0).toFixed(2)}</Text>
                    <LucideIcon name={isReviewBillOpen ? 'ChevronUp' : 'ChevronDown'} size={18} color="#083281" />
                  </View>
                </TouchableOpacity>

                {isReviewBillOpen && (
                  <View style={[reviewCard, { borderTopWidth: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0, paddingTop: 4, marginBottom: 24 }]}>
                    {fareLines.map((line) => (
                      <View key={line.label} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 }}>
                        <Text style={{ color: '#64748b', fontSize: 12.5, fontWeight: '500', flex: 1, marginRight: 12 }}>{line.label}</Text>
                        <Text style={{ color: '#334155', fontSize: 12.5, fontWeight: '700' }}>₹{Number(line.amount).toFixed(2)}</Text>
                      </View>
                    ))}
                    <View style={{ height: 1, backgroundColor: '#E2E8F0', marginVertical: 8 }} />
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ color: '#0f172a', fontSize: 13.5, fontWeight: '800' }}>Total Amount</Text>
                      <Text style={{ color: '#083281', fontSize: 16, fontWeight: '800' }}>₹{Number(calculatePrice() || 0).toFixed(2)}</Text>
                    </View>
                    <Text style={{ color: '#94a3b8', fontSize: 10.5, fontWeight: '500', marginTop: 6 }}>Taxes are included in the fare. Any wallet offer or cash on delivery fee is added on the next step.</Text>
                  </View>
                )}
              </View>
            )}

            {/* ================= STEP 6: PAYMENT METHOD ================= */}
            {step === 6 && (
              <View>
                <Text className="text-slate-800 font-bold mb-1" style={{ fontSize: 20, fontWeight: '700' }}>
                  Select Payment Method
                </Text>
                <Text className="text-slate-400 text-xs font-semibold mb-5">
                  Choose the payment option to finalize booking
                </Text>

                <View className="bg-white rounded-[24px] p-5 border border-slate-100 shadow-sm mb-6">
                  {/* Select Payment Method option */}
                  <Text className="text-slate-700 font-bold text-xs mb-3.5">PAYMENT OPTIONS</Text>

                  <View className="space-y-3">
                    {[
                      { key: 'wallet', title: 'Needs2U Wallet', sub: withCharge('wallet', walletOfferSaving > 0 ? `Save ₹${walletOfferSaving.toFixed(2)} on this delivery` : 'Instant payment deduction'), icon: 'Wallet', badge: walletOffer ? walletOfferLabel(walletOffer) : 'Popular' },
                      { key: 'upi', title: 'UPI / NetBanking', sub: withCharge('upi', 'Pay securely via UPI apps'), icon: 'Smartphone' },
                      { key: 'card', title: 'Credit / Debit Cards', sub: withCharge('card', 'Visa, MasterCard, RuPay cards'), icon: 'CreditCard' },
                      ...(codEnabled
                        ? [{
                            key: 'cod',
                            title: 'Cash on Delivery',
                            sub: vehicleAdvance > 0
                              ? `Pay ₹${vehicleAdvance.toFixed(2)} advance online now, the rest in cash on delivery`
                              : 'Pay in cash when your goods are delivered',
                            icon: 'Banknote',
                            badge: paymentChargeBadge(paymentCharges, 'cod') || undefined,
                          }]
                        : []),
                    ].map((p: { key: string; title: string; sub: string; icon: string; badge?: string }) => {
                      const isSelected = paymentMethod === p.key;
                      return (
                        <TouchableOpacity
                          key={p.key}
                          onPress={() => setPaymentMethod(p.key)}
                          className={`p-4 rounded-[18px] border flex-row items-center justify-between ${isSelected ? 'border-[#2CA01C] bg-[#eaf5e8]/5 border-2' : 'border-slate-200'
                            }`}
                        >
                          <View className="flex-row items-center flex-1 mr-2">
                            <View className={`p-2.5 rounded-full mr-3.5 ${isSelected ? 'bg-[#eaf5e8]' : 'bg-slate-50'}`}>
                              <LucideIcon name={p.icon} size={16} color={isSelected ? '#2CA01C' : '#64748B'} />
                            </View>
                            <View className="flex-1">
                              <View className="flex-row items-center">
                                <Text className={`font-bold text-xs ${isSelected ? 'text-[#2CA01C]' : 'text-slate-800'}`}>
                                  {p.title}
                                </Text>
                                {p.badge && (
                                  <View className="bg-[#2CA01C] px-1.5 py-0.5 rounded-full ml-2">
                                    <Text className="text-white text-[8px] font-bold">{p.badge}</Text>
                                  </View>
                                )}
                              </View>
                              <Text className="text-slate-400 text-[10px] font-medium mt-0.5">
                                {p.sub}
                              </Text>
                            </View>
                          </View>
                          <View
                            className={`w-4 h-4 rounded-full border items-center justify-center ${isSelected ? 'border-[#2CA01C] bg-[#2CA01C]' : 'border-slate-300'
                              }`}
                          >
                            {isSelected && <View className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* What will actually be charged for the chosen method */}
                  <View className="mt-5 pt-4 border-t border-slate-100">
                    <View className="flex-row justify-between items-center">
                      <Text className="text-slate-500 font-semibold text-xs">Delivery fare</Text>
                      <Text className="text-slate-800 font-bold text-xs">₹{Number(calculatePrice() || 0).toFixed(2)}</Text>
                    </View>
                    {methodCharge > 0 && (
                      <View className="flex-row justify-between items-center mt-2">
                        <Text className="text-slate-500 font-semibold text-xs">{paymentChargeLabel(paymentMethod)}</Text>
                        <Text className="text-amber-600 font-bold text-xs">+₹{methodCharge.toFixed(2)}</Text>
                      </View>
                    )}
                    {walletDiscount > 0 && (
                      <View className="flex-row justify-between items-center mt-2">
                        <Text className="text-emerald-600 font-semibold text-xs">Wallet Offer ({walletOfferLabel(walletOffer)})</Text>
                        <Text className="text-emerald-600 font-bold text-xs">-₹{walletDiscount.toFixed(2)}</Text>
                      </View>
                    )}
                    <View className="flex-row justify-between items-center mt-3">
                      <Text className="text-slate-800 font-extrabold text-sm">Total</Text>
                      <Text className="text-[#2CA01C] font-extrabold text-base">₹{(Number(calculatePrice() || 0) + methodCharge - walletDiscount).toFixed(2)}</Text>
                    </View>
                    {codAdvance > 0 && (
                      <>
                        <View className="flex-row justify-between items-center mt-2">
                          <Text className="text-slate-700 font-semibold text-xs">Advance (pay online now)</Text>
                          <Text className="text-slate-800 font-bold text-xs">₹{codAdvance.toFixed(2)}</Text>
                        </View>
                        <View className="flex-row justify-between items-center mt-2">
                          <Text className="text-slate-500 font-semibold text-xs">Pay in cash on delivery</Text>
                          <Text className="text-slate-600 font-bold text-xs">₹{codAfterDelivery.toFixed(2)}</Text>
                        </View>
                      </>
                    )}
                  </View>
                </View>
              </View>
            )}
          </Animated.View>
        </KeyboardAwareScrollView>

        {/* Floating Bottom Booking Summary (if vehicle is selected, styled as a premium drawer) */}
        {selectedVehicle && (
          <View
            className="absolute bottom-0 left-0 right-0 bg-white border-t border-slate-100 shadow-2xl p-5"
            style={{
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              paddingBottom: Math.max(insets.bottom, 20),
              shadowColor: '#000',
              shadowOffset: { width: 0, height: -8 },
              shadowOpacity: 0.08,
              shadowRadius: 12,
              elevation: 8
            }}
          >
            {/* Quick summary line (only on selection/dates screens) */}
            {step < 5 && (
              <View className="flex-row justify-between items-center mb-4 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                <View className="flex-row items-center">
                  <Image
                    source={getVehicleImage(selectedVehicle)}
                    style={{ width: 44, height: 30, marginRight: 10 }}
                    contentFit="contain"
                  />
                  <View>
                    <Text className="text-slate-800 font-bold text-xs">
                      {getVehicleDisplayName(selectedVehicle)}
                    </Text>
                    <Text className="text-slate-400 text-[9px] font-bold">
                      CAP: {getVehicleCapacity(selectedVehicle)}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* Main Action Button */}
            <TouchableOpacity
              onPress={step === 6 ? handleFinalizeBooking : handleNextStep}
              disabled={
                (step === 1 && !selectedVehicle) ||
                (step === 4 && (
                  !goodsType ||
                  (goodsType === 'Others' && !customMaterialName.trim()) ||
                  !weight || weight <= 0 ||
                  !packages || packages <= 0 ||
                  !goodsValue || parseFloat(goodsValue) <= 0 ||
                  !selectedVehicle || !declaredNoProhibited
                ))
              }
              className={`rounded-2xl py-4 items-center justify-center shadow-lg flex-row ${((step === 1 && !selectedVehicle) ||
                (step === 4 && (
                  !goodsType ||
                  (goodsType === 'Others' && !customMaterialName.trim()) ||
                  !weight || weight <= 0 ||
                  !packages || packages <= 0 ||
                  !goodsValue || parseFloat(goodsValue) <= 0 ||
                  !selectedVehicle || !declaredNoProhibited
                )))
                ? 'bg-slate-200'
                : 'bg-[#2CA01C] shadow-emerald-100 active:bg-[#248817]'
                }`}
            >
              <Text className="text-white font-extrabold text-sm mr-2">
                {step === 6
                  ? 'Pay Now'
                  : step === 5
                    ? 'Proceed to Payment'
                    : 'Continue'}
              </Text>
              <LucideIcon name="ArrowRight" size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>

      {/* Payment Simulation Processing Modal */}
      <Modal
        visible={isProcessingPayment}
        transparent
        animationType="fade"
      >
        <View className="flex-1 bg-slate-900/70 justify-center items-center" style={{ backgroundColor: 'rgba(15, 23, 42, 0.7)' }}>
          <View className="bg-white rounded-[24px] p-8 w-[80%] max-w-[300px] items-center shadow-2xl">
            {paymentStep === 'success' ? (
              <View className="items-center">
                <View className="bg-emerald-100 p-4 rounded-full mb-4">
                  <LucideIcon name="Check" size={40} color="#059669" />
                </View>
                <Text className="text-slate-800 font-extrabold text-base mb-1">Booking Confirmed!</Text>
                <Text className="text-slate-400 text-xs text-center">Your delivery order has been placed...</Text>
              </View>
            ) : (
              <View className="items-center">
                <View className="mb-4">
                  <ActivityIndicator size="large" color="#2CA01C" />
                </View>
                <Text className="text-slate-800 font-extrabold text-base mb-1">
                  {paymentStep === 'init'
                    ? 'Initializing Payment...'
                    : 'Processing Payment...'}
                </Text>
                <Text className="text-slate-400 text-xs text-center">Please do not close the app</Text>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Full-Screen Interactive Map Pin Picker Modal */}
      <Modal
        visible={isMapPickerOpen}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setIsMapPickerOpen(false)}
      >
        <SafeAreaView className="flex-1 bg-slate-900">
          <View className="flex-1 relative">
            {/* Interactive Map View */}
            <MapView
              provider={PROVIDER_DEFAULT}
              style={StyleSheet.absoluteFill}
              region={pickerRegion}
              onRegionChangeComplete={(region) => {
                setPickerRegion(region);
                reverseGeocodePickerCoords(region.latitude, region.longitude);
              }}
            >
            </MapView>

            {/* Fixed Center Pin Marker (Stays locked at center while map pans) */}
            <View className="absolute top-1/2 left-1/2 -mt-10 -ml-12 items-center justify-center z-30" style={{ pointerEvents: 'none' }}>
              <View className="items-center">
                <View className={`px-3 py-1 rounded-full shadow-lg mb-1 ${
                  mapPickerTarget === 'dropoff' ? 'bg-[#EF4444]' : 'bg-[#2CA01C]'
                }`}>
                  <Text className="text-white text-[10px] font-extrabold uppercase">
                    {mapPickerTarget === 'dropoff' ? 'Drop Location' : 'Pickup Location'}
                  </Text>
                </View>
                <LucideIcon
                  name="MapPin"
                  size={38}
                  color={mapPickerTarget === 'dropoff' ? '#EF4444' : '#2CA01C'}
                />
                <View className="w-2.5 h-1 bg-slate-900/40 rounded-full mt-0.5" />
              </View>
            </View>

            {/* Header Bar Overlay */}
            <View style={{ top: 16 + insets.top }} className="absolute left-4 right-4 flex-row items-center justify-between z-40">
              <TouchableOpacity
                onPress={() => setIsMapPickerOpen(false)}
                className="w-10 h-10 bg-white rounded-full items-center justify-center shadow-lg border border-slate-200"
              >
                <LucideIcon name="X" size={20} color="#0F172A" />
              </TouchableOpacity>

              <View className="bg-white/95 px-4 py-2 rounded-full border border-slate-200 shadow-md">
                <Text className="text-slate-800 font-bold text-xs">
                  Drag map to place pin
                </Text>
              </View>
            </View>

            {/* Bottom Address Confirmation Card */}
            <View style={{ bottom: 24 + Math.max(insets.bottom, 20) }} className="absolute left-4 right-4 bg-white rounded-[24px] p-5 shadow-2xl border border-slate-100 z-40">
              <View className="flex-row items-center mb-3.5">
                <View className={`w-9 h-9 rounded-full items-center justify-center mr-3 ${
                  mapPickerTarget === 'dropoff' ? 'bg-red-50' : 'bg-emerald-50'
                }`}>
                  <LucideIcon
                    name="MapPin"
                    size={20}
                    color={mapPickerTarget === 'dropoff' ? '#EF4444' : '#2CA01C'}
                  />
                </View>
                <View className="flex-1 pr-2">
                  <Text className="text-slate-400 font-bold text-[10px] uppercase">
                    SELECTED {mapPickerTarget === 'dropoff' ? 'DROPOFF' : 'PICKUP'} LOCATION
                  </Text>
                  {isGeocodingPin ? (
                    <ActivityIndicator size="small" color="#083281" className="self-start mt-1" />
                  ) : (
                    <Text className="text-slate-800 font-extrabold text-xs mt-0.5">
                      {pickerAddressText}
                    </Text>
                  )}
                </View>
              </View>

              <TouchableOpacity
                onPress={handleConfirmPinLocation}
                className={`w-full py-4 rounded-2xl items-center justify-center shadow-lg active:scale-95 ${
                  mapPickerTarget === 'dropoff' ? 'bg-[#EF4444]' : 'bg-[#2CA01C]'
                }`}
              >
                <Text className="text-white font-extrabold text-sm">
                  Confirm {mapPickerTarget === 'dropoff' ? 'Dropoff' : 'Pickup'} Location
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
};

export default DeliveryFlowScreen;
