import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
  TextInput,
  Alert,
  Animated,
  TouchableWithoutFeedback,
  FlatList,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTabBarScrollHandler } from '../lib/useTabBarScrollHandler';
import ReanimatedAnimated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useStore } from '../store/useStore';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { Subcategory } from '../types';
import { SERVICE_IMAGES, SUB_SERVICES_METADATA } from '../constants/mockData';
import { LinearGradient } from 'expo-linear-gradient';
import { useResponsive } from '../lib/useResponsive';
import { Image as ExpoImage } from 'expo-image';

// Helper to convert hex to rgba gradient colors
const getGradientColors = (hex: string): readonly [string, string, string] => {
  let rgb = '11, 74, 183';
  if (hex) {
    // Clean hex if it contains alpha or formatting
    const cleanHex = hex.replace('#', '').substring(0, 6);
    if (cleanHex.length === 6) {
      const r = parseInt(cleanHex.substring(0, 2), 16);
      const g = parseInt(cleanHex.substring(2, 4), 16);
      const b = parseInt(cleanHex.substring(4, 6), 16);
      rgb = `${r}, ${g}, ${b}`;
    }
  }
  return [
    `rgba(${rgb}, 0)`,
    `rgba(${rgb}, 0.45)`,
    `rgba(${rgb}, 0.85)`
  ];
};

// Premium Bento Grid configuration for categories using local assets and light gradients
const BENTO_CONFIG: Record<string, {
  image: any;
  badge: string;
  badgeBg: string;
  badgeTextColor: string;
  description: string;
  subTitle: string;
  professionals: string;
  startingPrice: string;
  icon: string;
  iconBg: string;
  iconColor: string;
  gradient: string[];
  rating: string;
  imageStyle?: any;
}> = {
  'house-workers': {
    image: require('../../assets/n2pics/hou_hd.png'),
    badge: 'Most Booked',
    badgeBg: '#FEF3C7',
    badgeTextColor: '#B45309',
    description: 'Trusted maids, babysitters, cooks.',
    subTitle: 'Maids, Cooks, Babysitters',
    professionals: '120+ Experts',
    startingPrice: '₹149/hr',
    icon: 'Home',
    iconBg: '#F3F0FF',
    iconColor: '#3c8973ff', // Dark green
    gradient: ['#ECFDF5', '#D1FAE5'], // Light green
    rating: '4.8',
    imageStyle: { right: -3, width: '100%', height: 400, top: 0, left: undefined, bottom: undefined }
  },
  'skilled-professionals': {
    image: require('../../assets/n2pics/skill_hd.png'),
    badge: 'Trending',
    badgeBg: '#D1FAE5',
    badgeTextColor: '#8edcceff',
    description: 'Electricians, plumbers and experts.',
    subTitle: 'Plumbing, Electrician, Repair',
    professionals: '285+ Experts',
    startingPrice: '₹199/hr',
    icon: 'Wrench',
    iconBg: '#EFF6FF',
    iconColor: '#6581ceff', // Dark blue
    gradient: ['#EFF6FF', '#bdd2efff'], // Light blue
    rating: '4.9',
    imageStyle: { right: 0, width: '100%', height: 410, top: 0, left: undefined, bottom: undefined }
  },
  'daily-workers': {
    image: require('../../assets/n2pics/daily_hd.png'),
    badge: 'Best Rates',
    badgeBg: '#FFEDD5',
    badgeTextColor: '#C2410C',
    description: 'Hire helpers for general daily tasks.',
    subTitle: 'Helpers, Loading, Cleaning',
    professionals: '200+ helpers',
    startingPrice: '₹400/day',
    icon: 'Users',
    iconBg: '#dff1ffff',
    iconColor: '#87cee6ff', // Dark orange
    gradient: ['#dff1ffff', '#a3cde8ff'], // Light orange
    rating: '4.8',
    imageStyle: { right: 0, width: '100%', height: 270, top: -10, left: undefined, bottom: undefined }
  },
  'rentals': {
    image: require('../../assets/n2pics/rentals_hd.png'),
    badge: 'No Broker',
    badgeBg: '#FCE7F3',
    badgeTextColor: '#BE185D',
    description: 'Hostels, PGs, villas, and shared rooms.',
    subTitle: 'PGs, Hostels, Rooms, Villas',
    professionals: '450+ properties',
    startingPrice: '₹6000/mo',
    icon: 'BedDouble',
    iconBg: '#e4e9ffff',
    iconColor: '#7095e6ca', // Dark purple
    gradient: ['#f3f6ffd8', '#495fc4e2'], // Light purple
    rating: '4.8',
    
    imageStyle: { right: 0, width: '100%', height: 200, top: 0, left: undefined, bottom: undefined }
  },
  'apartment-community': {
    image: require('../../assets/n2pics/aprt_hd.png'),
    badge: 'Premium',
    badgeBg: '#E0F2FE',
    badgeTextColor: '#0369A1',
    description: 'society tasks and maintenance.',
    subTitle: 'Maintenance, Security, Helper',
    professionals: '60+ Staff',
    startingPrice: '₹299/visit',
    icon: 'Building2',
    iconBg: '#FFF7ED',
    iconColor: '#9bb6f0ff', // Indigo
    gradient: ['#EEF2FF', '#E0E7FF'], // Light indigo
    rating: '4.7',
    imageStyle: { right: 0, width: '100%', height: 270, top: 0, left: undefined, bottom: undefined }
  },
  'delivery-logistics': {
    image: require('../../assets/n2pics/del_hd.png'),
    badge: 'Fast Dispatch',
    badgeBg: '#FEE2E2',
    badgeTextColor: '#991B1B',
    description: 'Delivery boys and parcel dispatch logistics.',
    subTitle: 'Courier, Parcel, Moving',
    professionals: '110+ Drivers',
    startingPrice: '₹49/km',
    icon: 'Truck',
    iconBg: '#FFFBEB',
    iconColor: '#184ec2ff', // Dark pink
    gradient: ['#FDF2F8', '#FCE7F3'], // Light pink
    rating: '4.7',
    imageStyle: { right: 8, width: '95%', height: 350, top: 0, left: undefined, bottom: undefined }
  },
  'b2b': {
    image: require('../../assets/n2pics/b2b_hd.png'),
    badge: 'Bulk Orders',
    badgeBg: '#E0F2FE',
    badgeTextColor: '#0369A1',
    description: 'Business to Business Solutions.',
    subTitle: 'Wholesale, Bulk, Cargo, Sourcing',
    professionals: '500+ Businesses',
    startingPrice: '₹999/order',
    icon: 'Briefcase',
    iconBg: '#F0FDF4',
    iconColor: '#b1c8fcff', // Royal Blue theme
    gradient: ['#EFF6FF', '#DBEAFE'],
    rating: '4.8',
    imageStyle: { right: 0, width: '100%', height: 270, top: 0, left: undefined, bottom: undefined }
  }
};

