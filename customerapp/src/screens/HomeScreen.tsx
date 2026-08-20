import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet, Alert, Modal, RefreshControl, Platform, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MainTabScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { LucideIcon } from '../components/LucideIcon';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { TRANSLATIONS } from '../constants/translations';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path, Rect, G, Ellipse } from 'react-native-svg';

import apiClient, { resolveImageUrl } from '../api/client';
import * as Location from 'expo-location';
import { useResponsive } from '../lib/useResponsive';
import { useTabBarScrollHandler } from '../lib/useTabBarScrollHandler';
import ReanimatedAnimated from 'react-native-reanimated';
import { getServiceIcon } from '../constants/ServiceIcons';
import { WebHomeScreen } from '../components/WebHomeScreen';
import { reverseGeocodeCoords } from '../lib/locationHelper';

// Utility to fix localhost image URLs for physical devices
const getImageUrl = (url?: string) => {
  return resolveImageUrl(url);
};

// Mapped premium styling config for database category callbacks
const getCategoryColorSettings = (categoryId: string) => {
  const mapping: Record<string, { accent: string }> = {
    'daily-workers': { accent: '#ea580c' },
    'house-workers': { accent: '#db2777' },
    'skilled-professionals': { accent: '#ca8a04' },
    'delivery-logistics': { accent: '#2563eb' },
    'apartment-community': { accent: '#4f46e5' },
    'vehicle-services': { accent: '#b45309' },
    'emergency-services': { accent: '#dc2626' },
    'rural-agriculture': { accent: '#16a34a' },
    'digital-technical': { accent: '#0891b2' },
  };
  return mapping[categoryId] || { accent: '#5B5CEB' };
};

const SUB_SERVICES_MAP: Record<string, string[]> = {
  'bathroom-cleaning': ['Standard Wipe', 'Deep Scrubbing & Sanitization'],
  'fridge-cleaning': ['Shelves clean only', 'Odor Removal & Sanitization'],
  'packing-unpacking': ['General Items', 'Fragile & Glassware'],
  'utensils': ['Standard Daily Load', 'Heavy Party/Festival Load'],
  'kitchen-prep': ['Vegetarian Prep Only', 'Veg & Non-Veg Allowed'],
  'dusting-wiping': ['High Surface Wiping', 'Full House Deep Dusting'],
  'sweeping-mopping': ['Standard Mopping', 'Disinfectant Floor Scrubbing'],
  'laundry': ['Daily Wear Only', 'Delicate Silks & Wool separator'],
  'ironing-folding': ['Standard Neat Fold', 'Steam Ironing Press'],
  'kitchen-cleaning': ['Platform Slab Polish', 'Heavy Chimney Degreasing'],
  'hourly-bookings': ['General Cleaning', 'Errands & Outdoor Help'],
  'electrician': ['Fan Installation', 'Switch Board Repair', 'Wiring Repair', 'Light Installation', 'Inverter Installation', 'UPS Repair', 'MCB/Fuse Repair', 'Power Failure Check', 'Door Bell Installation', 'CCTV Wiring', 'Smart Home Setup', 'Electrical Safety Inspection', 'Generator Connection', 'Meter Repair Support'],
  'plumber': ['Tap Repair', 'Pipe Leakage Repair', 'Bathroom Plumbing', 'Kitchen Plumbing', 'Water Tank Cleaning', 'Drainage Cleaning', 'Toilet Installation', 'Wash Basin Installation', 'Shower Installation', 'Motor Repair', 'Water Heater Connection', 'Borewell Plumbing', 'Water Pressure Fix', 'Emergency Plumbing'],
  'carpenter': ['Furniture Assembly', 'Door Repair', 'Window Repair', 'Modular Furniture Setup', 'Wardrobe Installation', 'Bed Installation', 'Table Repair', 'Chair Repair', 'Wooden Partition', 'TV Unit Installation', 'Kitchen Cabinet Work', 'Office Furniture Setup', 'Shelf Installation', 'Wooden Polishing'],
  'ac-cooling': ['AC Installation', 'AC Uninstallation', 'AC Gas Filling', 'AC Repair', 'AC General Service', 'AC Deep Cleaning', 'Water Leakage Fix', 'Cooling Issue Repair', 'Split AC Service', 'Window AC Service', 'Duct AC Service', 'Commercial AC Maintenance'],
  'appliance-repair': ['Washing Machine Repair', 'Refrigerator Repair', 'Microwave Repair', 'TV Repair', 'RO Water Purifier Repair', 'Geyser Repair', 'Chimney Repair', 'Induction Stove Repair', 'Mixer Grinder Repair', 'Dishwasher Repair', 'Vacuum Cleaner Repair'],
  'painting': ['Interior Painting', 'Exterior Painting', 'Wall Putty', 'Texture Painting', 'Waterproof Painting', 'Office Painting', 'Apartment Painting', 'Wood Painting', 'Metal Painting', 'Door Polishing', 'Wall Crack Repair'],
  'welding-fabrication': ['Gate Welding', 'Grill Installation', 'Iron Fabrication', 'Steel Work', 'Window Grill Repair', 'Staircase Fabrication', 'Roofing Structure', 'Industrial Welding', 'Metal Cutting', 'Sheet Work'],
  'cctv-security': ['CCTV Installation', 'CCTV Repair', 'DVR Setup', 'Security Camera Wiring', 'Biometric Setup', 'Smart Lock Installation', 'Video Door Phone Setup', 'Office Surveillance Setup', 'Apartment Security Setup'],
  'internet-network': ['WiFi Installation', 'Router Setup', 'LAN Cable Setup', 'Office Network Setup', 'Internet Troubleshooting', 'Fiber Connection Support', 'Network Maintenance', 'Smart Device Setup'],
  'home-automation': ['Smart Light Setup', 'Smart Switch Installation', 'Alexa Setup', 'Google Home Setup', 'Smart Door Lock Setup', 'Smart Camera Setup', 'Home Automation Consultation'],
  'mobile-computer': ['Mobile Screen Repair', 'Laptop Repair', 'Software Installation', 'Printer Setup', 'PC Assembly', 'Virus Removal', 'Data Recovery', 'OS Installation', 'Hardware Upgrade', 'CCTV Monitor Setup'],
  'mason-tile': ['Tile Installation', 'Marble Work', 'Granite Work', 'Brick Work', 'Cement Repair', 'Wall Construction', 'Flooring Work', 'Bathroom Renovation', 'Kitchen Renovation'],
  'false-ceiling': ['POP Ceiling', 'Gypsum Ceiling', 'Wall Panels', 'Decorative Lighting', 'Interior Partition', 'Modular Interior Setup', 'Office Interior Work'],
  'glass-aluminium': ['Glass Installation', 'Glass Door Repair', 'Aluminium Partition', 'Sliding Window Setup', 'Office Glass Work', 'Balcony Glass Setup']
};

const HELP_SLIDES = [
  {
    id: 1,
    title: 'Need Help Today?',
    subtitle: 'Book trusted professionals in under 2 minutes.',
    bgColor: '#2563EB', // Solid blue button
    btnText: 'Book Now',
    image: require('../../assets/n2pics/hel.png'),
    catId: 'daily-workers',
    gradient: ['#EFF6FF', '#DBEAFE'], // Light Blue
  },
  {
    id: 2,
    title: 'Verified Experts',
    subtitle: 'Get top-rated cleaning, painting & home repairs.',
    bgColor: '#7C3AED', // Solid purple button
    btnText: 'Explore',
    image: require('../../assets/n2pics/skilledmain.png'),
    catId: 'skilled-professionals',
    gradient: ['#F5F3FF', '#EDE9FE'], // Light Purple
  },
  {
    id: 3,
    title: 'Instant Deliveries',
    subtitle: 'Send goods, cargo and packages locally in minutes.',
    bgColor: '#10B981', // Solid green button
    btnText: 'Send Now',
    image: require('../../assets/n2pics/delivery1_small.png'),
    catId: 'delivery-logistics',
    gradient: ['#ECFDF5', '#D1FAE5'], // Light Green
  }
];


