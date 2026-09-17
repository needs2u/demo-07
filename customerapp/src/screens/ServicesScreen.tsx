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
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTabBarScrollHandler } from '../lib/useTabBarScrollHandler';
import ReanimatedAnimated from 'react-native-reanimated';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { Subcategory } from '../types';
import { SERVICE_IMAGES } from '../constants/mockData';
import { LinearGradient } from 'expo-linear-gradient';
import { useResponsive } from '../lib/useResponsive';
import { useBottomTabBarClearance } from '../lib/tabBarShared';
import { VoiceSearchModal } from '../components/VoiceSearchModal';
import { resolveThumbnailUrl } from '../api/client';
import { ServiceImageCarousel } from '../components/ServiceImageCarousel';

// contentFit="cover" only avoids both cropping AND letterbox gaps when the
// container's own aspect ratio exactly matches the image's real aspect
// ratio — otherwise it's forced to pick one (crop to fill, or gap to avoid
// cropping). For a bundled local asset, Image.resolveAssetSource exposes
// its actual pixel dimensions (React Native embeds this at bundle time),
// so the container can be shaped to match it exactly instead of guessing
// a fixed height. Falls back to 16:9 for anything it can't measure this
// way (e.g. a remote {uri} source, which resolveAssetSource can't measure).
const getImageAspectRatio = (source: any, fallback = 16 / 9): number => {
  try {
    if (typeof source === 'number') {
      const resolved = Image.resolveAssetSource(source);
      if (resolved?.width && resolved?.height) {
        return resolved.width / resolved.height;
      }
    }
  } catch (e) {
    // fall through to default
  }
  return fallback;
};

// Premium Bento Grid configuration for categories using local assets and light gradients
export const BENTO_CONFIG: Record<string, {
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
}> = {
  'house-workers': {
    image: require('../../assets/n2pics/householdhelper.png'),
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
    rating: '4.8'
  },
  'skilled-professionals': {
    image: require('../../assets/n2pics/electrian.png'),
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
    rating: '4.9'
  },
  'daily-workers': {
    image: require('../../assets/n2pics/dailymain.png'),
    badge: 'Best Rates',
    badgeBg: '#FFEDD5',
    badgeTextColor: '#C2410C',
    description: 'Hire helpers for general daily tasks.',
    subTitle: 'Helpers, Loading, Cleaning',
    professionals: '200+ helpers',
    startingPrice: '₹400/day',
    icon: 'Users',
    iconBg: '#dff1ffff',
    // Was a pale, low-contrast blue-gray despite this category being
    // orange-themed everywhere else (badge/gradient) — matches
    // badgeTextColor now so the "Book Now" pill actually stands out.
    iconColor: '#C2410C', // Vivid orange
    gradient: ['#dff1ffff', '#a3cde8ff'], // Light orange
    rating: '4.8'
  },
  'rentals': {
    image: require('../../assets/n2pics/rent.png'),
    badge: 'No Brokerage',
    badgeBg: '#FCE7F3',
    badgeTextColor: '#BE185D',
    description: 'Hostels, PGs, villas, and shared rooms.',
    subTitle: 'PGs, Hostels, Rooms, Villas',
    professionals: '450+ properties',
    startingPrice: '₹6000/mo',
    icon: 'BedDouble',
    iconBg: '#e4e9ffff',
    // Was a muted, washed-out blue despite this category being pink-themed
    // everywhere else (badge/gradient) — matches badgeTextColor now.
    iconColor: '#BE185D', // Vivid pink
    gradient: ['#f3f6ffd8', '#495fc4e2'], // Light purple
    rating: '4.8'
  },
  'apartment-community': {
    image: require('../../assets/n2pics/proffesinals.png'),
    badge: 'Premium',
    badgeBg: '#E0F2FE',
    badgeTextColor: '#0369A1',
    description: 'society tasks and maintenance.',
    subTitle: 'Maintenance, Security, Helper',
    professionals: '60+ Staff',
    startingPrice: '₹299/visit',
    icon: 'Building2',
    iconBg: '#FFF7ED',
    // Was a pale, low-contrast blue — matches badgeTextColor now so the
    // "Book Now" pill actually stands out.
    iconColor: '#0369A1', // Vivid sky blue
    gradient: ['#EEF2FF', '#E0E7FF'], // Light indigo
    rating: '4.7'
  },
  'delivery-logistics': {
    image: require('../../assets/n2pics/delivery.png'),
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
    rating: '4.7'
  },
  'b2b': {
    image: require('../../assets/n2pics/b2b.jpeg'),
    badge: 'Bulk Orders',
    badgeBg: '#E0F2FE',
    badgeTextColor: '#0369A1',
    description: 'Business to Business Solutions.',
    subTitle: 'Wholesale, Bulk, Cargo, Sourcing',
    professionals: '500+ Businesses',
    startingPrice: '₹999/order',
    icon: 'Briefcase',
    iconBg: '#F0FDF4',
    // Was a very pale, near-white blue — matches badgeTextColor now so
    // the "Book Now" pill actually stands out.
    iconColor: '#0369A1', // Vivid sky blue
    gradient: ['#EFF6FF', '#DBEAFE'],
    rating: '4.8'
  }
};

