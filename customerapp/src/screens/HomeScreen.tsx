import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet, Alert, Modal, RefreshControl, FlatList, KeyboardAvoidingView, Platform, Linking, PixelRatio } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MainTabScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { LucideIcon } from '../components/LucideIcon';
import { ExploreOurWorkSection } from '../components/ExploreOurWorkSection';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { TRANSLATIONS, useTranslation } from '../constants/translations';
import { isCustomCategory } from '../lib/categoryRouting';
import { useDynamicTexts } from '../lib/useDynamicTranslation';
import { LinearGradient } from 'expo-linear-gradient';

import { resolveThumbnailUrl } from '../api/client';
import { SERVICE_IMAGES } from '../constants/mockData';
import * as Location from 'expo-location';
import { useResponsive } from '../lib/useResponsive';
import { useBottomTabBarClearance } from '../lib/tabBarShared';
import ReanimatedAnimated from 'react-native-reanimated';
import { BENTO_CONFIG } from './ServicesScreen';
import { VoiceSearchButton } from '../components/VoiceSearchButton';
import { AutoScrollRow } from '../components/AutoScrollRow';
import { HomeHeroSlider } from '../components/HomeHeroSlider';
import { ServiceImageCarousel } from '../components/ServiceImageCarousel';
import { saveOrUpdateAddress, formatGeocodedAddress } from '../utils/addressManager';
import { useAllSubServiceRows } from '../lib/subServiceCatalog';

// Utility to fix localhost image URLs for physical devices

// Mapped premium styling config for database category callbacks

const HELP_SLIDES = [
  {
    id: 1,
    badge: '100% Verified Partners',
    title: 'Need Help Today?',
    subtitle: 'Book trusted professionals in under 2 minutes.',
    bgColor: '#2563EB', // Solid blue button
    btnText: 'Book Now',
    // Full-bleed background photo — no color overlay on top of it.
    image: require('../../assets/inhome.png'),
    catId: 'daily-workers',
  },
  {
    id: 2,
    badge: 'Certified Experts',
    title: 'Verified Experts',
    subtitle: 'Get top-rated cleaning, painting & home repairs.',
    bgColor: '#7C3AED', // Solid purple button
    btnText: 'Explore',
    image: require('../../assets/inskill.jpeg'),
    catId: 'skilled-professionals',
  },
  {
    id: 3,
    badge: 'Fast Dispatch',
    title: 'Instant Deliveries',
    subtitle: 'Send goods, cargo and packages locally in minutes.',
    bgColor: '#10B981', // Solid green button
    btnText: 'Send Now',
    image: require('../../assets/indel.jpeg'),
    catId: 'delivery-logistics',
  }
];

// Main hero (top of Home) — real branded photos (empty backdrop on the
// left, subject on the right) with title/subtitle overlaid on the empty
// side, one per major category. Separate from HELP_SLIDES above (used by
// the lower gradient-card carousel further down), which uses small
// icon-style illustrations meant to be shown `contain`-fit, not full-bleed
// `cover` photos — mixing the two image styles into one array would make
// one of the two carousels look wrong.
// Each slide also carries the search bar's placeholder text for when it's
// the active slide — the search bar itself doesn't move, but what it
// suggests searching for follows whichever category is currently showing.
// titleFontFamily was previously a different distinctive font per category;
// now every slide uses the same font (the delivery slide's Chakra Petch Bold
// Italic) so the hero carousel reads consistently instead of each slide
// looking like a different size/weight. The visual slant is cancelled with a
// counter-skew transform in HomeHeroSlider.tsx (see slide.titleFontFamily's
// '_Italic' check there), keeping the exact same glyphs/spacing.
const PHOTO_HERO_SLIDES = [
  {
    id: 'home',
    title: 'Home Help, Sorted',
    subtitle: 'Maids, babysitters & deep-cleaning crews you can trust.',
    titleColor: '#166534',
    subtitleColor: '#166534',
    titleFontFamily: 'ChakraPetch_700Bold_Italic',
    image: require('../../assets/home.png'),
    catId: 'house-workers',
    placeholder: 'Search maid, cleaning...',
  },
  {
    id: 'workers',
    title: 'Need Help Today?',
    subtitle: 'Book trusted professionals in under 2 minutes.',
    titleColor: '#334155',
    subtitleColor: '#475569',
    titleFontFamily: 'ChakraPetch_700Bold_Italic',
    image: require('../../assets/workers.png'),
    catId: 'daily-workers',
    placeholder: 'Search loaders, movers...',
  },
  {
    id: 'skilled',
    title: 'Verified Experts',
    subtitle: 'Get top-rated cleaning, painting & home repairs.',
    titleColor: '#6D28D9',
    subtitleColor: '#7C3AED',
    titleFontFamily: 'ChakraPetch_700Bold_Italic',
    image: require('../../assets/skilled.png'),
    catId: 'skilled-professionals',
    placeholder: 'Search plumber, electrician...',
  },
  {
    id: 'rentals',
    title: 'Verified Homes & Offices',
    subtitle: 'Furnished flats, PG hostels, houses & commercial spaces.',
    titleColor: '#C2410C',
    subtitleColor: '#C2410C',
    titleFontFamily: 'ChakraPetch_700Bold_Italic',
    image: require('../../assets/rentals.png'),
    catId: 'rentals',
    placeholder: 'Search flats, PG hostels...',
  },
  {
    id: 'delivery',
    // Exact copy from the provided reference screenshot.
    title: 'Fast Delivery &\nLogistics Support',
    subtitle: 'Parcel delivery, mini-trucks & packers on-demand.',
    titleColor: '#7C2D12',
    subtitleColor: '#B45309',
    titleFontFamily: 'ChakraPetch_700Bold_Italic',
    image: require('../../assets/delivery.png'),
    catId: 'delivery-logistics',
    placeholder: 'Search parcel delivery...',
  },
  {
    id: 'b2b',
    title: 'Grow Your Business',
    subtitle: 'Connect with verified B2B suppliers and service partners.',
    titleColor: '#1D4ED8',
    subtitleColor: '#2563EB',
    titleFontFamily: 'ChakraPetch_700Bold_Italic',
    image: require('../../assets/b2b.png'),
    catId: 'b2b',
    placeholder: 'Search B2B suppliers...',
  },
];

// Static "Popular Services" banner images — each carries its own text
// baked into the artwork (no title/subtitle overlay needed, unlike
// PHOTO_HERO_SLIDES). `keywords` are tried in order against the live
// subcategories list (case-insensitive substring match on `name`) so
// tapping opens the real matching subcategory instead of a hardcoded id
// that could drift from actual backend/admin-managed data.
const SERVICE_BANNER_ITEMS: { id: string; image: any; keywords: string[] }[] = [
  { id: 'brick-carrying', image: require('../../assets/brick carrying.png'), keywords: ['brick carrying', 'construction labor', 'construction labour', 'daily worker'] },
  { id: 'baby-care', image: require('../../assets/baby care.png'), keywords: ['baby', 'babysitter', 'child care', 'elder care'] },
  { id: 'bathroom', image: require('../../assets/bathroom.png'), keywords: ['bathroom'] },
  { id: 'electritian', image: require('../../assets/electritian.png'), keywords: ['electrician'] },
  { id: 'kitchen', image: require('../../assets/kitchen.png'), keywords: ['kitchen'] },
  { id: 'lift-maintainance', image: require('../../assets/lift maintainance.png'), keywords: ['lift maintenance', 'lift maintainance', 'lift'] },
  { id: 'painting', image: require('../../assets/painting.png'), keywords: ['painting'] },
  { id: 'pest-control', image: require('../../assets/pest control.png'), keywords: ['pest control', 'pest'] },
];