const RECOMMENDED_SERVICES = [
  { id: 'rec1', title: 'Plumbing Checkup', rating: '4.9', price: '249', image: require('../../assets/n2pics/plumber.png'), catId: 'skilled-professionals', subcatId: 'plumber' },
  { id: 'rec2', title: 'House Deep Clean', rating: '4.8', price: '399', image: require('../../assets/n2pics/homecleaning.png'), catId: 'house-workers', subcatId: 'sweeping-mopping' },
  { id: 'rec3', title: 'Electrical Setup', rating: '4.9', price: '149', image: require('../../assets/n2pics/electrian.png'), catId: 'skilled-professionals', subcatId: 'electrician' },
  { id: 'rec4', title: 'Shifting Truck', rating: '4.7', price: '999', image: require('../../assets/n2pics/delivery.png'), catId: 'delivery-logistics', subcatId: 'delivery-trolley' },
];

const TRENDING_SERVICES = [
  { id: 'tr1', title: 'AC Filter Cleaning', rating: '4.9', price: '499', image: require('../../assets/n2pics/ac.png'), catId: 'skilled-professionals', subcatId: 'ac-cooling' },
  { id: 'tr2', title: 'Fan Install & Setup', rating: '4.8', price: '₹99', image: require('../../assets/n2pics/fanclean.png'), catId: 'skilled-professionals', subcatId: 'electrician' },
  { id: 'tr3', title: 'Switchboard Repair', rating: '4.9', price: '₹79', image: require('../../assets/n2pics/ele1.png'), catId: 'skilled-professionals', subcatId: 'electrician' },
];