// Hero carousel slide content — one per top-level category, in this fixed
// order. `headlineFontFamily` is a distinctive condensed display face per
// category group (registered in App.tsx): not every family has a true
// 900/Black weight or an italic variant available (Chakra Petch tops out
// at 700 Bold, Teko at 700 Bold with no italic, Bebas Neue only ships one
// weight since it's already an inherently bold display face) — each uses
// the closest real weight/style that actually exists instead of one that
// doesn't.
const HERO_CATEGORY_SLIDES: Array<{
  id: string;
  categoryId: string;
  image: any;
  eyebrow: string;
  headline: string;
  description: string;
  ctaText: string;
  headlineFontFamily: string;
  headlineColor: string;
  buttonBgColor: string;
}> = [
  {
    id: 'house',
    categoryId: 'house-workers',
    image: require('../../assets/house1.jpeg'),
    eyebrow: 'Domestic Help & Home Cooks',
    headline: 'Spotless Home Care',
    description: 'Verified maids, expert home cooks & caring babysitters for reliable daily assistance.',
    ctaText: 'Book House Help',
    headlineFontFamily: 'BarlowCondensed_900Black_Italic',
    headlineColor: '#064e3b',
    buttonBgColor: '#064e3b',
  },
  {
    id: 'skilled',
    categoryId: 'skilled-professionals',
    image: require('../../assets/skilled1.jpeg'),
    eyebrow: 'Certified Skilled Technicians',
    headline: 'Repairs on Demand',
    description: 'Licensed electricians, master plumbers & appliance technicians ready in minutes.',
    ctaText: 'Find Technicians',
    headlineFontFamily: 'ChakraPetch_700Bold_Italic',
    headlineColor: '#0f172a',
    buttonBgColor: '#0f172a',
  },
  {
    id: 'daily',
    categoryId: 'daily-workers',
    image: require('../../assets/daily1.jpeg'),
    eyebrow: 'On-Demand Daily Manpower',
    headline: 'On-Demand Daily Labor',
    description: 'Verified daily labor for shifting, loading, construction assistance & heavy manual work.',
    ctaText: 'Hire Daily Workers',
    headlineFontFamily: 'BebasNeue_400Regular',
    headlineColor: '#451a03',
    buttonBgColor: '#78350f',
  },
  {
    id: 'apartments',
    categoryId: 'apartment-community',
    image: require('../../assets/apartments1.jpeg'),
    eyebrow: 'Society & Community Care',
    headline: 'Society Community Care',
    description: 'Full residential society upkeep, clubhouse care, elevator maintenance & on-call staff.',
    ctaText: 'Explore Society Care',
    headlineFontFamily: 'BarlowCondensed_900Black_Italic',
    headlineColor: '#042f2e',
    buttonBgColor: '#042f2e',
  },
  {
    id: 'rentals',
    categoryId: 'rentals',
    image: require('../../assets/rentals1.jpeg'),
    eyebrow: 'Zero Brokerage Rentals',
    headline: 'Zero Brokerage Rentals',
    description: 'Explore verified rental flats, shared co-living PGs, villas & commercial properties.',
    ctaText: 'Browse Properties',
    headlineFontFamily: 'Teko_700Bold',
    headlineColor: '#451a03',
    buttonBgColor: '#9a3412',
  },
  {
    id: 'delivery',
    categoryId: 'delivery-logistics',
    image: require('../../assets/delivery1.jpeg'),
    eyebrow: 'Intra-City Express Logistics',
    headline: 'Swift Parcel Delivery',
    description: 'Doorstep courier dispatch, vehicle freight moving & local mini-truck transport.',
    ctaText: 'Send Delivery Now',
    headlineFontFamily: 'ChakraPetch_700Bold_Italic',
    headlineColor: '#0f172a',
    buttonBgColor: '#1e3a8a',
  },
  {
    id: 'b2b',
    categoryId: 'b2b',
    image: require('../../assets/b2b1.jpeg'),
    eyebrow: 'Corporate & Wholesale Sourcing',
    headline: 'Corporate Bulk Sourcing',
    description: 'Wholesale material procurement, corporate contracts, bulk staffing & business supplies.',
    headlineColor: '#064e3b',
    buttonBgColor: '#064e3b',
    ctaText: 'Get B2B Quotes',
    headlineFontFamily: 'BarlowCondensed_900Black_Italic',
  },
];

const TRENDING_SERVICES: any[] = []; // Removed mock data
;

const POPULAR_PROFESSIONALS = [
  {
    id: 'p1',
    name: 'Rahul Sharma',
    role: 'Certified Electrician',
    rating: '4.9',
    experience: '8 Yrs Exp',
    verified: true,
    available: 'Available Now',
    avatar: 'https://randomuser.me/api/portraits/men/32.jpg'
  },
  {
    id: 'p2',
    name: 'Sneha Reddy',
    role: 'Premium Home Cook',
    rating: '4.8',
    experience: '5 Yrs Exp',
    verified: true,
    available: 'Available from 2 PM',
    avatar: 'https://randomuser.me/api/portraits/women/44.jpg'
  },
  {
    id: 'p3',
    name: 'Amit Verma',
    role: 'Express Plumber',
    rating: '4.8',
    experience: '6 Yrs Exp',
    verified: true,
    available: 'Available Now',
    avatar: 'https://randomuser.me/api/portraits/men/46.jpg'
  }
];