export const TOP_CATEGORIES_DATA = [
  {
    id: 'house-workers',
    // Explicit line break — numberOfLines={2} on the tile label already
    // allowed 2 lines, but "House Services" is short enough to fit on one
    // line in a wide-enough column, leaving the second line blank and
    // looking inconsistent next to genuinely 2-line titles like "Apartment
    // & Community". Forcing the break keeps it visually consistent.
    title: 'House\nServices',
    bgColor: '#F0FDF4', // light green
    iconColor: '#2563EB', // blue
    iconType: 'house',
    image: require('../../assets/picsn/hou.png'),
    rating: '4.8'
  },
  {
    id: 'skilled-professionals',
    title: 'Skilled Professionals',
    bgColor: '#EFF6FF', // light blue
    iconColor: '#2563EB', // blue
    iconType: 'skilled',
    image: require('../../assets/picsn/skill.png'),
    rating: '4.9'
  },
  {
    id: 'daily-workers',
    title: 'Daily\nServices',
    bgColor: '#FFF7ED', // light orange
    iconColor: '#10B981', // green
    iconType: 'daily',
    image: require('../../assets/n2pics/dailymain.png'),
    rating: '4.8'
  },
  {
    id: 'apartment-community',
    title: 'Apartment & Community',
    bgColor: '#F0FDFA', // light teal
    iconColor: '#F97316', // orange
    iconType: 'apartment',
    image: require('../../assets/picsn/aprt.png'),
    rating: '4.7'
  },
  {
    id: 'rentals',
    title: 'Rentals\n& Lease',
    bgColor: '#FAF5FF', // light purple
    iconColor: '#7C3AED', // purple
    iconType: 'rentals',
    image: require('../../assets/n2pics/welcome1.png'),
    rating: '4.8'
  },
  {
    id: 'delivery-logistics',
    title: 'Delivery & Logistics',
    bgColor: '#FFF1F2', // light rose
    iconColor: '#D97706', // orange/yellow
    iconType: 'delivery',
    image: require('../../assets/picsn/del.png'),
    rating: '4.7'
  },
  {
    id: 'b2b',
    title: 'B2B',
    bgColor: '#EEF2FF', // light indigo
    iconColor: '#0369A1', // sky/blue
    iconType: 'briefcase',
    image: require('../../assets/n2pics/b2b.jpeg'),
    rating: '4.7'
  }
];