const HERO_BANNERS: Array<{
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  image: any;
  color: string;
  catId: string;
  imageStyle?: any;
}> = [
    {
      id: '₹1',
      title: 'Book Trusted Home Services',
      subtitle: 'Verified professionals at your doorstep.',
      badge: 'Popular',
      image: require('../../assets/n2pics/householdhelper.png'),
      color: '#059669', // Emerald Green
      catId: 'house-workers',
      imageStyle: { right: 0, width: '90%', height: 400, top: 0, left: undefined, bottom: undefined }
    },
    {
      id: '₹2',
      title: 'Plumbing & Electrical Repairs',
      subtitle: 'Fast troubleshooting within 45 mins.',
      badge: 'Emergency',
      image: require('../../assets/n2pics/electrian.png'),
      color: '#1d4ed8', // Royal Blue
      catId: 'skilled-professionals',
      imageStyle: { right: 0, width: '100%', height: 400, top: 0, left: undefined, bottom: undefined }
    },
    {
      id: '₹3',
      title: 'Hire Daily Workers & Helpers',
      subtitle: 'Loading, cleaning, construction assistance.',
      badge: 'Best Rates',
      image: require('../../assets/n2pics/dailymain.png'),
      color: '#c2410c', // Dark Orange
      catId: 'daily-workers',
      imageStyle: { right: 0, width: '100%', height: 270, top: -10, left: undefined, bottom: undefined }
    },
    {
      id: '₹4',
      title: 'Apartment & Community Help',
      subtitle: 'Maintenance, gate security, community helpers.',
      badge: 'Premium',
      image: require('../../assets/picsn/aprt.png'),
      color: '#4f46e5', // Indigo
      catId: 'apartment-community',
      imageStyle: { right: 0, width: '100%', height: 270, top: 0, left: undefined, bottom: undefined }
    },
    {
      id: '₹5',
      title: 'Verified PGs & Room Rentals',
      subtitle: 'Villas, rooms, hostels - zero broker fees.',
      badge: 'No Broker',
      image: require('../../assets/n2pics/rent.png'),
      color: '#be185d', // Pink
      catId: 'rentals',
      imageStyle: { right: 0, width: '100%', height: 270, top: 0, left: undefined, bottom: undefined }
    },
    {
      id: '₹6',
      title: 'Instant Delivery & Mini-Trucks',
      subtitle: 'Ship cargo, parcels, or packages locally.',
      badge: 'Fast Logistics',
      image: require('../../assets/picsn/del.png'),
      color: '#047857', // Green
      catId: 'delivery-logistics',
      imageStyle: { right: 8, width: '95%', height: 350, top: 0, left: undefined, bottom: undefined }
    },
    {
      id: '₹7',
      title: 'B2B Wholesale & Cargo Sourcing',
      subtitle: 'Wholesale, textiles, machinery, bulk sourcing.',
      badge: 'Bulk Orders',
      image: require('../../assets/n2pics/b2b.jpeg'),
      color: '#0369a1', // Sky Blue
      catId: 'b2b',
      imageStyle: { right: 0, width: '100%', height: 270, top: 0, left: undefined, bottom: undefined }
    }
  ];

const TRENDING_SERVICES = [
  {
    id: 'ac-filter-cleaning',
    title: 'AC Filter Cleaning',
    rating: '4.9',
    price: '399',
    image: require('../../assets/n2pics/ac.png')
  },
  {
    id: 'fan-cleaning',
    title: 'Fan Cleaning',
    rating: '4.8',
    price: '299',
    image: require('../../assets/n2pics/kitclean.png')
  },
  {
    id: 'window-cleaning',
    title: 'Window Cleaning',
    rating: '4.7',
    price: '349',
    image: require('../../assets/n2pics/bathclean1.png')
  },
  {
    id: 'kitchen-deep-clean',
    title: 'Kitchen Deep Clean',
    rating: '4.9',
    price: '549',
    image: require('../../assets/n2pics/householdhelper.png')
  },
  {
    id: 'mopping-sweeping',
    title: 'Mopping & Sweeping',
    rating: '4.8',
    price: '199',
    image: require('../../assets/n2pics/proffesinals.png')
  },
  {
    id: 'electrician-checkup',
    title: 'Electrician Checkup',
    rating: '4.9',
    price: '249',
    image: require('../../assets/n2pics/electrian.png')
  }
];

