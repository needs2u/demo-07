import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, FlatList, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import SearchBar from './components/SearchBar';
import FilterChip from './components/FilterChip';
import PropertyListCard from './components/PropertyListCard';
import PrimaryButton from './components/PrimaryButton';
import { filterOptions, amenitiesList } from './data/mockData';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../../constants/translations';

export default function SearchScreen({ navigation, route }) {
  const { openFilters } = route.params || {};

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

  const [searchQuery, setSearchQuery] = useState('');
  const [budgetMin, setBudgetMin] = useState(5000);
  const [budgetMax, setBudgetMax] = useState(50000);
  const [selectedType, setSelectedType] = useState(null);
  
  // Standard Filters
  const [selectedBedroom, setSelectedBedroom] = useState(null);
  const [selectedTenant, setSelectedTenant] = useState(null);
  const [selectedFurnishing, setSelectedFurnishing] = useState('Any');
  const [selectedAvailability, setSelectedAvailability] = useState(null);
  const [selectedParking, setSelectedParking] = useState(null);
  
  // PG/Hostel Specific Filters (multiple options enabled)
  const [selectedSharing, setSelectedSharing] = useState([]);
  const [selectedBathroom, setSelectedBathroom] = useState(null);
  const [selectedHostelType, setSelectedHostelType] = useState(null);
  
  // Area (sqft) Filters
  const [areaMin, setAreaMin] = useState('');
  const [areaMax, setAreaMax] = useState('');
  
  // Coworking Seats Filters
  const [seatsMin, setSeatsMin] = useState('');
  
  // General Amenities Filter (multi-select)
  const [selectedAmenities, setSelectedAmenities] = useState([]);
  
  const [trackWidth, setTrackWidth] = useState(280);
  
  // Track whether filter panel is open or showing search results
  const [showFilters, setShowFilters] = useState(true);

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

  const handleSliderTouch = (evt) => {
    const x = evt.nativeEvent.locationX;
    const percentage = Math.max(0, Math.min(1, x / trackWidth));
    const step = 5000;
    const min = 5000;
    const max = 100000;
    const val = Math.round((percentage * (max - min) + min) / step) * step;
    setBudgetMax(val);
  };

  const clearAll = () => {
    setSearchQuery('');
    setBudgetMin(5000);
    setBudgetMax(50000);
    setSelectedType(null);
    setSelectedBedroom(null);
    setSelectedTenant(null);
    setSelectedParking(null);
    setSelectedSharing([]);
    setSelectedBathroom(null);
    setSelectedHostelType(null);
    setSelectedAmenities([]);
    setSelectedFurnishing('Any');
    setSelectedAvailability(null);
    setAreaMin('');
    setAreaMax('');
    setSeatsMin('');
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

  // Filter properties logic. Pending/rejected listings never show in
  // general browsing/search — only in My Properties, where status is tracked.
  const filteredProperties = properties.filter((property) => {
    if (!property.verified) return false;

    // 1. Search Query
    // A malformed listing (e.g. one saved via the admin panel, which has no
    // required-field validation on title/location) previously crashed this
    // filter — and with it, the entire search screen for every user — the
    // moment it appeared in the list, since .toLowerCase() on undefined
    // throws. Default to an empty string instead of assuming these are set.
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
          // Both "unfurnished" and "semi furnished" contain the substring
          // "furnished" — a plain .includes('furnished') check here
          // previously matched both of those too whenever the "Furnished"
          // chip was selected. Excluding them explicitly first fixes it
          // without breaking the actual stored values ('Furnished',
          // 'Fully Furnished' should still match).
          if (propFurn.startsWith('un') || propFurn.includes('semi')) return false;
          if (!propFurn.includes('fully') && !propFurn.includes('furnished')) return false;
        } else if (selFurn === 'semi furnished') {
          if (!propFurn.includes('semi')) return false;
        } else if (selFurn === 'unfurnished') {
          if (!propFurn.includes('unfurnished')) return false;
        }
      }
    } else if (isPGHostel) {
      // If PG/Hostel is selected:
      // Filter sharing: matches if property capacity is in chosen selectedSharing list
      if (selectedSharing.length > 0) {
        const hasMatchingSharing = selectedSharing.some(sharingValStr => {
          const sharingVal = parseInt(sharingValStr);
          return property.bedrooms === sharingVal;
        });
        if (!hasMatchingSharing) return false;
      }
      // Filter bathrooms (Common/Attached)
      if (selectedBathroom) {
        if (property.bathrooms !== selectedBathroom) {
          return false;
        }
      }
      // Filter hostel type (Mens/Womens/Co-living)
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

    // 6. Parking Availability
    if (selectedParking) {
      if (!property.amenities || !property.amenities.includes('Parking')) {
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

    return true;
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
            {/* Budget Range */}
            <View className="px-5 mb-6">
              <Text className="text-base font-bold text-text-primary mb-3">{t('rentalssearch_budget_range')}</Text>
              <View className="bg-primary-light rounded-2xl p-4">
                <View className="flex-row justify-between mb-3">
                  <View className="bg-white px-4 py-2.5 rounded-xl flex-1 mr-3">
                    <Text className="text-xs text-text-secondary mb-0.5">{t('rentalssearch_min')}</Text>
                    <Text className="text-base font-bold text-primary">₹{budgetMin.toLocaleString()}</Text>
                  </View>
                  <View className="bg-white px-4 py-2.5 rounded-xl flex-1">
                    <Text className="text-xs text-text-secondary mb-0.5">{t('rentalssearch_max')}</Text>
                    <Text className="text-base font-bold text-primary">₹{budgetMax.toLocaleString()}</Text>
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
                        width: `${(budgetMax / 100000) * 100}%`,
                        height: 6,
                        backgroundColor: '#083281',
                        borderRadius: 3,
                      }}
                    />
                    <View
                      style={{
                        position: 'absolute',
                        left: `${(budgetMax / 100000) * 100}%`,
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
                  <Text className="text-xs text-text-secondary">₹5,000</Text>
                  <Text className="text-xs text-text-secondary">₹1,00,000</Text>
                </View>
                {/* Quick budget buttons */}
                <View className="flex-row flex-wrap mt-3 gap-2">
                  {[10000, 20000, 30000, 50000, 75000].map((val) => (
                    <TouchableOpacity
                      key={val}
                      onPress={() => setBudgetMax(val)}
                      className={`px-3 py-1.5 rounded-lg ${budgetMax === val ? 'bg-primary' : 'bg-white'}`}
                    >
                      <Text className={`text-xs font-semibold ${budgetMax === val ? 'text-white' : 'text-text-secondary'}`}>
                        ₹{(val / 1000)}K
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

            {/* Tenants Type - Hidden if PG/Hostel or Commercial Space */}
            {!isPGHostel && !isCommercial && (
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

            {/* Parking Availability */}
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

            {/* Availability */}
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
            style={{ position: 'absolute', bottom: 0, left: 0, right: 0, paddingBottom: 20 + insets.bottom }}
            className="bg-white px-5 pt-3 border-t border-gray-100"
          >
            <PrimaryButton
              title={t('rentalssearch_apply_filters').replace('{count}', filteredProperties.length)}
              onPress={() => setShowFilters(false)}
            />
          </View>
        </View>
      ) : (
        /* Search Results List */
        <FlatList
          data={filteredProperties}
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