const NEARBY_WORKERS = [
  { id: 'w1', name: 'Rohan Sharma', rating: '4.9', exp: '5+ years exp', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=150&auto=format&fit=crop', catId: 'skilled-professionals', subcatId: 'electrician' },
  { id: 'w2', name: 'Priya Patel', rating: '4.8', exp: '3 years exp', avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?q=80&w=150&auto=format&fit=crop', catId: 'house-workers', subcatId: 'hourly-bookings' },
  { id: 'w3', name: 'Amit Kumar', rating: '4.7', exp: '4 years exp', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=150&auto=format&fit=crop', catId: 'skilled-professionals', subcatId: 'plumber' },
];

const TOP_CATEGORIES_DATA = [
  {
    id: 'house-workers',
    title: 'House Helpers',
    bgColor: '#EFF6FF', // light blue
    iconColor: '#2563EB', // blue
    iconType: 'house',
    image: require('../../assets/n2pics/hou_hd.png'),
    rating: '4.8'
  },
  {
    id: 'skilled-professionals',
    title: 'Skilled Professionals',
    bgColor: '#EFF6FF', // light blue
    iconColor: '#2563EB', // blue
    iconType: 'skilled',
    image: require('../../assets/n2pics/skill_hd.png'),
    rating: '4.9'
  },
  {
    id: 'daily-workers',
    title: 'Daily Helpers',
    bgColor: '#ECFDF5', // light green
    iconColor: '#10B981', // green
    iconType: 'daily',
    image: require('../../assets/n2pics/daily_hd.png'),
    rating: '4.8'
  },
  {
    id: 'apartment-community',
    title: 'Apartment',
    bgColor: '#FFF7ED', // light orange
    iconColor: '#F97316', // orange
    iconType: 'apartment',
    image: require('../../assets/n2pics/aprt_hd.png'),
    rating: '4.7'
  },
  {
    id: 'rentals',
    title: 'Rentals',
    bgColor: '#F5F3FF', // light purple
    iconColor: '#7C3AED', // purple
    iconType: 'rentals',
    image: require('../../assets/n2pics/rentals_hd.png'),
    rating: '4.8'
  },
  {
    id: 'delivery-logistics',
    title: 'Delivery',
    bgColor: '#FFFBEB', // light yellow/orange
    iconColor: '#D97706', // orange/yellow
    iconType: 'delivery',
    image: require('../../assets/n2pics/del_hd.png'),
    rating: '4.7'
  },
  {
    id: 'b2b',
    title: 'B2B',
    bgColor: '#EFF6FF', // light blue
    iconColor: '#2563EB', // blue
    iconType: 'briefcase',
    image: require('../../assets/n2pics/b2b_hd.png'),
    rating: '4.8'
  }
];

const CategorySvgIcon: React.FC<{ type: string; color: string }> = ({ type, color }) => {
  switch (type) {
    case 'house':
      return (
        <Svg width={32} height={32} viewBox="0 0 48 48">
          <Path d="M12,22 C12,13 36,13 36,22" fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
          <Path d="M28,14 L34,14 L32,22 L26,22 Z" fill="#94A3B8" />
          <Path d="M30,14 L32,10 L35,12 L33,14 Z" fill="#64748B" />
          <Path d="M29,12 L26,14" stroke="#64748B" strokeWidth={2} strokeLinecap="round" />
          <Path d="M15,22 L33,22 L30,40 L18,40 Z" fill={color} />
          <Ellipse cx={24} cy={22} rx={9} ry={2.2} fill="#D97706" />
          <Circle cx={16} cy={16} r={2.5} fill="#38BDF8" opacity={0.7} />
          <Circle cx={22} cy={14} r={1.5} fill="#38BDF8" opacity={0.6} />
        </Svg>
      );
    case 'skilled':
      return (
        <Svg width={32} height={32} viewBox="0 0 48 48">
          <G transform="rotate(45 24 24)">
            <Rect x={8} y={21} width={14} height={6} rx={2} fill="#1E293B" />
            <Rect x={22} y={23} width={14} height={2} fill="#94A3B8" />
            <Path d="M36,22.5 L38,24 L36,25.5 Z" fill="#475569" />
          </G>
          <G transform="rotate(-45 24 24)">
            <Rect x={12} y={22.5} width={24} height={3} rx={1} fill={color} />
            <Circle cx={12} cy={24} r={5.5} fill={color} />
            <Rect x={8} y={22} width={4} height={4} fill="#EFF6FF" />
            <Circle cx={36} cy={24} r={4.5} fill={color} />
          </G>
        </Svg>
      );
    case 'daily':
      return (
        <Svg width={32} height={32} viewBox="0 0 48 48">
          <Path d="M12,42 C12,33 16,31 24,31 C32,31 36,33 36,42" fill={color} />
          <Rect x={22} y={27} width={4} height={4} fill="#FDBA74" />
          <Circle cx={24} cy={22} r={7} fill="#FDBA74" />
          <Path d="M15,18 C15,10 20,9 24,9 C28,9 33,10 33,18 Z" fill="#F59E0B" />
          <Path d="M12,18 C12,17.5 36,17.5 36,18 C36,19 12,19 12,18 Z" fill="#D97706" />
          <Rect x={22} y={10} width={4} height={4} rx={0.5} fill="#D97706" />
        </Svg>
      );
    case 'apartment':
      return (
        <Svg width={32} height={32} viewBox="0 0 48 48">
          <Rect x={12} y={20} width={10} height={20} rx={1.5} fill="#94A3B8" />
          <Rect x={24} y={12} width={12} height={28} rx={2} fill={color} />
          <Rect x={15} y={24} width={4} height={2} rx={0.5} fill="#FFFFFF" />
          <Rect x={15} y={28} width={4} height={2} rx={0.5} fill="#FFFFFF" />
          <Rect x={15} y={32} width={4} height={2} rx={0.5} fill="#FFFFFF" />
          <Rect x={28} y={17} width={4} height={3.5} rx={0.5} fill="#FFFFFF" />
          <Rect x={28} y={23} width={4} height={3.5} rx={0.5} fill="#FFFFFF" />
          <Rect x={28} y={29} width={4} height={3.5} rx={0.5} fill="#FFFFFF" />
          <Rect x={28} y={35} width={4} height={3.5} rx={0.5} fill="#FFFFFF" />
        </Svg>
      );
    case 'rentals':
      return (
        <Svg width={32} height={32} viewBox="0 0 48 48">
          <Path d="M14,24 L24,14 L34,24 L34,40 L14,40 Z" fill={color} />
          <Path d="M11,24 L24,11 L37,24" fill="none" stroke="#7C3AED" strokeWidth={3} strokeLinecap="round" />
          <Rect x={21} y={30} width={6} height={10} rx={1} fill="#FFFFFF" />
          <Rect x={22} y={20} width={4} height={4} rx={0.5} fill="#FFFFFF" />
        </Svg>
      );
    case 'delivery':
      return (
        <Svg width={32} height={32} viewBox="0 0 48 48">
          <Path d="M30,22 L37,25 L37,34 L30,34 Z" fill="#047857" />
          <Rect x={30} y={25} width={5} height={4} fill="#E2E8F0" />
          <Rect x={10} y={18} width={22} height={16} rx={2} fill={color} />
          <Circle cx={16} cy={34} r={3.5} fill="#1E293B" />
          <Circle cx={31} cy={34} r={3.5} fill="#1E293B" />
          <Path d="M6,22 L8,22" stroke="#94A3B8" strokeWidth={2} strokeLinecap="round" />
          <Path d="M4,27 L7,27" stroke="#94A3B8" strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );
    case 'briefcase':
      return (
        <Svg width={32} height={32} viewBox="0 0 48 48">
          <Rect x={10} y={16} width={28} height={20} rx={3} fill={color} />
          <Path d="M18,16 L18,12 C18,10.5 19.5,9 21,9 L27,9 C28.5,9 30,10.5 30,12 L30,16" fill="none" stroke={color} strokeWidth={3} />
          <Rect x={21} y={24} width={6} height={4} rx={1} fill="#FFFFFF" />
        </Svg>
      );
    default:
      return null;
  }
};

export const HomeScreen: React.FC<MainTabScreenProps<'HomeTab'>> = ({ navigation }) => {
  const {
    location,
    categories,
    subcategories,
    setSelectedCategory,
    setSelectedSubcategory,
    searchQuery,
    setSearchQuery,
    setLocation,
    setUserCoordinates,
    language,
    setLanguage,
    loadCategories,
    loadAllSubcategories,
    user,
    bookings,
    loadBookings,
    cart,
    addToCart
  } = useStore();

  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight, spacing, layout, typography, isTablet, isLargeTablet } = useResponsive();
  const handleScroll = useTabBarScrollHandler();

  const [isListening, setIsListening] = useState(false);
  const [recognition, setRecognition] = useState<any>(null);
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const autoNavigateRef = useRef<(txt: string) => void>(() => {});
  useEffect(() => {
    autoNavigateRef.current = handleAutoNavigateSearch;
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const rec = new SpeechRecognition();
        rec.continuous = false;
        rec.interimResults = false;
        rec.lang = 'en-IN';

        rec.onstart = () => {
          setIsListening(true);
        };

        rec.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          if (transcript) {
            const cleaned = transcript.replace(/\.$/, '').trim();
            setSearchQuery(cleaned);
            setIsListening(false);
            autoNavigateRef.current(cleaned);
          }
        };

        rec.onerror = (e: any) => {
          console.warn('Speech recognition error:', e.error);
          setIsListening(false);
        };

        rec.onend = () => {
          setIsListening(false);
        };

        setRecognition(rec);
      }
    }
  }, []);

  const startSpeechRecognition = () => {
    if (recognition) {
      try {
        recognition.start();
      } catch (err) {
        console.warn('Speech recognition failed to start: ', err);
      }
    } else {
      setIsListening(true);
      setTimeout(() => {
        const simulatedWords = ['Plumber', 'AC & Cooling', 'House Helpers', 'Carpenter'];
        const randomWord = simulatedWords[Math.floor(Math.random() * simulatedWords.length)];
        setSearchQuery(randomWord);
        setIsListening(false);
        Alert.alert('Voice Search (Simulated)', `You spoke: "${randomWord}"`);
        autoNavigateRef.current(randomWord);
      }, 2500);
    }
  };

  const POPULAR_SUGGESTIONS = [
    { name: 'Plumber', subcatId: 'plumber', categoryId: 'skilled-professionals', isGranular: false, subcatName: 'Plumber' },
    { name: 'Electrician', subcatId: 'electrician', categoryId: 'skilled-professionals', isGranular: false, subcatName: 'Electrician' },
    { name: 'AC & Cooling', subcatId: 'ac-cooling', categoryId: 'skilled-professionals', isGranular: false, subcatName: 'AC & Cooling' },
    { name: 'House Helpers', subcatId: 'maid', categoryId: 'house-helpers', isGranular: false, subcatName: 'House Helpers' },
    { name: 'Carpenter', subcatId: 'carpenter', categoryId: 'skilled-professionals', isGranular: false, subcatName: 'Carpenter' },
  ];

  const getGreeting = () => {
    const hr = new Date().getHours();
    if (hr < 12) return 'Good Morning';
    if (hr < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  useEffect(() => {
    setSearchQuery('');
    loadCategories();
    loadAllSubcategories();
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      setSearchQuery('');
      loadBookings();
    });
    return unsubscribe;
  }, [navigation, user, loadBookings]);

  const activeBooking = useMemo(() => {
    return bookings.find(b => {
      if (!b || !b.status) return false;
      const s = b.status.toLowerCase().trim();
      const isActive = [
        'pending',
        'assigned',
        'accepted',
        'enroute',
        'en route',
        'arrived',
        'inprogress',
        'in progress',
        'started',
        'ongoing'
      ].includes(s);

      if (!isActive) return false;

      // Filter out stale bookings where the scheduled slot is in the past by more than 6 hours
      // and not currently in progress or started.
      if (b.date && b.time) {
        try {
          const scheduledDate = new Date(`${b.date} ${b.time}`);
          if (!isNaN(scheduledDate.getTime())) {
            const ageHours = (Date.now() - scheduledDate.getTime()) / (1000 * 60 * 60);
            if (ageHours > 6 && !['inprogress', 'in progress', 'started', 'ongoing'].includes(s)) {
              return false;
            }
          }
        } catch (e) {
          console.warn('Failed to parse scheduled date/time:', e);
        }
      }

      // Safeguard: Filter out bookings created more than 12 hours ago that are not in progress.
      if (b.createdAt) {
        try {
          const createdDate = new Date(b.createdAt);
          if (!isNaN(createdDate.getTime())) {
            const ageHours = (Date.now() - createdDate.getTime()) / (1000 * 60 * 60);
            if (ageHours > 12 && !['inprogress', 'in progress', 'started', 'ongoing'].includes(s)) {
              return false;
            }
          }
        } catch (e) {
          console.warn('Failed to parse creation date/time:', e);
        }
      }

      return true;
    });
  }, [bookings]);

  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    Promise.all([
      loadCategories(),
      loadAllSubcategories(),
      loadBookings()
    ]).finally(() => setRefreshing(false));
  }, [loadCategories, loadAllSubcategories, loadBookings]);

  const [langModalVisible, setLangModalVisible] = useState(false);
  const t = TRANSLATIONS[language] || TRANSLATIONS.en;

  const translatedSlides = useMemo(() => {
    return HELP_SLIDES.map((slide, index) => {
      const slideTranslations = [
        { title: t.banner_1_title || slide.title, subtitle: t.banner_1_subtitle || slide.subtitle, btnText: t.banner_1_btn || slide.btnText },
        { title: t.banner_2_title || slide.title, subtitle: t.banner_2_subtitle || slide.subtitle, btnText: t.banner_2_btn || slide.btnText },
        { title: t.banner_3_title || slide.title, subtitle: t.banner_3_subtitle || slide.subtitle, btnText: t.banner_3_btn || slide.btnText },
      ];
      return {
        ...slide,
        ...slideTranslations[index]
      };
    });
  }, [t]);

  const [currentHelpSlideIndex, setCurrentHelpSlideIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentHelpSlideIndex((prev) => (prev + 1) % HELP_SLIDES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  const [searchPlaceholder, setSearchPlaceholder] = useState("What do you need today?");
  const placeholderSuggestions = ['Electrician', 'Painter', 'Cleaning', 'Delivery', 'Daily Helpers'];

  useEffect(() => {
    let index = 0;
    const interval = setInterval(() => {
      setSearchPlaceholder(`Search "${placeholderSuggestions[index]}"...`);
      index = (index + 1) % placeholderSuggestions.length;
    }, 2800);
    return () => clearInterval(interval);
  }, []);

  const [addresses, setAddresses] = useState<any[]>([]);
  const [selectedFullAddress, setSelectedFullAddress] = useState<string>('');

  const loadSelectedFullAddress = async () => {
    try {
      const saved = await AsyncStorage.getItem('selected_full_address');
      if (saved) {
        setSelectedFullAddress(saved);
      } else {
        const savedAddresses = await AsyncStorage.getItem('saved_addresses');
        if (savedAddresses) {
          const parsed = JSON.parse(savedAddresses);
          const defaultAddr = parsed.find((a: any) => a.isDefault) || parsed[0];
          if (defaultAddr) {
            setSelectedFullAddress(defaultAddr.subtitle);
            await AsyncStorage.setItem('selected_full_address', defaultAddr.subtitle);
          }
        }
      }
    } catch (e) {
      console.log('Failed to load selected full address in HomeScreen: ', e);
    }
  };

  useEffect(() => {
    const loadAddresses = async () => {
      try {
        const saved = await AsyncStorage.getItem('saved_addresses');
        if (saved) {
          setAddresses(JSON.parse(saved));
        } else {
          const defaults = [
            {
              id: '₹1',
              title: 'Home',
              subtitle: 'Flat No. 302, Green Residency, Madhapur, Hyderabad',
              type: 'home',
              isDefault: true
            },
            {
              id: '₹2',
              title: 'Office',
              subtitle: 'Building 14, Mindspace IT Park, Hitech City, Hyderabad',
              type: 'work',
              isDefault: false
            }
          ];
          setAddresses(defaults);
          await AsyncStorage.setItem('saved_addresses', JSON.stringify(defaults));
        }
      } catch (e) {
        console.log('Failed to load saved addresses in HomeScreen: ', e);
      }
    };

    const unsubscribe = navigation.addListener('focus', () => {
      loadAddresses();
      loadSelectedFullAddress();
    });
    loadAddresses();
    loadSelectedFullAddress();
    return unsubscribe;
  }, [navigation]);

  useEffect(() => {
    loadSelectedFullAddress();
  }, [location]);

  const [addressModalVisible, setAddressModalVisible] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);

  const [flatNo, setFlatNo] = useState('');
  const [locality, setLocality] = useState('');
  const [landmark, setLandmark] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [addressType, setAddressType] = useState<'home' | 'work' | 'other'>('home');

  const searchableItems = useMemo(() => {
    const items: Array<{
      name: string;
      subcatId: string;
      categoryId: string;
      isGranular: boolean;
      subcatName: string;
    }> = [];

    subcategories.forEach((subcat) => {
      items.push({
        name: subcat.name,
        subcatId: subcat.id,
        categoryId: subcat.categoryId,
        isGranular: false,
        subcatName: subcat.name
      });

      const subservices = SUB_SERVICES_MAP[subcat.id];
      if (subservices) {
        subservices.forEach((service) => {
          items.push({
            name: service,
            subcatId: subcat.id,
            categoryId: subcat.categoryId,
            isGranular: true,
            subcatName: subcat.name
          });
        });
      }
    });

    return items;
  }, [subcategories]);

  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return [];

    const query = searchQuery.toLowerCase().trim();
    return searchableItems.filter(item =>
      item.name.toLowerCase().includes(query) ||
      item.subcatName.toLowerCase().includes(query)
    ).slice(0, 10);
  }, [searchQuery, searchableItems]);

  const handleAutoNavigateSearch = (queryText: string) => {
    const query = queryText.toLowerCase().trim();
    if (!query) return;

    // Find first searchable item that matches
    const match = searchableItems.find(item => 
      item.name.toLowerCase().includes(query) || 
      item.subcatName.toLowerCase().includes(query)
    );

    if (match) {
      handleSubserviceSelect(match);
    }
  };

  const handleSubserviceSelect = (item: any) => {
    setSearchQuery('');
    const category = categories.find((c) => c.id === item.categoryId);
    if (category) setSelectedCategory(category);

    const subcat = subcategories.find((s) => s.id === item.subcatId);
    if (subcat) setSelectedSubcategory(subcat);

    if (screenWidth < 768) {
      if (item.subcatId) {
        navigation.navigate('ServiceDetail', { subcategoryId: item.subcatId });
      } else {
        navigation.navigate('Subcategory', { categoryId: item.categoryId });
      }
    } else {
      navigation.navigate('ServiceForm', {
        subcategoryId: item.subcatId || item.categoryId,
        categoryId: item.categoryId,
        preselectedOption: item.isGranular ? item.name : undefined
      });
    }
  };

  useEffect(() => {
    setAddressModalVisible(true);
  }, []);

  const handleGPSLocate = () => {
    setFlatNo('Flat 405, Block B');
    setLocality('Hitech City, Hyderabad');
    setLandmark('Near Cyber Towers');
    setPinCode('₹500081');
    setUserCoordinates({ latitude: 17.4400, longitude: 78.3800 });
  };

  const handleGPSGrant = async () => {
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(t.location_error_title || 'Error', t.location_permission_denied || 'Permission to access location was denied');
        return;
      }

      let loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (!loc) loc = await Location.getLastKnownPositionAsync({ maxAge: 60000 });
      if (!loc) loc = await Location.getLastKnownPositionAsync({});

      if (!loc) {
        Alert.alert('Error', 'Could not detect GPS signal. Please check your device location settings or enter manually.');
        return;
      }

      const { city: currentCity, fullAddress } = await reverseGeocodeCoords(loc.coords.latitude, loc.coords.longitude);

      const gpsAddress = {
        id: 'gps-' + Date.now().toString(),
        title: t.current_location || 'Current Location',
        subtitle: fullAddress,
        type: 'recent' as const
      };

      const updatedAddresses = [gpsAddress, ...addresses.filter(a => !a.id.startsWith('gps-'))];
      setAddresses(updatedAddresses);
      await AsyncStorage.setItem('saved_addresses', JSON.stringify(updatedAddresses));
      setLocation(currentCity);
      await AsyncStorage.setItem('selected_full_address', fullAddress);
      setSelectedFullAddress(fullAddress);
      setUserCoordinates({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
      setAddressModalVisible(false);
    } catch (error) {
      console.error("GPS Grant Error: ", error);
      Alert.alert('Error', 'Failed to get location. Please try entering it manually.');
    }
  };

  const handleSaveManualAddress = async () => {
    if (!locality) {
      Alert.alert(t.location_error_title || 'Error', t.locality_required_msg || 'Locality/Area is required');
      return;
    }

    const newAddress = {
      id: Date.now().toString(),
      title: flatNo ? flatNo : (t.other || 'Custom Location'),
      subtitle: locality,
      type: addressType || 'recent'
    };

    const updatedAddresses = [newAddress, ...addresses];
    setAddresses(updatedAddresses);
    try {
      await AsyncStorage.setItem('saved_addresses', JSON.stringify(updatedAddresses));
    } catch (e) {
      console.log('Failed to save manual address: ', e);
    }

    setLocation(locality.split(',')[0].trim());
    await AsyncStorage.setItem('selected_full_address', locality);
    setSelectedFullAddress(locality);

    Location.geocodeAsync(`${flatNo}, ${locality}, ${landmark}, ${pinCode}`)
      .then(geocoded => {
        if (geocoded.length > 0) {
          setUserCoordinates({ latitude: geocoded[0].latitude, longitude: geocoded[0].longitude });
        }
      })
      .catch(e => console.log('Geocoding manual address failed', e));

    setAddressModalVisible(false);
    setShowManualForm(false);

    setFlatNo('');
    setLocality('');
    setLandmark('');
    setPinCode('');
  };

  const handleCategoryPress = (category: any) => {
    const catId = category.id;
    if (catId === 'b2b') {
      if (Platform.OS === 'web' && Dimensions.get('window').width >= 768) {
        navigation.replace('ServiceForm', { categoryId: 'b2b', subcategoryId: 'b2b' });
      } else {
        navigation.navigate('B2BTabs');
      }
      return;
    }
    if (catId === 'rentals') {
      navigation.navigate('ServiceForm', { categoryId: 'rentals', subcategoryId: 'rentals' });
      return;
    }
    setSelectedCategory(category);
    if (screenWidth < 768) {
      navigation.navigate('Subcategory', { categoryId: catId });
    } else {
      const firstSubcat = subcategories.find(s => s.categoryId === catId);
      navigation.navigate('ServiceForm', { 
        subcategoryId: firstSubcat?.id || catId,
        categoryId: catId
      });
    }
  };

  const handleTopCategoryPress = (catId: string) => {
    if (catId === 'b2b') {
      if (Platform.OS === 'web' && Dimensions.get('window').width >= 768) {
        navigation.replace('ServiceForm', { categoryId: 'b2b', subcategoryId: 'b2b' });
      } else {
        navigation.navigate('B2BTabs');
      }
      return;
    }
    if (catId === 'rentals') {
      navigation.navigate('ServiceForm', { categoryId: 'rentals', subcategoryId: 'rentals' });
      return;
    }
    const category = categories.find(c => c.id === catId);
    if (category) {
      handleCategoryPress(category);
    } else {
      const fallbackCategory = {
        id: catId,
        title: catId === 'apartment-community' ? 'Apartment' :
          catId === 'delivery-logistics' ? 'Delivery' :
            catId.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
      };
      handleCategoryPress(fallbackCategory);
    }
  };



  const handleRecommendPress = (item: typeof RECOMMENDED_SERVICES[0]) => {
    const category = categories.find((c) => c.id === item.catId);
    if (category) setSelectedCategory(category);

    const subcat = subcategories.find((s) => s.id === item.subcatId);
    if (subcat) setSelectedSubcategory(subcat);

    if (screenWidth < 768) {
      navigation.navigate('ServiceDetail', { subcategoryId: item.subcatId });
    } else {
      navigation.navigate('ServiceForm', { subcategoryId: item.subcatId, categoryId: item.catId });
    }
  };

  if (Platform.OS === 'web' && screenWidth >= 768) {
    return <WebHomeScreen navigation={navigation} />;
  }

  return (
    <View className="flex-1 bg-slate-50">
      <StatusBar style="dark" translucent backgroundColor="transparent" />
      <View style={{ height: insets.top, backgroundColor: '#FFFFFF' }} />

      <ReanimatedAnimated.ScrollView
        showsVerticalScrollIndicator={false}
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 110 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#5B5CEB" />}
        keyboardShouldPersistTaps="handled"
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        {/* Top Header Background with LinearGradient */}
        <LinearGradient
          colors={['#BAE6FD', '#E0F2FE', '#FFFFFF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={{ paddingTop: 10 }}
          className="px-5 pb-1.5"
        >
          {/* Location Picker and Cart Header Row */}
          <View className="flex-row justify-between items-center pb-1">
            <TouchableOpacity
              onPress={() => setAddressModalVisible(true)}
              className="flex-row items-start active:opacity-75 max-w-[80%]"
            >
              <View className="mt-0.5">
                <LucideIcon name="MapPin" size={18} color="#2563EB" />
              </View>
              <View className="ml-1.5 flex-col flex-1">
                <View className="flex-row items-center">
                  <Text className="text-slate-950 font-extrabold text-sm mr-1" numberOfLines={1}>{location}</Text>
                  <LucideIcon name="ChevronDown" size={14} color="#0F172A" />
                </View>
                {selectedFullAddress ? (
                  <Text className="text-slate-500 font-semibold text-[10px] mt-0.5" numberOfLines={1}>
                    {selectedFullAddress}
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate('Cart')}
              className="p-2 relative active:scale-95"
            >
              <LucideIcon name="ShoppingCart" size={20} color="#0F172A" />
              {cart.length > 0 && (
                <View className="absolute -top-0.5 -right-0.5 bg-blue-600 w-5 h-5 rounded-full items-center justify-center border-2 border-white">
                  <Text className="text-white text-[9px] font-black">{cart.length}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Hero Content (Greeting, Title, Illustration) */}
          <View className="flex-row justify-between items-center mt-0 mb-4">
            <View className="flex-1 pr-2">
              {/* <Text className="text-slate-700 text-[13px] font-bold leading-[32px]"> */}
              <Text style={{
                fontSize: 14,
                color: "#3b3b3dff",
                fontFamily: "Inter-SemiBold",
                letterSpacing: 0.3,
              }}>
                {getGreeting()}, {user?.name || 'Guest'}! 👋
              </Text>
              <Text className="text-gray-600 text-[26px] font-bold leading-[32px] tracking-[-0.5px]">
                {/* <Text
                style={{
                  fontSize: 25,
                  fontFamily: "PlusJakartaSans-ExtraBold",
                  color: "#0F172A",
                  // lineHeight: 42,
                  marginTop: 8,
                }}
              > */}
                Find the right{"\n"}help, right away!
              </Text>
            </View>
            <Image
              source={require('../../assets/withnobg/entro.png')}
              style={{ width: 155, height: 155, marginRight: -12, marginTop: -15 }}
              contentFit="contain"
            />
          </View>

          {/* Search Bar Container */}
          <View style={{ zIndex: 100, position: 'relative', alignSelf: isTablet ? 'center' : 'stretch', width: isTablet ? layout.maxContentWidth : '100%' }}>
            <View className="bg-white flex-row items-center px-5 py-3.5 rounded-[28px] border border-slate-100 shadow-md shadow-sky-100/50">
              <LucideIcon name="Search" size={18} color="#475569" className="mr-3" />
              <TextInput
                placeholder="Search services..."
                placeholderTextColor="#64748b"
                className="flex-1 text-slate-800 font-bold text-sm p-0"
                value={searchQuery}
                onChangeText={setSearchQuery}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => setTimeout(() => setIsSearchFocused(false), 200)}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                // @ts-ignore
                importantForAutofill="no"
                // @ts-ignore
                data-lpignore="true"
              />
              {searchQuery.length > 0 ? (
                <TouchableOpacity onPress={() => setSearchQuery('')} className="p-1 active:scale-90">
                  <LucideIcon name="X" size={16} color="#94a3b8" />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity onPress={startSpeechRecognition} className="p-1 active:scale-90 ml-1">
                  <LucideIcon name="Mic" size={16} color="#083281" />
                </TouchableOpacity>
              )}
            </View>

            {/* Dropdown search suggestion items overlay */}
            {filteredItems.length > 0 && (
              <View
                style={{
                  position: 'absolute',
                  top: 58,
                  left: 0,
                  right: 0,
                  zIndex: 9999,
                  maxHeight: 260,
                  elevation: 10,
                  shadowColor: '#0f172a',
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.1,
                  shadowRadius: 16
                }}
                className="bg-white border border-slate-100 rounded-[24px] overflow-hidden"
              >
                <ScrollView keyboardShouldPersistTaps="handled">
                  {filteredItems.map((item, index) => (
                    <TouchableOpacity
                      key={index}
                      onPress={() => handleSubserviceSelect(item)}
                      className="flex-row items-center justify-between px-5 py-4 border-b border-slate-50 last:border-b-0 active:bg-slate-50"
                    >
                      <View className="flex-row items-center flex-1">
                        <LucideIcon
                          name={item.isGranular ? 'CornerDownRight' : 'Search'}
                          size={15}
                          color={item.isGranular ? '#94a3b8' : '#5B5CEB'}
                          className="mr-3.5"
                        />
                        <View className="flex-1 flex-row flex-wrap items-center">
                          <Text className="text-slate-800 font-extrabold text-sm">
                            {item.name}
                          </Text>
                          {item.subcatName && (
                            <Text className="text-slate-400 text-xxs ml-2 font-bold uppercase tracking-wider">
                              in {item.subcatName}
                            </Text>
                          )}
                        </View>
                      </View>
                      <LucideIcon name="ChevronRight" size={14} color="#cbd5e1" />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Suggested services dropdown when query is empty but focused */}
            {searchQuery.length === 0 && isSearchFocused && (
              <View
                style={{
                  position: 'absolute',
                  top: 58,
                  left: 0,
                  right: 0,
                  zIndex: 9999,
                  maxHeight: 260,
                  elevation: 10,
                  shadowColor: '#0f172a',
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.1,
                  shadowRadius: 16
                }}
                className="bg-white border border-slate-100 rounded-[24px] overflow-hidden p-4"
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10, marginLeft: 4 }}>
                  Suggested Services
                </Text>
                <ScrollView keyboardShouldPersistTaps="handled">
                  {POPULAR_SUGGESTIONS.map((item, index) => (
                    <TouchableOpacity
                      key={index}
                      onPress={() => handleSubserviceSelect(item)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        borderBottomWidth: 1,
                        borderBottomColor: '#f8fafc',
                        borderRadius: 12
                      }}
                      className="active:bg-slate-50"
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <LucideIcon name="Sparkles" size={14} color="#083281" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#334155' }}>
                          {item.name}
                        </Text>
                      </View>
                      <LucideIcon name="ArrowUpRight" size={14} color="#cbd5e1" />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>
        </LinearGradient>
        <View className="bg-white px-5 pt-1.5 flex-1">
          {/* Active Booking Banner */}
          {activeBooking && (
            <TouchableOpacity
              className="bg-[#5B5CEB] rounded-[24px] p-5 mb-6 shadow-lg shadow-indigo-100 flex-row items-center justify-between border border-indigo-500/10 active:scale-[0.98]"
              onPress={() => navigation.navigate('LiveTracking', { bookingId: activeBooking.id })}
            >
              <View className="flex-row items-center flex-1">
                <View className="bg-white/15 p-2.5 rounded-full mr-3.5">
                  <LucideIcon name="Navigation" size={18} color="#ffffff" />
                </View>
                <View className="flex-1">
                  <Text className="text-white font-extrabold text-sm mb-0.5">Active Service: {activeBooking.status}</Text>
                  <Text className="text-indigo-100 font-bold text-xs" numberOfLines={1}>
                    {activeBooking.serviceName} • Tap to track helper
                  </Text>
                </View>
              </View>
              <LucideIcon name="ChevronRight" size={16} color="#ffffff" />
            </TouchableOpacity>
          )}


          {/* Top Categories Section (Premium Horizontal Carousel) */}
          <View className="mb-6">
            <View className="flex-row justify-between items-center mb-4 px-1">
              <Text className="text-slate-900 text-xl font-extrabold flex-1 mr-4">{t.explore_categories || 'Top Services'}</Text>
              <TouchableOpacity onPress={() => navigation.navigate('Categories')} className="active:opacity-75 flex-shrink-0">
                <Text className="text-[#2563EB] text-xs font-black uppercase tracking-wider" numberOfLines={1}>
                  VIEW ALL &gt;
                </Text>
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' }}>
              {TOP_CATEGORIES_DATA.map((cat) => {
                return (
                  <TouchableOpacity
                    key={cat.id}
                    activeOpacity={0.7}
                    className="active:scale-[0.98] items-center justify-start p-1 mb-6"
                    style={{ width: isTablet ? '16.66%' : '33.33%' }}
                    onPress={() => handleTopCategoryPress(cat.id)}
                  >
                    <View
                      className="items-center justify-center mb-1 shadow-sm"
                      style={{
                        width: 68,
                        height: 68,
                        borderRadius: 34,
                        backgroundColor: cat.bgColor,
                      }}
                    >
                      <CategorySvgIcon type={cat.iconType} color={cat.iconColor} />
                    </View>
                    <Text style={{ fontSize: 11 }} className="text-slate-900 font-extrabold text-center leading-3" numberOfLines={2}>
                      {t[cat.id] || cat.title}
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </View>
          </View>

          {/* 6. Recommended For You Horizontal Carousel */}
          <View className="mb-6">
            <Text style={{ fontSize: typography.title2 }} className="text-slate-900 font-extrabold mb-4 px-1">Recommended For You</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 px-5">
              {RECOMMENDED_SERVICES.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.9}
                  className="bg-white overflow-hidden border border-slate-100 shadow-md shadow-slate-200/20 mr-4 active:scale-[0.98]"
                  style={{ width: isTablet ? 240 : 208, borderRadius: layout.borderRadius(24) }}
                  onPress={() => handleRecommendPress(item)}
                >
                  {/* Top Image with Floating Rating */}
                  <View className="relative w-full overflow-hidden" style={{ height: isTablet ? 180 : 155, borderTopLeftRadius: layout.borderRadius(24), borderTopRightRadius: layout.borderRadius(24) }}>
                    <Image
                      source={item.image}
                      style={{ width: '100%', height: '120%', position: 'absolute', top: 0 }}
                      contentFit="cover"
                    />

                    {/* Rating Badge (Top Right) */}
                    <View className="absolute top-2.5 right-2.5 bg-white/95 px-2 py-0.5 rounded-full flex-row items-center border border-slate-100 shadow-sm">
                      <LucideIcon name="Star" size={layout.iconSize(10)} color="#F59E0B" className="mr-0.5 fill-[#F59E0B]" />
                      <Text style={{ fontSize: typography.small }} className="text-slate-800 font-extrabold">{item.rating}</Text>
                    </View>
                  </View>

                  {/* Content Box with inner padding */}
                  <View style={{ padding: spacing.md }}>
                    <Text style={{ fontSize: typography.headline }} className="text-slate-800 font-extrabold mb-2" numberOfLines={1}>
                      {item.title}
                    </Text>

                    <View className="flex-row justify-between items-center mt-1">
                      <Text style={{ fontSize: typography.headline }} className="text-slate-900 font-black">
                        {item.price}
                      </Text>
                      <View style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs }} className="bg-indigo-50 rounded-full border border-indigo-100/30">
                        <Text style={{ fontSize: typography.caption }} className="text-indigo-600 font-black uppercase tracking-wider">Book</Text>
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* 8. Trending Services Cards with Glass Effect */}
          <View className="mb-6">
            <Text style={{ fontSize: typography.title2 }} className="text-slate-800 font-extrabold mb-4 px-1">Trending Services</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 px-5">
              {TRENDING_SERVICES.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.9}
                  className="bg-transparent mr-4 active:scale-[0.98]"
                  style={{ width: isTablet ? 300 : 270, paddingRight: 8 }}
                  onPress={() => handleRecommendPress(item)}
                >
                  <View className="flex-row items-center">
                    <Image
                      source={item.image}
                      style={{ width: isTablet ? 100 : 95, height: isTablet ? 100 : 95, borderRadius: layout.borderRadius(16) }}
                      contentFit="cover"
                    />
                    <View className="flex-1 ml-3.5 justify-center">
                      <Text style={{ fontSize: 16 }} className="text-slate-800 font-extrabold" numberOfLines={2}>
                        {item.title}
                      </Text>
                      <View className="flex-row items-center mt-1">
                        <LucideIcon name="Star" size={14} color="#f59e0b" className="mr-1 fill-amber-400" />
                        <Text style={{ fontSize: 13 }} className="text-slate-600 font-bold">{item.rating}</Text>
                      </View>
                      <Text style={{ fontSize: 16 }} className="text-emerald-600 font-black mt-1.5">{item.price}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Sliding Help Hero Banner Carousel (Moved from top) */}
          <View className="mb-6">
            <View style={{ width: '100%', minHeight: isTablet ? 200 : 160, borderRadius: layout.borderRadius(24), overflow: 'hidden' }} className="shadow-sm shadow-slate-100">
              <LinearGradient
                colors={translatedSlides[currentHelpSlideIndex].gradient as any}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  paddingLeft: isTablet ? spacing.xl : 28,
                  paddingRight: isTablet ? spacing.lg : 20,
                  paddingTop: isTablet ? spacing.lg : 22,
                  paddingBottom: isTablet ? spacing.lg : 22
                }}
                className="flex-row flex-1 relative"
              >
                <View className="flex-1 justify-between pr-2 z-10">
                  <View>
                    <Text style={{ fontSize: isTablet ? typography.title1 : 24 }} className="text-slate-800 font-bold leading-7">
                      {translatedSlides[currentHelpSlideIndex].title}
                    </Text>
                    <Text style={{ fontSize: isTablet ? typography.subheadline : 14 }} className="text-slate-500 font-semibold mt-1 leading-5" numberOfLines={2}>
                      {translatedSlides[currentHelpSlideIndex].subtitle}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleTopCategoryPress(translatedSlides[currentHelpSlideIndex].catId)}
                    style={{
                      backgroundColor: translatedSlides[currentHelpSlideIndex].bgColor,
                      paddingHorizontal: isTablet ? spacing.lg : 22,
                      paddingVertical: isTablet ? spacing.md : 10
                    }}
                    className="rounded-full self-start active:scale-95 shadow-sm mt-3.5"
                  >
                    <Text style={{ fontSize: isTablet ? typography.subheadline : 13 }} className="text-white font-bold uppercase">
                      {translatedSlides[currentHelpSlideIndex].btnText}
                    </Text>
                  </TouchableOpacity>
                </View>

                <Image
                  source={translatedSlides[currentHelpSlideIndex].image}
                  style={{
                    width: isTablet ? 220 : 175,
                    height: isTablet ? 200 : 175,
                    position: 'absolute',
                    bottom: isTablet ? -25 : -20,
                    right: isTablet ? -20 : -20
                  }}
                  contentFit="contain"
                />
              </LinearGradient>
            </View>

            {/* Indicator dots for sliding carousel */}
            <View className="flex-row justify-center space-x-1.5 mt-2.5">
              {HELP_SLIDES.map((_, index) => (
                <View
                  key={index}
                  className={`h-1.5 rounded-full transition-all duration-300 ${currentHelpSlideIndex === index ? 'w-4 bg-[#5B5CEB]' : 'w-1.5 bg-slate-200'
                    }`}
                />
              ))}
            </View>
          </View>

          {/* 11. Why choose Needs2U Section */}
          <View className="mb-8 px-1">
            <Text style={{ fontSize: typography.title2 }} className="text-slate-800 font-extrabold mb-5">Why choose Needs2U?</Text>
            <View className="flex-row justify-between items-start">
              {[
                { id: 'feat1', title: 'Verified\nProfessionals', icon: 'ShieldCheck', color: '#5B5CEB', bg: '#EEF2FF' },
                { id: 'feat2', title: 'On-time\nService', icon: 'Clock', color: '#5B5CEB', bg: '#EEF2FF' },
                { id: 'feat3', title: 'Secure\nPayments', icon: 'Lock', color: '#5B5CEB', bg: '#EEF2FF' },
                { id: 'feat4', title: '24/7\nSupport', icon: 'Headphones', color: '#5B5CEB', bg: '#EEF2FF' }
              ].map((feat) => (
                <View key={feat.id} className="items-center flex-1">
                  <View
                    className="rounded-full justify-center items-center mb-2.5 border border-slate-100/60 shadow-sm shadow-slate-100/10"
                    style={{ backgroundColor: feat.bg, width: isTablet ? 64 : 48, height: isTablet ? 64 : 48 }}
                  >
                    <LucideIcon name={feat.icon} size={layout.iconSize(20)} color={feat.color} />
                  </View>
                  <Text style={{ fontSize: isTablet ? typography.caption : 10 }} className="text-slate-700 font-extrabold text-center leading-4">
                    {feat.title}
                  </Text>
                </View>
              ))}
            </View>
          </View>

        </View>
      </ReanimatedAnimated.ScrollView>

      {/* Custom Bottom Sheet Address Selector Modal */}
      <Modal
        visible={addressModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setAddressModalVisible(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setAddressModalVisible(false)}
          style={{
            flex: 1,
            backgroundColor: 'rgba(15, 23, 42, 0.6)',
            justifyContent: isTablet ? 'center' : 'flex-end',
            alignItems: isTablet ? 'center' : 'stretch',
            padding: isTablet ? spacing.xl : 0,
          }}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
            className="bg-[#F7F9FC] overflow-hidden"
            style={{
              maxHeight: screenHeight * 0.85,
              width: isTablet ? layout.maxContentWidth : '100%',
              borderRadius: isTablet ? layout.borderRadius(36) : 0,
              borderTopLeftRadius: layout.borderRadius(36),
              borderTopRightRadius: layout.borderRadius(36),
            }}
          >
            <View className="items-center py-4">
              <View className="w-12 h-1.5 bg-slate-200 rounded-full" />
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
              {/* Location Permission Hero Card */}
              <LinearGradient
                colors={['#10B981', '#059669']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ borderRadius: 30 }}
                className="px-6 py-5 flex-row items-center justify-between mx-5 mt-1 border border-emerald-500/20 shadow-md shadow-emerald-100/30"
              >
                <View className="flex-1 pr-4">
                  <View className="flex-row items-center">
                    <View className="mr-2">
                      <LucideIcon name="Navigation" size={15} color="#ffffff" />
                    </View>
                    <Text className="text-white text-xs font-black uppercase tracking-wider">Enable Location</Text>
                  </View>
                  <Text className="text-emerald-100 text-[10px] font-bold mt-1">
                    Allow location access to automatically detect your address and provide faster, more accurate service.
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={handleGPSGrant}
                  className="bg-white px-5 py-2.5 rounded-xl active:scale-95 shadow-sm"
                >
                  <Text className="text-emerald-600 text-xs font-black uppercase">Enable</Text>
                </TouchableOpacity>
              </LinearGradient>

              {/* Delivery Address Section Header */}
              <View className="px-6 pt-6 pb-3 flex-row items-center justify-between">
                <View>
                  <Text className="text-slate-800 text-sm font-black uppercase tracking-wider">Delivery Address</Text>
                  <Text className="text-slate-400 text-[10px] font-semibold mt-0.5">Choose where you want our professional to arrive.</Text>
                </View>
                <TouchableOpacity onPress={() => {
                  setAddressModalVisible(false);
                  navigation.navigate('Address');
                }} className="active:opacity-75">
                  <Text className="text-emerald-600 text-xs font-black uppercase">View All →</Text>
                </TouchableOpacity>
              </View>

              {/* Saved Address List or Empty State */}
              <View className="px-6">
                {addresses.length === 0 ? (
                  <View style={{ borderStyle: 'dashed', borderWidth: 1.5, borderColor: '#10B981', backgroundColor: '#ECFDF5' }} className="items-center py-6 rounded-[24px] p-5 mt-2">
                    <View className="bg-emerald-100 p-3 rounded-full mb-3">
                      <LucideIcon name="MapPin" size={24} color="#10B981" />
                    </View>
                    <Text className="text-slate-800 font-extrabold text-sm text-center">No Saved Addresses</Text>
                    <Text className="text-slate-400 font-bold text-[10px] mt-1 text-center">
                      Save your Home or Office address for faster booking and checkout.
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        setAddressModalVisible(false);
                        navigation.navigate('Address', { view: 'form' });
                      }}
                      className="bg-[#10B981] px-5 py-2 rounded-xl mt-4 active:scale-95 shadow-sm"
                    >
                      <Text className="text-white text-xs font-black">+ Add Address</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View className="bg-white border border-slate-100/80 rounded-[24px] shadow-sm overflow-hidden mt-1">
                    {addresses.map((item, index) => (
                      <TouchableOpacity
                        key={item.id}
                        onPress={async () => {
                          setLocation(item.subtitle.split(',')[0].trim());
                          await AsyncStorage.setItem('selected_full_address', item.subtitle);
                          setSelectedFullAddress(item.subtitle);
                          setAddressModalVisible(false);
                        }}
                        className={`flex-row items-center p-4 active:bg-slate-50 ${index < addresses.length - 1 ? 'border-b border-slate-100/60' : ''
                          }`}
                      >
                        <View className="bg-emerald-50 p-2.5 rounded-full mr-3.5 border border-emerald-100/30">
                          <LucideIcon
                            name={item.type === 'home' ? 'Home' : item.type === 'work' ? 'Briefcase' : 'MapPin'}
                            size={16}
                            color="#10B981"
                          />
                        </View>
                        <View className="flex-1">
                          <Text className="text-slate-800 text-sm font-extrabold">{item.title}</Text>
                          <Text className="text-slate-400 text-xxs font-bold mt-1" numberOfLines={1}>
                            {item.subtitle}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              {/* Quick Actions & Manual Form */}
              <View className="px-6 mt-4">
                {!showManualForm ? (
                  <View className="flex-row items-center justify-between">
                    <TouchableOpacity
                      onPress={handleGPSGrant}
                      className="flex-row items-center py-3.5 bg-white border border-slate-100 rounded-2xl px-3.5 shadow-sm active:scale-[0.98] flex-1 mr-3"
                    >
                      <View className="bg-blue-50 p-2 rounded-full mr-2.5 border border-blue-100/30">
                        <LucideIcon name="Navigation" size={14} color="#3B82F6" />
                      </View>
                      <Text className="text-slate-800 text-xs font-black flex-1" numberOfLines={1}>Use Location</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => {
                        setAddressModalVisible(false);
                        navigation.navigate('Address', { view: 'form' });
                      }}
                      className="flex-row items-center py-3.5 bg-white border border-slate-100 rounded-2xl px-3.5 shadow-sm active:scale-[0.98] flex-1"
                    >
                      <View className="bg-emerald-50 p-2 rounded-full mr-2.5 border border-emerald-100/30">
                        <LucideIcon name="Plus" size={14} color="#10B981" />
                      </View>
                      <Text className="text-slate-800 text-xs font-black flex-1" numberOfLines={1}>Add Address</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View className="bg-white border border-slate-100 rounded-[28px] p-5 shadow-md shadow-slate-100/50">
                    <View className="flex-row items-center justify-between pb-3.5">
                      <View>
                        <Text className="text-slate-800 font-extrabold text-sm">Address Details</Text>
                        <Text className="text-slate-400 font-semibold text-[10px] mt-0.5">Enter your complete delivery address</Text>
                      </View>
                      <TouchableOpacity onPress={() => setShowManualForm(false)}>
                        <Text className="text-slate-400 text-xs font-extrabold uppercase">Cancel</Text>
                      </TouchableOpacity>
                    </View>

                    {/* House / Flat Input */}
                    <View className="bg-slate-50 border border-slate-200/60 rounded-2xl px-4 py-3 flex-row items-center mb-3">
                      <LucideIcon name="Home" size={15} color="#94a3b8" className="mr-3" />
                      <TextInput
                        placeholder="House Number / Flat / Building Name"
                        placeholderTextColor="#94a3b8"
                        className="flex-1 text-slate-800 text-xs font-bold p-0"
                        value={flatNo}
                        onChangeText={setFlatNo}
                      />
                    </View>

                    {/* Locality Input */}
                    <View className="bg-slate-50 border border-slate-200/60 rounded-2xl px-4 py-3 flex-row items-center mb-4">
                      <LucideIcon name="MapPin" size={15} color="#94a3b8" className="mr-3" />
                      <TextInput
                        placeholder="Locality / Area / City"
                        placeholderTextColor="#94a3b8"
                        className="flex-1 text-slate-800 text-xs font-bold p-0"
                        value={locality}
                        onChangeText={setLocality}
                      />
                    </View>

                    <TouchableOpacity
                      onPress={handleSaveManualAddress}
                      className="bg-[#10B981] rounded-2xl py-3.5 items-center justify-center shadow-md shadow-emerald-100 active:bg-emerald-600"
                    >
                      <Text className="text-white text-xs font-extrabold uppercase tracking-wider">Save & Continue</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Language Selection Modal */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={langModalVisible}
        onRequestClose={() => setLangModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            <View className="items-center mb-4">
              <Text className="text-base font-black text-slate-800 text-center uppercase tracking-wider">
                {t.select_language}
              </Text>
              <Text className="text-[10px] text-slate-400 font-bold text-center mt-1 uppercase">
                {t.choose_language}
              </Text>
            </View>

            <View className="my-2">
              {[
                { code: 'en' as const, label: 'English', subLabel: 'English' },
                { code: 'te' as const, label: 'తెలుగు', subLabel: 'Telugu' },
                { code: 'hi' as const, label: 'हिंदी', subLabel: 'Hindi' },
                { code: 'ta' as const, label: 'தமிழ்', subLabel: 'Tamil' },
                { code: 'ml' as const, label: 'മലയാളം', subLabel: 'Malayalam' },
                { code: 'kn' as const, label: 'ಕನ್ನಡ', subLabel: 'Kannada' },
              ].map((lang) => {
                const isSelected = language === lang.code;
                return (
                  <TouchableOpacity
                    key={lang.code}
                    onPress={() => {
                      setLanguage(lang.code);
                      setLangModalVisible(false);
                    }}
                    className={`flex-row items-center justify-between p-3.5 rounded-[20px] border mb-2.5 active:scale-98 ${isSelected
                      ? 'border-indigo-650 bg-indigo-50/50'
                      : 'border-slate-100 bg-white'
                      }`}
                  >
                    <View className="flex-row items-center">
                      <View
                        className={`w-8 h-8 rounded-full justify-center items-center mr-3 ${isSelected ? 'bg-[#5B5CEB]' : 'bg-slate-150/60'
                          }`}
                      >
                        <Text className={`font-extrabold text-[10px] ${isSelected ? 'text-white' : 'text-slate-500'}`}>
                          {lang.code.toUpperCase()}
                        </Text>
                      </View>
                      <View>
                        <Text className={`font-extrabold text-sm ${isSelected ? 'text-indigo-655' : 'text-slate-800'}`}>
                          {lang.label}
                        </Text>
                        <Text className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                          {lang.subLabel}
                        </Text>
                      </View>
                    </View>
                    {isSelected && (
                      <View className="w-5 h-5 bg-[#5B5CEB] rounded-full justify-center items-center">
                        <LucideIcon name="Check" size={11} color="#ffffff" />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      {/* Voice Search Listening Modal */}
      {isListening && (
        <Modal transparent animationType="fade" visible={isListening}>
          <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.85)', justifyContent: 'center', alignItems: 'center' }}>
            <View style={{ backgroundColor: '#ffffff', borderRadius: 28, padding: 32, alignItems: 'center', shadowColor: '#0f172a', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.15, shadowRadius: 24, elevation: 12, width: 280 }}>
              <View style={{ backgroundColor: '#EEF2FF', padding: 24, borderRadius: 999, marginBottom: 16 }}>
                <LucideIcon name="Mic" size={40} color="#083281" />
              </View>
              <Text style={{ fontSize: 18, fontWeight: '800', color: '#0f172a' }}>Listening...</Text>
              <Text style={{ fontSize: 13, color: '#64748b', marginTop: 8, textAlign: 'center', fontWeight: '500' }}>
                Say "Plumber", "AC & Cooling", or "House Helpers"
              </Text>
              <TouchableOpacity 
                onPress={() => {
                  if (recognition) {
                    try { recognition.stop(); } catch(e){}
                  }
                  setIsListening(false);
                }}
                style={{ marginTop: 24, backgroundColor: '#f1f5f9', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12 }}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569' }}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 32,
    padding: 24,
    width: '100%',
    maxWidth: 320,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 12,
  },
});

export default HomeScreen;