const POPULAR_PROFESSIONALS = [
  {
    id: 'p1',
    name: 'Rahul Sharma',
    role: 'Certified Electrician',
    rating: '4.9',
    reviews: '240+',
    jobs: '520+ Jobs',
    experience: '8 Yrs Exp',
    verified: true,
    available: 'Available Now',
    avatar: 'https://images.unsplash.com/photo-1540569014015-19a7be504e3a?auto=format&fit=crop&w=200&q=80'
  },
  {
    id: 'p2',
    name: 'Sneha Reddy',
    role: 'Master Chef & Cook',
    rating: '4.8',
    reviews: '195+',
    jobs: '380+ Jobs',
    experience: '5 Yrs Exp',
    verified: true,
    available: 'Available Today',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80'
  },
  {
    id: 'p3',
    name: 'Amit Verma',
    role: 'Express Plumber',
    rating: '4.9',
    reviews: '310+',
    jobs: '640+ Jobs',
    experience: '6 Yrs Exp',
    verified: true,
    available: 'Available Now',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80'
  },
  {
    id: 'p4',
    name: 'Priya Sundaram',
    role: 'Deep Clean Expert',
    rating: '4.9',
    reviews: '420+',
    jobs: '810+ Jobs',
    experience: '7 Yrs Exp',
    verified: true,
    available: 'Available Now',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=200&q=80'
  },
  {
    id: 'p5',
    name: 'Vikram Singh',
    role: 'HVAC AC Specialist',
    rating: '4.8',
    reviews: '280+',
    jobs: '490+ Jobs',
    experience: '9 Yrs Exp',
    verified: true,
    available: 'Available Today',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80'
  },
  {
    id: 'p6',
    name: 'Ananya Roy',
    role: 'Housemaid & Caregiver',
    rating: '4.9',
    reviews: '175+',
    jobs: '320+ Jobs',
    experience: '4 Yrs Exp',
    verified: true,
    available: 'Available Now',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80'
  }
];

const SPECIAL_OFFERS = [
  {
    id: 'o1',
    title: 'Flat 20% OFF',
    subtitle: 'On your first home cleaning booking',
    code: 'CLEAN20',
    gradient: ['#10B981', '#059669'],
    expiry: 'Expires in 2 days'
  },
  {
    id: 'o2',
    title: 'Free AC Inspection',
    subtitle: 'No check-up fees on first repair',
    code: 'ACFREE',
    gradient: ['#3B82F6', '#2563EB'],
    expiry: 'Expires this weekend'
  },
  {
    id: 'o3',
    title: '₹100 Cashback',
    subtitle: 'Get cashbacks on paying via UPI',
    code: 'NEEDS100',
    gradient: ['#EC4899', '#DB2777'],
    expiry: 'Valid on orders > ₹499'
  }
];

const WHY_CHOOSE_ITEMS = [
  { id: 'wc1', title: 'Verified Pros', desc: '100% ID checked experts.', icon: 'ShieldCheck', color: '#10B981' },
  { id: 'wc2', title: 'Secure Payments', desc: 'Encrypted post-service pay.', icon: 'CreditCard', color: '#3B82F6' },
  { id: 'wc3', title: 'Same Day Service', desc: 'Quick visits within 2 hours.', icon: 'Clock', color: '#EA580C' },
  { id: 'wc4', title: 'Affordable Rates', desc: 'Flat rate cards with zero catch.', icon: 'BadgePercent', color: '#EC4899' },
  { id: 'wc5', title: '24/7 Support', desc: 'Dedicated helpline desk.', icon: 'Headphones', color: '#8B5CF6' },
  { id: 'wc6', title: 'Quality Work', desc: '30-Day free rework cover.', icon: 'Sparkles', color: '#ca8a04' }
];

const RECENT_BOOKING = {
  id: 'b-rec-1',
  serviceName: 'Sofa Cleaning & Vacuuming',
  date: 'Completed on June 28, 2026',
  price: '599',
  workerName: 'Rajesh Kumar',
  subcategoryId: 'sofa-cleaning'
};

const RECOMMENDED_SERVICES = [
  {
    id: 'sofa-clean-rec',
    title: 'Sofa Clean & Vacuum',
    price: '499',
    rating: '4.8',
    image: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?q=80&w=300'
  },
  {
    id: 'fan-repair-rec',
    title: 'Ceiling Fan Repair',
    price: '149',
    rating: '4.7',
    image: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?q=80&w=300'
  }
];

// Custom scale button with Spring physics
const ScaleButton: React.FC<{
  children: React.ReactNode;
  onPress: () => void;
  style?: any;
  className?: string;
  activeScale?: number;
}> = ({ children, onPress, style, className, activeScale = 0.96 }) => {
  const scaleValue = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleValue, {
      toValue: activeScale,
      useNativeDriver: true,
      tension: 110,
      friction: 6,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleValue, {
      toValue: 1,
      useNativeDriver: true,
      tension: 110,
      friction: 6,
    }).start();
  };

  return (
    <TouchableWithoutFeedback
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={onPress}
    >
      <Animated.View style={[{ transform: [{ scale: scaleValue }] }, style]} className={className}>
        {children}
      </Animated.View>
    </TouchableWithoutFeedback>
  );
};

