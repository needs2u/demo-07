import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Platform,
  KeyboardAvoidingView
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { useResponsive } from '../lib/useResponsive';
import { Subcategory } from '../types';
import { getServiceIcon } from '../constants/ServiceIcons';
import { VoiceSearchButton } from '../components/VoiceSearchButton';
import { BackButton } from '../components/BackButton';
import { resolveThumbnailUrl } from '../api/client';
import { useDynamicTexts } from '../lib/useDynamicTranslation';
import { TOP_CATEGORIES_DATA } from './HomeScreen';
import { isCustomCategory } from '../lib/categoryRouting';
import { b2bApi } from './b2b/b2bApi';
import { CardRating, hasCardRating } from '../components/CardRating';
import { packageTierRank } from '../lib/packageTiers';
const SERVICE_IMAGES: Record<string, any> = {
  hourly_bookings: require('../../assets/withnobg/householdhelper.png'),
  bathroom_cleaning: require('../../assets/withnobg/bathcleaning.png'),
  fridge_cleaning: require('../../assets/withnobg/fridgeclean.png'),
  packing_unpacking: require('../../assets/withnobg/packunpack.png'),
  utensils: require('../../assets/withnobg/utensilscleaning.png'),
  kitchen_prep: require('../../assets/withnobg/cook.png'),
  dusting_wiping: require('../../assets/withnobg/dustingwipping.png'),
  sweeping_mopping: require('../../assets/withnobg/mopping.png'),
  pre_party_clean: require('../../assets/withnobg/pre-partyclean.png'),
  wardrobe_cleaning: require('../../assets/withnobg/wardore.png'),
  after_party_clean: require('../../assets/withnobg/afterpartyclean.png'),
  ironing_folding: require('../../assets/withnobg/ironing.png'),
  window_cleaning: require('../../assets/withnobg/windowclean.png'),
  laundry: require('../../assets/withnobg/laundary.png'),
  kitchen_cleaning: require('../../assets/withnobg/kitclean.png'),
  balcony_cleaning: require('../../assets/withnobg/balconyclean.png'),
  fan_cleaning: require('../../assets/withnobg/fanclean.png'),

  // Skilled Professionals
  electrician: require('../../assets/withnobg/electrian.png'),
  plumber: require('../../assets/withnobg/plumber.png'),
  carpenter: require('../../assets/withnobg/carpenter.png'),
  ac_cooling: require('../../assets/n2pics/ac.png'),
  appliance_repair: require('../../assets/withnobg/appli.png'),
  painting: require('../../assets/n2pics/painter.png'),
  welding_fabrication: require('../../assets/withnobg/welding.png'),
  internet_network: require('../../assets/n2pics/internetrepair.png'),
  mobile_computer: require('../../assets/n2pics/mobilerepair.png'),
  false_ceiling: require('../../assets/n2pics/flasecealing.png'),
  glass_aluminium: require('../../assets/n2pics/glasswork.png'),

  // Individual Skilled Professionals Appliances
  refrigerator: require('../../assets/withnobg/frifront.png'),
  washing_machine: require('../../assets/withnobg/washmachine.png'),
  television: require('../../assets/withnobg/tv.png'),
  microwave_oven: require('../../assets/withnobg/oven.png'),
  water_purifier: require('../../assets/withnobg/waterpurifier.png'),
  geyser: require('../../assets/withnobg/geyser.png'),
  hob_gas_stove: require('../../assets/withnobg/stove.png'),
  dishwasher: require('../../assets/withnobg/dishwasher.png'),
  ceiling_fan: require('../../assets/withnobg/fanladder.png'),
  inverter_ups: require('../../assets/withnobg/ups.png'),
  vacuum_cleaner: require('../../assets/withnobg/vaccum.png'),
  mixer_grinder: require('../../assets/withnobg/mixer.png'),
  induction_cooktop: require('../../assets/withnobg/induction.png'),
  coffee_machine: require('../../assets/withnobg/coffie.png'),
  generator: require('../../assets/withnobg/generator.png'),
  solar_system: require('../../assets/withnobg/solar.png'),

  // Delivery & Logistics
  delivery_bike: require('../../assets/n2pics/bike.png'),
  delivery_auto: require('../../assets/n2pics/auto.png'),
  delivery_trolley: require('../../assets/n2pics/8ft.png'),

  // Daily Workers
  construction_labor: require('../../assets/n2pics/constructionhelper.png'),
  loading_unloading: require('../../assets/n2pics/loadunload.png'),
  warehouse_worker: require('../../assets/n2pics/warehousehelper.png'),
  farm_worker: require('../../assets/n2pics/farmhelper.png'),
  event_setup: require('../../assets/n2pics/eventhelper.png'),
  coolie: require('../../assets/n2pics/loadunload.png'),
  factory_helper: require('../../assets/withnobg/machine.png'),
  roadside_helper: require('../../assets/n2pics/scooty.png'),
  packers_helper: require('../../assets/n2pics/loadunload.png'),

  // Newly Added Specific House Workers Images
  car_cleaning: require('../../assets/withnobg/carwash.png'),
  cabinet_cleaning: require('../../assets/withnobg/kitcabnitclean.png'),
  plant_care: require('../../assets/withnobg/plantcare.png'),
  babysitter: require('../../assets/withnobg/babycare.png'),
  adult_care: require('../../assets/withnobg/adultcare.png'),
  maid: require('../../assets/withnobg/maid.png'),

  // Newly Added Skilled Professionals Images
  cctv_security: require('../../assets/withnobg/cc.png'),
  home_automation: require('../../assets/withnobg/homeauto.png'),
  mason_tile: require('../../assets/withnobg/construction.png'),
  chimney_repair: require('../../assets/withnobg/kitchenchimney.png'),
  pest_control_house: require('../../assets/withnobg/pest.png'),
  pest_control_skilled: require('../../assets/withnobg/pest.png'),
  pest_control_daily: require('../../assets/withnobg/pest.png'),
  lift_maintenance: require('../../assets/withnobg/lift.png'),

  // B2B Services Mapping
  b2b_pharmaceuticals: require('../../assets/withnobg/pharma.png'),
  b2b_electronics: require('../../assets/withnobg/ele.png'),
  b2b_textiles: require('../../assets/withnobg/textile.png'),
  b2b_agriculture: require('../../assets/picsn/b2b_agriculture.png'),
  b2b_machinery: require('../../assets/picsn/b2b_machinery.png'),
  b2b_furniture: require('../../assets/picsn/b2b_furniture.png'),
  b2b_solar_renewable: require('../../assets/picsn/b2b_solar_renewable.png'),
  b2b_medical_equipment: require('../../assets/picsn/b2b_medical_equipment.png'),
  b2b_jewellery: require('../../assets/picsn/b2b_jewellery.png'),
  b2b_toys: require('../../assets/picsn/b2b_toys.png'),
  b2b_packaging: require('../../assets/withnobg/packunpack.png'),
  b2b_food_processing: require('../../assets/picsn/b2b_food_processing.png'),
  b2b_software_ai: require('../../assets/withnobg/mobilerepair.png'),
  b2b_healthcare: require('../../assets/picsn/b2b_healthcare.png'),
  b2b_medical_coding_bpo: require('../../assets/picsn/b2b_medical_coding_bpo.png'),
  b2b_logistics_freight: require('../../assets/n2pics/delivery.png'),
  b2b_legal_ca: require('../../assets/picsn/b2b_legal_ca.png'),
  b2b_education_training: require('../../assets/picsn/b2b_education_training.png'),

  // Rentals Services Mapping
  rental_house: { uri: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=400&q=80' },
  rental_apartment: { uri: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=400&q=80' },
  rental_pg: { uri: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=400&q=80' },
  rental_pg_hostel: { uri: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=400&q=80' },
  rental_commercial: { uri: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=400&q=80' },
  rental_commercial_space: { uri: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=400&q=80' },
  rental_warehouse: { uri: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=400&q=80' },
  rental_coworking: { uri: 'https://images.unsplash.com/photo-1527192491265-7e15c55b1ed2?auto=format&fit=crop&w=400&q=80' },

  // Apartment & Community Services Mapping
  apt_maid: require('../../assets/withnobg/maid.png'),
  apt_housekeeping: require('../../assets/withnobg/mopping.png'),
  apt_security: require('../../assets/withnobg/security.png'),
  apt_plumbing: require('../../assets/withnobg/plumber.png'),
  apt_electrician: require('../../assets/withnobg/electrian.png'),
  apt_ac: require('../../assets/n2pics/ac.png'),
  apt_pest_control: require('../../assets/withnobg/pestfull.png'),
  apt_laundry: require('../../assets/withnobg/laundary.png'),
  apt_car_wash: require('../../assets/withnobg/carwash.png'),
  apt_care: require('../../assets/withnobg/babycare.png'),
  apt_babysitter: require('../../assets/withnobg/babycare.png'),
  apt_adult_care: require('../../assets/withnobg/adultcare.png'),
  apt_lift: require('../../assets/withnobg/lift.png'),
};

const getServiceImage = (subcat: Subcategory) => {
  if (subcat.imageKey && subcat.imageKey.startsWith('http')) {
    return { uri: resolveThumbnailUrl(subcat.imageKey, 220) };
  }
  const specificKey = subcat.id.replace(/-/g, '_');
  if (SERVICE_IMAGES[specificKey]) {
    return SERVICE_IMAGES[specificKey];
  }
  const key = subcat.imageKey || specificKey;
  return SERVICE_IMAGES[key] || { uri: getServiceIcon(subcat.id) };
};


const isB2BCategory = (c?: any) => {
  if (!c) return false;
  const id = (c.id || '').toLowerCase();
  const title = (c.title || c.name || '').toLowerCase();
  return id === 'b2b' || id.startsWith('b2b') || id.includes('b2b') || title === 'b2b' || title.includes('b2b');
};

const B2B_KNOWN_NAMES = new Set([
  'b2b',
  'pharmaceuticals',
  'electronics',
  'textiles',
  'agriculture',
  'machinery',
  'furniture',
  'solar & renewable',
  'solar-renewable',
  'medical equipment',
  'medical-equipment',
  'jewellery',
  'toys',
  'packaging',
  'food processing',
  'food-processing',
  'software & ai',
  'software-ai',
  'healthcare',
  'medical coding / bpo',
  'medical-coding-bpo',
  'logistics & freight',
  'logistics-freight',
  'legal & ca',
  'legal-ca',
  'education & training',
  'education-training'
]);

const isB2BItem = (subcat?: any, cat?: any) => {
  if (isB2BCategory(cat)) return true;
  if (!subcat) return false;
  const catId = (subcat.categoryId || '').toLowerCase();
  const subId = (subcat.id || '').toLowerCase();
  const subName = (subcat.name || '').toLowerCase().trim();

  return (
    catId === 'b2b' ||
    catId.startsWith('b2b') ||
    catId.includes('b2b') ||
    subId.startsWith('b2b') ||
    subId.includes('b2b') ||
    subName.includes('b2b') ||
    B2B_KNOWN_NAMES.has(subId) ||
    B2B_KNOWN_NAMES.has(subName)
  );
};

export const CategoriesScreen: React.FC<any> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { width: screenWidth, gridColumns } = useResponsive();
  // Grid cells were a fixed 3-per-row (33.33%) no matter the screen size,
  // with a fixed-size card centered inside — on a tablet that meant the
  // same 3 columns just got huge empty gutters around an unchanged-size
  // card instead of actually using the extra width. gridColumns scales
  // with device class (2/3/4), and the card itself now fills its cell
  // (same aspect ratio) instead of staying pinned at a fixed pixel size.
  const catGridColumns = gridColumns;
  const catCellWidthPercent = 100 / catGridColumns;
  const catCardWidth = Math.floor(screenWidth / catGridColumns) - 24;
  const catCardImageHeight = catCardWidth;
  // Square image plus the text block below it: a two-line name, the rating
  // row and the price row, stacked with no spare space between them.
  const catCardHeight = catCardWidth + 86;

  // ==========================================
  // --- MANUAL COLOR CONFIGURATION ---
  // Change these hex codes to adjust text/background colors
  const headerBgColor = '#D9FBEA';       // Header background color
  const activeTextColor = '#083281';     // Text color of the active chip (on white background)
  const inactiveTextColor = '#334155';   // Text color of inactive chips
  const micIconColor = '#083281';        // Color of the search Mic icon
  const exploreTextColor = '#083281';    // Color of the "Explore" link text
  // ==========================================
  const {
    categories,
    subcategories,
    setSelectedCategory,
    setSelectedSubcategory,
    loadCategories,
    loadAllSubcategories,
  } = useStore(
    useShallow((state) => ({
      categories: state.categories,
      subcategories: state.subcategories,
      setSelectedCategory: state.setSelectedCategory,
      setSelectedSubcategory: state.setSelectedSubcategory,
      loadCategories: state.loadCategories,
      loadAllSubcategories: state.loadAllSubcategories,
    }))
  );

  const { t, tName } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const filterScrollViewRef = useRef<ScrollView>(null);
  // Which chip is highlighted — normally mirrors activeFilter (set together
  // whenever a chip is tapped), but while activeFilter is 'all' (every
  // category section rendered and scrollable together) this instead tracks
  // whichever section the user has scrolled to, so the chip bar highlights
  // wherever they actually are on the page.
  const [visibleFilter, setVisibleFilter] = useState('all');
  const sectionOffsetsRef = useRef<Record<string, number>>({});

  // Every B2B category, for the B2B section below. A category that matches a
  // catalog row keeps that row (and so its picture).
  const [b2bCategoryList, setB2bCategoryList] = useState<{ id: string; name: string; image: string | null }[]>([]);
  useEffect(() => {
    let cancelled = false;
    b2bApi.categories()
      .then((list) => { if (!cancelled) setB2bCategoryList(list.map((c) => ({ id: c.id, name: c.name, image: c.image }))); })
      .catch(() => { /* The catalog rows are shown instead. */ });
    return () => { cancelled = true; };
  }, []);
  const b2bCategoryCards = b2bCategoryList.map((c) => {
    const known = subcategories.find((sc: any) => (sc.name || '').trim().toLowerCase() === c.name.trim().toLowerCase() || sc.id === c.id);
    return known || { id: c.id, name: c.name, imageKey: c.image || undefined, description: '', icon: '' };
  });

  // Previously a separate hardcoded copy of the same ids/order as Home's
  // "Top Services" section (TOP_CATEGORIES_DATA) — kept in sync by hand,
  // so this page could silently drift out of step with what Home actually
  // shows whenever that list changed. Derive it directly instead.
  const categoryOrder = TOP_CATEGORIES_DATA.map((cat) => cat.id);

  const sortedCategories = [...categories]
    // Only the main categories. The b2b-textiles / b2b-toys / … rows are B2B's
    // own product groups, not app categories; they are reached from inside the
    // B2B section and must not appear as chips or sections here.
    // Categories admin has added beyond the built-in ones are listed too,
    // after them.
    .filter(cat => categoryOrder.includes(cat.id) || isCustomCategory(cat.id))
    .sort((a, b) => {
      const idxA = isB2BCategory(a) ? categoryOrder.indexOf('b2b') : categoryOrder.indexOf(a.id);
      const idxB = isB2BCategory(b) ? categoryOrder.indexOf('b2b') : categoryOrder.indexOf(b.id);
      if (idxA === -1 && idxB === -1) return 0;
      if (idxA === -1) return 1;
      if (idxB === -1) return -1;
      return idxA - idxB;
    });

  // Category/subcategory names are admin-entered — a manually-curated
  // static translation exists for a fixed set of known ids (see
  // translations.ts), but anything the admin adds or renames later has no
  // such entry. For those, fall back to the backend's on-demand translation
  // (useDynamicTexts) instead of silently staying in English.
  const untranslatedCategoryTitles = sortedCategories
    .filter((c) => tName(c.id, c.title) === null)
    .map((c) => c.title);
  const untranslatedSubcatNames = subcategories
    .filter((s: any) => tName(s.id, s.name) === null)
    .map((s: any) => s.name);
  const dynamicSourceTexts = [...untranslatedCategoryTitles, ...untranslatedSubcatNames];
  const dynamicTranslated = useDynamicTexts(dynamicSourceTexts);
  const dynamicMap: Record<string, string> = {};
  dynamicSourceTexts.forEach((text, i) => { dynamicMap[text] = dynamicTranslated[i]; });

  const resolveCategoryTitle = (cat: any) => {
    return tName(cat.id, cat.title) || dynamicMap[cat.title] || cat.title;
  };
  const resolveSubcatName = (subcat: any) => {
    return tName(subcat.id, subcat.name) || dynamicMap[subcat.name] || subcat.name;
  };

  const filterOptions = [
    { id: 'all', title: 'All' },
    ...sortedCategories.map(c => ({ id: c.id, title: resolveCategoryTitle(c) }))
  ];

  // Chip bar auto-scroll is only animated when triggered by an explicit tap
  // — a scroll-spy update (see handleCategoriesScroll below) fires on every
  // scroll frame, and queuing an animated scrollTo on each one made the chip
  // bar visibly hop through every intermediate chip instead of tracking the
  // scroll smoothly, especially on a fast fling. This ref lets the same
  // effect know which kind of update just happened without splitting it in
  // two and duplicating the offset math.
  const animateChipScrollRef = useRef(true);

  useEffect(() => {
    const animated = animateChipScrollRef.current;
    if (visibleFilter === 'all') {
      filterScrollViewRef.current?.scrollTo({ x: 0, animated });
      return;
    }
    const index = filterOptions.findIndex(f => f.id === visibleFilter);
    if (index !== -1) {
      let offset = 0;
      for (let i = 0; i < index; i++) {
        const titleLength = filterOptions[i].title.length;
        // Estimate chip width: padding (40px) + estimated text width + margin-right (12px)
        const estimatedWidth = 40 + (titleLength * 7.5) + 12;
        offset += estimatedWidth;
      }
      filterScrollViewRef.current?.scrollTo({ x: Math.max(0, offset - 20), animated });
    }
  }, [visibleFilter, filterOptions]);

  const handleSelectFilter = (id: string) => {
    animateChipScrollRef.current = true;
    setActiveFilter(id);
    setVisibleFilter(id);
  };

  // Fires as the user scrolls through the stacked "All" view — highlights
  // whichever category section's header has scrolled up to (or past) the
  // top, same idea as a scrollspy nav. Only meaningful in 'all' mode since
  // tapping a specific chip filters the list down to one section anyway.
  const handleCategoriesScroll = (e: any) => {
    if (activeFilter !== 'all') return;
    const scrollY = e.nativeEvent.contentOffset.y;
    const offsets = sectionOffsetsRef.current;
    let current = 'all';
    let bestOffset = -Infinity;
    for (const cat of sortedCategories) {
      const offset = offsets[cat.id];
      if (offset === undefined) continue;
      if (offset <= scrollY + 60 && offset > bestOffset) {
        bestOffset = offset;
        current = cat.id;
      }
    }
    animateChipScrollRef.current = false;
    setVisibleFilter(prev => (prev === current ? prev : current));
  };

  // Previously gated behind `.length === 0`, so once loaded these never
  // refreshed again — an admin edit (price, image, add/remove a service)
  // never showed up here until the app was force-closed and reopened.
  // Refetch on every focus instead.
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadCategories();
      loadAllSubcategories();
    });
    return unsubscribe;
  }, [navigation]);

  const handleSubcategoryBook = (subcat: Subcategory) => {
    if (subcat.categoryId === 'rentals') {
      navigation.navigate('RentalsHome', { activeCategory: subcat.id });
      return;
    }

    if (isB2BItem(subcat, categories.find(c => c.id === subcat.categoryId))) {
      navigation.navigate('B2BCategory', { name: subcat.name });
      return;
    }

    const isApartmentWorker = subcat.categoryId === 'apartment-community' && 
      !['apt-electrician', 'apt-plumbing', 'apt-ac'].includes(subcat.id);

    if (
      subcat.categoryId === 'house-workers' || 
      subcat.categoryId === 'daily-workers' ||
      isApartmentWorker ||
      isCustomCategory(subcat.categoryId)
    ) {
      navigation.navigate('HouseWorkerDetails', { subcategoryId: subcat.id });
      return;
    }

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
  };

  const handleCategoryNavigation = (category: any) => {
    if (category.id === 'rentals') {
      navigation.navigate('RentalsHome');
    } else if (category.id === 'delivery-logistics') {
      setSelectedCategory(category);
      navigation.navigate('DeliveryFlow');
    } else if (isB2BCategory(category)) {
      navigation.navigate('B2BMain');
    } else {
      setSelectedCategory(category);
      navigation.navigate('Subcategory', { categoryId: category.id });
    }
  };


  return (
    <SafeAreaView className="flex-1 bg-white" edges={['left', 'right']}>
      <StatusBar style="dark" />

      {/* HEADER SECTION - Solid Green Theme */}
      <View style={{ backgroundColor: headerBgColor, paddingTop: insets.top + 8 }} className="px-5 pb-4 z-10">
        <View className="flex-row items-center justify-between mb-4">
          <BackButton
            onPress={() => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate('HomeTab');
              }
            }}
            style={{ marginRight: 12 }}
          />
          <View className="flex-1 bg-white flex-row items-center px-3.5 py-1.5 rounded-[20px] border border-[#083281]/25 shadow-md shadow-slate-900/8">
            <LucideIcon name="Search" size={15} color="#94a3b8" className="mr-2" />
            <TextInput
              placeholder="Search for services..."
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
            <VoiceSearchButton onResult={setSearchQuery} size={14} color={micIconColor} />
          </View>
        </View>

        {/* Filter Chips */}
        <ScrollView
          ref={filterScrollViewRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          className="overflow-visible"
        >
          {filterOptions.map((chip) => (
            <TouchableOpacity
              key={chip.id}
              onPress={() => handleSelectFilter(chip.id)}
              className={`mr-3 px-5 py-2 rounded-full border ${visibleFilter === chip.id ? 'bg-white border-white' : 'bg-transparent border-slate-400/50'}`}
            >
              <Text className="text-[11px] font-bold" style={visibleFilter === chip.id ? { color: activeTextColor } : { color: inactiveTextColor }}>
                {chip.title}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
      <ScrollView
        className="flex-1 -mt-4 pt-8"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
        onScroll={handleCategoriesScroll}
        scrollEventThrottle={16}
      >
        {searchQuery.trim().length > 0 && !subcategories.some(s =>
          resolveSubcatName(s).toLowerCase().includes(searchQuery.trim().toLowerCase())
        ) && (
          <View className="items-center py-16 px-6">
            <LucideIcon name="SearchX" size={36} color="#cbd5e1" />
            <Text className="text-slate-400 font-bold text-sm mt-3 text-center">No services found for "{searchQuery}"</Text>
          </View>
        )}

        {sortedCategories.filter(cat => activeFilter === 'all' || cat.id === activeFilter).map((cat) => {
          const normalizedQuery = searchQuery.trim().toLowerCase();
          // B2B's cards are its own categories (the same list as the B2B
          // Categories page), not the few catalog rows filed under "b2b":
          // those were a fixed handful, so categories added since never
          // showed here.
          const sectionItems: any[] = isB2BCategory(cat) && b2bCategoryCards.length > 0
            ? b2bCategoryCards.map((card) => ({ ...card, categoryId: cat.id }))
            : subcategories.filter(s => s.categoryId === cat.id);
          const catSubcats = sectionItems
            .filter(s => !normalizedQuery || resolveSubcatName(s).toLowerCase().includes(normalizedQuery))
            // Packages by tier (Standard, Silver, Gold, Platinum), the rest by name.
            .sort((a, b) => packageTierRank(a.name) - packageTierRank(b.name) || resolveSubcatName(a).localeCompare(resolveSubcatName(b)));

          if (catSubcats.length === 0) return null;

          return (
            <View
              key={cat.id}
              className="mb-8"
              onLayout={(e) => { sectionOffsetsRef.current[cat.id] = e.nativeEvent.layout.y; }}
            >
              <View className="flex-row justify-between items-center mb-5 px-5">
                {/* The category's title exactly as Home shows it (admin's wording).
                    It used to be force-capitalised here, so "House services" on
                    Home read "House Services" on this page. */}
                <Text className="text-slate-900 text-lg font-bold flex-1 pr-4">
                  {resolveCategoryTitle(cat)}
                </Text>
                <TouchableOpacity onPress={() => handleCategoryNavigation(cat)}>
                  <Text style={{ color: exploreTextColor }} className="text-[11px] font-bold">
                    Explore
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' }}>
                {catSubcats.map((subcat, index) => {
                  const nameResolved = resolveSubcatName(subcat);

                  // Same base/discount/strikeout convention as ServicesScreen's
                  // renderSubcatCard and BookingScreen's actual charge calc —
                  // subcat.price is the base price, discount applied on top.
                  const cardBasePrice = subcat.price || 299;
                  const cardDiscountAmount = subcat.discount
                    ? (subcat.discountType === 'flat' ? subcat.discount : (cardBasePrice * subcat.discount) / 100)
                    : 0;
                  const cardCurrentPrice = Math.max(0, cardBasePrice - cardDiscountAmount);
                  const isHouseHelper = subcat.categoryId === 'house-workers' || cat.id === 'house-workers';
                  const isB2B = isB2BCategory(cat) || isB2BItem(subcat, cat);
                  // Rental types (PG, flat, villa...) are not something with a
                  // price or a duration: the figure shown was the catalog's
                  // default, not a rent. Like B2B, the card is just the name.
                  const hidePricing = isB2B || cat.id === 'rentals';

                  return (
                    <TouchableOpacity
                      key={subcat.id}
                      activeOpacity={0.7}
                      className="items-center justify-start p-0 mb-6"
                      style={{ width: `${catCellWidthPercent}%` }}
                      onPress={() => handleSubcategoryBook(subcat)}
                    >
                      <View
                        className="mb-2 bg-white items-center justify-start"
                        style={{
                          width: catCardWidth,
                          height: hidePricing ? Math.round(catCardWidth * (148 / 104)) : catCardHeight,
                          borderRadius: 18,
                          overflow: 'hidden',
                          borderWidth: 1,
                          // Same border as the search bar above.
                          borderColor: 'rgba(8, 50, 129, 0.25)',
                        }}
                      >
                        <View style={{ width: '100%', height: catCardImageHeight, overflow: 'hidden', padding: 0, position: 'relative' }}>
                          <Image source={getServiceImage(subcat)} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                          {isHouseHelper && (
                            <View
                              style={{
                                position: 'absolute',
                                top: 4,
                                left: 4,
                                backgroundColor: '#FEF3C7',
                                borderColor: '#F59E0B',
                                borderWidth: 0.8,
                                borderRadius: 8,
                                paddingHorizontal: 4,
                                paddingVertical: 1.5,
                                flexDirection: 'row',
                                alignItems: 'center',
                                zIndex: 10,
                                elevation: 2,
                              }}
                            >
                              <LucideIcon name="Zap" size={8} color="#D97706" fill="#F59E0B" style={{ marginRight: 2 }} />
                              <Text style={{ fontSize: 7.5, color: '#B45309', fontWeight: '900' }}>
                                {t('Instant') || 'Instant'}
                              </Text>
                            </View>
                          )}
                        </View>
                        {/* Text block laid out like the Trending Services cards
                            (name, rating with time, price with arrow), scaled
                            down to fit this narrower card. */}
                        <View className={`flex-1 ${hidePricing ? 'justify-center' : 'justify-start'} px-2 pt-1.5 pb-1.5 w-full`}>
                          <View>
                            <Text
                              style={{ fontSize: 11, lineHeight: 13.5 }}
                              className={`text-slate-800 font-extrabold ${hidePricing ? 'text-center' : ''}`}
                              numberOfLines={2}
                              ellipsizeMode="tail"
                            >
                              {nameResolved}
                            </Text>

                            {/* Duration only. A "4.8" star used to sit here: a
                                figure written into the app, the same on
                                every card. */}
                            {/* Admin's rating for this service, when one is set. */}
                            {!hidePricing && hasCardRating(subcat.displayRating) && (
                              <View style={{ marginTop: 3 }}>
                                <CardRating rating={subcat.displayRating} reviews={subcat.displayReviews} size={9} compact />
                              </View>
                            )}
                            {!hidePricing && (
                              <View className="flex-row items-center mt-1">
                                <LucideIcon name="Clock" size={9} color="#94a3b8" className="mr-0.5" />
                                <Text style={{ fontSize: 8.5 }} className="text-slate-400 font-semibold ml-0.5" numberOfLines={1}>
                                  {subcat.estimatedTime || '1 hr'}
                                </Text>
                              </View>
                            )}
                          </View>

                          {!hidePricing && (
                            <View className="flex-row items-center justify-between mt-1 pt-1 border-t border-slate-50">
                              <Text style={{ fontSize: 11.5 }} className="text-[#10B981] font-bold" numberOfLines={1}>
                                ₹{cardCurrentPrice.toFixed(2)}
                              </Text>
                              <View className="bg-[#10B981] p-1.5 rounded-md">
                                <LucideIcon name="ArrowRight" size={9} color="#ffffff" />
                              </View>
                            </View>
                          )}
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          );
        })}

      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default CategoriesScreen;