// Words people say around the thing they actually want ("I need a plumber near me")
const SEARCH_FILLER_WORDS = new Set([
  'i', 'a', 'an', 'the', 'need', 'want', 'find', 'get', 'book', 'search', 'show', 'me', 'my',
  'for', 'in', 'on', 'at', 'to', 'of', 'near', 'nearby', 'please', 'some', 'and', 'or',
]);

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
    trendingServices,
    loadTrendingServices,
    recommendedServices,
    loadRecommendedServices,
  } = useStore(
    useShallow((state) => ({
      location: state.location,
      categories: state.categories,
      subcategories: state.subcategories,
      setSelectedCategory: state.setSelectedCategory,
      setSelectedSubcategory: state.setSelectedSubcategory,
      searchQuery: state.searchQuery,
      setSearchQuery: state.setSearchQuery,
      setLocation: state.setLocation,
      setUserCoordinates: state.setUserCoordinates,
      language: state.language,
      setLanguage: state.setLanguage,
      loadCategories: state.loadCategories,
      loadAllSubcategories: state.loadAllSubcategories,
      user: state.user,
      bookings: state.bookings,
      loadBookings: state.loadBookings,
      cart: state.cart,
      addToCart: state.addToCart,
      trendingServices: state.trendingServices,
      loadTrendingServices: state.loadTrendingServices,
      recommendedServices: state.recommendedServices,
      loadRecommendedServices: state.loadRecommendedServices,
    }))
  );

  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight, spacing, layout, typography, isTablet, gridColumns } = useResponsive();
  // Was a flat 110 — the floating pill tab bar's actual footprint from the
  // screen's bottom edge (its own lift-up offset + height + safe-area
  // inset) changed several times since that number was picked, so content
  // was ending up hidden underneath it. This always matches the bar's
  // current real geometry instead of a guessed constant.
  const bottomTabBarClearance = useBottomTabBarClearance();
  const [searchBarY, setSearchBarY] = useState(200);

  const heroSlides = PHOTO_HERO_SLIDES;

  // Search bar placeholder follows the active hero slide — imperative via
  // setNativeProps (searchInputRef below), not React state: this fires
  // every few seconds while the hero auto-advances, and making it state
  // here re-rendered the entire (very large) HomeScreen just to update one
  // string.
  const searchInputRef = useRef<TextInput>(null);

  useEffect(() => {
    loadCategories();
    loadAllSubcategories();
    loadBookings();
    loadTrendingServices();
    loadRecommendedServices();
  }, [loadBookings]);

  // Previously categories/subcategories only ever loaded once, on the very
  // first mount (see the effect above, whose stable-reference dependency
  // array meant it never ran again) — since HomeScreen stays mounted for
  // the whole app session as a tab, any admin-side edit (price, image,
  // new/removed service) never showed up until the app was force-closed
  // and reopened. Refresh them on every focus too, same as bookings
  // already do — but with a cooldown, same reasoning as ServicesScreen's
  // identical guard: refiring 5 loads on every single tab switch queued up
  // redundant network calls that competed with the JS thread processing
  // the next tap, which read as unresponsive buttons when hopping between
  // tabs quickly.
  const lastHomeFetchRef = useRef(0);
  const HOME_REFETCH_COOLDOWN_MS = 30000;
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      const now = Date.now();
      if (now - lastHomeFetchRef.current < HOME_REFETCH_COOLDOWN_MS) return;
      lastHomeFetchRef.current = now;
      loadBookings();
      loadCategories();
      loadAllSubcategories();
      loadTrendingServices();
      loadRecommendedServices();
    });
    return unsubscribe;
  }, [navigation, user, loadBookings, loadCategories, loadAllSubcategories, loadTrendingServices, loadRecommendedServices]);

  // A cart/multi-item checkout creates one Booking row per service, all
  // active at once — .find() here used to surface only the first of them,
  // silently hiding the rest from Home. Property-visit bookings are
  // excluded: they have no worker to track, so LiveTracking below doesn't
  // apply to them (see the equivalent split in BookingsScreen.tsx).
  const activeBookings = useMemo(() => {
    return bookings.filter(b => {
      if (!b || !b.status || b.propertyId) return false;
      const s = String(b.status).toLowerCase().replace(/_/g, ' ').replace(/-/g, ' ').trim();
      return ['pending', 'accepted', 'assigned', 'en route', 'enroute', 'arrived', 'in progress', 'inprogress', 'started', 'ongoing', 'payment pending'].includes(s);
    });
  }, [bookings]);

  const [refreshing, setRefreshing] = useState(false);

  // Guards the "pick your location" modal from auto-opening more than once
  // per app session — see the loadAddresses effect below, which re-runs on
  // every screen focus, not just app launch.
  const hasAutoPromptedLocationRef = useRef(false);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    Promise.all([
      loadCategories(),
      loadAllSubcategories(),
      loadBookings(),
      loadTrendingServices()
    ]).finally(() => setRefreshing(false));
  }, [loadCategories, loadAllSubcategories, loadBookings]);

  const [langModalVisible, setLangModalVisible] = useState(false);
  const t = TRANSLATIONS[language] || TRANSLATIONS.en;
  const { tName } = useTranslation();

  // "Top Services" follows admin's catalog: a built-in tile is shown only
  // while its category is still active there, it carries admin's title, and
  // any category admin has added gets a tile of its own. This used to render
  // the fixed list as-is, so a switched-off category stayed on Home and a
  // new one never appeared. Until the first load there is nothing to go on,
  // so the built-in list is shown.
  const topCategoryTiles = useMemo(() => {
    if (categories.length === 0) {
      return TOP_CATEGORIES_DATA.map((c) => ({ id: c.id, title: c.title, bgColor: c.bgColor, image: c.image as any }));
    }
    const builtIn = TOP_CATEGORIES_DATA.flatMap((c) => {
      const live = categories.find((l: any) => l.id === c.id);
      return live ? [{ id: c.id, title: live.title || c.title, bgColor: c.bgColor, image: c.image as any }] : [];
    });
    const custom = categories
      .filter((c: any) => isCustomCategory(c.id))
      .map((c: any) => ({ id: c.id as string, title: c.title as string, bgColor: '#F1F5F9', image: require('../../assets/n2pics/help.png') as any }));
    return [...builtIn, ...custom];
  }, [categories]);
  const dynamicTileTitles = useDynamicTexts(topCategoryTiles.map((c) => c.title));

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

  // Drives the lower gradient-card carousel (Home's own top hero now owns
  // its own auto-advance internally, see HomeHeroSlider).
  const [currentHelpSlideIndex, setCurrentHelpSlideIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentHelpSlideIndex((prev) => (prev + 1) % HELP_SLIDES.length);
    }, 1800);
    return () => clearInterval(timer);
  }, []);

  const [addresses, setAddresses] = useState<any[]>([]);
  const [selectedFullAddress, setSelectedFullAddress] = useState<string>('');

  // The header shows one line only (the full-address line under it was
  // removed), so the area is appended to it whenever `location` is just the
  // first piece of the address (a flat number or label) and doesn't already
  // name the area.
  const headerLocation = (() => {
    const saved = addresses.find((a: any) => a.subtitle === selectedFullAddress);
    const parts = (selectedFullAddress || '').split(',').map((p) => p.trim()).filter(Boolean);
    const area = saved?.locality || (parts.length > 1 && parts[0] === location ? parts[1] : '');
    if (!area || (location || '').toLowerCase().includes(area.toLowerCase())) return location;
    return `${location}, ${area}`;
  })();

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
    // Fetches a live GPS fix and turns it into the "current-gps" address
    // entry (only ever the fallback, never a deliberately-saved one) —
    // shared by both branches below: the very first load with nothing on
    // file, and refreshing an existing current-gps entry that's gone stale.
    // Checks only (getForegroundPermissionsAsync), never prompts — this
    // runs automatically on mount/focus, not from a user tapping anything,
    // so it must not pop the native OS permission dialog unprompted. Deny
    // that reflexively and the real "Enable Location" button elsewhere
    // breaks permanently, since the OS won't show its dialog again — it
    // just returns "denied" immediately from then on.
    const fetchLiveGpsAddress = async (): Promise<boolean> => {
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status !== 'granted') return false;

        // A recent cached fix from the OS returns near-instantly; only fall
        // back to requesting a brand new GPS fix (which can take several
        // seconds, longer indoors/poor signal) when no cache exists at all
        // — same fast-path already used by the explicit "Enable Location"
        // button (handleGPSGrant below), which this automatic background
        // fetch never had.
        let loc = await Location.getLastKnownPositionAsync({ maxAge: 60000 });
        if (!loc) loc = await Location.getLastKnownPositionAsync({});
        if (!loc) loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const coords = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
        setUserCoordinates(coords);
        const geocode = await Location.reverseGeocodeAsync(coords);
        if (!geocode || geocode.length === 0) return false;

        const item = geocode[0];
        const fullAddr = formatGeocodedAddress(item);
        if (!fullAddr || fullAddr.trim().length === 0) return false;

        setLocation(fullAddr);
        setSelectedFullAddress(fullAddr);
        await AsyncStorage.setItem('selected_full_address', fullAddr);
        const gpsAddrList = [
          { id: 'current-gps', title: 'Current Location', subtitle: fullAddr, type: 'home', isDefault: true }
        ];
        setAddresses(gpsAddrList);
        await AsyncStorage.setItem('saved_addresses', JSON.stringify(gpsAddrList));
        return true;
      } catch (locErr) {
        console.log('Error auto-fetching GPS address in HomeScreen:', locErr);
        return false;
      }
    };

    const loadAddresses = async () => {
      try {
        const saved = await AsyncStorage.getItem('saved_addresses');
        const parsedAddresses = saved ? JSON.parse(saved) : [];
        const defaultAddr = parsedAddresses.find((a: any) => a.isDefault) || parsedAddresses[0];

        // A real, deliberately-saved address (Home/Office/Other/a manual
        // entry) is a fixed choice — never silently override it with
        // wherever the phone physically is right now. Only the
        // auto-detected "current-gps" fallback should track a live
        // position, since it was never a deliberate choice in the first
        // place, just "wherever you are" — previously this only ever
        // fetched fresh GPS on the very first load ever; once that fallback
        // was saved once, it went stale forever even with location
        // services on, since this branch was never reached again.
        if (parsedAddresses.length > 0 && defaultAddr?.id !== 'current-gps') {
          setAddresses(parsedAddresses);
          if (defaultAddr?.subtitle) {
            setLocation(defaultAddr.subtitle.split(',')[0].trim());
          }
          return;
        }

        if (await fetchLiveGpsAddress()) return;

        if (parsedAddresses.length > 0) {
          // Had a stale current-gps entry but couldn't refresh it (no
          // permission anymore, GPS unavailable) — better to keep showing
          // the last known fix than nothing at all.
          setAddresses(parsedAddresses);
          if (defaultAddr?.subtitle) {
            setLocation(defaultAddr.subtitle.split(',')[0].trim());
          }
          return;
        }

        setAddresses([]);
        // Genuinely nothing known — no saved address, no GPS fix. This is
        // the one case the "pick your location" modal should open
        // automatically for; the ref guard keeps it to once per app
        // session even though loadAddresses() itself re-runs on every
        // focus, so dismissing it without picking anything doesn't just
        // bring it right back the next time you return to this screen.
        if (!hasAutoPromptedLocationRef.current) {
          hasAutoPromptedLocationRef.current = true;
          setAddressModalVisible(true);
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
  const [addressType] = useState<'home' | 'work' | 'other'>('home');

  // Granular sub-service search entries (e.g. "2BHK Cleaning" under "Full
  // House Cleaning") used to come from a hardcoded SUB_SERVICES_MAP keyed
  // by old slug-style ids ('bathroom-cleaning', 'electrician', ...) that
  // never matched the real (UUID) subcategory ids the backend actually
  // returns — so that map silently contributed zero search results for
  // every subcategory, admin-managed or not, and anything an admin added
  // was unsearchable from Home no matter what. Pulling from the same live
  // catalog every other screen uses fixes both at once.
  const { rows: subServiceRows } = useAllSubServiceRows();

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

      subServiceRows
        .filter((row) => row.subcategoryId === subcat.id)
        .forEach((row) => {
          items.push({
            name: row.name,
            subcatId: subcat.id,
            categoryId: subcat.categoryId,
            isGranular: true,
            subcatName: subcat.name
          });
        });
    });

    return items;
  }, [subcategories, subServiceRows]);

  // Words of the query that are worth matching on. Spoken queries come in as
  // phrases ("I need a plumber near me"), so filler words are dropped.
  const searchTokens = useMemo(() => {
    const words = searchQuery.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const meaningful = words.filter((w) => !SEARCH_FILLER_WORDS.has(w));
    return meaningful.length > 0 ? meaningful : words;
  }, [searchQuery]);

  const filteredItems = useMemo(() => {
    if (searchTokens.length === 0) return [];

    const phrase = searchTokens.join(' ');
    const scored = searchableItems
      .map((item) => {
        const name = item.name.toLowerCase();
        const haystack = `${name} ${item.subcatName.toLowerCase()}`;
        const matched = searchTokens.filter((token) => haystack.includes(token)).length;
        return { item, matched, exact: name.includes(phrase), starts: name.startsWith(searchTokens[0]) };
      })
      .filter((entry) => entry.matched > 0);

    // Prefer entries matching every word; only fall back to partial matches
    // when nothing matches the whole query.
    const best = Math.max(0, ...scored.map((entry) => entry.matched));
    return scored
      .filter((entry) => entry.matched === best)
      .sort((a, b) => Number(b.exact) - Number(a.exact) || Number(b.starts) - Number(a.starts))
      .slice(0, 10)
      .map((entry) => entry.item);
  }, [searchTokens, searchableItems]);

  // Splits a result name around the first query word found in it, so that
  // word can be shown highlighted.
  const splitOnMatch = (name: string): [string, string, string] => {
    const lower = name.toLowerCase();
    for (const token of searchTokens) {
      const at = lower.indexOf(token);
      if (at !== -1) return [name.slice(0, at), name.slice(at, at + token.length), name.slice(at + token.length)];
    }
    return [name, '', ''];
  };

  const handleSubserviceSelect = (item: any) => {
    setSearchQuery('');
    const category = categories.find((c) => c.id === item.categoryId);
    if (category) setSelectedCategory(category);

    const subcat = subcategories.find((s) => s.id === item.subcatId);
    if (subcat) setSelectedSubcategory(subcat);

    if (item.categoryId === 'rentals') {
      navigation.navigate('RentalsListing', { selectedType: item.subcatName });
    } else if (item.categoryId === 'delivery-logistics') {
      navigation.navigate('DeliveryFlow');
    } else if (
      item.categoryId === 'house-workers' ||
      item.categoryId === 'daily-workers' ||
      isCustomCategory(item.categoryId) ||
      (item.categoryId === 'apartment-community' &&
       !['apt-electrician', 'apt-plumbing', 'apt-ac'].includes(item.subcatId))
    ) {
      navigation.navigate('HouseWorkerDetails', {
        subcategoryId: item.subcatId,
        selectedOption: item.isGranular ? item.name : undefined
      });
    } else if (
      item.categoryId === 'skilled-professionals' ||
      (item.categoryId === 'apartment-community' && 
       ['apt-electrician', 'apt-plumbing', 'apt-ac'].includes(item.subcatId))
    ) {
      navigation.navigate('ServiceForm', {
        subcategoryId: item.subcatId,
        preselectedOption: item.isGranular ? item.name : undefined
      });
    } else {
      navigation.navigate('Booking', { workerId: 'broadcast' });
    }
  };

  const handleGPSGrant = async () => {
    try {
      let { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        // Once denied, iOS/Android never show the native permission dialog
        // again — requesting it just returns "denied" immediately, so this
        // button could only ever show the same error forever with no way to
        // actually grant it. canAskAgain is false in exactly that case;
        // when it's true, the OS prompt is genuinely about to be shown for
        // the first time (or was reset), so no extra guidance is needed.
        if (!canAskAgain) {
          Alert.alert(
            t.location_error_title || 'Location Access Needed',
            'Location access is turned off for this app. Please enable it in your phone\'s Settings to use this feature.',
            [
              { text: t.cancel || 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
            ]
          );
        } else {
          Alert.alert(t.location_error_title || 'Error', t.location_permission_denied || 'Permission to access location was denied');
        }
        return;
      }

      let loc: any = null;
      try {
        loc = await Location.getLastKnownPositionAsync({ maxAge: 60000 });
        if (!loc) loc = await Location.getLastKnownPositionAsync({});
        if (!loc) loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      } catch (posErr) {
        console.warn('Could not read current position directly:', posErr);
      }

      if (!loc) {
        Alert.alert('Location Unavailable', 'Please enable Location / GPS services on your device or select an address manually.');
        return;
      }

      let geocode: any = [];
      try {
        geocode = await Location.reverseGeocodeAsync({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude
        });
      } catch (geoErr) {
        console.warn('Reverse geocode failed:', geoErr);
      }

      const currentCity = geocode[0]?.city || geocode[0]?.district || geocode[0]?.region || 'Bangalore';
      const fullAddress = geocode[0] ? formatGeocodedAddress(geocode[0]) : currentCity;

      const gpsAddress = {
        id: 'gps-' + Date.now().toString(),
        title: t.current_location || 'Current Location',
        subtitle: fullAddress,
        type: 'recent' as const
      };

      const updatedAddresses = await saveOrUpdateAddress(gpsAddress as any, addresses as any);
      setAddresses(updatedAddresses as any);
      setLocation(currentCity);
      await AsyncStorage.setItem('selected_full_address', fullAddress);
      setSelectedFullAddress(fullAddress);
      setUserCoordinates({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
      setAddressModalVisible(false);
    } catch (error: any) {
      console.warn("GPS Grant Error: ", error?.message || error);
      Alert.alert('Location Services', 'Current location is unavailable. Please ensure GPS is turned on or pick your location manually.');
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

    const updatedAddresses = await saveOrUpdateAddress(newAddress as any, addresses as any);
    setAddresses(updatedAddresses as any);
    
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
    setSelectedCategory(category);
    if (category.id === 'rentals') {
      navigation.navigate('RentalsHome');
    } else if (category.id === 'delivery-logistics') {
      navigation.navigate('DeliveryFlow');
    } else if (category.id === 'b2b') {
      navigation.navigate('B2BMain');
    } else {
      navigation.navigate('Subcategory', { categoryId: category.id });
    }
  };

  const handleTopCategoryPress = (catId: string) => {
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



  // "Recommended For You" used to be a hardcoded mock array with fabricated
  // ratings/prices/images that never reflected admin's real catalog data —
  // it now reuses the store's recommendedServices list (admin's own
  // isRecommended toggle, a separate flag from isTrending, fetched via
  // /categories/subcategories/recommended the same way trendingServices is),
  // so both routing and image resolution can share
  // handleTrendingPress/getTrendingImage below.
  const recommendedForYou = recommendedServices;

  // Trending Services used to be a hardcoded mock array with fabricated
  // ratings/prices that never reflected admin's actual trending picks —
  // this now uses the real trendingServices store data (same endpoint
  // ServicesScreen.tsx already uses), routed with the same category-aware
  // logic as handleSubcategoryBook elsewhere (a
  // skilled-professionals subcategory still needs the sub-service picker,
  // it was never meant to skip straight to a raw Booking screen).
  const handleTrendingPress = (subcat: any) => {
    // A trending/recommended card standing for a sub-service opens that
    // sub-service's own detail page.
    if (subcat.selectedOption && subcat.subcategoryId) {
      navigation.navigate('HouseWorkerDetails', { subcategoryId: subcat.subcategoryId, selectedOption: subcat.selectedOption });
      return;
    }

    setSelectedSubcategory(subcat);

    if (subcat.categoryId === 'rentals') {
      navigation.navigate('RentalsListing', { selectedType: subcat.name });
    } else if (subcat.categoryId === 'delivery-logistics') {
      navigation.navigate('DeliveryFlow');
    } else if (
      subcat.categoryId === 'house-workers' ||
      subcat.categoryId === 'daily-workers' ||
      isCustomCategory(subcat.categoryId) ||
      (subcat.categoryId === 'apartment-community' &&
       !['apt-electrician', 'apt-plumbing', 'apt-ac'].includes(subcat.id))
    ) {
      navigation.navigate('HouseWorkerDetails', { subcategoryId: subcat.id });
    } else if (
      subcat.categoryId === 'skilled-professionals' ||
      (subcat.categoryId === 'apartment-community' &&
       ['apt-electrician', 'apt-plumbing', 'apt-ac'].includes(subcat.id))
    ) {
      navigation.navigate('ServiceForm', { subcategoryId: subcat.id });
    } else {
      navigation.navigate('Booking', { workerId: 'broadcast' });
    }
  };

  // Matches each static SERVICE_BANNER_ITEMS image to a real live subcategory
  // (by name keyword) so tapping routes through the same category-aware
  // logic as every other subcategory tile on this screen. Falls back to the
  // Services tab if the backend doesn't have a matching subcategory yet,
  // rather than guessing a hardcoded id that might not exist.
  const serviceBannerSlides = useMemo(() => {
    return SERVICE_BANNER_ITEMS.map((item) => {
      const match = subcategories.find((s) =>
        item.keywords.some((kw) => s.name.toLowerCase().includes(kw))
      );
      return {
        id: item.id,
        image: item.image,
        onPress: () => (match ? handleTrendingPress(match) : navigation.navigate('ServicesTab')),
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subcategories]);

  // Same as the Services page's Trending/Recommended cards and the View All
  // page's cards: a square image area the (square) service photo fills.
  const homeCardWidth = isTablet ? 220 : 180;
  const homeCardImageHeight = homeCardWidth;

  const getTrendingImage = (subcat: any, width = 300, height = width, fit: 'cover' | 'contain' = 'contain') => {
    const raw = (subcat.images && subcat.images.length > 0) ? subcat.images[0] : subcat.imageKey;
    if (raw && raw.startsWith('http')) {
      // width/height are passed in as CSS/layout dp — requesting the
      // render endpoint at those exact dimensions returns a bitmap
      // smaller than the physical pixels it's stretched across on
      // any 2x/3x-density phone, which is what made these cards look
      // blurry. Scale by the device pixel ratio so the fetched image
      // matches the screen's actual pixel density.
      const scale = PixelRatio.get();
      // Was always the server default (fit='cover') — the server cropped
      // to exactly this card's fixed box shape BEFORE the image ever
      // reached the phone, so switching the client's own contentFit alone
      // couldn't undo it. Default is 'contain' now: nothing gets cropped
      // server-side regardless of how a photo's real aspect ratio compares
      // to the card's box, at the cost of a possible letterbox gap on a
      // badly-mismatched photo instead of losing part of the image.
      return { uri: resolveThumbnailUrl(raw, Math.round(width * scale), Math.round(height * scale), fit) };
    }
    return SERVICE_IMAGES[raw || ''] || { uri: 'https://images.unsplash.com/photo-1621905252507-b354bc25edac?q=80&w=300' };
  };

  return (
    <View className="flex-1 bg-white">
      {/* Was a fixed light-blue spacer here matching insets.top, sitting
          above the (scrollable) hero — since the hero now extends its own
          photo background behind the notch/status bar via its `topInset`
          prop below, a separate opaque spacer would just cover that up
          again. Android is edge-to-edge by default (SDK 57+), so the status
          bar is always transparent/translucent already — no props needed. */}
      <StatusBar style="dark" />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
      <ReanimatedAnimated.ScrollView
        showsVerticalScrollIndicator={false}
        className="flex-1"
        contentContainerStyle={{ paddingBottom: bottomTabBarClearance }}
        // Disabled (not removed) while search results are showing: on Android
        // adding/removing refreshControl re-wraps the ScrollView and remounts
        // everything inside it, which blurred the search input and cut off
        // the voice-search mic after its first word.
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#5B5CEB" enabled={!(searchQuery.trim().length > 0 && filteredItems.length > 0)} />}
        keyboardShouldPersistTaps="handled"
        scrollEnabled={searchQuery.trim().length === 0 || filteredItems.length === 0}
      >
        {/* Top Header Background with LinearGradient */}
        <LinearGradient
          colors={['#BAE6FD', '#E0F2FE', '#FFFFFF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={{ paddingHorizontal: 20, paddingBottom: 6 }}
        >
          {/* Main Hero — full-bleed branded photo per slide, the actual
              background for the location/cart row too (passed in as
              headerContent) as well as the title/subtitle beneath it.
              Negative margin cancels the parent LinearGradient's
              paddingHorizontal so the hero truly bleeds to the screen
              edges, instead of being inset like the rest of the page
              content. */}
          <View style={{ marginHorizontal: -20 }}>
            <HomeHeroSlider
              slides={heroSlides}
              onSlidePress={handleTopCategoryPress}
              onActiveSlideChange={(slide) => {
                searchInputRef.current?.setNativeProps({ placeholder: slide.placeholder || 'Search services...' });
              }}
              intervalMs={4000}
              topInset={insets.top}
              headerContent={() => (
                <View className="flex-row justify-between items-center">
                  <TouchableOpacity
                    onPress={() => setAddressModalVisible(true)}
                    className="flex-row items-start active:opacity-75 max-w-[80%]"
                  >
                    <View className="mt-0.5">
                      <LucideIcon name="MapPin" size={18} color="#1D4ED8" />
                    </View>
                    <View className="ml-1.5 flex-col flex-1">
                      <View className="flex-row items-center">
                        <Text className="text-slate-950 font-bold text-sm mr-1 flex-shrink" numberOfLines={1}>{headerLocation}</Text>
                        <LucideIcon name="ChevronDown" size={14} color="#0F172A" />
                      </View>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => navigation.navigate('Cart')}
                    className="relative active:scale-95 rounded-full w-10 h-10 items-center justify-center"
                    style={{ backgroundColor: '#1D4ED8' }}
                  >
                    <LucideIcon name="ShoppingCart" size={20} color="#FFFFFF" />
                    {cart.length > 0 && (
                      <View className="absolute -top-0.5 -right-0.5 bg-blue-600 w-5 h-5 rounded-full items-center justify-center border-2 border-white">
                        <Text className="text-white text-[9px] font-bold">{cart.length}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            />
          </View>

          {/* Search Bar Container — overlaps the hero's bottom edge (negative
              marginTop, same full width as the hero — no side gap either)
              instead of sitting below a visible gap. Placeholder follows
              whichever hero slide is currently active. */}
          <View
            onLayout={(event) => {
              const { y, height } = event.nativeEvent.layout;
              setSearchBarY(y + height + 10);
            }}
            style={{ zIndex: 100, position: 'relative', alignSelf: isTablet ? 'center' : 'stretch', width: isTablet ? layout.maxContentWidth : '100%', marginTop: -70 }}
          >
            <View className="bg-white flex-row items-center px-3.5 py-1.5 rounded-[20px] border border-[#083281]/25 shadow-md shadow-slate-900/8">
              <LucideIcon name="Search" size={15} color="#94a3b8" className="mr-2" />
              <TextInput
                ref={searchInputRef}
                placeholder={heroSlides[0].placeholder}
                placeholderTextColor="#94a3b8"
                className="flex-1 text-slate-800 font-bold text-[11px] p-0 h-7"
                numberOfLines={1}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 ? (
                <TouchableOpacity onPress={() => setSearchQuery('')} className="p-1">
                  <LucideIcon name="X" size={16} color="#94a3b8" />
                </TouchableOpacity>
              ) : null}
              <VoiceSearchButton onResult={setSearchQuery} size={14} color="#10B981" />
            </View>
          </View>
        </LinearGradient>
        <View className="bg-white px-5 pt-4 flex-1" style={{ borderTopLeftRadius: 28, borderTopRightRadius: 28, marginTop: 20 }}>
          {/* Active Booking Banners — one per active service, so booking
              several services at once (e.g. from Cart) shows all of them
              here, not just the first. */}
          {activeBookings.length > 0 && (
            <View className="mb-6" style={{ gap: 12 }}>
              {activeBookings.map((b) => (
                <TouchableOpacity
                  key={b.id}
                  className="bg-[#5B5CEB] rounded-[24px] p-5 shadow-lg shadow-indigo-100 flex-row items-center justify-between border border-indigo-500/10 active:scale-[0.98]"
                  onPress={() => navigation.navigate('LiveTracking', { bookingId: b.id })}
                >
                  <View className="flex-row items-center flex-1">
                    <View className="bg-white/15 p-2.5 rounded-full mr-3.5">
                      <LucideIcon name="Navigation" size={18} color="#ffffff" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-white font-extrabold text-sm mb-0.5">Active Service: {b.status}</Text>
                      <Text className="text-indigo-100 font-bold text-xs" numberOfLines={1}>
                        {b.serviceName} • Tap to track helper
                      </Text>
                    </View>
                  </View>
                  <LucideIcon name="ChevronRight" size={16} color="#ffffff" />
                </TouchableOpacity>
              ))}
            </View>
          )}


          {/* Top Categories Section (Premium Horizontal Carousel) */}
          <View className="mb-3">
            <View className="mb-4 px-1">
              <Text className="text-slate-900 text-xl font-extrabold">{t.top_services || 'Top Services'}</Text>
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' }}>
              {topCategoryTiles.map((cat, tileIndex) => {
                // Admin-uploaded category photo (set in the admin panel)
                // takes priority over the bundled illustration — same
                // priority order the Services page's own Top Services
                // section uses, so both screens show the same photo.
                const liveCategory = categories.find((c: any) => c.id === cat.id);
                // fit='contain' so the render transform doesn't pre-crop a
                // non-square admin photo down to a square before it even
                // reaches the client — this tile is meant to show the whole
                // photo (see contentFit="contain" below), and a server-side
                // resize=cover would defeat that before contentFit can help.
                const adminImage = typeof liveCategory?.image === 'string' && liveCategory.image.startsWith('http')
                  ? { uri: resolveThumbnailUrl(liveCategory.image, 200, 200, 'contain') }
                  : null;
                // Was a fixed 3-per-row grid with a fixed 76x108 tile — no
                // tablet handling at all, unlike every other section on
                // this screen. 3 columns is the intended minimum even on
                // the smallest phones (that's why it was hardcoded to 3
                // originally) — gridColumns just adds more on larger
                // tablets instead of ever dropping below 3, and the tile
                // fills its cell instead of staying pinned small.
                const topCatColumns = Math.max(3, gridColumns);
                const topCatCellWidth = Math.floor(screenWidth / topCatColumns) - 24;
                const topCatImageHeight = topCatCellWidth;
                const topCatTileHeight = Math.round(topCatCellWidth * (108 / 76));
                return (
                <TouchableOpacity
                  key={cat.id}
                  activeOpacity={1}
                  className="active:scale-[0.98] items-center justify-start p-1 mb-2"
                  style={{ width: `${100 / topCatColumns}%` }}
                  onPress={() => handleTopCategoryPress(cat.id)}
                >
                  <View
                    className="items-center rounded-2xl overflow-hidden"
                    style={{
                      width: topCatCellWidth,
                      height: topCatTileHeight,
                      // Was hardcoded bg-white regardless of category —
                      // cat.bgColor already existed on TOP_CATEGORIES_DATA
                      // but was never actually read here. Covers both the
                      // image area and the text label below it, since
                      // they're both inside this same tile.
                      backgroundColor: cat.bgColor,
                    }}
                  >
                    <Image
                      source={adminImage || BENTO_CONFIG[cat.id]?.image || cat.image}
                      style={{ width: topCatCellWidth, height: topCatImageHeight }}
                      contentFit="contain"
                      transition={200}
                    />
                    <Text style={{ fontSize: 10, height: 30, backgroundColor: cat.bgColor }} className="text-slate-900 font-extrabold text-center leading-3 mt-1 px-1" numberOfLines={2}>
                      {tName(cat.id, cat.title) || dynamicTileTitles[tileIndex] || cat.title}
                    </Text>
                  </View>
                </TouchableOpacity>
              )})}

              {/* "View All" tile — replaces the old header VIEW ALL link,
                  same destination/functionality (navigation.navigate('Categories')),
                  now presented as an extra grid card right after B2B instead
                  of a separate text link above the grid. */}
              {(() => {
                const topCatColumns = Math.max(3, gridColumns);
                const topCatCellWidth = Math.floor(screenWidth / topCatColumns) - 24;
                const topCatImageHeight = topCatCellWidth;
                const topCatTileHeight = Math.round(topCatCellWidth * (108 / 76));
                return (
                  <TouchableOpacity
                    key="view-all"
                    activeOpacity={1}
                    className="active:scale-[0.98] items-center justify-start p-1 mb-2"
                    style={{ width: `${100 / topCatColumns}%` }}
                    onPress={() => navigation.navigate('Categories')}
                  >
                    <View
                      className="items-center justify-center rounded-2xl overflow-hidden"
                      style={{ width: topCatCellWidth, height: topCatTileHeight, backgroundColor: '#F1F5F9' }}
                    >
                      <View
                        className="items-center justify-center rounded-full"
                        style={{ width: Math.round(topCatImageHeight * 0.4), height: Math.round(topCatImageHeight * 0.4), backgroundColor: '#E2E8F0' }}
                      >
                        <LucideIcon name="LayoutGrid" size={Math.round(topCatImageHeight * 0.2)} color="#475569" />
                      </View>
                      <Text style={{ fontSize: 10, height: 30, backgroundColor: '#F1F5F9' }} className="text-slate-700 font-extrabold text-center leading-3 mt-1 px-1" numberOfLines={2}>
                        {t.view_all || 'View All'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })()}
            </View>
          </View>

          {/* 5b. Popular Services Banner Carousel */}
          {serviceBannerSlides.length > 0 && (
            <View className="mb-6" style={{ alignSelf: isTablet ? 'center' : 'stretch', width: isTablet ? layout.maxContentWidth : screenWidth - 40 }}>
              <Text style={{ fontSize: typography.title2 }} className="text-slate-900 font-extrabold mb-2 px-1">Popular Services</Text>
              <ServiceImageCarousel
                slides={serviceBannerSlides}
                width={isTablet ? layout.maxContentWidth : screenWidth - 40}
                height={Math.round((isTablet ? layout.maxContentWidth : screenWidth - 40) * 0.75)}
                showDots={false}
              />
            </View>
          )}

          {/* 6. Recommended For You Horizontal Carousel */}
          {recommendedForYou.length > 0 && (
          <View className="mb-6">
            <Text style={{ fontSize: typography.title2 }} className="text-slate-900 font-extrabold mb-4 px-1">Recommended For You</Text>
            <AutoScrollRow horizontal showsHorizontalScrollIndicator={false} className="-mx-5 px-5">
              {recommendedForYou.map((item: any) => (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.9}
                  className="bg-white overflow-hidden border border-slate-400 shadow-md shadow-slate-200/20 mr-4 active:scale-[0.98]"
                  style={{ width: homeCardWidth, borderRadius: layout.borderRadius(24) }}
                  onPress={() => handleTrendingPress(item)}
                >
                  {/* Top Image with Floating Rating */}
                  <View className="relative w-full overflow-hidden bg-slate-100" style={{ height: homeCardImageHeight, borderTopLeftRadius: layout.borderRadius(24), borderTopRightRadius: layout.borderRadius(24) }}>
                    <Image
                      source={getTrendingImage(item, homeCardWidth, homeCardImageHeight, 'cover')}
                      style={{ width: '100%', height: '100%' }}
                      // Square box + "cover": the square service photo fills it uncropped.
                      contentFit="cover"
                    />

                    {item.categoryId === 'house-workers' && (
                      <View
                        style={{
                          position: 'absolute',
                          top: 8,
                          left: 8,
                          backgroundColor: '#FEF3C7',
                          borderColor: '#F59E0B',
                          borderWidth: 1,
                          borderRadius: 12,
                          paddingHorizontal: 7,
                          paddingVertical: 2.5,
                          flexDirection: 'row',
                          alignItems: 'center',
                          shadowColor: '#000',
                          shadowOffset: { width: 0, height: 1 },
                          shadowOpacity: 0.15,
                          shadowRadius: 2,
                          elevation: 3,
                          zIndex: 10,
                        }}
                      >
                        <LucideIcon name="Zap" size={10} color="#D97706" fill="#F59E0B" style={{ marginRight: 3 }} />
                        <Text style={{ fontSize: 9.5, color: '#B45309', fontWeight: '900', letterSpacing: 0.3 }}>
                          {t.Instant || 'Instant'}
                        </Text>
                      </View>
                    )}

                    {/* Rating Badge (Top Right) */}
                    <View className="absolute top-2.5 right-2.5 bg-white/95 px-2 py-0.5 rounded-full flex-row items-center border border-slate-100 shadow-sm">
                      <LucideIcon name="Star" size={layout.iconSize(10)} color="#F59E0B" fill="#F59E0B" className="mr-0.5" />
                      <Text style={{ fontSize: typography.small }} className="text-slate-800 font-extrabold">4.8</Text>
                    </View>
                  </View>

                  {/* Content Box with inner padding */}
                  <View style={{ padding: spacing.md }}>
                    <Text style={{ fontSize: typography.headline }} className="text-slate-800 font-extrabold mb-2" numberOfLines={1}>
                      {item.name}
                    </Text>

                    <View className="flex-row justify-between items-center mt-1">
                      <Text style={{ fontSize: typography.headline }} className="text-slate-900 font-bold">
                        ₹{Number(item.price || 0).toFixed(2)}
                      </Text>
                      <View style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs }} className="bg-indigo-50 rounded-full border border-indigo-100/30">
                        <Text style={{ fontSize: typography.caption }} className="text-indigo-600 font-bold uppercase tracking-wider">Book</Text>
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </AutoScrollRow>
          </View>
          )}

          {/* 7. Explore Our Work — autoplaying, muted video cards */}
          <ExploreOurWorkSection />

          {/* 8. Trending Services Cards — same card style as the Services page's Trending Services section */}
          <View className="mb-6">
            <Text style={{ fontSize: typography.title2 }} className="text-slate-800 font-extrabold mb-4 px-1">Trending Services</Text>
            <AutoScrollRow horizontal showsHorizontalScrollIndicator={false} className="-mx-5 px-5">
              {trendingServices.map((item: any) => (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.9}
                  className="bg-white border border-slate-400 shadow-sm shadow-slate-200/10 overflow-hidden mr-3 active:scale-[0.98]"
                  style={{ width: homeCardWidth, borderRadius: layout.borderRadius(24) }}
                  onPress={() => handleTrendingPress(item)}
                >
                  <View className="bg-slate-100">
                    <Image
                      source={getTrendingImage(item, homeCardWidth, homeCardImageHeight, 'cover')}
                      style={{ width: '100%', height: homeCardImageHeight, borderTopLeftRadius: layout.borderRadius(24), borderTopRightRadius: layout.borderRadius(24) }}
                      // Square box + "cover": the square service photo fills it uncropped.
                      contentFit="cover"
                    />
                    {item.categoryId === 'house-workers' && (
                      <View
                        style={{
                          position: 'absolute',
                          top: 8,
                          left: 8,
                          backgroundColor: '#FEF3C7',
                          borderColor: '#F59E0B',
                          borderWidth: 1,
                          borderRadius: 12,
                          paddingHorizontal: 7,
                          paddingVertical: 2.5,
                          flexDirection: 'row',
                          alignItems: 'center',
                          shadowColor: '#000',
                          shadowOffset: { width: 0, height: 1 },
                          shadowOpacity: 0.15,
                          shadowRadius: 2,
                          elevation: 3,
                          zIndex: 10,
                        }}
                      >
                        <LucideIcon name="Zap" size={10} color="#D97706" fill="#F59E0B" style={{ marginRight: 3 }} />
                        <Text style={{ fontSize: 9.5, color: '#B45309', fontWeight: '900', letterSpacing: 0.3 }}>
                          {t.Instant || 'Instant'}
                        </Text>
                      </View>
                    )}
                    {!!item.discount && (
                      <View className="absolute top-3 right-3 bg-red-500 px-2 py-1 rounded">
                        <Text style={{ fontSize: typography.small + 1 }} className="text-white font-bold">
                          {item.discountType === 'flat' ? `₹${item.discount} OFF` : `${item.discount}% OFF`}
                        </Text>
                      </View>
                    )}
                  </View>

                  <View style={{ paddingTop: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.md }}>
                    <Text style={{ fontSize: typography.headline }} className="text-slate-800 font-extrabold" numberOfLines={1}>
                      {item.name}
                    </Text>

                    <View className="flex-row items-center mt-1.5">
                      <LucideIcon name="Star" size={layout.iconSize(11)} color="#F59E0B" fill="#F59E0B" className="mr-0.5" />
                      <Text style={{ fontSize: typography.subheadline }} className="text-slate-800 font-bold">4.8</Text>
                      <Text style={{ fontSize: typography.small }} className="text-slate-400 font-semibold ml-1">({item.estimatedTime || '1 hr'})</Text>
                    </View>

                    <View className="flex-row items-center justify-between mt-2.5 pt-2 border-t border-slate-50">
                      <Text style={{ fontSize: typography.headline }} className="text-[#10B981] font-bold">₹{Number(item.price || 0).toFixed(2)}</Text>
                      <View className="bg-[#10B981] p-2 rounded-lg">
                        <LucideIcon name="ArrowRight" size={layout.iconSize(11)} color="#ffffff" />
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </AutoScrollRow>
          </View>

          {/* Sliding Help Hero Banner Carousel (Moved from top) */}
          <View className="mb-6">
            <View style={{ width: '100%', minHeight: isTablet ? 200 : 160, borderRadius: layout.borderRadius(24), overflow: 'hidden' }} className="shadow-sm shadow-slate-100">
              {/* Full-bleed background photo, one per slide — no color
                  tint on top anymore, just the plain photo. */}
              <Image
                source={translatedSlides[currentHelpSlideIndex].image}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
              <View
                style={{
                  paddingLeft: isTablet ? spacing.xl : 28,
                  paddingRight: isTablet ? spacing.lg : 20,
                  paddingTop: isTablet ? spacing.lg : 22,
                  paddingBottom: isTablet ? spacing.lg : 22,
                  flexDirection: 'row',
                  flex: 1,
                  position: 'relative',
                }}
              >
                <View className="flex-1 justify-between pr-2 z-10">
                  <View>
                    <Text style={{ fontSize: isTablet ? typography.title1 : 24 }} className="text-slate-800 font-bold leading-7">
                      {translatedSlides[currentHelpSlideIndex].title}
                    </Text>
                    <Text style={{ fontSize: isTablet ? typography.subheadline : 14 }} className="text-slate-700 font-semibold mt-1 leading-5" numberOfLines={2}>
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
              </View>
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
      </KeyboardAvoidingView>

      {/* Dropdown search suggestion items overlay */}
      {searchQuery.trim().length > 0 && (
        <>
          {/* Dims the page behind the results so they read as one clean
              panel; tapping it closes the search. Starts below the search
              bar so the bar itself stays usable. */}
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setSearchQuery('')}
            style={{
              position: 'absolute',
              top: insets.top + searchBarY - 6,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 99998,
              elevation: 998,
              backgroundColor: 'rgba(15, 23, 42, 0.35)',
            }}
          />
          <View
            pointerEvents="auto"
            style={{
              position: 'absolute',
              top: insets.top + searchBarY,
              left: 20,
              right: 20,
              zIndex: 99999,
              elevation: 999,
              alignSelf: isTablet ? 'center' : 'stretch',
              width: isTablet ? layout.maxContentWidth : screenWidth - 40,
              shadowColor: '#0f172a',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.16,
              shadowRadius: 20
            }}
            className="bg-white border border-slate-200 rounded-[20px] overflow-hidden"
          >
            {filteredItems.length === 0 ? (
              <View className="items-center py-8 px-5">
                <View className="w-11 h-11 rounded-full bg-slate-100 items-center justify-center mb-3">
                  <LucideIcon name="SearchX" size={20} color="#94a3b8" />
                </View>
                <Text className="text-slate-700 font-bold text-sm text-center">No services found</Text>
                <Text className="text-slate-400 font-medium text-xs text-center mt-1">
                  Nothing matches "{searchQuery.trim()}". Try a different word.
                </Text>
              </View>
            ) : (
              <>
                <Text className="text-slate-400 font-bold text-[10px] uppercase tracking-widest px-4 pt-3 pb-1.5">
                  {filteredItems.length} {filteredItems.length === 1 ? 'result' : 'results'}
                </Text>
                <FlatList
                  data={filteredItems}
                  keyboardShouldPersistTaps="handled"
                  keyExtractor={(item: any, index: number) => index.toString()}
                  style={{ maxHeight: 320 }}
                  ItemSeparatorComponent={() => <View className="h-px bg-slate-100 ml-[68px]" />}
                  renderItem={({ item }: { item: any }) => {
                    const [before, match, after] = splitOnMatch(item.name);
                    // A sub-service sits under its service; a service sits under its category
                    const parentName = item.isGranular
                      ? item.subcatName
                      : categories.find((c) => c.id === item.categoryId)?.title;
                    return (
                      <TouchableOpacity
                        onPress={() => handleSubserviceSelect(item)}
                        activeOpacity={0.7}
                        className="flex-row items-center px-4 py-3"
                      >
                        <View className="w-10 h-10 rounded-xl bg-[#EEF2FF] items-center justify-center mr-3">
                          <LucideIcon name={item.isGranular ? 'Wrench' : 'LayoutGrid'} size={18} color="#083281" />
                        </View>
                        <View className="flex-1">
                          <Text className="text-slate-800 font-semibold text-sm" numberOfLines={1}>
                            {before}
                            <Text className="text-[#083281] font-extrabold">{match}</Text>
                            {after}
                          </Text>
                          {parentName && parentName !== item.name ? (
                            <Text className="text-slate-400 font-medium text-xs mt-0.5" numberOfLines={1}>
                              in {parentName}
                            </Text>
                          ) : null}
                        </View>
                        <LucideIcon name="ChevronRight" size={16} color="#cbd5e1" />
                      </TouchableOpacity>
                    );
                  }}
                />
              </>
            )}
          </View>
        </>
      )}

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

            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
              {/* Location Permission Hero Card */}
              <LinearGradient
                colors={['#10B981', '#059669']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ borderRadius: 30, paddingHorizontal: 24, paddingVertical: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 20, marginTop: 4, borderWidth: 1, borderColor: 'rgba(16,185,129,0.2)' }}
              >
                <View className="flex-1 pr-4">
                  <View className="flex-row items-center">
                    <View className="mr-2">
                      <LucideIcon name="Navigation" size={15} color="#ffffff" />
                    </View>
                    <Text className="text-white text-xs font-bold uppercase tracking-wider">Enable Location</Text>
                  </View>
                  <Text className="text-emerald-100 text-[10px] font-bold mt-1">
                    Allow location access to automatically detect your address and provide faster, more accurate service.
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={handleGPSGrant}
                  className="bg-white px-5 py-2.5 rounded-xl active:scale-95 shadow-sm"
                >
                  <Text className="text-emerald-600 text-xs font-bold uppercase">Enable</Text>
                </TouchableOpacity>
              </LinearGradient>

              {/* Delivery Address Section Header */}
              <View className="px-6 pt-6 pb-3 flex-row items-center justify-between">
                <View>
                  <Text className="text-slate-800 text-sm font-bold uppercase tracking-wider">Delivery Address</Text>
                  <Text className="text-slate-400 text-[10px] font-semibold mt-0.5">Choose where you want our professional to arrive.</Text>
                </View>
                <TouchableOpacity onPress={() => {
                  setAddressModalVisible(false);
                  navigation.navigate('Address');
                }} className="active:opacity-75">
                  <Text className="text-emerald-600 text-xs font-bold uppercase">View All →</Text>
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
                      <Text className="text-white text-xs font-bold">+ Add Address</Text>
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
                        className={`flex-row items-center p-4 active:bg-slate-50 ${
                          index < addresses.length - 1 ? 'border-b border-slate-100/60' : ''
                        }`}
                      >
                        <View className="bg-emerald-50 p-2.5 rounded-full mr-3.5 border border-emerald-100/30">
                          <LucideIcon
                            name={item.type === 'home' ? 'Home' : item.type === 'work' ? 'Briefcase' : item.type === 'friend' ? 'Users' : 'MapPin'}
                            size={16}
                            color="#10B981"
                          />
                        </View>
                        <View className="flex-1">
                          <Text className="text-slate-800 text-sm font-extrabold">{item.title}</Text>
                          <Text className="text-slate-400 text-xxs font-bold mt-1">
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
                      <Text className="text-slate-800 text-xs font-bold flex-1" numberOfLines={1}>Use Location</Text>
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
                      <Text className="text-slate-800 text-xs font-bold flex-1" numberOfLines={1}>Add Address</Text>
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
            </KeyboardAvoidingView>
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
              <Text className="text-base font-bold text-slate-800 text-center uppercase tracking-wider">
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
