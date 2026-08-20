/**
 * WebHomeScreen — Full Web Redesign for the Customer Homepage (Web only)
 *
 * Activates on Web at viewport width >= 768px.
 *
 * Implements a premium, high-fidelity landing page with:
 * - A massive desktop Hero section & centered Search
 * - Grid of Category cards (Desktop: 6, Tablet: 3)
 * - Popular Services grid with ratings, images, and quick book buttons
 * - Custom Delivery section
 * - Interactive How It Works section
 * - Special Offers banners
 * - Featured local professionals
 * - Testimonial slide grid
 * - Download App CTA section
 * - Full multi-column Footer
 */
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  ScrollView,
  Dimensions,
  Platform,
  Linking,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path, Rect, G, Ellipse } from 'react-native-svg';
import { LucideIcon } from './LucideIcon';
import { useResponsive } from '../lib/useResponsive';
import { useStore } from '../store/useStore';
import { SERVICE_IMAGES } from '../constants/mockData';

interface WebHomeScreenProps {
  navigation: any;
}

const CategorySvgIcon: React.FC<{ type: string; color: string; size?: number }> = ({ type, color, size = 36 }) => {
  switch (type) {
    case 'house':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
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
        <Svg width={size} height={size} viewBox="0 0 48 48">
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
        <Svg width={size} height={size} viewBox="0 0 48 48">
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
        <Svg width={size} height={size} viewBox="0 0 48 48">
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
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Path d="M14,24 L24,14 L34,24 L34,40 L14,40 Z" fill={color} />
          <Path d="M11,24 L24,11 L37,24" fill="none" stroke="#7C3AED" strokeWidth={3} strokeLinecap="round" />
          <Rect x={21} y={30} width={6} height={10} rx={1} fill="#FFFFFF" />
          <Rect x={22} y={20} width={4} height={4} rx={0.5} fill="#FFFFFF" />
        </Svg>
      );
    case 'delivery':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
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
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Rect x={10} y={16} width={28} height={20} rx={3} fill={color} />
          <Path d="M18,16 L18,12 C18,10.5 19.5,9 21,9 L27,9 C28.5,9 30,10.5 30,12 L30,16" fill="none" stroke={color} strokeWidth={3} />
          <Rect x={21} y={24} width={6} height={4} rx={1} fill="#FFFFFF" />
        </Svg>
      );
    default:
      return null;
  }
};