export const ServicesScreen: React.FC<any> = ({ navigation }) => {
  const { width: screenWidth, spacing, layout, typography, isTablet } = useResponsive();
  const isDesktop = screenWidth >= 1024;
  const [activeCategoryModal, setActiveCategoryModal] = useState<string | null>(null);
  const [hoveredSubcat, setHoveredSubcat] = useState<string | null>(null);
  const {
    categories,
    subcategories,
    setSelectedCategory,
    setSelectedSubcategory,
    loadCategories,
    loadAllSubcategories,
    cart,
    addToCart
  } = useStore();

  const { t, getDisplayName } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const handleScroll = useTabBarScrollHandler();

  const getSearchRecommendations = (query: string) => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const ALL_ITEMS = [
      { id: 'electrician', name: 'Electrician & Wiring Repair', categoryId: 'skilled-professionals', categoryName: 'Skilled Repair', icon: 'Zap', price: '299', rating: '4.8 ★' },
      { id: 'plumber', name: 'Plumber & Pipe Leakage Repair', categoryId: 'skilled-professionals', categoryName: 'Skilled Repair', icon: 'Droplet', price: '349', rating: '4.8 ★' },
      { id: 'ac-cooling', name: 'AC Filter Cleaning & Servicing', categoryId: 'skilled-professionals', categoryName: 'Skilled Repair', icon: 'Snowflake', price: '399', rating: '4.9 ★' },
      { id: 'carpenter', name: 'Carpenter & Furniture Repair', categoryId: 'skilled-professionals', categoryName: 'Skilled Repair', icon: 'Hammer', price: '399', rating: '4.9 ★' },
      { id: 'painting', name: 'Painters & Wall Design', categoryId: 'skilled-professionals', categoryName: 'Skilled Repair', icon: 'Paintbrush', price: '499', rating: '4.9 ★' },
      { id: 'appliance-repair', name: 'Washing Machine & Fridge Repair', categoryId: 'skilled-professionals', categoryName: 'Skilled Repair', icon: 'Wrench', price: '249', rating: '4.8 ★' },
      { id: 'sweeping-mopping', name: 'Full House Deep Cleaning', categoryId: 'house-workers', categoryName: 'House Cleaning', icon: 'Sparkles', price: '499', rating: '4.8 ★' },
      { id: 'hourly-bookings', name: 'Daily Maid & Housekeeping', categoryId: 'house-workers', categoryName: 'House Helpers', icon: 'UserCheck', price: '₹149/hr', rating: '4.9 ★' },
      { id: 'kitchen-cleaning', name: 'Kitchen Chimney & Deep Clean', categoryId: 'house-workers', categoryName: 'House Cleaning', icon: 'Utensils', price: '549', rating: '4.9 ★' },
      { id: 'bathroom-cleaning', name: 'Bathroom Sanitize & Clean', categoryId: 'house-workers', categoryName: 'House Cleaning', icon: 'Bath', price: '399', rating: '4.8 ★' },
      { id: 'delivery-trolley', name: 'Packers & Movers Mini-Truck', categoryId: 'delivery-logistics', categoryName: 'Logistics', icon: 'Truck', price: '999', rating: '4.7 ★' },
      { id: 'delivery-bike', name: 'Parcel Courier & Bike Express', categoryId: 'delivery-logistics', categoryName: 'Logistics', icon: 'Bike', price: '₹49', rating: '4.8 ★' },
      { id: 'construction-labor', name: 'Daily Construction Helpers & Labor', categoryId: 'daily-workers', categoryName: 'Daily Labor', icon: 'HardHat', price: '₹499/day', rating: '4.8 ★' },
      { id: 'rental-house', name: 'House & Villa Rentals (No Broker)', categoryId: 'rentals', categoryName: 'Rentals', icon: 'Home', price: 'Direct Owners', rating: '4.8 ★' },
      { id: 'rental-pg', name: 'PGs & Hostels Accommodation', categoryId: 'rentals', categoryName: 'Rentals', icon: 'Building', price: 'Rooms & Beds', rating: '4.7 ★' },
      { id: 'b2b-supplies', name: 'B2B Wholesale Raw Materials & Cargo', categoryId: 'b2b', categoryName: 'B2B Wholesale', icon: 'ShoppingBag', price: 'Bulk Quotes', rating: '4.9 ★' },
    ];

    const storeSubcats = subcategories.map((s) => ({
      id: s.id,
      name: s.name,
      categoryId: s.categoryId,
      categoryName: categories.find((c) => c.id === s.categoryId)?.title || 'Service',
      icon: s.icon || 'Wrench',
      price: 'Verified Partner',
      rating: '4.8 ★',
    }));

    const combined = [...ALL_ITEMS];
    storeSubcats.forEach((item) => {
      if (!combined.some((c) => c.id === item.id)) {
        combined.push(item);
      }
    });

    return combined
      .filter((item) => {
        const nameMatch = item.name.toLowerCase().includes(q);
        const catMatch = item.categoryName.toLowerCase().includes(q);
        const idMatch = item.id.toLowerCase().includes(q);
        return nameMatch || catMatch || idMatch;
      })
      .slice(0, 6);
  };

  const handleSelectRecommendation = (rec: any) => {
    setSearchQuery(rec.name);
    setIsSearchFocused(false);

    if (screenWidth < 768) {
      if (rec.id && rec.id !== rec.categoryId) {
        navigation.navigate('ServiceDetail', { subcategoryId: rec.id });
      } else {
        navigation.navigate('Subcategory', { categoryId: rec.categoryId });
      }
    } else {
      navigation.navigate('ServiceForm', { 
        subcategoryId: rec.id || rec.categoryId, 
        categoryId: rec.categoryId 
      });
    }
  };

  // Fade-in animation on mount using Reanimated
  const fadeAnim = useSharedValue(0);
  const scrollAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fadeAnim.value = withTiming(1, { duration: 500 });
  }, []);

  useEffect(() => {
    const singleWidth = POPULAR_PROFESSIONALS.length * 251; // 6 items * 251px
    scrollAnim.setValue(0);
    const animation = Animated.loop(
      Animated.timing(scrollAnim, {
        toValue: -singleWidth,
        duration: 18000,
        easing: (t) => t,
        useNativeDriver: true,
      })
    );
    animation.start();
    return () => animation.stop();
  }, []);

  const animatedFadeStyle = useAnimatedStyle(() => {
    return {
      opacity: fadeAnim.value,
    };
  });

  // Sorted Categories according to original order
  const categoryOrder = [
    'house-workers',
    'skilled-professionals',
    'daily-workers',
    'apartment-community',
    'rentals',
    'delivery-logistics',
    'b2b'
  ];

  const sortedCategories = categories
    .filter(c => categoryOrder.includes(c.id))
    .sort((a, b) => {
      const idxA = categoryOrder.indexOf(a.id);
      const idxB = categoryOrder.indexOf(b.id);
      return idxA - idxB;
    });

  useEffect(() => {
    if (categories.length === 0) {
      loadCategories();
    }
    if (subcategories.length === 0) {
      loadAllSubcategories();
    }
  }, []);

  // Auto-sliding Carousel State
  const scrollRef = useRef<ScrollView>(null);
  const [activeBanner, setActiveBanner] = useState(0);

  useEffect(() => {
    if (searchQuery.trim().length > 0) return;
    const timer = setInterval(() => {
      const nextIndex = (activeBanner + 1) % HERO_BANNERS.length;
      setActiveBanner(nextIndex);
      
      const isWeb = Platform.OS === 'web';
      const bannerWidth = isWeb
        ? (screenWidth >= 1024 ? 430 : (screenWidth >= 768 ? 350 : screenWidth - 40))
        : (isTablet ? 350 : screenWidth - 40);
      const slideWidth = bannerWidth + 12;

      scrollRef.current?.scrollTo({
        x: nextIndex * slideWidth,
        animated: true,
      });
    }, 5000);

    return () => clearInterval(timer);
  }, [activeBanner, searchQuery, screenWidth, isTablet]);

  const handleCategoryNavigation = (category: any) => {
    setSelectedCategory(category);
    const catId = category.id;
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

  const handleSubcategoryClick = (subcat: any) => {
    setActiveCategoryModal(null);
    const category = categories.find((c) => c.id === subcat.categoryId);
    setSelectedCategory((category || { id: subcat.categoryId, title: subcat.categoryId }) as any);
    setSelectedSubcategory(subcat);

    if (screenWidth < 768) {
      navigation.navigate('ServiceDetail', { subcategoryId: subcat.id });
    } else {
      navigation.navigate('ServiceForm', { 
        subcategoryId: subcat.id,
        categoryId: subcat.categoryId
      });
    }
  };

  const getGroupedSubcategories = (catId: string) => {
    if (catId === 'rentals') {
      return [
        {
          title: 'Property Rentals (No Broker)',
          items: [
            { id: 'rental-house', categoryId: 'rentals', name: 'House / Villa', description: 'Independent houses and luxury villas', icon: 'Home', imageKey: 'rental_house' },
            { id: 'rental-apartment', categoryId: 'rentals', name: 'Apartment', description: 'Flat units in gated societies', icon: 'Building', imageKey: 'rental_apartment' },
            { id: 'rental-pg', categoryId: 'rentals', name: 'PG & Hostels', description: 'Paying guest accommodation rooms', icon: 'Users', imageKey: 'rental_pg' },
            { id: 'rental-commercial', categoryId: 'rentals', name: 'Commercial Office', description: 'Office buildings and shop spaces', icon: 'Briefcase', imageKey: 'rental_commercial' },
            { id: 'rental-warehouse', categoryId: 'rentals', name: 'Warehouse Space', description: 'Storage units and godown spaces', icon: 'Box', imageKey: 'rental_warehouse' },
            { id: 'rental-coworking', categoryId: 'rentals', name: 'Coworking Desk', description: 'Shared desks and private cabins', icon: 'Layout', imageKey: 'rental_coworking' },
          ] as any[]
        }
      ];
    }

    const filtered = subcategories.filter((s) => s.categoryId === catId);

    if (catId === 'house-workers') {
      return [
        {
          title: 'Cleaning Services',
          items: filtered.filter((s) => 
            s.id.includes('clean') || 
            s.id === 'sweeping-mopping' || 
            s.id === 'dusting-wiping'
          )
        },
        {
          title: 'Care & Assistance',
          items: filtered.filter((s) => 
            s.id === 'babysitter' || 
            s.id === 'adult-care' || 
            s.id === 'plant-care'
          )
        },
        {
          title: 'Utility & Home Helper',
          items: filtered.filter((s) => 
            !s.id.includes('clean') && 
            s.id !== 'sweeping-mopping' && 
            s.id !== 'dusting-wiping' &&
            s.id !== 'babysitter' && 
            s.id !== 'adult-care' && 
            s.id !== 'plant-care'
          )
        }
      ].filter((g) => g.items.length > 0);
    }

    if (catId === 'skilled-professionals') {
      return [
        {
          title: 'Repairs & Installations',
          items: filtered.filter((s) => 
            s.id === 'electrician' || 
            s.id === 'plumber' || 
            s.id === 'carpenter' || 
            s.id === 'ac-cooling' || 
            s.id === 'appliance-repair' || 
            s.id === 'chimney-repair' ||
            s.id === 'welding-fabrication'
          )
        },
        {
          title: 'Renovation & Security',
          items: filtered.filter((s) => 
            s.id === 'painting' || 
            s.id === 'cctv-security' || 
            s.id === 'home-automation' || 
            s.id === 'mason-tile' ||
            s.id === 'false-ceiling' ||
            s.id === 'glass-aluminium'
          )
        },
        {
          title: 'Device & IT Support',
          items: filtered.filter((s) => 
            s.id === 'internet-network' || 
            s.id === 'mobile-computer'
          )
        }
      ].filter((g) => g.items.length > 0);
    }

    // Default grouping for others
    const CATEGORIES_METADATA = [
      { id: 'house-workers', title: 'House Helpers' },
      { id: 'skilled-professionals', title: 'Skilled Professionals' },
      { id: 'daily-workers', title: 'Daily Helpers' },
      { id: 'apartment-community', title: 'Apartment' },
      { id: 'rentals', title: 'Rentals' },
      { id: 'delivery-logistics', title: 'Delivery' },
      { id: 'b2b', title: 'B2B' }
    ];
    const catName = CATEGORIES_METADATA.find(c => c.id === catId)?.title || 'Services';
    return [
      {
        title: `${catName} Services`,
        items: filtered
      }
    ];
  };

  const renderSubcategoryModal = () => {
    return null;
  };

  const handleSubcategoryBook = (subcat: any) => {
    const needsForm = subcat.categoryId === 'house-workers' ||
      subcat.categoryId === 'skilled-professionals' ||
      subcat.categoryId === 'delivery-logistics' ||
      subcat.categoryId === 'apartment-community';

    if (needsForm) {
      if (screenWidth < 768) {
        navigation.navigate('ServiceDetail', { subcategoryId: subcat.id });
      } else {
        navigation.navigate('ServiceForm', { subcategoryId: subcat.id });
      }
    } else {
      setSelectedSubcategory(subcat);
      navigation.navigate('Booking', { workerId: 'broadcast' });
    }
  };

  const renderSubcatCard = (subcat: Subcategory) => {
    const fallbackImage = (subcat.imageKey && SERVICE_IMAGES[subcat.imageKey])
      || SERVICE_IMAGES[subcat.id]
      || SERVICE_IMAGES[subcat.id.replace(/-/g, '_')]
      || require('../../assets/n2pics/help.png');

    const metadata = SUB_SERVICES_METADATA[subcat.id] || {
      rating: '4.8',
      reviews: '1.2K',
      duration: '1 - 2 Hours',
      price: '299',
      image: fallbackImage
    };

    const isInCart = cart.some(x => x.id === subcat.id);
    const needsForm = subcat.categoryId === 'house-workers' ||
      subcat.categoryId === 'skilled-professionals' ||
      subcat.categoryId === 'delivery-logistics' ||
      subcat.categoryId === 'apartment-community';

    const cardWidth = isTablet ? (screenWidth - spacing.lg * 2 - spacing.md) / 2 : '100%';
    return (
      <ScaleButton
        key={subcat.id}
        onPress={() => handleSubcategoryBook(subcat)}
        style={{ width: cardWidth }}
        className="bg-white rounded-[24px] border border-slate-100/80 mb-3 flex-row items-stretch shadow-sm shadow-slate-100/10 overflow-hidden"
      >
        <Image
          source={metadata.image}
          style={{ width: 110, height: 110 }}
          resizeMode="cover"
        />
        <View className="flex-1 justify-between p-3.5 pr-4">
          <View>
            <Text className="text-slate-800 font-extrabold text-[15px] leading-5" numberOfLines={1}>
              {getDisplayName(subcat, t)}
            </Text>

            <View className="flex-row items-center mt-2 space-x-3">
              <View className="flex-row items-center">
                <LucideIcon name="Star" size={10} color="#F59E0B" className="mr-0.5 fill-[#F59E0B]" />
                <Text className="text-slate-800 font-bold text-[10px]">
                  {metadata.rating} <Text className="text-slate-400 font-semibold">({metadata.reviews})</Text>
                </Text>
              </View>
              <View className="flex-row items-center">
                <LucideIcon name="Clock" size={10} color="#94a3b8" className="mr-0.5" />
                <Text className="text-slate-500 font-bold text-[10px]">{metadata.duration}</Text>
              </View>
            </View>

            <View className="flex-row items-center mt-1.5">
              <View className="bg-blue-50/50 rounded px-1 py-0.5 flex-row items-center border border-blue-100/20">
                <LucideIcon name="ShieldCheck" size={10} color="#3B82F6" className="mr-0.5" />
                <Text className="text-slate-600 font-bold text-[8px]">30-Day Warranty</Text>
              </View>
            </View>
          </View>

          <View className="flex-row justify-between items-center mt-1.5 pt-2 border-t border-slate-50">
            <Text className="text-[#10B981] font-black text-base">
              {metadata.price}
            </Text>
            <View className="bg-[#10B981] px-4.5 py-2 rounded-[14px] flex-row items-center">
              <Text className="text-white text-[12px] font-black mr-1">
                {(!needsForm && isInCart) ? 'Added' : 'Book'}
              </Text>
              <LucideIcon name="ArrowRight" size={12} color="#ffffff" />
            </View>
          </View>
        </View>
      </ScaleButton>
    );
  };

  const searchResults = searchQuery.trim().length > 0
    ? subcategories.filter((subcat) => {
      const displayName = getDisplayName(subcat, t);
      return (
        displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        subcat.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    })
    : [];

  return (
    <SafeAreaView className="flex-1 bg-[#F7F9FC]" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      {/* HEADER SECTION */}
      <View className="px-5 py-3 flex-row items-center justify-between bg-white border-b border-slate-100 shadow-sm shadow-slate-100/10">
        <View className="flex-row items-center">
          <TouchableOpacity
            className="bg-slate-50 border border-slate-100 p-2 rounded-full mr-3 active:scale-95"
            onPress={() => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate('HomeTab');
              }
            }}
          >
            <LucideIcon name="ArrowLeft" size={18} color="#1E293B" />
          </TouchableOpacity>
          <View>
            {/* <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider">Good Morning 👋</Text> */}
            <Text className="text-slate-800 text-[15px] font-extrabold">Find Premium Services</Text>
          </View>
        </View>
      </View>


      <ReanimatedAnimated.ScrollView
        style={[{ flex: 1 }, animatedFadeStyle]}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 60 }}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        {searchQuery.trim().length > 0 ? (
          /* Search Mode */
          <View style={{ paddingHorizontal: spacing.lg }} className="pt-4">
            <Text style={{ fontSize: typography.headline }} className="text-slate-800 font-extrabold mb-3 px-1">Search Results</Text>
            {searchResults.length > 0 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                {searchResults.map((subcat) => renderSubcatCard(subcat))}
              </View>
            ) : (
              <View className="py-12 items-center justify-center bg-white rounded-[24px] border border-slate-100 p-6">
                <View className="bg-emerald-50 p-4.5 rounded-full mb-3">
                  <LucideIcon name="Search" size={30} color="#10B981" />
                </View>
                <Text className="text-slate-800 font-black text-sm text-center">No matches found</Text>
                <Text className="text-slate-400 font-bold text-[11px] text-center mt-1">
                  We couldn't locate any services matching "{searchQuery}"
                </Text>
              </View>
            )}
          </View>
        ) : (
          /* Default Premium Mode */
          <View>
            {/* TOP CATEGORIES - GRADIENT BANNER CARDS */}
            <View style={{ paddingHorizontal: spacing.lg }} className="mt-6">
              <Text style={{ fontSize: typography.title2 }} className="text-slate-800 font-bold mb-3.5 px-1">Top Services</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                {sortedCategories.map((category, index) => {
                  const bento = BENTO_CONFIG[category.id] || BENTO_CONFIG['house-workers'];
                  const isWeb = Platform.OS === 'web';
                  const cardWidth = isWeb
                    ? (screenWidth >= 1024 ? '31.5%' : (screenWidth >= 768 ? '48%' : '100%'))
                    : (isTablet ? (screenWidth - spacing.lg * 2 - spacing.md) / 2 : '100%');

                  return (
                    <ScaleButton
                      key={category.id}
                      onPress={() => handleCategoryNavigation(category)}
                      style={{
                        width: cardWidth,
                        marginBottom: 24,
                      } as any}
                    >
                      {/* Standalone Rounded Photo (Reference Image 1 Style) */}
                      <View style={{ width: '100%', height: 210, borderRadius: 18, overflow: 'hidden', backgroundColor: 'transparent', marginBottom: 10 }}>
                        <ExpoImage
                          source={bento.image}
                          style={{ width: '100%', height: '100%' }}
                          contentFit="cover"
                          contentPosition={(bento as any).contentPosition || 'top center'}
                        />
                      </View>

                      {/* Content Row: Text details on left + "Book Now" pill button on right */}
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
                        {/* Text Details Container */}
                        <View style={{ flex: 1, paddingRight: 10 }}>
                          {/* Rating Row */}
                          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 3 }}>
                            <LucideIcon name="Star" size={12} color="#F59E0B" />
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#0f172a', marginLeft: 4 }}>
                              {bento.rating || '4.8'}
                            </Text>
                          </View>

                          {/* Category Title */}
                          <Text style={{ fontSize: 15, fontWeight: '700', color: '#0f172a', marginBottom: 2 }} numberOfLines={1}>
                            {t(category.id) && t(category.id) !== category.id ? t(category.id) : category.title}
                          </Text>

                          {/* Subtitle */}
                          <Text style={{ fontSize: 12, fontWeight: '500', color: '#64748b' }} numberOfLines={1}>
                            {bento.subTitle}
                          </Text>
                        </View>

                        {/* Dark Navy "Book Now" Pill Button (Right Aligned) */}
                        <View style={{ backgroundColor: '#063970', paddingHorizontal: 18, paddingVertical: 9, borderRadius: 20 }}>
                          <Text style={{ color: '#ffffff', fontSize: 12, fontWeight: '700' }}>
                            Book Now
                          </Text>
                        </View>
                      </View>
                    </ScaleButton>
                  );
                })}
              </View>
            </View>

            {/* SPECIAL OFFERS */}
            <View style={{ paddingHorizontal: spacing.lg, marginTop: 32 }}>
              <Text style={{ fontSize: 18, fontWeight: '700', color: '#0f172a', marginBottom: 14 }}>Special Offers</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingRight: 24 }}
              >
                {SPECIAL_OFFERS.map((offer) => (
                  <ScaleButton
                    key={offer.id}
                    onPress={() => Alert.alert('Promo Applied', `Coupon code ${offer.code} copied!`)}
                    style={{ width: 240, height: 175, marginRight: 16 }}
                    className="rounded-[24px] overflow-hidden shadow-sm shadow-slate-200/20"
                  >
                    <LinearGradient
                      colors={offer.gradient as any}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      className="p-5 h-full justify-between"
                    >
                      <View>
                        <Text className="text-white font-extrabold text-base leading-5 mb-1">{offer.title}</Text>
                        <Text className="text-white/85 font-medium text-[11px]" numberOfLines={2}>{offer.subtitle}</Text>
                      </View>

                      <View className="flex-row items-center justify-between pt-3 border-t border-white/20">
                        <View className="bg-white/20 px-3 py-1 rounded-xl border border-white/20">
                          <Text className="text-white font-black text-[10px] tracking-wider">{offer.code}</Text>
                        </View>
                        <Text className="text-white/90 text-[10px] font-bold">{offer.expiry}</Text>
                      </View>
                    </LinearGradient>
                  </ScaleButton>
                ))}
              </ScrollView>
            </View>



            {/* POPULAR PROFESSIONALS (Continuous Infinite Auto-Scroll) */}
            <View style={{ paddingHorizontal: spacing.lg, marginTop: 32, overflow: 'hidden' }}>
              <Text style={{ fontSize: 20, fontWeight: '900', color: '#0f172a', marginBottom: 16 }}>Popular Professionals</Text>
              <View style={{ overflow: 'hidden', width: '100%' }}>
                <Animated.View
                  style={{
                    flexDirection: 'row',
                    transform: [{ translateX: scrollAnim }],
                  }}
                >
                  {[...POPULAR_PROFESSIONALS, ...POPULAR_PROFESSIONALS, ...POPULAR_PROFESSIONALS].map((prof, index) => (
                    <ScaleButton
                      key={`${prof.id}-${index}`}
                      onPress={() => Alert.alert('Booking Partner', `Requesting assignment for ${prof.name}`)}
                      style={{
                        width: 235,
                        marginRight: 16,
                        backgroundColor: '#ffffff',
                        borderRadius: 20,
                        borderWidth: 1,
                        borderColor: '#e2e8f0',
                        padding: 16,
                        shadowColor: '#0f172a',
                        shadowOffset: { width: 0, height: 2 },
                        shadowOpacity: 0.04,
                        shadowRadius: 8,
                        elevation: 2,
                      } as any}
                    >
                      {/* Top Row: Avatar + Name + Role */}
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Image source={{ uri: prof.avatar }} style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: '#f1f5f9' }} />
                        <View style={{ marginLeft: 12, flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Text style={{ fontSize: 14, fontWeight: '700', color: '#0f172a', marginRight: 4 }} numberOfLines={1}>
                              {prof.name}
                            </Text>
                            <LucideIcon name="CheckCircle" size={14} color="#10B981" />
                          </View>
                          <Text style={{ fontSize: 11, fontWeight: '500', color: '#64748b', marginTop: 2 }} numberOfLines={1}>
                            {prof.role}
                          </Text>
                        </View>
                      </View>

                      {/* Ratings & Metrics Row */}
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#f1f5f9' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <LucideIcon name="Star" size={13} color="#F59E0B" />
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#0f172a', marginLeft: 4 }}>
                            {prof.rating}
                          </Text>
                          <Text style={{ fontSize: 11, color: '#64748b', marginLeft: 3 }}>
                            ({prof.reviews})
                          </Text>
                        </View>

                        <View style={{ backgroundColor: '#f8fafc', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: '#f1f5f9' }}>
                          <Text style={{ fontSize: 10, fontWeight: '700', color: '#475569' }}>
                            {prof.experience}
                          </Text>
                        </View>
                      </View>
                    </ScaleButton>
                  ))}
                </Animated.View>
              </View>
            </View>

            {/* RECENT BOOKINGS */}
            <View className="px-5 mt-7">
              <Text className="text-slate-800 text-[16px] font-black mb-3 px-1">Recent Booking</Text>
              <ScaleButton
                onPress={() => {
                  const matched = subcategories.find(s => s.id === RECENT_BOOKING.subcategoryId);
                  if (matched) handleSubcategoryBook(matched);
                }}
                className="bg-white rounded-[24px] border border-slate-100 shadow-sm shadow-slate-200/10 p-4 flex-row items-center justify-between"
              >
                <View className="flex-row items-center">
                  <View className="bg-emerald-50 p-2.5 rounded-2xl mr-3 border border-emerald-100/20">
                    <LucideIcon name="Clock" size={16} color="#10B981" />
                  </View>
                  <View>
                    <Text className="text-slate-900 font-black text-xs">{RECENT_BOOKING.serviceName}</Text>
                    <Text className="text-slate-400 font-bold text-[9px] mt-0.5">{RECENT_BOOKING.date} • {RECENT_BOOKING.workerName}</Text>
                  </View>
                </View>

                <View className="bg-[#10B981] px-3.5 py-2 rounded-xl">
                  <Text className="text-white text-[10px] font-black">Book Again</Text>
                </View>
              </ScaleButton>
            </View>

            {/* RECOMMENDED SERVICES */}
            <View className="px-5 mt-7">
              <Text className="text-slate-800 text-[16px] font-black mb-3.5 px-1">Recommended Services</Text>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                {RECOMMENDED_SERVICES.map((rec) => (
                  <ScaleButton
                    key={rec.id}
                    onPress={() => Alert.alert('Recommendation', `Selected recommendation for ${rec.title}`)}
                    style={{
                      width: isDesktop ? 'calc(50% - 6px)' : '100%',
                      backgroundColor: '#ffffff',
                      borderRadius: 20,
                      borderWidth: 1,
                      borderColor: '#f1f5f9',
                      shadowColor: '#0f172a',
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.05,
                      shadowRadius: 8,
                      padding: 14,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    } as any}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                      <Image source={{ uri: rec.image }} style={{ width: 60, height: 60, borderRadius: 16 }} resizeMode="cover" />
                      <View style={{ marginLeft: 14, flex: 1 }}>
                        <Text style={{ color: '#0f172a', fontWeight: '800', fontSize: 13 }}>{rec.title}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 5, gap: 6 }}>
                          <LucideIcon name="Star" size={11} color="#F59E0B" />
                          <Text style={{ color: '#334155', fontWeight: '700', fontSize: 11 }}>{rec.rating}</Text>
                          <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: '#cbd5e1' }} />
                          <Text style={{ color: '#10B981', fontWeight: '900', fontSize: 12 }}>{rec.price}</Text>
                        </View>
                      </View>
                    </View>
                    <View style={{ backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', padding: 8, borderRadius: 999 }}>
                      <LucideIcon name="ArrowRight" size={13} color="#475569" />
                    </View>
                  </ScaleButton>
                ))}
              </View>
            </View>

            {/* WHY CHOOSE NEEDS2U */}
            <View className="px-5 mt-8">
              <Text className="text-slate-800 text-[16px] font-black mb-1 px-1">Why Choose Needs2U</Text>
              <Text className="text-slate-400 font-semibold text-[10px] mb-4 px-1">Experience home services at their absolute finest</Text>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                {WHY_CHOOSE_ITEMS.map((item) => (
                  <View
                    key={item.id}
                    style={{
                      width: isDesktop ? 'calc(33.33% - 8px)' : '48%',
                      backgroundColor: '#ffffff',
                      borderRadius: 20,
                      borderWidth: 1,
                      borderColor: '#f1f5f9',
                      shadowColor: '#0f172a',
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.05,
                      shadowRadius: 8,
                      padding: 18,
                      minHeight: 120,
                    } as any}
                  >
                    <View
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 12,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: item.color + '₹18',
                        marginBottom: 12,
                      }}
                    >
                      <LucideIcon name={item.icon} size={18} color={item.color} />
                    </View>
                    <Text style={{ color: '#0f172a', fontWeight: '800', fontSize: 13, marginBottom: 4 }}>{item.title}</Text>
                    <Text style={{ color: '#94a3b8', fontWeight: '600', fontSize: 11, lineHeight: 16 }} numberOfLines={2}>{item.desc}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        )}
      </ReanimatedAnimated.ScrollView>
      {activeCategoryModal && renderSubcategoryModal()}
    </SafeAreaView>
  );
};

