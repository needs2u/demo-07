import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, FlatList, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import SearchBar from './components/SearchBar';
import { VoiceSearchButton } from '../../components/VoiceSearchButton';
import FilterChip from './components/FilterChip';
import HomeDetailsFields, { LandmarkField } from './components/HomeDetailsFields';
import PropertyListCard from './components/PropertyListCard';
import PrimaryButton from './components/PrimaryButton';
import { filterOptions, amenitiesList } from './data/mockData';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../../constants/translations';

export default function SearchScreen({ navigation, route }) {
  const { openFilters, query: initialQuery } = route.params || {};

  const { subcategories, properties, favoritePropertyIds, toggleFavorite } = useStore(
    useShallow((state) => ({
      subcategories: state.subcategories,
      properties: state.properties,
      favoritePropertyIds: state.favoritePropertyIds,
      toggleFavorite: state.toggleFavorite,
    }))
  );
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const dbCategories = subcategories.filter(s => s.categoryId === 'rentals').map(s => s.name);
  const propertyTypes = dbCategories.length > 0 ? [...dbCategories, 'Others'] : filterOptions.propertyTypes;

  const [searchQuery, setSearchQuery] = useState(initialQuery || '');

  useEffect(() => {
    if (route.params?.query) setSearchQuery(route.params.query);
  }, [route.params?.query]);
  const [selectedPurpose, setSelectedPurpose] = useState('All'); // 'All' | 'Rent' | 'Sale'
  const [budgetMin, setBudgetMin] = useState(5000);
  const [budgetMax, setBudgetMax] = useState(50000);
  const [selectedType, setSelectedType] = useState(null);
  
  // Standard Filters
  const [selectedBedroom, setSelectedBedroom] = useState(null);
  const [selectedTenant, setSelectedTenant] = useState(null);
  const [selectedFurnishing, setSelectedFurnishing] = useState('Any');
  const [selectedAvailability, setSelectedAvailability] = useState(null);
  const [selectedParking, setSelectedParking] = useState(null);

  // Home (House / Apartment / Villa) filters. Yes/No start as null = "any".
  const [homeFilters, setHomeFilters] = useState({ landmark: '', hasKitchen: null, hasDiningArea: null, hasBalcony: null, familyMembers: '' });
  const setHomeFilter = (key, value) => setHomeFilters((prev) => ({ ...prev, [key]: value }));
  const clearHomeFilters = () => setHomeFilters({ landmark: '', hasKitchen: null, hasDiningArea: null, hasBalcony: null, familyMembers: '' });

  // PG/Hostel Specific Filters (multiple options enabled)
  const [selectedSharing, setSelectedSharing] = useState([]);
  const [selectedBathroom, setSelectedBathroom] = useState(null);
  const [selectedHostelType, setSelectedHostelType] = useState(null);
  
  // Area / Locality Filters
  const [selectedArea, setSelectedArea] = useState(null);
  const [areaQuery, setAreaQuery] = useState('');

  // Commercial Area (sqft) Filters
  const [areaMin, setAreaMin] = useState('');
  const [areaMax, setAreaMax] = useState('');
  
  // Quick Preference & Sorting Filters
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [noBrokerageOnly, setNoBrokerageOnly] = useState(false);
  const [sortBy, setSortBy] = useState('default');

  // Coworking Seats Filters
  const [seatsMin, setSeatsMin] = useState('');
  
  // General Amenities Filter (multi-select)
  const [selectedAmenities, setSelectedAmenities] = useState([]);
  
  const [trackWidth, setTrackWidth] = useState(280);
  
  // Track whether filter panel is open or showing search results
  const [showFilters, setShowFilters] = useState(true);

  // Dynamically extract unique localities/areas from properties
  const availableAreas = React.useMemo(() => {
    const set = new Set();
    properties.forEach(p => {
      if (p.location && typeof p.location === 'string') {
        const parts = p.location.split(',').map(s => s.trim()).filter(Boolean);
        parts.forEach(part => {
          if (part.length > 2 && !/^\d+$/.test(part)) {
            set.add(part);
          }
        });
        set.add(p.location.trim());
      }
    });
    return Array.from(set).slice(0, 15);
  }, [properties]);

  const isPGHostel = selectedType === 'PG/Hostel';
  const isWarehouse = selectedType === 'Warehouse';
  const isCommercial = selectedType === 'Commercial Space' || selectedType === 'Coworking' || selectedType === 'Warehouse';

  // Sync parameter openFilters
  useEffect(() => {
    if (openFilters !== undefined) {
      setShowFilters(openFilters === 'true');
    } else {
      setShowFilters(true);
    }
  }, [openFilters]);

  // Home filters do not apply to PG/Hostel or commercial searches.
  useEffect(() => {
    if (isPGHostel || isCommercial) clearHomeFilters();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedType]);

  // Reset states when property type changes
  useEffect(() => {
    if (isPGHostel) {
      setSelectedBedroom(null);
      setSelectedTenant(null);
      setSelectedFurnishing('Any');
      setSelectedHostelType(null);
      setAreaMin('');
      setAreaMax('');
      setSeatsMin('');
    } else if (isCommercial) {
      setSelectedBedroom(null);
      setSelectedTenant(null);
      setSelectedSharing([]);
      setSelectedBathroom(null);
      setSelectedHostelType(null);
      if (selectedType !== 'Coworking') {
        setSeatsMin('');
      }
      // Clean selected amenities not applicable
      const filtered = isWarehouse 
        ? ['Wi-Fi', 'Hot Water', 'Locker'] 
        : ['Water Supply', 'Gym', 'Meals', 'Hot Water', 'Locker'];
      setSelectedAmenities(prev => prev.filter(name => !filtered.includes(name)));
    } else {
      setSelectedSharing([]);
      setSelectedBathroom(null);
      setSelectedHostelType(null);
      setAreaMin('');
      setAreaMax('');
      setSeatsMin('');
    }
  }, [selectedType]);

  const isBuyMode = selectedPurpose === 'Sale';
  const isRentMode = selectedPurpose === 'Rent';

  const sliderMin = isBuyMode ? 500000 : 5000;
  const sliderMax = isBuyMode ? 50000000 : isRentMode ? 100000 : 50000000;
  const sliderStep = isBuyMode ? 500000 : isRentMode ? 5000 : 50000;

  const handleSelectPurpose = (purpose) => {
    setSelectedPurpose(purpose);
    if (purpose === 'Rent') {
      setBudgetMin(5000);
      setBudgetMax(50000);
    } else if (purpose === 'Sale') {
      setBudgetMin(500000);
      setBudgetMax(10000000);
    } else {
      setBudgetMin(5000);
      setBudgetMax(50000000);
    }
  };

  const handleSliderTouch = (evt) => {
    const x = evt.nativeEvent.locationX;
    const percentage = Math.max(0, Math.min(1, x / trackWidth));
    const val = Math.round((percentage * (sliderMax - sliderMin) + sliderMin) / sliderStep) * sliderStep;
    setBudgetMax(val);
  };

  const formatBudgetLabel = (num) => {
    if (!num) return '₹0';
    if (num >= 10000000) {
      const cr = num / 10000000;
      return `₹${cr % 1 === 0 ? cr : cr.toFixed(1)} Cr`;
    }
    if (num >= 100000) {
      const lakh = num / 100000;
      return `₹${lakh % 1 === 0 ? lakh : lakh.toFixed(1)} L`;
    }
    if (num >= 1000) {
      return `₹${(num / 1000).toFixed(0)}k`;
    }
    return `₹${num.toLocaleString('en-IN')}`;
  };

  const quickBudgetOptions = isBuyMode
    ? [
        { val: 1000000, label: '₹10L' },
        { val: 2500000, label: '₹25L' },
        { val: 5000000, label: '₹50L' },
        { val: 7500000, label: '₹75L' },
        { val: 10000000, label: '₹1 Cr' },
        { val: 25000000, label: '₹2.5 Cr' },
        { val: 50000000, label: '₹5 Cr' },
      ]
    : isRentMode
    ? [
        { val: 10000, label: '₹10k' },
        { val: 20000, label: '₹20k' },
        { val: 30000, label: '₹30k' },
        { val: 50000, label: '₹50k' },
        { val: 75000, label: '₹75k' },
        { val: 100000, label: '₹1 Lakh' },
      ]
    : [
        { val: 25000, label: '₹25k' },
        { val: 50000, label: '₹50k' },
        { val: 100000, label: '₹1L' },
        { val: 2500000, label: '₹25L' },
        { val: 5000000, label: '₹50L' },
        { val: 10000000, label: '₹1 Cr' },
        { val: 50000000, label: '₹5 Cr' },
      ];

  const clearAll = () => {
    setSearchQuery('');
    setBudgetMin(5000);
    setBudgetMax(50000);
    setSelectedType(null);
    setSelectedBedroom(null);
    setSelectedTenant(null);
    setSelectedParking(null);
    clearHomeFilters();
    setSelectedSharing([]);
    setSelectedBathroom(null);
    setSelectedHostelType(null);
    setSelectedAmenities([]);
    setSelectedFurnishing('Any');
    setSelectedAvailability(null);
    setAreaMin('');
    setAreaMax('');
    setSeatsMin('');
    setSelectedArea(null);
    setAreaQuery('');
    setVerifiedOnly(false);
    setNoBrokerageOnly(false);
    setSortBy('default');
    setSelectedPurpose('All');
  };


  const toggleSharing = (opt) => {
    setSelectedSharing(prev =>
      prev.includes(opt) ? prev.filter(s => s !== opt) : [...prev, opt]
    );
  };

  const handleBack = () => {
    if (showFilters) {
      if (openFilters === 'true') {
        navigation.goBack();
      } else {
        setShowFilters(false);
      }
    } else {
      navigation.goBack();
    }
  };

  // Filter properties logic.
  const filteredProperties = properties.filter((property) => {
    // Was two branches that both ended up excluding an unverified listing
    // unconditionally (the second one didn't actually check !verifiedOnly
    // meaningfully — it excluded on `!property.verified` alone either way),
    // so the "Verified Properties Only" toggle changed nothing: an
    // unverified listing (which, per the store's own fetch, can only be the
    // CURRENT user's own pending submission folded into their results —
    // see properties.ts's includeUnverified handling) never showed up in
    // search regardless of the checkbox. Now it correctly only gets
    // filtered out when the toggle is explicitly on.
    if (verifiedOnly && !property.verified) return false;

    // 0. Purpose (Rent vs Buy/Sale) Filter
    if (selectedPurpose && selectedPurpose !== 'All') {
      const propPurpose = (property.purpose || 'Rent').toLowerCase();
      if (selectedPurpose === 'Rent' && !propPurpose.includes('rent')) {
        return false;
      }
      if (selectedPurpose === 'Sale' && !propPurpose.includes('sale') && !propPurpose.includes('buy')) {
        return false;
      }
    }

    // 0.1 Area / Locality Filter
    if (selectedArea) {
      const loc = (property.location || property.address || '').toLowerCase();
      if (!loc.includes(selectedArea.toLowerCase())) return false;
    }
    if (areaQuery.trim()) {
      const loc = (property.location || property.address || '').toLowerCase();
      if (!loc.includes(areaQuery.trim().toLowerCase())) return false;
    }

    // 0.1 No Brokerage Filter
    if (noBrokerageOnly && !property.noBrokerage) {
      return false;
    }

    // 1. Search Query
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const titleMatch = (property.title || '').toLowerCase().includes(q);
      const locationMatch = (property.location || '').toLowerCase().includes(q);
      if (!titleMatch && !locationMatch) return false;
    }

    // 2. Budget
    if (property.price < budgetMin || property.price > budgetMax) {
      return false;
    }

    // 3. Property Type
    if (selectedType) {
      const propType = (property.type || '').toLowerCase();
      const selType = selectedType.toLowerCase();
      if (!propType.includes(selType) && !selType.includes(propType)) {
        return false;
      }
    }

    // If NOT PG/Hostel and NOT Commercial Space, match Bedrooms and Furnishing
    if (!isPGHostel && !isCommercial) {
      // 4. Bedroom
      if (selectedBedroom) {
        if (selectedBedroom === '1 RK' || selectedBedroom === '1 BHK') {
          if (property.bedrooms !== 1) return false;
        } else if (selectedBedroom === '2 BHK') {
          if (property.bedrooms !== 2) return false;
        } else if (selectedBedroom === '3 BHK') {
          if (property.bedrooms !== 3) return false;
        } else if (selectedBedroom === '4+ BHK') {
          if (property.bedrooms < 4) return false;
        }
      }

      // 5. Furnishing
      if (selectedFurnishing && selectedFurnishing !== 'Any') {
        const propFurn = (property.furnishing || '').toLowerCase();
        const selFurn = selectedFurnishing.toLowerCase();
        if (selFurn === 'furnished') {
          if (propFurn.startsWith('un') || propFurn.includes('semi')) return false;
          if (!propFurn.includes('fully') && !propFurn.includes('furnished')) return false;
        } else if (selFurn === 'semi furnished') {
          if (!propFurn.includes('semi')) return false;
        } else if (selFurn === 'unfurnished') {
          if (!propFurn.includes('unfurnished')) return false;
        }
      }

      // Tenants Type — property.tenantPreference is a real field now (see
      // RentalsPostScreen/RentalsEditPropertyScreen), so this only matches
      // listings that actually specify the selected preference. A listing
      // that predates this field (tenantPreference === null) won't match
      // any specific selection, which is the honest outcome — the poster
      // never said, so it's not this filter's place to assume "Family".
      if (selectedTenant) {
        if (property.tenantPreference !== selectedTenant) return false;
      }

      // Home details. Each one only narrows the results once it is set, and
      // then only listings that actually state a matching answer pass — a
      // listing that never said whether it has a balcony is not assumed to.
      const landmarkQuery = homeFilters.landmark.trim().toLowerCase();
      if (landmarkQuery && !(property.landmark || '').toLowerCase().includes(landmarkQuery)) return false;
      if (homeFilters.hasKitchen !== null && property.hasKitchen !== homeFilters.hasKitchen) return false;
      if (homeFilters.hasDiningArea !== null && property.hasDiningArea !== homeFilters.hasDiningArea) return false;
      if (homeFilters.hasBalcony !== null && property.hasBalcony !== homeFilters.hasBalcony) return false;
      // The home must be suitable for at least this many people.
      const familySize = parseInt(homeFilters.familyMembers, 10);
      if (familySize > 0 && !(property.familyMembers >= familySize)) return false;
    } else if (isPGHostel) {
      // Was comparing against property.bedrooms (a numeric count, always 1
      // for every PG/Hostel listing) instead of property.sharing (the real
      // field for this, an array of the sharing sizes a listing offers) —
      // selecting any option other than "1 Sharing" always returned zero
      // results, for every listing, regardless of what it actually offered.
      if (selectedSharing.length > 0) {
        const propertySharing = property.sharing || [];
        const hasMatchingSharing = selectedSharing.some((opt) => propertySharing.includes(opt));
        if (!hasMatchingSharing) return false;
      }
      if (selectedBathroom) {
        // Was comparing against property.bathrooms (an Int, always null for
        // PG/Hostel) to a 'Common'/'Attached' string — never equal, so
        // selecting either chip always excluded every listing.
        if (property.bathroomType !== selectedBathroom) {
          return false;
        }
      }
      if (selectedHostelType) {
        if (property.hostelType !== selectedHostelType) {
          return false;
        }
      }
    }

    // 8. Area (sqft) Filter for Commercial/Warehouse/Coworking
    if (isCommercial) {
      const propertyArea = parseInt((property.area || '').replace(/[^0-9]/g, '')) || 0;
      if (areaMin) {
        const minVal = parseInt(areaMin);
        if (minVal && propertyArea < minVal) {
          return false;
        }
      }
      if (areaMax) {
        const maxVal = parseInt(areaMax);
        if (maxVal && propertyArea > maxVal) {
          return false;
        }
      }
    }

    // 9. Seats Filter for Coworking
    if (selectedType === 'Coworking') {
      const propertySeats = parseInt(property.seats) || 0;
      if (seatsMin) {
        const minVal = parseInt(seatsMin);
        if (minVal && propertySeats < minVal) {
          return false;
        }
      }
    }

    // 6. Parking Availability — backed by the specific '2 Wheeler Parking'
    // / '4 Wheeler Parking' amenity tags (see mockData.js), not the
    // generic 'Parking' tag, since that can't tell the two apart.
    if (selectedParking) {
      const requiredTag = selectedParking === '2 Wheeler' ? '2 Wheeler Parking' : '4 Wheeler Parking';
      if (!property.amenities || !property.amenities.includes(requiredTag)) {
        return false;
      }
    }

    // 7. Amenities Filter (Multi-select)
    if (selectedAmenities.length > 0) {
      const hasAllAmenities = selectedAmenities.every(amenity =>
        property.amenities && property.amenities.includes(amenity)
      );
      if (!hasAllAmenities) return false;
    }

    // 10. Availability — property.availability is a real field now (see
    // RentalsPostScreen/RentalsEditPropertyScreen). Same honest-match
    // reasoning as Tenants Type above: a listing that predates this field
    // won't match any specific selection.
    if (selectedAvailability) {
      if (property.availability !== selectedAvailability) return false;
    }

    return true;
  });

  const sortedProperties = [...filteredProperties].sort((a, b) => {
    if (sortBy === 'price_low') return (Number(a.price) || 0) - (Number(b.price) || 0);
    if (sortBy === 'price_high') return (Number(b.price) || 0) - (Number(a.price) || 0);
    if (sortBy === 'newest') return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    return 0;
  });


  const displayedAmenities = isWarehouse
    ? amenitiesList.filter(a => a.name !== 'Wi-Fi' && a.name !== 'Hot Water' && a.name !== 'Locker')
    : isCommercial
    ? amenitiesList.filter(a => a.name !== 'Water Supply' && a.name !== 'Gym' && a.name !== 'Meals' && a.name !== 'Hot Water' && a.name !== 'Locker')
    : amenitiesList;

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      {/* Header */}
      <View className="flex-row items-center justify-between px-5 py-3">
        <TouchableOpacity onPress={handleBack} className="w-10 h-10 rounded-full bg-gray-50 items-center justify-center">
          <Ionicons name={showFilters ? "close" : "arrow-back"} size={20} color="#111827" />
        </TouchableOpacity>
        <Text className="text-lg font-bold text-text-primary">
          {showFilters ? t('rentalssearch_filters') : t('rentalssearch_search_and_filter')}
        </Text>
        <TouchableOpacity onPress={clearAll}>
          <Text className="text-sm font-semibold text-danger">{t('rentalssearch_clear_all')}</Text>
        </TouchableOpacity>
      </View>

      {/* Search Input always visible at the top */}
      <View className="mt-1">
        <SearchBar
          value={searchQuery}
          onChangeText={(text) => {
            setSearchQuery(text);
            if (showFilters) setShowFilters(false);
          }}
          placeholder={t('rentalssearch_search_placeholder')}
          onFilterPress={() => setShowFilters(!showFilters)}
          onVoiceResult={(text) => {
            setSearchQuery(text);
            if (showFilters) setShowFilters(false);
          }}
        />
      </View>

      {showFilters ? (
        <View style={{ flex: 1 }}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
          <ScrollView
            style={{ flex: 1 }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 120 }}
          >
            {/* Property Purpose (Rent vs Buy) Filter */}
            <View className="px-5 mb-6">
              <Text className="text-base font-bold text-text-primary mb-3">
                {t('rentalssearch_purpose_label') || 'Property Purpose (Rent / Buy)'}
              </Text>
              <View className="flex-row bg-gray-50 rounded-xl p-1 border border-gray-200">
                {[
                  { key: 'All', label: t('rentalssearch_purpose_all') || 'All' },
                  { key: 'Rent', label: t('rentalssearch_purpose_rent') || 'Rent' },
                  { key: 'Sale', label: t('rentalssearch_purpose_buy') || 'Buy (Sale)' },
                ].map(({ key, label }) => (
                  <TouchableOpacity
                    key={key}
                    onPress={() => handleSelectPurpose(key)}
                    className={`flex-1 py-2.5 rounded-lg items-center ${selectedPurpose === key ? 'bg-primary' : ''}`}
                    activeOpacity={0.85}
                  >
                    <Text className={`font-bold text-sm ${selectedPurpose === key ? 'text-white' : 'text-text-secondary'}`}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Area / Locality Filter */}
            <View className="px-5 mb-6">
              <Text className="text-base font-bold text-text-primary mb-3">
                {t('rentalssearch_area_locality') || 'Area / Locality'}
              </Text>
              <View className="bg-gray-50 rounded-xl px-4 py-2.5 border border-gray-200 flex-row items-center mb-3">
                <Ionicons name="location-outline" size={18} color="#6B7280" style={{ marginRight: 8 }} />
                <TextInput
                  value={areaQuery}
                  onChangeText={setAreaQuery}
                  placeholder={t('rentalssearch_area_search_placeholder') || 'Search area or locality (e.g. Madhapur)...'}
                  placeholderTextColor="#9CA3AF"
                  className="flex-1 text-sm font-semibold text-text-primary p-0"
                />
                {areaQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setAreaQuery('')}>
                    <Ionicons name="close-circle" size={18} color="#9CA3AF" />
                  </TouchableOpacity>
                )}
                <VoiceSearchButton
                  onResult={setAreaQuery}
                />
              </View>

              {/* Quick Selectable Area Chips */}
              {availableAreas.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View className="flex-row gap-2">
                    {availableAreas.map((area) => (
                      <FilterChip
                        key={area}
                        label={area}
                        isActive={selectedArea === area}
                        onPress={() => setSelectedArea(selectedArea === area ? null : area)}
                      />
                    ))}
                  </View>
                </ScrollView>
              )}
            </View>

            {/* Additional Preferences: No Brokerage & Verified */}
            <View className="px-5 mb-6">
              <Text className="text-base font-bold text-text-primary mb-3">Additional Preferences</Text>
              <View className="flex-row flex-wrap gap-2">
                <FilterChip
                  label={t('rentalssearch_no_brokerage_only') || 'No Brokerage Only'}
                  isActive={noBrokerageOnly}
                  onPress={() => setNoBrokerageOnly(!noBrokerageOnly)}
                />
                <FilterChip
                  label={t('rentalssearch_verified_only') || 'Verified Properties Only'}
                  isActive={verifiedOnly}
                  onPress={() => setVerifiedOnly(!verifiedOnly)}
                />
              </View>
            </View>

            {/* Sort By Options */}
            <View className="px-5 mb-6">
              <Text className="text-base font-bold text-text-primary mb-3">{t('rentalssearch_sort_by') || 'Sort By'}</Text>
              <View className="flex-row flex-wrap gap-2">
                {[
                  { key: 'default', label: 'Default' },
                  { key: 'price_low', label: 'Price: Low to High' },
                  { key: 'price_high', label: 'Price: High to Low' },
                  { key: 'newest', label: 'Newest First' },
                ].map(({ key, label }) => (
                  <FilterChip
                    key={key}
                    label={label}
                    isActive={sortBy === key}
                    onPress={() => setSortBy(key)}
                  />
                ))}
              </View>
            </View>

            {/* Budget Range */}
            <View className="px-5 mb-6">
              <Text className="text-base font-bold text-text-primary mb-3">
                {isBuyMode ? 'Purchase Budget Range (Buy)' : isRentMode ? 'Monthly Budget Range (Rent)' : t('rentalssearch_budget_range')}
              </Text>

              <View className="bg-primary-light rounded-2xl p-4">
                <View className="flex-row justify-between mb-3">
                  <View className="bg-white px-4 py-2.5 rounded-xl flex-1 mr-3">
                    <Text className="text-xs text-text-secondary mb-0.5">{t('rentalssearch_min')}</Text>
                    <Text className="text-base font-bold text-primary">{formatBudgetLabel(budgetMin)}</Text>
                  </View>
                  <View className="bg-white px-4 py-2.5 rounded-xl flex-1">
                    <Text className="text-xs text-text-secondary mb-0.5">{t('rentalssearch_max')}</Text>
                    <Text className="text-base font-bold text-primary">{formatBudgetLabel(budgetMax)}</Text>
                  </View>
                </View>
                
                {/* Adjustable Slider */}
                <View
                  onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
                  onStartShouldSetResponder={() => true}
                  onMoveShouldSetResponder={() => true}
                  onResponderGrant={handleSliderTouch}
                  onResponderMove={handleSliderTouch}
                  style={{ height: 30, justifyContent: 'center' }}
                >
                  <View style={{ height: 6, backgroundColor: '#E5E7EB', borderRadius: 3, position: 'relative' }}>
                    <View
                      style={{
                        position: 'absolute',
                        left: 0,
                        width: `${Math.max(0, Math.min(100, ((budgetMax - sliderMin) / (sliderMax - sliderMin)) * 100))}%`,
                        height: 6,
                        backgroundColor: '#083281',
                        borderRadius: 3,
                      }}
                    />
                    <View
                      style={{
                        position: 'absolute',
                        left: `${Math.max(0, Math.min(100, ((budgetMax - sliderMin) / (sliderMax - sliderMin)) * 100))}%`,
                        marginLeft: -10,
                        top: -7,
                        width: 20,
                        height: 20,
                        borderRadius: 10,
                        backgroundColor: '#FFFFFF',
                        borderWidth: 3,
                        borderColor: '#083281',
                        shadowColor: '#083281',
                        shadowOffset: { width: 0, height: 2 },
                        shadowOpacity: 0.24,
                        shadowRadius: 4,
                        elevation: 4,
                      }}
                    />
                  </View>
                </View>

                <View className="flex-row justify-between mt-2">
                  <Text className="text-xs text-text-secondary">{formatBudgetLabel(sliderMin)}</Text>
                  <Text className="text-xs text-text-secondary">{formatBudgetLabel(sliderMax)}</Text>
                </View>

                {/* Quick budget buttons */}
                <View className="flex-row flex-wrap mt-3 gap-2">
                  {quickBudgetOptions.map(({ val, label }) => (
                    <TouchableOpacity
                      key={val}
                      onPress={() => setBudgetMax(val)}
                      className={`px-3 py-1.5 rounded-lg ${budgetMax === val ? 'bg-primary' : 'bg-white'}`}
                    >
                      <Text className={`text-xs font-semibold ${budgetMax === val ? 'text-white' : 'text-text-secondary'}`}>
                        {label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            {/* Property Type */}
            <View className="px-5 mb-6">
              <Text className="text-base font-bold text-text-primary mb-3">{t('rentalspost_property_type_label')}</Text>
              <View className="flex-row flex-wrap">
                {propertyTypes.map((type) => (
                  <FilterChip
                    key={type}
                    label={type}
                    isActive={selectedType === type}
                    onPress={() => setSelectedType(selectedType === type ? null : type)}
                  />
                ))}
              </View>
            </View>

            {/* Area Filter (Only for Commercial/Warehouse/Coworking) */}
            {isCommercial && (
              <View className="px-5 mb-6">
                <Text className="text-base font-bold text-text-primary mb-3">{t('rentalsedit_area_label')}</Text>
                <View className="flex-row items-center gap-3">
                  <View className="flex-1 bg-gray-50 rounded-xl px-4 py-2 border border-gray-100">
                    <Text className="text-[10px] text-text-secondary mb-0.5">{t('rentalssearch_min_sqft')}</Text>
                    <TextInput
                      value={areaMin}
                      onChangeText={setAreaMin}
                      placeholder={t('rentalssearch_area_min_placeholder')}
                      placeholderTextColor="#9CA3AF"
                      keyboardType="numeric"
                      className="text-base font-bold text-primary p-0"
                    />
                  </View>
                  <Text className="text-text-secondary font-bold">-</Text>
                  <View className="flex-1 bg-gray-50 rounded-xl px-4 py-2 border border-gray-100">
                    <Text className="text-[10px] text-text-secondary mb-0.5">{t('rentalssearch_max_sqft')}</Text>
                    <TextInput
                      value={areaMax}
                      onChangeText={setAreaMax}
                      placeholder={t('rentalssearch_area_max_placeholder')}
                      placeholderTextColor="#9CA3AF"
                      keyboardType="numeric"
                      className="text-base font-bold text-primary p-0"
                    />
                  </View>
                </View>
              </View>
            )}

            {/* Seats Filter (Only for Coworking) */}
            {selectedType === 'Coworking' && (
              <View className="px-5 mb-6">
                <Text className="text-base font-bold text-text-primary mb-3">{t('rentalssearch_min_seats')}</Text>
                <View className="bg-gray-50 rounded-xl px-4 py-2 border border-gray-100">
                  <TextInput
                    value={seatsMin}
                    onChangeText={setSeatsMin}
                    placeholder={t('rentalssearch_seats_placeholder')}
                    placeholderTextColor="#9CA3AF"
                    keyboardType="numeric"
                    className="text-base font-bold text-primary p-0"
                  />
                </View>
              </View>
            )}

            {/* Sharing (Only for PG/Hostel) */}
            {isPGHostel && (
              <View className="px-5 mb-6">
                <Text className="text-base font-bold text-text-primary mb-3">{t('rentalspost_sharing_label')}</Text>
                <View className="flex-row flex-wrap">
                  {filterOptions.sharingOptions && filterOptions.sharingOptions.map((opt) => (
                    <FilterChip
                      key={opt}
                      label={`${opt} Sharing`}
                      isActive={selectedSharing.includes(opt)}
                      onPress={() => toggleSharing(opt)}
                    />
                  ))}
                </View>
              </View>
            )}

            {/* Bathrooms (Only for PG/Hostel) */}
            {isPGHostel && (
              <View className="px-5 mb-6">
                <Text className="text-base font-bold text-text-primary mb-3">{t('rentalspost_bathrooms_label')}</Text>
                <View className="flex-row flex-wrap">
                  {filterOptions.bathroomOptions && filterOptions.bathroomOptions.map((opt) => (
                    <FilterChip
                      key={opt}
                      label={`${opt} Bathroom`}
                      isActive={selectedBathroom === opt}
                      onPress={() => setSelectedBathroom(selectedBathroom === opt ? null : opt)}
                    />
                  ))}
                </View>
              </View>
            )}

            {/* Hostel Type (Only for PG/Hostel) */}
            {isPGHostel && (
              <View className="px-5 mb-6">
                <Text className="text-base font-bold text-text-primary mb-3">{t('rentalspost_hostel_type_label')}</Text>
                <View className="flex-row flex-wrap">
                  {['Mens', 'Womens', 'Co-living'].map((opt) => (
                    <FilterChip
                      key={opt}
                      label={opt}
                      isActive={selectedHostelType === opt}
                      onPress={() => setSelectedHostelType(selectedHostelType === opt ? null : opt)}
                    />
                  ))}
                </View>
              </View>
            )}

            {/* Bedroom - Hidden if PG/Hostel or Commercial Space */}
            {!isPGHostel && !isCommercial && (
              <View className="px-5 mb-6">
                <Text className="text-base font-bold text-text-primary mb-3">{t('rentalssearch_bedroom')}</Text>
                <View className="flex-row flex-wrap">
                   {filterOptions.bedroomOptions.map((opt) => (
                    <FilterChip
                      key={opt}
                      label={opt}
                      isActive={selectedBedroom === opt}
                      onPress={() => setSelectedBedroom(selectedBedroom === opt ? null : opt)}
                    />
                  ))}
                </View>
              </View>
            )}

            {/* Tenants Type - Hidden if Buy/Sale mode, PG/Hostel, or Commercial Space */}
            {!isBuyMode && !isPGHostel && !isCommercial && (
              <View className="px-5 mb-6">
                <Text className="text-base font-bold text-text-primary mb-3">{t('rentalssearch_tenants_type')}</Text>
                <View className="flex-row flex-wrap">
                  {filterOptions.tenantOptions.map((opt) => (
                    <FilterChip
                      key={opt}
                      label={opt}
                      isActive={selectedTenant === opt}
                      onPress={() => setSelectedTenant(selectedTenant === opt ? null : opt)}
                    />
                  ))}
                </View>
              </View>
            )}

            {/* Home details — House / Apartment / Villa only, same gating
                as Tenants Type above. Asks the same questions as the Post
                form (see components/HomeDetailsFields.jsx). */}
            {!isPGHostel && !isCommercial && (
              <View className="px-5 mb-1">
                <LandmarkField
                  value={homeFilters.landmark}
                  onChange={(v) => setHomeFilter('landmark', v)}
                  placeholder="Search by landmark, e.g. Metro Station"
                />
                <HomeDetailsFields
                  values={homeFilters}
                  onChange={setHomeFilter}
                  title="Must Have"
                  familyLabel="Number of Family Members"
                  familyPlaceholder="How many people will live there?"
                />
              </View>
            )}

            {/* Parking Availability — matches the specific '2 Wheeler
                Parking' / '4 Wheeler Parking' amenity tags (see
                mockData.js), which a poster now actually sets via the
                Amenities section on the Post/Edit forms. */}
            <View className="px-5 mb-6">
              <Text className="text-base font-bold text-text-primary mb-3">{t('rentalssearch_parking_availability')}</Text>
              <View className="flex-row flex-wrap">
                {filterOptions.parkingOptions && filterOptions.parkingOptions.map((opt) => (
                  <FilterChip
                    key={opt}
                    label={opt}
                    isActive={selectedParking === opt}
                    onPress={() => setSelectedParking(selectedParking === opt ? null : opt)}
                  />
                ))}
              </View>
            </View>

            {/* Furnishing - Hidden if PG/Hostel or Warehouse */}
            {!isPGHostel && !isWarehouse && (
              <View className="px-5 mb-6">
                <Text className="text-base font-bold text-text-primary mb-3">{t('rentalspost_furnishing_label')}</Text>
                <View className="flex-row flex-wrap">
                  {filterOptions.furnishingOptions.map((opt) => (
                    <FilterChip
                      key={opt}
                      label={opt}
                      isActive={selectedFurnishing === opt}
                      onPress={() => setSelectedFurnishing(opt)}
                    />
                  ))}
                </View>
              </View>
            )}

            {/* Amenities Filter */}
            <View className="px-5 mb-6">
              <Text className="text-base font-bold text-text-primary mb-3">{t('rentalsamenities_title')}</Text>
              <View className="flex-row flex-wrap">
                {displayedAmenities && displayedAmenities.map((amenity) => {
                  const isSelected = selectedAmenities.includes(amenity.name);
                  return (
                    <FilterChip
                      key={amenity.id}
                      label={amenity.name}
                      isActive={isSelected}
                      onPress={() => {
                        setSelectedAmenities(prev =>
                          prev.includes(amenity.name)
                            ? prev.filter(a => a !== amenity.name)
                            : [...prev, amenity.name]
                        );
                      }}
                    />
                  );
                })}
              </View>
            </View>

            {/* Availability — matches property.availability, a real field
                now set via the Post/Edit forms. */}
            <View className="px-5 mb-6">
              <Text className="text-base font-bold text-text-primary mb-3">{t('rentalssearch_availability')}</Text>
              <View className="flex-row flex-wrap">
                {filterOptions.availabilityOptions.map((opt) => (
                  <FilterChip
                    key={opt}
                    label={opt}
                    isActive={selectedAvailability === opt}
                    onPress={() => setSelectedAvailability(selectedAvailability === opt ? null : opt)}
                  />
                ))}
              </View>
            </View>
          </ScrollView>
          </KeyboardAvoidingView>

          {/* Sticky Bottom Apply Button */}
          <View
            style={{ position: 'absolute', bottom: 0, left: 0, right: 0, paddingBottom: 20 + Math.max(insets.bottom, 20) }}
            className="bg-white px-5 pt-3 border-t border-gray-100"
          >
            <PrimaryButton
              title={t('rentalssearch_apply_filters').replace('{count}', sortedProperties.length)}
              onPress={() => setShowFilters(false)}
            />
          </View>
        </View>
      ) : (
        /* Search Results List */
        <FlatList
          data={sortedProperties}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <PropertyListCard
              property={item}
              isFavorited={favoritePropertyIds.includes(item.id)}
              onFavorite={() => toggleFavorite(item.id)}
              onPress={() => navigation.navigate('RentalsPropertyDetail', { id: item.id })}
            />
          )}
          ListEmptyComponent={
            <View className="items-center justify-center py-20 px-10">
              <View className="w-20 h-20 bg-primary/10 rounded-full items-center justify-center mb-4">
                <Ionicons name="search" size={40} color="#083281" />
              </View>
              <Text className="text-lg font-bold text-text-primary text-center mb-1">{t('rentalssearch_no_properties_found')}</Text>
              <Text className="text-sm text-text-secondary text-center mb-6">
                {t('rentalssearch_no_properties_body')}
              </Text>
              <TouchableOpacity
                onPress={clearAll}
                className="px-6 py-3 bg-primary rounded-xl"
              >
                <Text className="text-white font-semibold">{t('rentalssearch_clear_filters')}</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}