export const WebHomeScreen: React.FC<WebHomeScreenProps> = ({ navigation }) => {
  const {
    categories,
    subcategories,
    setSelectedCategory,
    setSelectedSubcategory,
    searchQuery,
    setSearchQuery,
    user,
    cart,
    bookings,
    loadBookings,
  } = useStore();

  const activeBookings = React.useMemo(() => {
    return bookings?.filter(b => {
      if (!b || !b.status) return false;
      const s = b.status.toLowerCase().trim();
      return [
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
    }) || [];
  }, [bookings]);

  useEffect(() => {
    loadBookings();
  }, [user]);

  const { width } = useResponsive();
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);
  const [activeCategoryModal, setActiveCategoryModal] = useState<string | null>(null);
  const [hoveredSubcat, setHoveredSubcat] = useState<string | null>(null);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [hoveredRecId, setHoveredRecId] = useState<string | null>(null);

  // Layout calculations
  const isDesktop = width >= 1024;
  const columns = isDesktop ? 4 : 2;

  // Categories mapped with exact same mobile CategorySvgIcon types, colors, and pastel circular backgrounds
  const categoriesList = [
    { id: 'house-workers', title: 'House Helpers', iconType: 'house', bgColor: '#EFF6FF', iconColor: '#2563EB', icon: 'UserCheck', desc: 'Trusted maids, cooks & babysitters' },
    { id: 'skilled-professionals', title: 'Skilled Professionals', iconType: 'skilled', bgColor: '#EFF6FF', iconColor: '#2563EB', icon: 'Wrench', desc: 'Plumbers, electricians & repair experts' },
    { id: 'daily-workers', title: 'Daily Helpers', iconType: 'daily', bgColor: '#ECFDF5', iconColor: '#10B981', icon: 'HardHat', desc: 'Helpers for general daily labor & lifting' },
    { id: 'apartment-community', title: 'Apartment & Community', iconType: 'apartment', bgColor: '#FFF7ED', iconColor: '#F97316', icon: 'Building2', desc: 'Gate security, maintenance & society care' },
    { id: 'rentals', title: 'Rentals', iconType: 'rentals', bgColor: '#F5F3FF', iconColor: '#7C3AED', icon: 'Key', desc: 'Villas, rooms, PGs & hostels (no broker)' },
    { id: 'delivery-logistics', title: 'Delivery & Logistics', iconType: 'delivery', bgColor: '#FFFBEB', iconColor: '#D97706', icon: 'Truck', desc: 'Mini-trucks, parcel couriers & moving' },
    { id: 'b2b', title: 'B2B', iconType: 'briefcase', bgColor: '#EFF6FF', iconColor: '#2563EB', icon: 'Factory', desc: 'Wholesale bulk orders, cargo & sourcing' },
  ];

  const popularServices = [
    { id: '₹1', title: 'Plumbing Repair Checkup', rating: '4.9', price: '249', image: require('../../assets/n2pics/plumber.png'), catId: 'skilled-professionals', subcatId: 'plumber' },
    { id: '₹2', title: 'Full House Deep Clean', rating: '4.8', price: '499', image: require('../../assets/n2pics/homecleaning.png'), catId: 'house-workers', subcatId: 'sweeping-mopping' },
    { id: '₹3', title: 'AC Filter Cleaning', rating: '4.9', price: '399', image: require('../../assets/n2pics/ac.png'), catId: 'skilled-professionals', subcatId: 'ac-cooling' },
    { id: '₹4', title: 'Safe Packers & Movers', rating: '4.7', price: '999', image: require('../../assets/n2pics/packunpack.png'), catId: 'delivery-logistics', subcatId: 'delivery-trolley' },
  ];

  const professionals = [
    { name: 'Ramesh Babu', exp: '8+ Yrs Exp', rating: '4.95', service: 'AC Expert', avatar: 'https://images.unsplash.com/photo-1540569014015-19a7be504e3a?q=80&w=120&auto=format&fit=crop' },
    { name: 'Kiran Kumar', exp: '5+ Yrs Exp', rating: '4.88', service: 'Senior Electrician', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=120&auto=format&fit=crop' },
    { name: 'Sunitha Rao', exp: '6 Yrs Exp', rating: '4.92', service: 'Kitchen Deep Clean', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=120&auto=format&fit=crop' },
  ];

  const trendingServices = [
    { id: 't1', title: 'AC Filter Cleaning', rating: '4.9', price: '399', image: require('../../assets/n2pics/ac.png'), subcatId: 'ac-cooling' },
    { id: 't2', title: 'Fan Cleaning', rating: '4.8', price: '299', image: require('../../assets/n2pics/fanclean.png'), subcatId: 'fan-cleaning' },
    { id: 't3', title: 'Window Cleaning', rating: '4.7', price: '349', image: require('../../assets/n2pics/windowclean.png'), subcatId: 'glass-aluminium' },
    { id: 't4', title: 'Kitchen Deep Clean', rating: '4.9', price: '549', image: require('../../assets/n2pics/kitclean.png'), subcatId: 'kitchen-cleaning' },
    { id: 't5', title: 'Mopping & Sweeping', rating: '4.8', price: '199', image: require('../../assets/n2pics/mopping.png'), subcatId: 'sweeping-mopping' },
    { id: 't6', title: 'Electrician Visit', rating: '4.9', price: '249', image: require('../../assets/n2pics/electrian.png'), subcatId: 'electrician' },
    { id: 't7', title: 'Carpenter Services', rating: '4.7', price: '449', image: require('../../assets/n2pics/carpenter.png'), subcatId: 'carpenter' },
    { id: 't8', title: 'Bathroom Cleaning', rating: '4.8', price: '399', image: require('../../assets/n2pics/bathclean1.png'), subcatId: 'bathroom-cleaning' },
  ];

  // Duplicate list for seamless infinite scroll loop
  const trendingLoop = [...trendingServices, ...trendingServices];

  const trendingScrollRef = useRef<ScrollView>(null);
  const trendingOffset = useRef(0);
  const trendingPaused = useRef(false);

  useEffect(() => {
    const CARD_WIDTH = 236; // card width 220 + gap 16
    const TOTAL_WIDTH = trendingServices.length * CARD_WIDTH;
    const interval = setInterval(() => {
      if (trendingPaused.current) return;
      trendingOffset.current += 1;
      if (trendingOffset.current >= TOTAL_WIDTH) {
        trendingOffset.current = 0;
      }
      trendingScrollRef.current?.scrollTo({ x: trendingOffset.current, animated: false });
    }, 16); // ~60fps smooth scroll
    return () => clearInterval(interval);
  }, []);

  const testimonials = [
    { quote: 'Needs2U is our go-to app for plumber visits. Quick, transparent pricing and polite professionals.', author: 'Deepika S., Hyderabad' },
    { quote: 'We booked loaders for shifting our flat last Sunday. The service partner arrived within 30 minutes!', author: 'Venkatesh M., Secunderabad' },
  ];

  const handleCategoryClick = (catId: string) => {
    const category = categories.find((c) => c.id === catId);
    if (category) setSelectedCategory(category);

    const firstSubcat = subcategories.find(s => s.categoryId === catId);
    navigation.navigate('ServiceForm', { 
      subcategoryId: firstSubcat?.id || catId,
      categoryId: catId
    });
  };

  const handleBookService = (service: any) => {
    const category = categories.find((c) => c.id === service.catId);
    if (category) setSelectedCategory(category);

    const subcat = subcategories.find((s) => s.id === service.subcatId);
    if (subcat) setSelectedSubcategory(subcat);

    navigation.navigate('ServiceForm', { 
      subcategoryId: service.subcatId || service.catId,
      categoryId: service.catId
    });
  };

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
      { id: 'cctv-security', name: 'CCTV Camera Installation', categoryId: 'skilled-professionals', categoryName: 'Skilled Repair', icon: 'Camera', price: '599', rating: '4.8 ★' },
      { id: 'sweeping-mopping', name: 'Full House Deep Cleaning', categoryId: 'house-workers', categoryName: 'House Cleaning', icon: 'Sparkles', price: '499', rating: '4.8 ★' },
      { id: 'hourly-bookings', name: 'Daily Maid & Housekeeping', categoryId: 'house-workers', categoryName: 'House Helpers', icon: 'UserCheck', price: '₹149/hr', rating: '4.9 ★' },
      { id: 'kitchen-cleaning', name: 'Kitchen Chimney & Deep Clean', categoryId: 'house-workers', categoryName: 'House Cleaning', icon: 'Utensils', price: '549', rating: '4.9 ★' },
      { id: 'bathroom-cleaning', name: 'Bathroom Sanitize & Clean', categoryId: 'house-workers', categoryName: 'House Cleaning', icon: 'Bath', price: '399', rating: '4.8 ★' },
      { id: 'fan-cleaning', name: 'Ceiling Fan Cleaning & Repair', categoryId: 'house-workers', categoryName: 'House Cleaning', icon: 'Wind', price: '299', rating: '4.7 ★' },
      { id: 'window-cleaning', name: 'Window & Glass Cleaning', categoryId: 'house-workers', categoryName: 'House Cleaning', icon: 'Square', price: '349', rating: '4.7 ★' },
      { id: 'babysitter', name: 'Babysitter & Child Care', categoryId: 'house-workers', categoryName: 'House Helpers', icon: 'Heart', price: '₹199/hr', rating: '4.9 ★' },
      { id: 'car-cleaning', name: 'Car Wash & Cleaning', categoryId: 'house-workers', categoryName: 'House Helpers', icon: 'Car', price: '299', rating: '4.8 ★' },
      { id: 'delivery-trolley', name: 'Packers & Movers Mini-Truck', categoryId: 'delivery-logistics', categoryName: 'Logistics', icon: 'Truck', price: '999', rating: '4.7 ★' },
      { id: 'delivery-bike', name: 'Parcel Courier & Bike Express', categoryId: 'delivery-logistics', categoryName: 'Logistics', icon: 'Bike', price: '₹49', rating: '4.8 ★' },
      { id: 'delivery-auto', name: 'Auto Goods Carrier Cargo', categoryId: 'delivery-logistics', categoryName: 'Logistics', icon: 'Car', price: '199', rating: '4.7 ★' },
      { id: 'construction-labor', name: 'Daily Construction Helpers & Labor', categoryId: 'daily-workers', categoryName: 'Daily Labor', icon: 'HardHat', price: '₹499/day', rating: '4.8 ★' },
      { id: 'loading-unloading', name: 'Loaders & Shifting Helpers', categoryId: 'daily-workers', categoryName: 'Daily Labor', icon: 'Package', price: '299', rating: '4.9 ★' },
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

    categoriesList.forEach((cat) => {
      combined.push({
        id: `cat-${cat.id}`,
        name: `${cat.title} Category`,
        categoryId: cat.id,
        categoryName: 'Category',
        icon: cat.icon || 'Grid',
        price: cat.desc,
        rating: 'Category',
        isCategory: true,
      } as any);
    });

    return combined
      .filter((item) => {
        const nameMatch = item.name.toLowerCase().includes(q);
        const catMatch = item.categoryName.toLowerCase().includes(q);
        const idMatch = item.id.toLowerCase().includes(q);
        return nameMatch || catMatch || idMatch;
      })
      .slice(0, 7);
  };

  const handleSelectRecommendation = (rec: any) => {
    setSearchQuery(rec.name.replace(' Category', ''));
    setIsSearchFocused(false);

    if (rec.isCategory) {
      handleCategoryClick(rec.categoryId);
    } else {
      navigation.navigate('ServiceForm', { subcategoryId: rec.id, categoryId: rec.categoryId });
    }
  };

  const handleExecuteSearch = () => {
    const q = searchQuery.trim();
    if (!q) return;
    setIsSearchFocused(false);

    const recs = getSearchRecommendations(q);
    if (recs.length > 0) {
      handleSelectRecommendation(recs[0]);
      return;
    }

    const matchedCat = categoriesList.find(
      (c) => c.title.toLowerCase().includes(q.toLowerCase()) || c.id.toLowerCase().includes(q.toLowerCase())
    );
    if (matchedCat) {
      handleCategoryClick(matchedCat.id);
      return;
    }

    navigation.navigate('B2BSearch', { category: q });
  };

  const handleSubcategoryClick = (subcat: any) => {
    setActiveCategoryModal(null);
    const category = categories.find((c) => c.id === subcat.categoryId);
    setSelectedCategory((category || { id: subcat.categoryId, title: subcat.categoryId }) as any);
    setSelectedSubcategory(subcat);

    navigation.navigate('ServiceForm', { subcategoryId: subcat.id, categoryId: subcat.categoryId });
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
    const catName = categoriesList.find(c => c.id === catId)?.title || 'Services';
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

  return (
    <>
      <ScrollView style={styles.webContainer} showsVerticalScrollIndicator={false}>
      
      {/* 1. HERO SECTION */}
      <LinearGradient
        colors={['#BAE6FD', '#E0F2FE', '#FFFFFF']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.heroSection}
      >
        <View style={styles.heroContent}>
          <View style={styles.heroTextContainer}>
            <Text style={styles.heroBadge}>
              {user ? `${(() => {
                const hrs = new Date().getHours();
                if (hrs < 12) return 'Good Morning';
                if (hrs < 17) return 'Good Afternoon';
                return 'Good Evening';
              })()}, ${user?.name || 'User'}! 👋` : '✨ BEST RATED HOME SERVICES IN HYDERABAD'}
            </Text>
            <Text style={styles.heroTitle}>
              {user ? 'Find the right\nhelp, right away!' : 'Trusted professionals,\nat your doorstep'}
            </Text>
            <Text style={styles.heroSubtitle}>
              {user 
                ? 'Select from our top categories or search for specific home repairs, cleaning, and delivery services.' 
                : 'From deep house cleaning and fast appliance repair to parcel delivery and skilled technicians. Verified experts ready within 2 hours.'}
            </Text>

            {/* In-hero Search */}
            <View style={styles.heroSearch}>
              <View style={{ marginRight: 12 }}><LucideIcon name="Search" size={20} color="#64748b" /></View>
              <TextInput
                style={styles.heroSearchInput}
                placeholder="What service do you need today? e.g. electrician, maid..."
                placeholderTextColor="#94a3b8"
                value={searchQuery}
                onChangeText={(text) => {
                  setSearchQuery(text);
                  if (!isSearchFocused) setIsSearchFocused(true);
                }}
                onFocus={() => setIsSearchFocused(true)}
                onSubmitEditing={handleExecuteSearch}
              />
              {searchQuery.trim().length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    setSearchQuery('');
                    setIsSearchFocused(false);
                  }}
                  style={{ marginRight: 10, padding: 4 }}
                >
                  <LucideIcon name="X" size={16} color="#94a3b8" />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.heroSearchBtn}
                onPress={handleExecuteSearch}
              >
                <Text style={styles.heroSearchBtnText}>Search</Text>
              </TouchableOpacity>

              {/* Live Recommendations Dropdown */}
              {isSearchFocused && searchQuery.trim().length > 0 && (
                <View style={styles.recommendationsDropdown}>
                  <View style={styles.recHeaderRow}>
                    <Text style={styles.recHeaderTitle}>RECOMMENDED SERVICES ({getSearchRecommendations(searchQuery).length})</Text>
                  </View>
                  {getSearchRecommendations(searchQuery).length > 0 ? (
                    <ScrollView
                      style={[{ maxHeight: 360 }, Platform.OS === 'web' ? ({ scrollbarWidth: 'none', msOverflowStyle: 'none' } as any) : null]}
                      showsVerticalScrollIndicator={false}
                      nestedScrollEnabled={true}
                    >
                      {getSearchRecommendations(searchQuery).map((item) => {
                        const isHovered = hoveredRecId === item.id;
                        return (
                          <TouchableOpacity
                            key={item.id}
                            style={[
                              styles.recommendationItem,
                              isHovered && styles.recommendationItemHovered,
                            ]}
                            onPress={() => handleSelectRecommendation(item)}
                            activeOpacity={0.85}
                            {...({
                              onMouseEnter: () => setHoveredRecId(item.id),
                              onMouseLeave: () => setHoveredRecId(null),
                            } as any)}
                          >
                            <View style={styles.recIconBox}>
                              <LucideIcon name={(item.icon as any) || 'Wrench'} size={17} color="#063970" />
                            </View>
                            <View style={styles.recTextContainer}>
                              <Text style={styles.recItemTitle} numberOfLines={1}>
                                {item.name}
                              </Text>
                              <Text style={styles.recItemSub} numberOfLines={1}>
                                {item.categoryName} • {item.price}
                              </Text>
                            </View>
                            <View style={styles.recBadge}>
                              <Text style={styles.recBadgeText}>{item.rating}</Text>
                            </View>
                            <LucideIcon name="ArrowUpRight" size={15} color="#94a3b8" />
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  ) : (
                    <TouchableOpacity
                      style={styles.recEmptyItem}
                      onPress={handleExecuteSearch}
                    >
                      <LucideIcon name="Search" size={18} color="#063970" />
                      <Text style={styles.recEmptyText}>
                        Search for "{searchQuery}" in all services →
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          </View>
          
          {isDesktop && (
            <View style={user ? [styles.heroImageContainer, { backgroundColor: 'transparent', shadowColor: 'transparent', justifyContent: 'flex-end', alignItems: 'center', height: '100%', maxHeight: 520 }] : styles.heroImageContainer}>
              <Image
                source={require('../../assets/withnobg/entro.png')}
                style={{ width: '100%', maxWidth: 480, height: '100%', maxHeight: 500 }}
                contentFit="contain"
              />
            </View>
          )}
        </View>
      </LinearGradient>

      {/* ACTIVE & PENDING SERVICES BANNER */}
      {activeBookings && activeBookings.length > 0 && (
        <View style={{ width: '100%', paddingHorizontal: 24, marginTop: 24, marginBottom: 8, maxWidth: 1400, alignSelf: 'center' }}>
          {activeBookings.map((bk: any) => {
            const serviceName =
              bk.serviceName ||
              bk.serviceType ||
              bk.subcategoryName ||
              bk.subcategory?.name ||
              (bk.subcategoryId
                ? bk.subcategoryId.replace(/-/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())
                : 'Home Service');

            return (
              <TouchableOpacity
                key={bk.id}
                style={{
                  backgroundColor: '#5B5CEB',
                  borderRadius: 24,
                  padding: 16,
                  paddingHorizontal: 24,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 16,
                  shadowColor: '#5B5CEB',
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.15,
                  shadowRadius: 10,
                  elevation: 4,
                  width: '100%',
                }}
                onPress={() => navigation.navigate('LiveTracking', { bookingId: bk.id })}
                activeOpacity={0.95}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <View style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.15)',
                    padding: 10,
                    borderRadius: 999,
                    marginRight: 16,
                    width: 42,
                    height: 42,
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}>
                    <LucideIcon name="Navigation" size={18} color="#ffffff" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 15, marginBottom: 3 }}>
                      Active Service: {bk.status}
                    </Text>
                    <Text style={{ color: '#e0e7ff', fontWeight: '700', fontSize: 13 }} numberOfLines={1}>
                      {serviceName} - Tap to track helper
                    </Text>
                  </View>
                </View>
                <LucideIcon name="ChevronRight" size={18} color="#ffffff" />
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* 2. CATEGORY CARDS SECTION */}
      <View style={styles.sectionContainer}>
        <Text style={styles.sectionTitle}>What are you looking for?</Text>
        
        <View style={styles.categoryGrid}>
          {categoriesList.map((cat) => {
            const isHovered = hoveredCard === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.categoryCard,
                  isHovered && styles.categoryCardHovered,
                ]}
                onPress={() => handleCategoryClick(cat.id)}
                activeOpacity={0.85}
                {...({
                  onMouseEnter: () => setHoveredCard(cat.id),
                  onMouseLeave: () => setHoveredCard(null)
                } as any)}
              >
                <View style={[styles.categoryIconCircle, { backgroundColor: cat.bgColor }]}>
                  <CategorySvgIcon type={cat.iconType} color={cat.iconColor} size={36} />
                </View>
                <Text style={styles.categoryCardTitle} numberOfLines={2}>{cat.title}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* 3. POPULAR SERVICES GRID */}
      <View style={[styles.sectionContainer, { backgroundColor: '#f8fafc' }]}>
        <View style={styles.sectionHeaderRow}>
          <View>
            <Text style={styles.sectionTitle}>Popular Services</Text>
          </View>
          <TouchableOpacity
            style={styles.seeAllBtn}
            onPress={() => navigation.navigate('Main', { screen: 'ServicesTab' })}
          >
            <Text style={styles.seeAllBtnText}>See All Services →</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.servicesGrid}>
          {popularServices.map((service) => (
            <View key={service.id} style={[styles.serviceCard, { width: isDesktop ? '23.5%' : '48%' }]}>
              <View style={[styles.serviceImageBox]}>
                <Image source={service.image} style={styles.serviceImage as any} contentFit="cover" contentPosition="top center" />
              </View>
              <View style={styles.serviceBody}>
                <View style={styles.ratingRow}>
                  <View style={{ marginRight: 4 }}><LucideIcon name="Star" size={14} color="#f59e0b" /></View>
                  <Text style={styles.ratingText}>{service.rating}</Text>
                </View>
                <Text style={styles.serviceTitleText} numberOfLines={1}>{service.title}</Text>
                <View style={styles.priceRow}>
                  <Text style={styles.priceText}>{service.price}</Text>
                  <TouchableOpacity
                    style={styles.bookBtn}
                    onPress={() => handleBookService(service)}
                  >
                    <Text style={styles.bookBtnText}>Book Now</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))}
        </View>
      </View>

      {/* 4. TRENDING SERVICES — Auto-Scroll Marquee */}
      <View style={styles.trendingSection}>
        <View style={[styles.sectionHeaderRow, { paddingHorizontal: 24 }]}>
          <View>
            <Text style={styles.sectionTitle}>Trending Services</Text>
          </View>
        </View>

        <ScrollView
          ref={trendingScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          scrollEnabled={true}
          contentContainerStyle={styles.trendingScrollRow}
          {...({
            onMouseEnter: () => { trendingPaused.current = true; },
            onMouseLeave: () => { trendingPaused.current = false; },
          } as any)}
        >
          {trendingLoop.map((item, idx) => (
            <TouchableOpacity
              key={`${item.id}-${idx}`}
              style={styles.trendingCard}
              activeOpacity={0.88}
              onPress={() => navigation.navigate('ServiceForm', { subcategoryId: item.subcatId })}
            >
              <View style={styles.trendingImageBox}>
                <Image source={item.image} style={styles.trendingImage as any} contentFit="cover" />
              </View>
              <View style={styles.trendingInfo}>
                <Text style={styles.trendingTitle} numberOfLines={2}>{item.title}</Text>
                <View style={styles.trendingRatingRow}>
                  <LucideIcon name="Star" size={15} color="#f59e0b" />
                  <Text style={styles.trendingRating}>{item.rating}</Text>
                </View>
                <Text style={styles.trendingPrice}>{item.price}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>



      {/* 5. HOW IT WORKS */}
      <View style={styles.sectionContainer}>
        <Text style={[styles.sectionTitle, { textAlign: 'center', marginBottom: 40 }]}>How It Works</Text>
        
        <View style={styles.stepsRow}>
          {[
            { step: '₹01', title: 'Choose a Service', desc: 'Browse daily maids, plumbers, movers, or delivery drivers and input your requirements.' },
            { step: '₹02', title: 'Match with Experts', desc: 'Compare profiles, experience, and transparent hourly/fixed quotes of verified experts.' },
            { step: '₹03', title: 'Get it Completed', desc: 'Securely pay in-app. Our partner arrives, completes your job, and keeps you updated.' }
          ].map((item, idx) => (
            <View key={idx} style={[styles.stepItem, { width: isDesktop ? '30%' : '100%', marginBottom: isDesktop ? 0 : 32 }]}>
              <Text style={styles.stepNumber}>{item.step}</Text>
              <Text style={styles.stepTitle}>{item.title}</Text>
              <Text style={styles.stepDesc}>{item.desc}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* 6. FEATURED PROFESSIONALS & REVIEWS */}
      <View style={[styles.sectionContainer, { backgroundColor: '#f8fafc' }]}>
        <View style={styles.splitGrid}>
          {/* Professionals */}
          <View style={[styles.splitGridCol, { width: isDesktop ? '48%' : '100%', marginBottom: isDesktop ? 0 : 40 }]}>
            <Text style={styles.sectionTitle}>Meet Our Professionals</Text>
            
            <View style={styles.proList}>
              {professionals.map((pro, index) => (
                <View key={index} style={styles.proRow}>
                  <Image source={{ uri: pro.avatar }} style={styles.proAvatar as any} />
                  <View style={styles.proInfo}>
                    <Text style={styles.proName}>{pro.name}</Text>
                    <Text style={styles.proSubInfo}>{pro.service} • {pro.exp}</Text>
                  </View>
                  <View style={styles.proRating}>
                    <View style={{ marginRight: 4 }}><LucideIcon name="Star" size={14} color="#f59e0b" /></View>
                    <Text style={styles.ratingText}>{pro.rating}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>

          {/* Testimonials */}
          <View style={[styles.splitGridCol, { width: isDesktop ? '48%' : '100%' }]}>
            <Text style={styles.sectionTitle}>What Customers Say</Text>
            
            <View style={styles.testimonialsContainer}>
              {testimonials.map((t, idx) => (
                <View key={idx} style={styles.testimonialCard}>
                  <Text style={styles.testimonialText}>“{t.quote}”</Text>
                  <Text style={styles.testimonialAuthor}>{t.author}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </View>

      {/* 7. DOWNLOAD APP BANNER */}
      <LinearGradient
        colors={['#BAE6FD', '#E0F2FE', '#F0F9FF']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.appBannerSection}
      >
        <View style={styles.appBannerContent}>
          <Text style={styles.appBannerTitle}>Get the Needs2U App on Your Phone</Text>
          <Text style={styles.appBannerSubtitle}>Book services on the go, track deliveries in real time, and chat directly with your service professionals.</Text>
          
          <View style={styles.storeButtons}>
            <TouchableOpacity style={styles.storeButton} onPress={() => Linking.openURL('https://play.google.com')}>
              <View style={{ marginRight: 8 }}><LucideIcon name="Download" size={18} color="#ffffff" /></View>
              <Text style={styles.storeButtonText}>Google Play</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.storeButton, { backgroundColor: '#0f172a' }]} onPress={() => Linking.openURL('https://apple.com')}>
              <View style={{ marginRight: 8 }}><LucideIcon name="Apple" size={18} color="#ffffff" /></View>
              <Text style={styles.storeButtonText}>App Store</Text>
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>



    </ScrollView>
    {activeCategoryModal && renderSubcategoryModal()}
    </>
  );
};

const styles = StyleSheet.create({
  webContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  heroSection: {
    width: '100%',
    paddingTop: 36,
    paddingBottom: 0,
    position: 'relative',
    zIndex: 1000,
    minHeight: Platform.OS === 'web' ? ('calc(100vh - 72px)' as any) : undefined,
    justifyContent: 'flex-end',
  },
  heroContent: {
    width: '100%',
    maxWidth: 1400,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    position: 'relative',
    zIndex: 1000,
    flex: 1,
  },
  heroTextContainer: {
    flex: 1,
    maxWidth: 680,
    position: 'relative',
    zIndex: 1000,
    paddingBottom: 48,
    alignSelf: 'center',
  },
  heroBadge: {
    fontSize: 18,
    fontWeight: '800',
    color: '#063970',
    letterSpacing: 0.5,
    marginBottom: 16,
  },
  heroTitle: {
    fontSize: 48,
    fontWeight: '600',
    color: '#0f172a',
    lineHeight: 56,
    letterSpacing: -1,
  },
  heroSubtitle: {
    fontSize: 16,
    color: '#475569',
    lineHeight: 24,
    marginTop: 18,
    marginBottom: 32,
  },
  heroSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 30,
    paddingLeft: 20,
    paddingRight: 6,
    paddingVertical: 6,
    width: '100%',
    maxWidth: 620,
    marginTop: 28,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
    position: 'relative',
    zIndex: 10000,
  },
  heroSearchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    outlineStyle: 'none',
  } as any,
  heroSearchBtn: {
    backgroundColor: '#063970',
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 24,
    marginLeft: 12,
  },
  heroSearchBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
  },
  recommendationsDropdown: {
    position: 'absolute',
    top: 64,
    left: 0,
    right: 0,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e8edf5',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.12,
    shadowRadius: 28,
    elevation: 99999,
    overflow: 'hidden',
    zIndex: 99999,
    paddingVertical: 4,
  },
  recHeaderRow: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    backgroundColor: '#ffffff',
  },
  recHeaderTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 1,
  },
  recommendationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
    backgroundColor: '#ffffff',
    transition: 'all 0.15s ease',
  } as any,
  recommendationItemHovered: {
    backgroundColor: '#f8fafc',
  } as any,
  recIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#f0f4ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  recTextContainer: {
    flex: 1,
    marginRight: 12,
  },
  recItemTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  recItemSub: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748b',
    marginTop: 2,
  },
  recBadge: {
    backgroundColor: '#fffbeb',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#fef3c7',
    marginRight: 10,
  },
  recBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#d97706',
  },
  recEmptyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 10,
    backgroundColor: '#ffffff',
  },
  recEmptyText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#063970',
  },
  heroImageContainer: {
    width: 480,
    height: 380,
    marginLeft: 64,
  },
  heroImage: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
  },
  sectionContainer: {
    width: '100%',
    paddingTop: 40,
    paddingBottom: 56,
    paddingHorizontal: 24,
    position: 'relative',
    zIndex: 1,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#2ea01b',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  sectionTitle: {
    fontSize: 28,
    fontWeight: '600',
    color: '#0f172a',
    marginTop: 8,
    marginBottom: 36,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 24,
    justifyContent: 'flex-start',
    alignItems: 'flex-start',
    width: '100%',
    maxWidth: 1400,
    alignSelf: 'center',
  },
  categoryCard: {
    width: 140,
    backgroundColor: 'transparent',
    borderWidth: 0,
    padding: 8,
    alignItems: 'center',
    textAlign: 'center',
    cursor: 'pointer',
    transition: 'all 0.2s ease-in-out',
  } as any,
  categoryCardHovered: {
    transform: [{ scale: 1.08 }],
  } as any,
  categoryIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  categoryCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 130,
  },
  categoryCardDesc: {
    fontSize: 11,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    width: '100%',
    maxWidth: 1400,
    alignSelf: 'center',
    marginBottom: 12,
  },
  seeAllBtn: {
    marginBottom: 36,
  },
  seeAllBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#063970',
  },
  servicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 20,
    width: '100%',
    maxWidth: 1400,
    alignSelf: 'center',
  },
  serviceCard: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    shadowColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
  },
  serviceImageBox: {
    width: '100%',
    height: 210,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#f1f5f9',
  },
  serviceImage: {
    width: '100%',
    height: '100%',
    borderRadius: 16,
  },
  serviceBody: {
    paddingTop: 12,
    paddingHorizontal: 2,
    paddingBottom: 0,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  serviceTitleText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
    marginBottom: 12,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priceText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#2ea01b',
  },
  bookBtn: {
    backgroundColor: '#063970',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
  },
  bookBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },

  // Trending Services
  trendingSection: {
    width: '100%',
    backgroundColor: '#ffffff',
    paddingTop: 56,
    paddingBottom: 64,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  trendingScrollRow: {
    paddingHorizontal: 24,
    paddingBottom: 8,
    gap: 24,
    flexDirection: 'row',
  },
  trendingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    borderWidth: 0,
    shadowColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
    paddingRight: 8,
    width: 270,
  },
  trendingImageBox: {
    width: 115,
    height: 115,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#f1f5f9',
    flexShrink: 0,
  },
  trendingImage: {
    width: '100%',
    height: '100%',
    borderRadius: 16,
  },
  trendingInfo: {
    flex: 1,
    paddingLeft: 14,
    paddingVertical: 4,
  },
  trendingTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    lineHeight: 22,
    marginBottom: 8,
  },
  trendingRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  trendingRating: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748b',
  },
  trendingPrice: {
    fontSize: 18,
    fontWeight: '900',
    color: '#2ea01b',
  },

  deliveryPromoSection: {
    width: '100%',
    backgroundColor: '#ffffff',
    paddingVertical: 80,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  deliveryContent: {
    width: '100%',
    maxWidth: 1400,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  deliveryImageContainer: {
    width: 440,
    height: 300,
    marginRight: 64,
  },
  deliveryImage: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
  },
  deliveryTextContainer: {
    flex: 1,
  },
  deliveryTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#2563eb',
    letterSpacing: 1.2,
  },
  deliveryTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#0f172a',
    marginTop: 8,
    marginBottom: 16,
  },
  deliverySubtitle: {
    fontSize: 15,
    color: '#475569',
    lineHeight: 22,
    marginBottom: 24,
  },
  deliveryPointsGrid: {
    gap: 10,
    marginBottom: 28,
  },
  deliveryPoint: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  deliveryPointText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  deliveryCTA: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    alignSelf: 'flex-start',
  },
  deliveryCTAText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
  },
  stepsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    width: '100%',
    maxWidth: 1400,
    alignSelf: 'center',
  },
  stepItem: {
    alignItems: 'flex-start',
  },
  stepNumber: {
    fontSize: 36,
    fontWeight: '900',
    color: '#e2e8f0',
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0f172a',
    marginTop: 8,
    marginBottom: 8,
  },
  stepDesc: {
    fontSize: 13,
    color: '#64748b',
    lineHeight: 18,
  },
  splitGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    width: '100%',
    maxWidth: 1400,
    alignSelf: 'center',
  },
  splitGridCol: {
    flexDirection: 'column',
  },
  proList: {
    gap: 16,
  },
  proRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  proAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  proInfo: {
    flex: 1,
    marginLeft: 16,
  },
  proName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
  },
  proSubInfo: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  proRating: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  testimonialsContainer: {
    gap: 16,
  },
  testimonialCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.01,
    shadowRadius: 8,
  },
  testimonialText: {
    fontSize: 13,
    fontStyle: 'italic',
    color: '#334155',
    lineHeight: 20,
  },
  testimonialAuthor: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
    marginTop: 10,
  },
  appBannerSection: {
    width: '100%',
    paddingVertical: 64,
  },
  appBannerContent: {
    width: '100%',
    maxWidth: 800,
    alignSelf: 'center',
    alignItems: 'center',
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  appBannerTitle: {
    fontSize: 30,
    fontWeight: '900',
    color: '#083281',
    textAlign: 'center',
  },
  appBannerSubtitle: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 22,
    marginTop: 12,
    marginBottom: 24,
    textAlign: 'center',
  },
  storeButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  storeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#083281',
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 22,
    shadowColor: '#083281',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  storeButtonText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
  },
  footer: {
    width: '100%',
    backgroundColor: '#090d16',
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    paddingTop: 64,
    paddingBottom: 32,
  },
  footerInner: {
    width: '100%',
    maxWidth: 1400,
    alignSelf: 'center',
    paddingHorizontal: 24,
  },
  footerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    width: '100%',
  },
  footerCol: {
    flexDirection: 'column',
  },
  footerLogoText: {
    fontSize: 22,
    fontWeight: '900',
    color: '#ffffff',
    marginBottom: 16,
  },
  footerAbout: {
    fontSize: 13,
    color: '#94a3b8',
    lineHeight: 20,
    maxWidth: 260,
  },
  footerColTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 16,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  footerLink: {
    fontSize: 13,
    color: '#94a3b8',
    marginBottom: 10,
  },
  footerContactText: {
    fontSize: 13,
    color: '#94a3b8',
    marginBottom: 10,
  },
  footerDivider: {
    height: 1,
    backgroundColor: '#1e293b',
    marginVertical: 32,
  },
  footerCopyright: {
    fontSize: 11,
    color: '#64748b',
    textAlign: 'center',
  },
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
    width: 100,
    height: 100,
    borderRadius: 24,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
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
  activeBookingsSection: {
    width: '100%',
    paddingHorizontal: 24,
    paddingTop: 32,
    alignItems: 'center',
    zIndex: 2,
  },
  activeBookingsHeader: {
    width: '100%',
    maxWidth: 1400,
    marginBottom: 16,
  },
  headerIndicatorBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  activePulseDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#083281',
    marginRight: 10,
  },
  activeSectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  activeSectionSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
    fontWeight: '500',
  },
  activeBookingsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    width: '100%',
    maxWidth: 1400,
  },
  activeBookingGridCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 12,
    elevation: 2,
  },
  cardCategoryTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  cardBookingId: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 14,
  },
  cardDetailText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  trackCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#083281',
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
  },
  trackCardBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
});

export default WebHomeScreen;