export default ServicesScreen;

const styles = StyleSheet.create({
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(9, 13, 22, 0.65)',
    zIndex: 99999,
    justifyContent: 'center',
    alignItems: 'center',
  } as any,
  modalCard: {
    width: '100%',
    maxWidth: 820,
    maxHeight: '85%',
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 32,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.15,
    shadowRadius: 32,
    elevation: 10,
    flexDirection: 'column',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: 16,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0f172a',
  },
  modalCloseBtn: {
    backgroundColor: '#f8fafc',
    padding: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  modalContentScroll: {
    flex: 1,
  },
  modalGroupContainer: {
    marginBottom: 28,
  },
  modalGroupTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#475569',
    marginBottom: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  modalGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  modalGridCard: {
    width: '23%',
    backgroundColor: 'transparent',
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0,
    transition: 'all 0.15s ease-in-out',
  } as any,
  modalGridCardHovered: {
    transform: [{ scale: 1.05 }],
  } as any,
  modalCardIconBox: {
    width: 96,
    height: 96,
    borderRadius: 20,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
  },
  modalCardIconImage: {
    width: 130,
    height: 130,
    borderRadius: 20,
    marginBottom: 12,
  },
  modalCardText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1e293b',
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 4,
  },
  modalEmptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  modalEmptyText: {
    fontSize: 14,
    color: '#94a3b8',
    fontWeight: '600',
    marginTop: 12,
  },
});
