import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Image,
  Modal,
  Animated,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { RootStackScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { useStore } from '../store/useStore';
import { useTranslation } from '../constants/translations';
import { LinearGradient } from 'expo-linear-gradient';
import { useResponsive } from '../lib/useResponsive';
import MapView, { Marker, Polyline, PROVIDER_DEFAULT } from 'react-native-maps';
import { loadAddressesFromStorage, saveOrUpdateAddress, AddressItem } from '../utils/addressManager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { MapCustomerMarker } from '../components/MapCustomerMarker';
import { MapWorkerMarker } from '../components/MapWorkerMarker';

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

const RESTRICTED_ITEMS = [
  'Dry Ice',
  'Flammables',
  'Explosives',
  'Pets & Animals',
  'Illegal Goods',
  'Narcotics',
  'Hazardous Goods',
  'Currencies & Coins',
  'Precious Jewellery'
];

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
  const { width: screenWidth, spacing, layout, typography, isTablet } = useResponsive();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { cart, user, location: storeLocation, userCoordinates, addBooking } = useStore();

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
  const [weight, setWeight] = useState<number>(90);
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleType>(null);
  const [goodsType, setGoodsType] = useState<string | null>(null);
  const [customMaterialName, setCustomMaterialName] = useState<string>('');
  const [goodsValue, setGoodsValue] = useState<string>('');
  const [restrictedExpanded, setRestrictedExpanded] = useState<boolean>(false);

  // Shifting / Helpers
  const [isPackersAndMovers, setIsPackersAndMovers] = useState<boolean>(false);
  const [numWorkers, setNumWorkers] = useState<number>(2);
  const [showWorkersModal, setShowWorkersModal] = useState<boolean>(false);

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

  // Prefill address on mount
  useEffect(() => {
    const initializeAddresses = async () => {
      try {
        const list = await loadAddressesFromStorage();
        setSavedAddressesList(list);
        if (list.length > 0) {
          const defaultAddr = list.find(a => a.isDefault) || list[0];
          if (defaultAddr && defaultAddr.subtitle) {
            setPickupAddress(defaultAddr.subtitle);
            if (userCoordinates) {
              setPickupCoords(userCoordinates);
            }
            return;
          }
        }
      } catch (e) {
        console.log('Error reading saved addresses on mount:', e);
      }
      // Fallback to store location
      if (storeLocation && storeLocation.trim().length > 0) {
        setPickupAddress(storeLocation);
        if (userCoordinates) {
          setPickupCoords(userCoordinates);
        }
      }
    };
    initializeAddresses();
  }, [storeLocation, userCoordinates]);

  useEffect(() => {
    if (pickupAddress && pickupAddress.trim().length > 0) {
      if (!pickupCoords) {
        if (userCoordinates) {
          setPickupCoords(userCoordinates);
        } else {
          setPickupCoords({ latitude: 17.4483, longitude: 78.3915 });
        }
      }
    } else {
      setPickupCoords(null);
    }
  }, [pickupAddress]);

  const [isLocating, setIsLocating] = useState<boolean>(false);

  const handleUseCurrentLocation = async () => {
    try {
      setIsLocating(true);
      let { status } = await Location.requestForegroundPermissionsAsync();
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
        } else {
          Alert.alert('Permission Denied', 'Please grant location permission to fetch GPS location.');
        }
        setIsLocating(false);
        return;
      }

      let loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const coords = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
      setPickupCoords(coords);

      let geocode = await Location.reverseGeocodeAsync(coords);
      if (geocode.length > 0) {
        const item = geocode[0];
        const formatted = `${item.name || ''} ${item.street || ''}, ${item.city || item.district || ''}, ${item.postalCode || ''}`.trim();
        setPickupAddress(formatted || storeLocation || 'Madhapur, Hyderabad');
      } else {
        setPickupAddress(storeLocation || 'Madhapur, Hyderabad');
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

  useEffect(() => {
    if (dropAddress && dropAddress.trim().length > 0) {
      setDropoffCoords({ latitude: 17.4583, longitude: 78.4015 });
    } else {
      setDropoffCoords(null);
    }
  }, [dropAddress]);

  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const [activeBanner, setActiveBanner] = useState<number>(0);
  const [showAllVehicles, setShowAllVehicles] = useState<boolean>(false);

  // Screen entrance / transition fade effect
  useEffect(() => {
    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 350,
      useNativeDriver: true,
    }).start();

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

  const getVehicleTime = (id: VehicleType) => {
    if (!id) return '';
    const found = VEHICLES.find(v => v.id === id);
    return found ? found.time : '';
  };

  // Calculate pricing dynamically
  const calculatePrice = () => {
    if (!selectedVehicle) return 0;
    const found = VEHICLES.find(v => v.id === selectedVehicle);
    const base = found ? found.basePrice : 0;
    const rangeSurcharge = deliveryType === 'out-of-station' ? 300 : 0;
    const workerSurcharge = isPackersAndMovers ? numWorkers * 500 : 0;
    return base + rangeSurcharge + workerSurcharge;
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

      // Payload constraint verification
      const vehicle = VEHICLES.find(v => v.id === selectedVehicle);
      if (vehicle) {
        let maxCap = 20;
        if (selectedVehicle === 'bike') maxCap = 20;
        else if (selectedVehicle === 'auto') maxCap = 500;
        else if (selectedVehicle === 'tata-ace') maxCap = 1000;
        else if (selectedVehicle === 'bolero-pickup') maxCap = 3000;
        else if (selectedVehicle === 'eicher-14ft') maxCap = 4500;
        else if (selectedVehicle === 'container-20ft') maxCap = 7000;

        if (weight > maxCap) {
          Alert.alert(
            'Weight Limit Exceeded',
            `Cargo weight (${weight} kg) exceeds ${vehicle.name} payload capacity (${vehicle.capacity}).\n\nPlease select a larger transport vehicle.`
          );
          return;
        }
      }
      setStep(5);
    } else if (step === 5) {
      setStep(6);
    }
  };

  const handleBackStep = () => {
    if (step > 1) {
      setStep(step - 1);
    } else {
      navigation.goBack();
    }
  };

  const handleFinalizeBooking = async () => {
    setIsProcessingPayment(true);
    setPaymentStep('init');

    // Create the booking in backend
    let createdId = '';
    try {
      const vehicleSubcatId = selectedVehicle === 'bike' ? 'delivery-bike' : selectedVehicle === 'auto' ? 'delivery-auto' : 'delivery-trolley';
      const newBooking = {
        subcategoryId: vehicleSubcatId,
        workerId: null, // Let the system assign one or show assignment loader
        date: deliveryDate,
        time: deliveryTimeSlot,
        address: pickupAddress,
        totalAmount: calculatePrice(),
        baseAmount: calculatePrice() - 50,
        gstAmount: 25,
        convenienceFee: 25,
        insuranceFee: 0,
        chargesType: 'Inclusive',
        priorityFee: 0,
        lat: pickupCoords?.latitude || userCoordinates?.latitude || 17.4483,
        lng: pickupCoords?.longitude || userCoordinates?.longitude || 78.3915,
        paymentMethod: paymentMethod.toUpperCase(),
      };
      
      const created = await addBooking(newBooking);
      if (created) {
        createdId = created.id;
      }
    } catch (e) {
      console.log('Error creating logistics booking:', e);
    }

    const finalId = createdId || ('DL' + Math.floor(100000 + Math.random() * 900000));
    
    if (paymentMethod === 'upi' || paymentMethod === 'card') {
      const subscription = import('react-native').then(({ DeviceEventEmitter }) => {
        const sub = DeviceEventEmitter.addListener(`PAYMENT_SUCCESS_${finalId}`, (paymentId: string) => {
          navigation.navigate('LiveTracking', { bookingId: finalId });
          sub.remove();
        });
      });
      
      navigation.navigate('RazorpayCheckout', {
        amount: calculatePrice() * 100,
        bookingId: finalId,
      });
    } else {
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
                resizeMode: 'contain',
              }}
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

  const displayedVehicles = showAllVehicles ? VEHICLES : VEHICLES.slice(0, 4);

  return (
    <SafeAreaView className="flex-1 bg-[#F7F9FC]">
      <StatusBar style="dark" />

      {/* Header */}
      <View className="bg-white px-5 py-4 border-b border-slate-100 flex-row items-center justify-between shadow-sm sticky top-0 z-50">
        <View className="flex-row items-center flex-1">
          <TouchableOpacity
            className="bg-slate-50 p-2 rounded-full mr-4 border border-slate-100 active:bg-slate-100"
            onPress={handleBackStep}
          >
            <LucideIcon name="ArrowLeft" size={20} color="#1E293B" />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="text-slate-800 font-extrabold text-lg leading-6" style={{ fontSize: 20 }}>
              {t('delivery-logistics') || 'Delivery & Logistics'}
            </Text>
            <Text className="text-slate-400 text-[11px] font-semibold mt-0.5" style={{ fontSize: 11 }}>
              Choose the perfect vehicle for your transport
            </Text>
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
            className="p-2 bg-slate-50 border border-slate-100 rounded-full relative active:scale-95"
          >
            <LucideIcon name="ShoppingCart" size={20} color="#0F172A" />
            {cart.length > 0 && (
              <View className="absolute -top-0.5 -right-0.5 -[#083281] w-5 h-5 rounded-full items-center justify-center border-2 border-white">
                <Text className="text-white text-[9px] font-bold">{cart.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          className="flex-1 px-5 pt-4"
          contentContainerStyle={{ paddingBottom: selectedVehicle ? 220 : 80 }}
        >
          {renderProgressBar()}

          <Animated.View style={{ opacity: fadeAnim }} className="flex-1">
            {/* ================= STEP 1: VEHICLE SELECTION ================= */}
            {step === 1 && (
              <View>
                {renderHeroBanner()}

                {/* Popular Vehicles Section */}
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
                        className={`rounded-[24px] border p-3.5 flex-row items-center justify-between ${isSelected ? 'border-[#2CA01C] border-2 bg-white' : 'border-slate-100 bg-white'
                          }`}
                      >
                        {/* Left Side: Larger Vehicle Image */}
                        <Image
                          source={vehicle.image}
                          style={{ width: 88, height: 60, marginRight: 12 }}
                          resizeMode="contain"
                        />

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
                        <View className="items-end justify-between self-stretch py-0.5 pl-1 min-w-[65px]">
                          <View className="items-end">
                            <Text className="text-[#2CA01C] font-black text-[17px] leading-5">
                              ₹{vehicle.basePrice}
                            </Text>
                            <Text className="text-slate-400 text-[10px] font-bold tracking-wider mt-0.5">Starting</Text>
                          </View>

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
                      resizeMode="contain"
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
                        <Text className="text-[#2CA01C] font-bold text-xs">Starts ₹1450</Text>
                      </View>
                    </View>
                  </View>

                  {/* Helpers Card */}
                  {/* <View
                    style={{ width: '48%', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.02, shadowRadius: 4, elevation: 1 }}
                    className="bg-white rounded-[24px] border border-slate-100 p-4 justify-between"
                  >
                    <Image
                      source={require('../../assets/n2pics/largeimage.png')}
                      style={{ width: '100%', height: 75 }}
                      resizeMode="contain"
                    />
                    <View className="mt-3">
                      <Text className="text-slate-800 font-bold" style={{ fontSize: 14, fontWeight: '600' }}>
                        Logistics Helpers
                      </Text>
                      <Text className="text-slate-400 text-[10px] font-semibold mt-0.5">
                        Loading & Unloading
                      </Text>
                      <View className="flex-row items-center mt-2.5 justify-between">
                        <View className="flex-row items-center">
                          <LucideIcon name="Shield" size={10} color="#2CA01C" className="mr-0.5" />
                          <Text className="text-slate-600 text-[9px] font-bold">Verified</Text>
                        </View>
                        <Text className="text-[#2CA01C] font-bold text-xs">Starts ₹500</Text>
                      </View>
                    </View>
                  </View> */}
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
                          <LucideIcon name={addr.type === 'home' ? 'Home' : addr.type === 'work' ? 'Briefcase' : 'MapPin'} size={12} color="#083281" className="mr-1.5" />
                          <Text className="text-[#083281] font-bold text-xs mr-1">{addr.title}:</Text>
                          <Text className="text-slate-600 font-semibold text-xs max-w-[140px]" numberOfLines={1}>{addr.subtitle}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {/* Pickup & Dropoff unified container */}
                <View className="bg-white rounded-[24px] p-5 mb-6 border border-slate-100 shadow-sm">
                  {/* Pickup Address Field */}
                  <View>
                    <Text className="text-slate-700 font-bold text-xs mb-3">
                      PICKUP ADDRESS
                    </Text>
                    <View className="bg-white flex-row items-center px-4 py-2 mb-3 rounded-[28px] border-2 border-[#083281]/30 shadow-lg shadow-slate-900/12">
                      <LucideIcon name="MapPin" size={18} color="#2CA01C" className="mr-3" />
                      <TextInput
                        value={pickupAddress}
                        onChangeText={setPickupAddress}
                        placeholder="Search or enter pickup location"
                        placeholderTextColor="#94A3B8"
                        className="flex-1 text-slate-800 text-xs py-2 font-bold"
                      />
                    </View>
                    <TouchableOpacity
                      onPress={handleUseCurrentLocation}
                      disabled={isLocating}
                      className="flex-row items-center self-start"
                    >
                      <LucideIcon name="Navigation" size={12} color="#2CA01C" className="mr-1.5" />
                      <Text className="text-[#2CA01C] text-xs font-bold">
                        {isLocating ? 'Locating...' : 'Use Current Location'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Horizontal Divider Line */}
                  <View className="h-[1px] bg-slate-100 my-6" />

                  {/* Drop Address Field */}
                  <View>
                    <Text className="text-slate-700 font-bold text-xs mb-3">
                      DROPOFF ADDRESS
                    </Text>
                    <View className="bg-white flex-row items-center px-4 py-2 rounded-[28px] border-2 border-[#083281]/30 shadow-lg shadow-slate-900/12">
                      <LucideIcon name="MapPin" size={18} color="#EF4444" className="mr-3" />
                      <TextInput
                        value={dropAddress}
                        onChangeText={setDropAddress}
                        placeholder="Search or enter dropoff destination"
                        placeholderTextColor="#94A3B8"
                        className="flex-1 text-slate-800 text-xs py-2 font-bold"
                      />
                    </View>
                  </View>
                </View>

                {/* Map View Section */}
                <View className="bg-white border border-slate-100 shadow-sm rounded-[24px] overflow-hidden mb-6" style={{ height: 220 }}>
                  <MapView
                    provider={PROVIDER_DEFAULT}
                    style={StyleSheet.absoluteFill}
                    initialRegion={{
                      latitude: 17.4483,
                      longitude: 78.3915,
                      latitudeDelta: 0.04,
                      longitudeDelta: 0.04,
                    }}
                  >
                    {pickupCoords && (
                      <Marker
                        coordinate={pickupCoords}
                        title="Pickup Location"
                        description={pickupAddress}
                        tracksViewChanges={true}
                      >
                        <MapCustomerMarker label="Pickup Location" type="pickup" />
                      </Marker>
                    )}
                    {dropoffCoords && (
                      <Marker
                        coordinate={dropoffCoords}
                        title="Dropoff Location"
                        description={dropAddress}
                        tracksViewChanges={true}
                      >
                        <MapCustomerMarker label="Dropoff Location" type="dropoff" />
                      </Marker>
                    )}
                    {pickupCoords && dropoffCoords && (
                      <Polyline
                        coordinates={[pickupCoords, dropoffCoords]}
                        strokeColor="#2CA01C"
                        strokeWidth={4}
                      />
                    )}
                  </MapView>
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
                {/* Restricted disclaimer */}
                <View className="bg-amber-50 border border-amber-100 rounded-[20px] p-4 mb-5">
                  <TouchableOpacity
                    onPress={() => setRestrictedExpanded(!restrictedExpanded)}
                    className="flex-row items-center justify-between"
                  >
                    <View className="flex-row items-center flex-1">
                      <LucideIcon name="AlertTriangle" size={16} color="#D97706" className="mr-2.5" />
                      <Text className="text-slate-800 font-bold text-xs">Restricted Materials Warning</Text>
                    </View>
                    <LucideIcon name={restrictedExpanded ? 'ChevronUp' : 'ChevronDown'} size={14} color="#64748B" />
                  </TouchableOpacity>

                  {restrictedExpanded && (
                    <View className="mt-3 border-t border-amber-200/50 border-dashed pt-3">
                      <Text className="text-slate-500 text-[10px] leading-4 mb-2">
                        Do not ship any hazard items, illegal goods, explosives or high values:
                      </Text>
                      <View className="flex-row flex-wrap">
                        {RESTRICTED_ITEMS.map((item, idx) => (
                          <View key={idx} style={{ width: '50%' }} className="flex-row items-center mb-1.5">
                            <View className="w-1 h-1 rounded-full bg-slate-400 mr-2" />
                            <Text className="text-slate-600 text-[9px] font-bold">{item}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}
                </View>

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
                </View>

                {/* Shifting Helpers (optional counter) */}
                {selectedVehicle && selectedVehicle !== 'bike' && (
                  <View className="mb-6 bg-white rounded-[24px] p-5 border border-slate-100 shadow-sm">
                    <View className="flex-row justify-between items-center mb-3">
                      <Text className="text-slate-800 font-bold text-sm">Shifting Helpers</Text>
                      <View className="bg-[#eaf5e8] border -[#2CA01C] px-2 py-0.5 rounded-full">
                        <Text className="text-[#2CA01C] text-[9px] font-bold">₹500 / Worker</Text>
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
                          className="bg-[#2CA01C] w-8 h-8 rounded-full items-center justify-center active:-[#2CA01C] shadow-md shadow-emerald-200"
                        >
                          <LucideIcon name="Plus" size={14} color="#FFFFFF" />
                        </TouchableOpacity>
                      </View>

                      <Text className="text-[#2CA01C] font-bold text-sm">
                        ₹{numWorkers * 500}
                      </Text>
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* ================= STEP 5: BOOKING REVIEW ================= */}
            {step === 5 && (
              <View>
                <Text className="text-slate-800 font-bold mb-1" style={{ fontSize: 20, fontWeight: '700' }}>
                  Review Booking Details
                </Text>
                <Text className="text-slate-400 text-xs font-semibold mb-5">
                  Confirm your routes and logistics billing details
                </Text>

                {/* Estimate Amount Container */}
                <View className="bg-[#2CA01C] rounded-[24px] p-5 mb-5 shadow-sm shadow-emerald-100 relative overflow-hidden">
                  <Text className="text-emerald-50 text-xs font-bold tracking-wider">TOTAL AMOUNT</Text>
                  <View className="flex-row items-baseline mt-1">
                    <Text className="text-white font-bold text-3xl">₹{calculatePrice()}</Text>
                    <Text className="-[#2CA01C] text-s font-semibold ml-2">All Inclusive</Text>
                  </View>
                  <View className="h-[1px] -[#2CA01C]/40 my-3.5" />
                  <View className="flex-row items-center">
                    <LucideIcon name="ShieldCheck" size={16} color="#FFFFFF" className="mr-2" />
                    <Text className="text-white text-xs font-bold">Logistics guarantee and support included</Text>
                  </View>
                </View>

                {/* Info Card List */}
                <View className="bg-white rounded-[24px] p-5 border border-slate-100 shadow-sm space-y-5 mb-6">
                  {/* Route */}
                  <View className="flex-row items-start">
                    <View className="bg-slate-50 p-2.5 rounded-xl mr-3.5 mt-0.5 border border-slate-100">
                      <LucideIcon name="Map" size={16} color="#64748B" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wide">DELIVERY ROUTE</Text>
                      <Text className="text-slate-800 font-extrabold text-xs mt-1" numberOfLines={2}>
                        <Text className="text-[#2CA01C] font-bold">From: </Text>{pickupAddress}
                      </Text>
                      <Text className="text-slate-800 font-extrabold text-xs mt-1" numberOfLines={2}>
                        <Text className="text-red-500 font-bold">To: </Text>{dropAddress}
                      </Text>
                    </View>
                  </View>

                  <View className="h-[1px] bg-slate-100/70" />

                  {/* Recipient */}
                  <View className="flex-row items-start">
                    <View className="bg-slate-50 p-2.5 rounded-xl mr-3.5 mt-0.5 border border-slate-100">
                      <LucideIcon name="UserCheck" size={16} color="#64748B" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wide">RECIPIENT CONTACT</Text>
                      <Text className="text-slate-800 font-extrabold text-xs mt-1">
                        {receiverName} ({receiverMobile})
                      </Text>
                    </View>
                  </View>

                  <View className="h-[1px] bg-slate-100/70" />

                  {/* Schedule time */}
                  <View className="flex-row items-start">
                    <View className="bg-slate-50 p-2.5 rounded-xl mr-3.5 mt-0.5 border border-slate-100">
                      <LucideIcon name="Clock" size={16} color="#64748B" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wide">PICKUP SCHEDULE</Text>
                      <Text className="text-slate-800 font-extrabold text-xs mt-1">
                        {deliveryDate} • {deliveryTimeSlot}
                      </Text>
                    </View>
                  </View>

                  <View className="h-[1px] bg-slate-100/70" />

                  {/* Cargo details */}
                  <View className="flex-row items-start">
                    <View className="bg-slate-50 p-2.5 rounded-xl mr-3.5 mt-0.5 border border-slate-100">
                      <LucideIcon name="Package" size={16} color="#64748B" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wide">CARGO TYPE & DETAILS</Text>
                      <Text className="text-slate-800 font-extrabold text-xs mt-1">
                        {goodsType === 'Others' ? customMaterialName : goodsType}
                      </Text>
                      <Text className="text-slate-400 text-[10px] font-semibold mt-0.5">
                        {weight} kg • {packages} {packages === 1 ? 'package' : 'packages'} • Declared Value: ₹{goodsValue}
                      </Text>
                    </View>
                  </View>

                  <View className="h-[1px] bg-slate-100/70" />

                  {/* Selected Vehicle */}
                  <View className="flex-row items-start">
                    <View className="bg-slate-50 p-2.5 rounded-xl mr-3.5 mt-0.5 border border-slate-100">
                      <LucideIcon name="Truck" size={16} color="#64748B" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wide">SELECTED TRANSPORT MODE</Text>
                      <Text className="text-slate-800 font-extrabold text-xs mt-1">
                        {getVehicleDisplayName(selectedVehicle)} ({getVehicleCapacity(selectedVehicle)})
                      </Text>
                    </View>
                  </View>

                  {numWorkers > 0 && (
                    <>
                      <View className="h-[1px] bg-slate-100/70" />
                      <View className="flex-row items-start">
                        <View className="bg-slate-50 p-2.5 rounded-xl mr-3.5 mt-0.5 border border-slate-100">
                          <LucideIcon name="Users" size={16} color="#64748B" />
                        </View>
                        <View className="flex-1">
                          <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wide">SHIFTING HELPERS</Text>
                          <Text className="text-slate-800 font-extrabold text-xs mt-1">
                            {numWorkers} Helpers selected (₹{numWorkers * 500})
                          </Text>
                        </View>
                      </View>
                    </>
                  )}
                </View>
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
                      { key: 'wallet', title: 'Needs2U Wallet', sub: 'Instant payment deduction', icon: 'Wallet', badge: 'Popular' },
                      { key: 'upi', title: 'UPI / NetBanking', sub: 'Pay securely via UPI apps', icon: 'Smartphone' },
                      { key: 'card', title: 'Credit / Debit Cards', sub: 'Visa, MasterCard, RuPay cards', icon: 'CreditCard' },
                      { key: 'cash', title: 'Cash on Delivery', sub: 'Pay to the driver after delivery', icon: 'Banknote' }
                    ].map((p) => {
                      const isSelected = paymentMethod === p.key;
                      return (
                        <TouchableOpacity
                          key={p.key}
                          onPress={() => setPaymentMethod(p.key)}
                          className={`p-4 rounded-[18px] border flex-row items-center justify-between ${isSelected ? 'border-[#2CA01C] bg-[#eaf5e8]/5 border-2' : 'border-slate-200'
                            }`}
                        >
                          <View className="flex-row items-center flex-1 mr-2">
                            <View className={`p-2.5 rounded-full mr-3.5 ${isSelected ? '-[#2CA01C]' : 'bg-slate-50'}`}>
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
                </View>
              </View>
            )}
          </Animated.View>
        </ScrollView>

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
                    resizeMode="contain"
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
                <View className="items-end">
                  <Text className="text-[#2CA01C] font-extrabold text-sm">
                    ₹{calculatePrice()}
                  </Text>
                  <Text className="text-slate-400 text-[8px] font-bold uppercase tracking-wider">Est. Price</Text>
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
                  !selectedVehicle
                ))
              }
              className={`rounded-2xl py-4 items-center justify-center shadow-lg flex-row ${((step === 1 && !selectedVehicle) ||
                (step === 4 && (
                  !goodsType ||
                  (goodsType === 'Others' && !customMaterialName.trim()) ||
                  !weight || weight <= 0 ||
                  !packages || packages <= 0 ||
                  !goodsValue || parseFloat(goodsValue) <= 0 ||
                  !selectedVehicle
                )))
                ? 'bg-slate-200'
                : 'bg-[#2CA01C] shadow-emerald-100 active:-[#2CA01C]'
                }`}
            >
              <Text className="text-white font-extrabold text-sm uppercase tracking-wider mr-2">
                {step === 6
                  ? 'Pay & Confirm Booking'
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
                  {paymentMethod === 'cash' 
                    ? 'Confirming Booking...' 
                    : paymentStep === 'init' 
                      ? 'Initializing Payment...' 
                      : 'Processing Payment...'}
                </Text>
                <Text className="text-slate-400 text-xs text-center">Please do not close the app</Text>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default DeliveryFlowScreen;