const COUPON_GRADIENTS = [
  ['#10B981', '#059669'],
  ['#3B82F6', '#2563EB'],
  ['#F59E0B', '#D97706'],
  ['#EC4899', '#DB2777'],
  ['#8B5CF6', '#6D28D9']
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
  price: '₹599',
  workerName: 'Rajesh Kumar',
  subcategoryId: 'sofa-cleaning'
};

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
  const { width: screenWidth, spacing, layout, typography, isTablet, gridColumns } = useResponsive();
  // Was a flat 60 — too little clearance for the floating pill tab bar's
  // actual footprint, so the last bit of content ended up hidden under it.
  const bottomTabBarClearance = useBottomTabBarClearance();
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);

  // Rotating placeholders for search bar
  const placeholders = [
    'Search home services, kitchen, cleaning...',
    'Search rentals, PG, hostels, commercial...',
    'Search electricians, plumbers, carpenters...',
    'Search daily helpers, loaders, farm staff...',
    'Search delivery bike, auto, mini trolley...',
    'Search maids, cooks, babysitters...'
  ];
  const [placeholderIndex, setPlaceholderIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setPlaceholderIndex((prev) => (prev + 1) % placeholders.length);
    }, 3000);
    return () => clearInterval(timer);
  }, []);
  const {
    categories,
    subcategories,
    setSelectedCategory,
    setSelectedSubcategory,
    trendingServices,
    loadTrendingServices,
    recommendedServices,
    loadRecommendedServices,
    loadCategories,
    loadAllSubcategories,
    cart,
    addToCart,
    coupons,
    loadCoupons,
    bookings,
    loadBookings
  } = useStore(
    useShallow((state) => ({
      categories: state.categories,
      subcategories: state.subcategories,
      setSelectedCategory: state.setSelectedCategory,
      setSelectedSubcategory: state.setSelectedSubcategory,
      trendingServices: state.trendingServices,
      loadTrendingServices: state.loadTrendingServices,
      recommendedServices: state.recommendedServices,
      loadRecommendedServices: state.loadRecommendedServices,
      loadCategories: state.loadCategories,
      loadAllSubcategories: state.loadAllSubcategories,
      cart: state.cart,
      addToCart: state.addToCart,
      coupons: state.coupons,
      loadCoupons: state.loadCoupons,
      bookings: state.bookings,
      loadBookings: state.loadBookings
    }))
  );

  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');
  const handleScroll = useTabBarScrollHandler();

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

  const sortedCategories = [...categories]
    .filter(cat => categoryOrder.includes(cat.id))
    .sort((a, b) => {
      const idxA = categoryOrder.indexOf(a.id);
      const idxB = categoryOrder.indexOf(b.id);
      if (idxA === -1 && idxB === -1) return 0;
      if (idxA === -1) return 1;
      if (idxB === -1) return -1;
      return idxA - idxB;
    });

  // Previously gated behind `.length === 0`, so once loaded these never
  // refreshed again for the rest of the app session — an admin editing a
  // price, image, or adding/removing a service never showed up here until
  // the app was force-closed and reopened. Refetch on every focus instead —
  // but not literally EVERY focus: refiring all 6 loads on every single tab
  // switch meant rapidly hopping between tabs queued up a pile of redundant
  // network calls competing for the JS thread right as the user was trying
  // to tap something else, which felt like unresponsive buttons. A short
  // cooldown keeps the "admin edits show up without restarting the app"
  // behavior while skipping the refetch if this screen was already focused
  // moments ago.
  const lastServicesFetchRef = useRef(0);
  const SERVICES_REFETCH_COOLDOWN_MS = 30000;
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      const now = Date.now();
      if (now - lastServicesFetchRef.current < SERVICES_REFETCH_COOLDOWN_MS) return;
      lastServicesFetchRef.current = now;
      loadCategories();
      loadAllSubcategories();
      loadTrendingServices();
      loadRecommendedServices();
      loadCoupons();
      loadBookings();
    });
    return unsubscribe;
  }, [navigation]);

  const handleCategoryNavigation = (category: any) => {
    if (category.id === 'rentals') {
      navigation.navigate('RentalsHome');
    } else if (category.id === 'delivery-logistics') {
      setSelectedCategory(category);
      navigation.navigate('DeliveryFlow');
    } else if (category.id === 'b2b') {
      navigation.navigate('B2BMain');
    } else {
      setSelectedCategory(category);
      navigation.navigate('Subcategory', { categoryId: category.id });
    }
  };

  // Maps each static hero image to its live category via id — falls back
  // to just opening the image's slide silently (no-op) if that category
  // hasn't loaded yet, rather than navigating with an incomplete category
  // object.
  const heroCarouselSlides = HERO_CATEGORY_SLIDES.map((slide) => {
    const category = categories.find((c) => c.id === slide.categoryId);
    return {
      id: slide.id,
      image: slide.image,
      onPress: () => { if (category) handleCategoryNavigation(category); },
    };
  });

  // Renders just the headline + CTA button directly on top of a slide's
  // image (no dark scrim behind it — each category's headline uses its own
  // deep, saturated brand color instead of relying on a black gradient for
  // contrast), looked up by id from HERO_CATEGORY_SLIDES (the carousel
  // component itself only knows about id/image/onPress, not this content).
  const isSmallMobile = screenWidth < 420;
  const renderHeroOverlay = (slide: { id: string }) => {
    const data = HERO_CATEGORY_SLIDES.find((s) => s.id === slide.id);
    if (!data) return null;
    return (
      // paddingBottom on the centered wrapper shifts the whole headline+
      // button block up within the card (flex 'center' otherwise balances
      // it exactly in the middle).
      <View style={{ flex: 1, justifyContent: 'center', paddingBottom: isTablet ? 22 : 16 }}>
        <View style={{ paddingHorizontal: isTablet ? spacing.xl : 18, maxWidth: '72%' }}>
          <Text
            style={{
              fontFamily: data.headlineFontFamily,
              fontStyle: 'italic',
              textTransform: 'uppercase',
              fontSize: isTablet ? 18 : isSmallMobile ? 14 : 15.5,
              lineHeight: 18.5,
              color: data.headlineColor,
              marginBottom: 10,
            }}
            numberOfLines={2}
          >
            {data.headline}
          </Text>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              alignSelf: 'flex-start',
              backgroundColor: data.buttonBgColor,
              borderRadius: 999,
              paddingHorizontal: 14,
              paddingVertical: 7,
              gap: 6,
            }}
          >
            <Text
              // includeFontPadding (Android-only) adds extra padding above/
              // below the glyphs based on the font's own metrics — with a
              // custom font that's what made the text look vertically
              // off-center inside the pill despite the row itself being
              // centered correctly.
              style={{
                fontFamily: 'PlusJakartaSans_800ExtraBold',
                fontSize: isTablet ? 12 : isSmallMobile ? 9.5 : 10.5,
                lineHeight: isTablet ? 14 : isSmallMobile ? 11 : 12,
                color: '#ffffff',
                includeFontPadding: false,
                textAlignVertical: 'center',
              }}
            >
              {data.ctaText}
            </Text>
            <LucideIcon name="ArrowRight" size={12} color="#ffffff" />
          </View>
        </View>
      </View>
    );
  };

  const handleSubcategoryBook = (subcat: any) => {
    if (subcat.categoryId === 'b2b') {
      navigation.navigate('B2BMain');
      return;
    }

    const isApartmentWorker = subcat.categoryId === 'apartment-community' &&
      !['apt-electrician', 'apt-plumbing', 'apt-ac'].includes(subcat.id);

    if (
      subcat.categoryId === 'house-workers' ||
      subcat.categoryId === 'daily-workers' ||
      isApartmentWorker
    ) {
      navigation.navigate('HouseWorkerDetails', { subcategoryId: subcat.id });
    } else {
      const needsForm = subcat.categoryId === 'skilled-professionals' ||
        subcat.categoryId === 'delivery-logistics' ||
        subcat.categoryId === 'apartment-community';

      if (needsForm) {
        if (subcat.categoryId === 'delivery-logistics') {
          navigation.navigate('DeliveryFlow');
        } else {
          navigation.navigate('ServiceForm', { subcategoryId: subcat.id });
        }
      } else {
        setSelectedSubcategory(subcat);
        navigation.navigate('Booking', { workerId: 'broadcast' });
      }
    }
  };

  const renderSubcatCard = (subcat: Subcategory) => {
    const fallbackImage = (subcat.imageKey && subcat.imageKey.startsWith('http') && { uri: resolveThumbnailUrl(subcat.imageKey, 300) })
      || (subcat.imageKey && SERVICE_IMAGES[subcat.imageKey])
      || SERVICE_IMAGES[subcat.id]
      || SERVICE_IMAGES[subcat.id.replace(/-/g, '_')]
      || require('../../assets/n2pics/help.png');

    const metadata = {
      rating: '4.8',
      reviews: '1.2K',
      duration: subcat.estimatedTime || '1 - 2 Hours',
      price: `₹${subcat.price || 299}`,
      image: fallbackImage,
      iconName: 'Grid',
      iconColor: '#063970',
      iconBg: '#EEF2FF'
    };

    // subcat.price is the base/original price; discount is applied on top
    // of it (same convention as BookingScreen.tsx, which uses this exact
    // calculation for what actually gets charged) to get the current
    // price — this card used to show a hardcoded "₹999" strikethrough
    // regardless of the real price or whether any discount was configured.
    const cardBasePrice = subcat.price || 299;
    const cardDiscountAmount = subcat.discount
      ? (subcat.discountType === 'flat' ? subcat.discount : (cardBasePrice * subcat.discount) / 100)
      : 0;
    const cardCurrentPrice = Math.max(0, cardBasePrice - cardDiscountAmount);
    // A directly admin-entered strikeout price (no discount math needed on
    // their end) takes priority over the discount-derived one when set.
    const cardOriginalPrice = (subcat.strikeoutPrice && subcat.strikeoutPrice > cardCurrentPrice) ? subcat.strikeoutPrice : cardBasePrice;
    const cardHasDiscount = cardOriginalPrice > cardCurrentPrice;

    const isDirectToDetails = subcat.categoryId === 'house-workers' || subcat.categoryId === 'daily-workers';

    const subcatSub = subcat.id.includes('electrician')
      ? 'Installation • Repair • Maintenance'
      : subcat.id.includes('plumber')
      ? 'Leakage • Installation • Repair'
      : subcat.id.includes('carpenter')
      ? 'Furniture • Repair • Installation'
      : subcat.id.includes('ac-cooling')
      ? 'AC Repair • Installation • Servicing'
      : 'Professional • Reliable • Quick Service';

    // Kept single-column (one card per row) even on tablet — this list's
    // row-style cards (wide image + text) are meant to stay one per row,
    // not reflow into a multi-column grid.
    const cardWidth = '100%';
    const imageWidth = isTablet ? 140 : (screenWidth < 360 ? 110 : 125);

    return (
      <ScaleButton
        key={subcat.id}
        onPress={() => handleSubcategoryBook(subcat)}
        style={{ width: cardWidth }}
        className="bg-white rounded-[24px] border border-slate-100/80 mb-3 flex-row items-stretch shadow-sm shadow-slate-100/10 overflow-hidden"
      >
        <Image
          source={fallbackImage}
          style={{ width: imageWidth, height: '100%' }}
          resizeMode="cover"
        />
        <View className="flex-1 justify-between p-3.5 pr-4">
          <View>
            <Text className="text-slate-800 font-extrabold leading-5" style={{ fontSize: typography.headline + 1 }} numberOfLines={1}>
              {t(subcat.id) === subcat.id ? subcat.name : t(subcat.id)}
            </Text>
            <Text className="text-slate-400 font-semibold mt-0.5" style={{ fontSize: typography.caption }} numberOfLines={1}>
              {subcatSub}
            </Text>

            <View className="flex-row items-center mt-2 space-x-3.5">
              <View className="flex-row items-center">
                <LucideIcon name="Star" size={12} color="#F59E0B" fill="#F59E0B" className="mr-0.5" />
                <Text className="text-slate-800 font-extrabold" style={{ fontSize: typography.small + 1 }}>
                  {metadata.rating} <Text className="text-slate-400 font-semibold" style={{ fontSize: typography.small }}>({metadata.reviews})</Text>
                </Text>
              </View>
              <View className="flex-row items-center">
                <LucideIcon name="Clock" size={12} color="#94a3b8" className="mr-0.5" />
                <Text className="text-slate-500 font-bold" style={{ fontSize: typography.small + 1 }}>{metadata.duration}</Text>
              </View>
            </View>

            {isDirectToDetails ? (
              <View className="flex-row items-center mt-2 space-x-1.5">
                <View className="bg-emerald-50 rounded-md px-1.5 py-0.5 flex-row items-center border border-emerald-100/30">
                  <LucideIcon name="ShieldCheck" size={11} color="#10B981" className="mr-1" />
                  <Text className="text-emerald-700 font-extrabold" style={{ fontSize: Math.max(9, typography.small - 2) }}>Verified</Text>
                </View>
                <View className="bg-blue-50 rounded-md px-1.5 py-0.5 flex-row items-center border border-blue-100/30">
                  <LucideIcon name="Award" size={11} color="#3B82F6" className="mr-1" />
                  <Text className="text-blue-700 font-extrabold" style={{ fontSize: Math.max(9, typography.small - 2) }}>Experts</Text>
                </View>
              </View>
            ) : (
              <View className="flex-row items-center mt-2">
                <View className="bg-primary-50/50 rounded-md px-1.5 py-0.5 flex-row items-center border border-blue-100/30">
                  <LucideIcon name="ShieldCheck" size={11} color="#3B82F6" className="mr-1" />
                  <Text className="text-slate-600 font-extrabold" style={{ fontSize: Math.max(9, typography.small - 2) }}>30-Day Warranty</Text>
                </View>
              </View>
            )}
          </View>

          <View className="flex-row justify-between items-center mt-1.5 pt-2 border-t border-slate-100/60">
            <View>
              <Text className="text-primary font-semibold tracking-wider mb-0.5" style={{ fontSize: Math.max(8, typography.small - 3) }}>
                {t('starts_at') || 'Starts'}
              </Text>
              <View className="flex-row items-baseline">
                <Text className="text-primary-600 font-bold leading-5" style={{ fontSize: typography.body + 2 }}>
                  ₹{cardCurrentPrice.toFixed(0)}
                </Text>
                {cardHasDiscount && (
                  <Text className="font-medium text-neutral-500 line-through ml-1.5" style={{ fontSize: typography.small + 2 }}>
                    ₹{cardOriginalPrice.toFixed(0)}
                  </Text>
                )}
              </View>
            </View>

            <View className="bg-slate-50 p-1.5 rounded-full border border-slate-100">
              <LucideIcon name="ChevronRight" size={14} color="#64748B" />
            </View>
          </View>
        </View>
      </ScaleButton>
    );
  };

  const searchResults = searchQuery.trim().length > 0
    ? subcategories.filter((subcat) => {
      const displayName = t(subcat.id) === subcat.id ? subcat.name : t(subcat.id);
      return (
        displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        subcat.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    })
    : [];

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      {/* HEADER SECTION */}
      <View className="px-5 py-3 bg-white shadow-sm shadow-slate-100/10">
        <View className="flex-row items-center justify-between">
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
              {/* <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">Good Morning 👋</Text> */}
              <Text className="text-slate-800 text-[15px] font-bold">Find Premium Services</Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={() => navigation.navigate('Cart')}
            className="p-2.5 bg-slate-50 border border-slate-100 rounded-full relative active:scale-95"
          >
            <LucideIcon name="ShoppingCart" size={18} color="#1E293B" />
            {cart.length > 0 && (
              <View className="absolute -top-1 -right-1 bg-blue-600 w-5 h-5 rounded-full items-center justify-center border-2 border-white">
                <Text className="text-white text-[9px] font-bold">{cart.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* SEARCH BAR — inside the header, below the title row */}
        <View style={{ alignSelf: isTablet ? 'center' : 'stretch', width: isTablet ? layout.maxContentWidth : '100%' }} className="pt-3">
          <View className="bg-white flex-row items-center px-3.5 py-1.5 rounded-[20px] border border-[#083281]/25 shadow-md shadow-slate-900/8">
            <LucideIcon name="Search" size={15} color="#94a3b8" className="mr-2" />
            <TextInput
              placeholder={placeholders[placeholderIndex]}
              placeholderTextColor="#94a3b8"
              className="flex-1 text-slate-800 font-bold text-[11px] p-0 h-7"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 ? (
              <TouchableOpacity onPress={() => setSearchQuery('')} className="p-1">
                <LucideIcon name="X" size={14} color="#94a3b8" />
              </TouchableOpacity>
            ) : null}
            {/* Mic (voice search) button disabled — kept commented, not deleted.
            <TouchableOpacity onPress={() => setVoiceModalOpen(true)} className="p-1 active:scale-90">
                <LucideIcon name="Mic" size={14} color="#10B981" />
            </TouchableOpacity>
            */}
          </View>
        </View>
      </View>
      {/*
      <VoiceSearchModal
        visible={voiceModalOpen}
        onClose={() => setVoiceModalOpen(false)}
        onSpeechResult={(result) => setSearchQuery(result)}
      />
      */}

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
      <ReanimatedAnimated.ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomTabBarClearance }}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        {/* handleScroll is a worklet scroll handler from
            useAnimatedScrollHandler, so the ScrollView above must stay a
            Reanimated ScrollView (a plain ScrollView's onScroll expects a
            normal callback, not a worklet handler object) — but this inner
            wrapper no longer needs to be animated itself; it used to carry
            a fade-in-on-mount effect, which was a repeat source of blank/
            stuck-invisible content (Reanimated's native runtime isn't
            always ready by the time a screen mounts on a cold app start,
            silently no-op'ing the animation and leaving opacity at 0
            forever) for a purely cosmetic effect not worth the breakage. */}
        <View>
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
                <Text className="text-slate-800 font-bold text-sm text-center">No matches found</Text>
                <Text className="text-slate-400 font-bold text-[11px] text-center mt-1">
                  We couldn't locate any services matching "{searchQuery}"
                </Text>
              </View>
            )}
          </View>
        ) : (
          /* Default Premium Mode */
          <View>
            {/* HERO IMAGE CAROUSEL — plain slides (each image already carries
                its own branding/text), auto-advancing with a smooth eased
                transition and tap-to-open-category, same component used on
                the Home screen's "Popular Services" banner.
                These images are ~4.14:1 wide banner strips natively
                (apartments1/b2b1/delivery1/house1.jpeg are all ~1600x380).
                Fitting the box exactly to that ratio (contentFit="contain",
                no crop) made it only ~94px tall on a typical phone — too
                short a swipe target for the horizontal gesture to reliably
                win over the page's own vertical scroll, which is what read
                as "not scrolling properly". Sized taller now (~2.5:1) with
                contentFit="cover" instead, so there's no letterbox gap at
                the bigger size — trades a moderate crop off the left/right
                edges (the plain background portion of each image, based on
                where the actual artwork sits) for a properly-sized, more
                reliably swipeable carousel. */}
            <View className="mt-3">
              <ServiceImageCarousel
                slides={heroCarouselSlides}
                width={screenWidth}
                height={Math.round(screenWidth / 2.5)}
                contentFit="cover"
                showDots={false}
                renderOverlay={renderHeroOverlay}
              />
            </View>

            {/* TOP CATEGORIES - GRADIENT BANNER CARDS */}
            <View style={{ paddingHorizontal: spacing.lg }} className="mt-6">
              <Text style={{ fontSize: typography.title2 }} className="text-slate-800 font-bold mb-3.5 px-1">{t('top_services') || 'Top Services'}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                {sortedCategories.map((category, index) => {
                  const bento = BENTO_CONFIG[category.id] || BENTO_CONFIG['house-workers'];
                  const cardWidth = (screenWidth - spacing.lg * 2 - spacing.md) / 2;
                  // Admin-uploaded category photo (Category.image) takes priority over the
                  // bundled illustration. 'contain' (not the resolveThumbnailUrl default
                  // of 'cover') so the server-side resize doesn't pre-crop the photo to
                  // 800x450 before it even reaches the client — same fix, and same reason,
                  // as Home's Top Services tiles below.
                  const adminImage = typeof category.image === 'string' && category.image.startsWith('http')
                    ? { uri: resolveThumbnailUrl(category.image, 800, 450, 'contain') }
                    : null;

                  return (
                    <ScaleButton
                      key={category.id}
                      onPress={() => handleCategoryNavigation(category)}
                      style={{
                        width: cardWidth,
                        marginBottom: spacing.md,
                        borderWidth: 1.5,
                        borderColor: bento.badgeBg,
                      }}
                      className="rounded-[32px] overflow-hidden shadow-sm shadow-slate-200/40 bg-white"
                    >
                      {/* contentFit="contain" on a white background — same
                      approach as Home's Top Services tiles — so an admin
                      photo whose real shape doesn't match this box's fixed
                      800x450 ratio (most of them) shows its FULL image,
                      letterboxed on white, instead of 'cover' cropping
                      whatever doesn't fit. The bundled illustration still
                      uses its own real ratio + cover, since that's a known,
                      pre-designed asset with nothing to crop unexpectedly. */}
                      <View style={{ width: '100%', aspectRatio: adminImage ? 800 / 450 : getImageAspectRatio(bento.image) }} className="bg-white">
                        <ExpoImage
                          source={adminImage || bento.image}
                          style={{ width: '100%', height: '100%' }}
                          contentFit={adminImage ? 'contain' : 'cover'}
                        />
                      </View>

                      {/* Text content now lives below the image on a white
                      background instead of overlaid on top of the photo.
                      No top padding so the badge sits flush against the
                      image instead of leaving a visible gap. */}
                      <View style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.lg }}>
                        {/* Status Badge */}
                        <View style={{ backgroundColor: bento.badgeBg }} className="px-3 py-1 rounded-full self-start mb-3">
                          <Text style={{ color: bento.badgeTextColor }} className="font-extrabold uppercase tracking-widest text-[9px]">
                            {bento.badge}
                          </Text>
                        </View>

                        {/* Category Title */}
                        <Text
                          style={{ fontSize: typography.subheadline }}
                          className="text-slate-800 font-extrabold mb-1.5"
                          numberOfLines={1}
                        >
                          {category.title}
                        </Text>

                        {/* Subtitle */}
                        <Text
                          style={{ fontSize: typography.small }}
                          className="text-slate-500 font-medium mb-3.5"
                          numberOfLines={1}
                        >
                          {bento.subTitle}
                        </Text>

                        {/* Pill Button with "Book Now" and Arrow */}
                        <View style={{ backgroundColor: bento.iconBg, gap: 4 }} className="flex-row items-center px-3 py-1.5 rounded-full self-start">
                          <Text style={{ fontSize: 9, fontWeight: '800', color: bento.iconColor }} className="uppercase tracking-wider">
                            Book Now
                          </Text>
                          <LucideIcon name="ArrowRight" size={layout.iconSize(12)} color={bento.iconColor} />
                        </View>
                      </View>
                    </ScaleButton>
                  );
                })}
              </View>
            </View>

            {/* SPECIAL OFFERS */}
            <View className="mt-7">
              <Text className="text-slate-800 text-[16px] font-bold mb-3.5 px-6">Special Offers</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 20 }}
              >
                {coupons.filter(c => c.isActive).map((coupon, index) => {
                  const gradient = COUPON_GRADIENTS[index % COUPON_GRADIENTS.length];
                  const title = coupon.discountType === 'percentage' ? `Flat ${coupon.discountValue}% OFF` : `₹${coupon.discountValue} Cashback`;
                  const subtitle = coupon.minOrderValue ? `On orders above ₹${coupon.minOrderValue}` : 'Valid on selected services';
                  const expiry = coupon.expiryDate ? `Expires ${new Date(coupon.expiryDate).toLocaleDateString()}` : 'Limited time offer';

                  return (
                    <ScaleButton
                      key={coupon.id}
                      onPress={() => Alert.alert('Promo Applied', `Coupon code ${coupon.code} copied!`)}
                      style={{ width: 220, height: 110, marginRight: 10 }}
                      className="rounded-[24px] overflow-hidden"
                    >
                      <LinearGradient
                        colors={gradient as any}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={{ padding: 16, height: '100%', justifyContent: 'space-between' }}
                      >
                        <View>
                          <Text className="text-white font-bold text-sm">{title}</Text>
                          <Text className="text-white/80 font-bold text-[9px] mt-0.5" numberOfLines={1}>{subtitle}</Text>
                        </View>

                        <View className="flex-row items-center justify-between pt-2 border-t border-white/20">
                          <View className="bg-white/20 px-2 py-0.5 rounded border border-white/10">
                            <Text className="text-white font-bold text-[8px] tracking-wider">{coupon.code}</Text>
                          </View>
                          <Text className="text-white/90 text-[8.5px] font-semibold">{expiry}</Text>
                        </View>
                      </LinearGradient>
                    </ScaleButton>
                  );
                })}
              </ScrollView>
            </View>

            {/* TRENDING SERVICES */}
            <View className="mt-7">
              <Text className="text-slate-800 text-[16px] font-bold mb-3.5 px-6">Trending Services</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 20 }}
              >
                {trendingServices.map((item) => {
                  // Trust the database's own `images[]`/`imageKey` value for
                  // a trending item — as a real admin-uploaded URL if it is
                  // one, otherwise as the literal local asset key the DB row
                  // itself names (still "the database", not a guess) —
                  // rather than pattern-matching item.id against the local
                  // catalog, which can land on a completely unrelated image.
                  // resolveImageUrl() never returns null for a plain local
                  // asset key (it treats it as a relative backend path
                  // instead), so it's only safe to call once we've confirmed
                  // the value really is a real URL.
                  const rawTrendingImg = (item.images && item.images.length > 0) ? item.images[0] : item.imageKey;
                  const trendingImg = rawTrendingImg && rawTrendingImg.startsWith('http')
                    ? { uri: resolveThumbnailUrl(rawTrendingImg, 390, 250) }
                    : SERVICE_IMAGES[rawTrendingImg || '']
                      || { uri: 'https://images.unsplash.com/photo-1621905252507-b354bc25edac?q=80&w=300' };
                  return (
                  <ScaleButton
                    key={item.id}
                    onPress={() => handleSubcategoryBook(item)}
                    style={{ width: 195, marginRight: 12 }}
                    className="bg-white rounded-[24px] border border-slate-100 shadow-sm shadow-slate-200/10 overflow-hidden"
                  >
                    <Image source={trendingImg} style={{ width: '100%', height: 125, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: '#F1F5F9' }} resizeMode="cover" />

                    {!!item.discount && (
                      <View className="absolute top-3 left-3 bg-red-500 px-2 py-1 rounded">
                        <Text className="text-white text-[10px] font-bold">{item.discountType === 'flat' ? `₹${item.discount} OFF` : `${item.discount}% OFF`}</Text>
                      </View>
                    )}

                    <View className="pt-2.5 px-3.5 pb-3.5">
                      <Text className="text-slate-800 font-extrabold text-[14px]" numberOfLines={1}>{item.name}</Text>

                      <View className="flex-row items-center mt-1.5">
                        <LucideIcon name="Star" size={11} color="#F59E0B" fill="#F59E0B" className="mr-0.5" />
                        <Text className="text-slate-800 font-bold text-[11px]">4.8</Text>
                        <Text className="text-slate-400 font-semibold text-[10px] ml-1">({item.estimatedTime || '1 hr'})</Text>
                      </View>

                      <View className="flex-row items-center justify-between mt-2.5 pt-2 border-t border-slate-50">
                        <Text className="text-[#10B981] font-bold text-[14px]">₹{Number(item.price || 0).toFixed(0)}</Text>
                        <View className="bg-[#10B981] p-2 rounded-lg">
                          <LucideIcon name="ArrowRight" size={11} color="#ffffff" />
                        </View>
                      </View>
                    </View>
                  </ScaleButton>
                  );
                })}
              </ScrollView>
            </View>

            {/* POPULAR PROFESSIONALS */}
            <View className="mt-7">
              <Text className="text-slate-800 text-[16px] font-bold mb-3.5 px-6">Popular Professionals</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 20 }}
              >
                {POPULAR_PROFESSIONALS.map((prof) => (
                  <ScaleButton
                    key={prof.id}
                    onPress={() => Alert.alert('Booking Partner', `Requesting assignment for ${prof.name}`)}
                    style={{ width: 180, marginRight: 10 }}
                    className="bg-white rounded-[24px] border border-slate-100 shadow-sm shadow-slate-200/10 p-3.5"
                  >
                    <View className="flex-row items-center">
                      <Image source={{ uri: prof.avatar }} style={{ width: 44, height: 44, borderRadius: 22 }} />
                      <View className="ml-2.5 flex-1">
                        <View className="flex-row items-center">
                          <Text className="text-slate-900 font-bold text-[11px]" numberOfLines={1}>{prof.name}</Text>
                          <LucideIcon name="ShieldCheck" size={10} color="#10B981" className="ml-0.5 fill-[#10B981]/10" />
                        </View>
                        <Text className="text-slate-400 font-bold text-[8.5px]" numberOfLines={1}>{prof.role}</Text>
                      </View>
                    </View>

                    <View className="flex-row items-center justify-between mt-3 space-x-2">
                      <View className="flex-row items-center">
                        <LucideIcon name="Star" size={10} color="#F59E0B" fill="#F59E0B" className="mr-0.5" />
                        <Text className="text-slate-800 font-bold text-[9px]">{prof.rating}</Text>
                      </View>
                      <Text className="text-slate-400 font-extrabold text-[8px]">{prof.experience}</Text>
                    </View>

                    <View className="mt-3.5 pt-2.5 border-t border-slate-50 flex-row items-center justify-between">
                      <Text className="text-[#10B981] font-bold text-[8px]">{prof.available}</Text>
                      <View className="bg-emerald-50 border border-emerald-100/50 px-2 py-1 rounded-md">
                        <Text className="text-[#10B981] text-[8.5px] font-bold">Hire</Text>
                      </View>
                    </View>
                  </ScaleButton>
                ))}
              </ScrollView>
            </View>

            {/* RECENT BOOKINGS */}
            {(() => {
              const limitedBookings: any[] = (bookings || []).slice(0, 10);

              if (limitedBookings.length === 0) return null;

              return (
                <View className="mt-7">
                  <View className="flex-row justify-between items-center mb-3.5 px-6">
                    <Text className="text-slate-800 text-[16px] font-bold">Recent Booking</Text>
                    <TouchableOpacity onPress={() => navigation.navigate('Bookings')}>
                      <Text className="text-[#10B981] text-[11px] font-bold uppercase tracking-wider">View All</Text>
                    </TouchableOpacity>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ paddingHorizontal: 20 }}
                  >
                    {limitedBookings.map((booking: any, idx: number) => {
                      const subcatId = typeof booking.subcategoryId === 'object' && booking.subcategoryId 
                        ? (booking.subcategoryId.id || booking.subcategoryId._id || '') 
                        : (booking.subcategoryId || '');
                      
                      const dateText = booking.status && !booking.date.startsWith('Completed')
                        ? `${booking.status} on ${booking.date}` 
                        : booking.date;

                      // Prefer the admin-uploaded image on the matched subcategory over the
                      // static local map, which only covers the old hardcoded catalog.
                      const matchedSubcat = subcategories.find(s => s.id === subcatId);
                      let serviceImg: any = matchedSubcat?.imageKey && matchedSubcat.imageKey.startsWith('http')
                        ? { uri: resolveThumbnailUrl(matchedSubcat.imageKey, 390, 250) }
                        : null;
                      if (!serviceImg) serviceImg = SERVICE_IMAGES[subcatId];
                      if (!serviceImg) {
                        // Try mapping camelCase/snake_case variations
                        const snakeId = subcatId.replace(/-/g, '_');
                        serviceImg = SERVICE_IMAGES[snakeId];
                      }
                      // Fallback image if not found in mapping
                      if (!serviceImg) {
                        serviceImg = require('../../assets/withnobg/householdhelper.png');
                      }

                      return (
                        <ScaleButton
                          key={booking.id || `rec-b-${idx}`}
                          onPress={() => {
                            if (matchedSubcat) handleSubcategoryBook(matchedSubcat);
                          }}
                          style={{ width: 195, marginRight: 12 }}
                          className="bg-white rounded-[24px] border border-slate-100 shadow-sm shadow-slate-200/10 overflow-hidden"
                        >
                          <ExpoImage
                            source={typeof serviceImg === 'string' || (serviceImg && serviceImg.uri) ? (typeof serviceImg === 'string' ? { uri: serviceImg } : serviceImg) : serviceImg}
                            style={{ width: '100%', height: 145, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: '#F1F5F9' }}
                            contentFit="cover"
                            contentPosition="top"
                          />

                          <View className="pt-2.5 px-3.5 pb-3.5">
                            <Text className="text-slate-800 font-extrabold text-[14px]" numberOfLines={1}>
                              {booking.serviceName}
                            </Text>
                            <Text className="text-slate-400 font-bold text-[11px] mt-1" numberOfLines={1}>
                              {dateText}
                            </Text>

                            <TouchableOpacity
                              onPress={() => {
                                const matched = subcategories.find(s => s.id === subcatId);
                                if (matched) handleSubcategoryBook(matched);
                              }}
                              className="bg-[#10B981] py-2 rounded-lg mt-2.5 items-center justify-center"
                            >
                              <Text className="text-white text-[12px] font-bold">Book Again</Text>
                            </TouchableOpacity>
                          </View>
                        </ScaleButton>
                      );
                    })}
                  </ScrollView>
                </View>
              );
            })()}

            {/* RECOMMENDED SERVICES — admin's own isRecommended toggle (separate from isTrending), same card style as Trending Services above */}
            {recommendedServices.length > 0 && (
              <View className="mt-7">
                <Text className="text-slate-800 text-[16px] font-bold mb-3.5 px-6">Recommended Services</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingHorizontal: 20 }}
                >
                  {recommendedServices.map((item) => {
                    const rawRecommendedImg = (item.images && item.images.length > 0) ? item.images[0] : item.imageKey;
                    const recommendedImg = rawRecommendedImg && rawRecommendedImg.startsWith('http')
                      ? { uri: resolveThumbnailUrl(rawRecommendedImg, 390, 250) }
                      : SERVICE_IMAGES[rawRecommendedImg || '']
                        || { uri: 'https://images.unsplash.com/photo-1621905252507-b354bc25edac?q=80&w=300' };
                    return (
                    <ScaleButton
                      key={item.id}
                      onPress={() => handleSubcategoryBook(item)}
                      style={{ width: 195, marginRight: 12 }}
                      className="bg-white rounded-[24px] border border-slate-100 shadow-sm shadow-slate-200/10 overflow-hidden"
                    >
                      <ExpoImage source={recommendedImg} style={{ width: '100%', height: 145, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: '#F1F5F9' }} contentFit="cover" contentPosition="top" />

                      {!!item.discount && (
                        <View className="absolute top-3 left-3 bg-red-500 px-2 py-1 rounded">
                          <Text className="text-white text-[10px] font-bold">{item.discountType === 'flat' ? `₹${item.discount} OFF` : `${item.discount}% OFF`}</Text>
                        </View>
                      )}

                      <View className="pt-2.5 px-3.5 pb-3.5">
                        <Text className="text-slate-800 font-extrabold text-[14px]" numberOfLines={1}>{item.name}</Text>

                        <View className="flex-row items-center mt-1.5">
                          <LucideIcon name="Star" size={11} color="#F59E0B" fill="#F59E0B" className="mr-0.5" />
                          <Text className="text-slate-800 font-bold text-[11px]">4.8</Text>
                          <Text className="text-slate-400 font-semibold text-[10px] ml-1">({item.estimatedTime || '1 hr'})</Text>
                        </View>

                        <View className="flex-row items-center justify-between mt-2.5 pt-2 border-t border-slate-50">
                          <Text className="text-[#10B981] font-bold text-[14px]">₹{Number(item.price || 0).toFixed(0)}</Text>
                          <View className="bg-[#10B981] p-2 rounded-lg">
                            <LucideIcon name="ArrowRight" size={11} color="#ffffff" />
                          </View>
                        </View>
                      </View>
                    </ScaleButton>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {/* WHY CHOOSE NEEDS2U */}
            <View className="px-5 mt-8">
              <Text className="text-slate-800 text-[16px] font-bold mb-1 px-1">Why Choose Needs2U</Text>
              <Text className="text-slate-400 font-semibold text-[10px] mb-4 px-1">Experience home services at their absolute finest</Text>

              <View className="flex-row flex-wrap justify-between">
                {WHY_CHOOSE_ITEMS.map((item) => (
                  <View
                    key={item.id}
                    style={{ width: '48.5%', height: 110 }}
                    className="bg-white rounded-[24px] border border-slate-100 shadow-sm shadow-slate-200/10 p-4 mb-3"
                  >
                    <View
                      className="w-8 h-8 rounded-full items-center justify-center shadow-sm"
                      style={{ backgroundColor: item.color + '15' }} // 15% opacity color
                    >
                      <LucideIcon name={item.icon} size={15} color={item.color} />
                    </View>
                    <Text className="text-slate-800 font-bold text-[11px] mt-2.5">{item.title}</Text>
                    <Text className="text-slate-400 font-bold text-[8.5px] mt-0.5 leading-3" numberOfLines={2}>{item.desc}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        )}
        </View>
      </ReanimatedAnimated.ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default ServicesScreen;
