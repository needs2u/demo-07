import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, FlatList, TouchableOpacity, RefreshControl, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Header from './components/Header';
import SearchBar from './components/SearchBar';
import PromoBanner from './components/PromoBanner';
import CategoryCard from './components/CategoryCard';
import PropertyCard from './components/PropertyCard';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { resolveImageUrl } from '../../api/client';

import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from '../../constants/translations';
import { useBottomTabBarClearance } from '../../lib/tabBarShared';

export default function HomeScreen({ navigation, route }) {
  // This screen is a Tab.Screen, so the redesigned flush bottom bar sits
  // over its content — had a hardcoded paddingBottom: 100, which under-
  // clears on devices with a larger gesture-area inset and silently drifts
  // out of sync if the bar's own geometry ever changes again.
  const tabBarClearance = useBottomTabBarClearance();
  const { location, subcategories, properties, loadProperties, loadAllSubcategories, favoritePropertyIds, toggleFavorite } = useStore(
    useShallow((state) => ({
      location: state.location,
      subcategories: state.subcategories,
      properties: state.properties,
      loadProperties: state.loadProperties,
      loadAllSubcategories: state.loadAllSubcategories,
      favoritePropertyIds: state.favoritePropertyIds,
      toggleFavorite: state.toggleFavorite,
    }))
  );
  const { t } = useTranslation();
  const { width: screenWidth } = useWindowDimensions();
  const emptyCardWidth = Math.min(335, screenWidth - 40);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadProperties();
      if (loadAllSubcategories) await loadAllSubcategories();
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      loadProperties();
      if (loadAllSubcategories) {
        loadAllSubcategories();
      }
    }, [])
  );

  const iconMapping = {
    'Home': 'home',
    'Building2': 'business',
    'BedDouble': 'bed',
    'Briefcase': 'briefcase',
    'Boxes': 'cube',
    'Laptop': 'laptop',
    'PlusCircle': 'add-circle'
  };

  const categoryStyles = {
    'House': {
      icon: 'home',
      iconFamily: 'Ionicons',
      color: '#083281',
      bgLight: '#F3F0FF',
      image: { uri: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=400&q=80' }
    },
    'Apartment': {
      icon: 'business',
      iconFamily: 'Ionicons',
      color: '#083281',
      bgLight: '#EFF6FF',
      image: { uri: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=400&q=80' }
    },
    'PG/Hostel': {
      icon: 'bed',
      iconFamily: 'Ionicons',
      color: '#2CA01C',
      bgLight: '#ECFDF5',
      image: { uri: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=400&q=80' }
    },
    'PG / Hostel': {
      icon: 'bed',
      iconFamily: 'Ionicons',
      color: '#2CA01C',
      bgLight: '#ECFDF5',
      image: { uri: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=400&q=80' }
    },
    'Villa': {
      icon: 'home-variant',
      iconFamily: 'MaterialCommunityIcons',
      color: '#EA580C',
      bgLight: '#FFF7ED',
      image: { uri: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=400&q=80' }
    },
    'Commercial Space': {
      icon: 'storefront',
      iconFamily: 'Ionicons',
      color: '#DB2777',
      bgLight: '#FDF2F8',
      image: { uri: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=400&q=80' }
    },
    'Commercial': {
      icon: 'storefront',
      iconFamily: 'Ionicons',
      color: '#DB2777',
      bgLight: '#FDF2F8',
      image: { uri: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=400&q=80' }
    },
    'Warehouse': {
      icon: 'warehouse',
      iconFamily: 'MaterialCommunityIcons',
      color: '#083281',
      bgLight: '#EEF2FF',
      image: { uri: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=400&q=80' }
    },
    'Coworking': {
      icon: 'chair-rolling',
      iconFamily: 'MaterialCommunityIcons',
      color: '#8B5CF6',
      bgLight: '#F5F3FF',
      image: { uri: 'https://images.unsplash.com/photo-1527192491265-7e15c55b1ed2?auto=format&fit=crop&w=400&q=80' }
    },
    'Add Property': {
      icon: 'add',
      iconFamily: 'Ionicons',
      color: '#083281',
      bgLight: '#FFFFFF',
      dashed: true,
    }
  };

  const labelMapping = {
    'PG/Hostel': 'PG / Hostel',
    'Commercial Space': 'Commercial',
  };

  const dbCategories = subcategories
    .filter(s => s.categoryId === 'rentals')
    .map(s => {
      const rawImg = (s.images && s.images.length > 0) ? s.images[0] : s.imageKey;
      return {
        id: s.id,
        name: s.name,
        icon: iconMapping[s.icon] || s.icon || 'home',
        color: '#083281',
        image: rawImg && rawImg.startsWith('http') ? { uri: resolveImageUrl(rawImg) } : null
      };
    });
    
  let baseCategories = dbCategories;

  // Alphabetical order (by the label actually shown on the card), with
  // 'Add Property' pinned last since it's an action, not a category.
  baseCategories.sort((a, b) =>
    (labelMapping[a.name] || a.name).localeCompare(labelMapping[b.name] || b.name)
  );

  const categories = [
    ...baseCategories,
    { id: 'add-property', name: 'Add Property', icon: 'add-circle', color: '#2CA01C' }
  ];

  const [activeCategory, setActiveCategory] = useState(route?.params?.activeCategory || null);

  React.useEffect(() => {
    if (route?.params?.activeCategory !== undefined) {
      setActiveCategory(route?.params?.activeCategory);
    }
  }, [route?.params?.activeCategory]);

  const activeCategoryName = activeCategory
    ? categories.find(c => c.id === activeCategory)?.name
    : null;

  const matchesCategory = (propertyType, catName) => {
    if (!catName) return true;
    if (propertyType === catName) return true;
    if ((catName === 'Villa' || catName === 'Villas') && (propertyType === 'Villa' || propertyType === 'Villas')) return true;
    if ((catName === 'PG / Hostel' || catName === 'PG/Hostel') && (propertyType === 'PG/Hostel' || propertyType === 'PG / Hostel')) return true;
    if ((catName === 'Commercial' || catName === 'Commercial Space') && (propertyType === 'Commercial' || propertyType === 'Commercial Space')) return true;
    return false;
  };

  // Pending/rejected listings (including the viewer's own) never show in
  // general browsing — only in My Properties, where status is tracked.
  const verifiedProperties = properties.filter(p => p.verified);
  const distinctOwnerCount = new Set(verifiedProperties.map(p => p.ownerId).filter(Boolean)).size;

  const filteredFeatured = activeCategoryName
    ? verifiedProperties.filter(p => matchesCategory(p.type, activeCategoryName))
    : verifiedProperties;

  const filteredRecommended = activeCategoryName
    ? [...verifiedProperties].reverse().filter(p => matchesCategory(p.type, activeCategoryName))
    : [...verifiedProperties].reverse().slice(0, 6);

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: tabBarClearance }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#083281']}
            tintColor="#083281"
          />
        }
      >
        <Header
          location={location || t('rentalshome_select_location')}
          onLocationPress={() => navigation.navigate('Address')}
          onMyPropertiesPress={() => navigation.navigate('RentalsMyProperties')}
          onChatsPress={() => navigation.navigate('RentalsChats')}
          onSavedPress={() => navigation.navigate('RentalsSaved')}
          onBackPress={() => navigation.navigate('HomeTab')}
        />

        <SearchBar
          onPress={() => navigation.navigate('RentalsSearch', { openFilters: 'false' })}
          onFilterPress={() => navigation.navigate('RentalsSearch', { openFilters: 'true' })}
          onVoiceResult={(text) => navigation.navigate('RentalsSearch', { openFilters: 'false', query: text })}
          editable={false}
        />

        {/* Landlord Quick Access Hub */}
        <View className="px-5 mb-3">
          <TouchableOpacity
            onPress={() => navigation.navigate('RentalsMyProperties')}
            className="bg-[#083281] rounded-2xl p-3.5 flex-row items-center justify-between shadow-sm"
            activeOpacity={0.85}
          >
            <View className="flex-row items-center flex-1 mr-2">
              <View className="w-10 h-10 rounded-xl bg-white/15 items-center justify-center mr-3">
                <Ionicons name="key" size={20} color="#FFFFFF" />
              </View>
              <View className="flex-1">
                <Text className="text-white font-black text-sm">{t('rentalshome_landlord_hub_title')}</Text>
                <Text className="text-blue-100 text-xs font-medium">{t('rentalshome_landlord_hub_subtitle')}</Text>
              </View>
            </View>
            <View className="bg-white/20 px-3 py-1.5 rounded-full flex-row items-center">
              <Text className="text-white text-xs font-bold mr-1">{t('rentalshome_my_properties')}</Text>
              <Ionicons name="chevron-forward" size={12} color="#FFFFFF" />
            </View>
          </TouchableOpacity>
        </View>

        <PromoBanner
          onExplore={() => navigation.navigate('RentalsListing')}
          verifiedCount={verifiedProperties.length}
          ownerCount={distinctOwnerCount}
        />

        {/* Popular Categories */}
        <View className="px-5 mb-5">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-lg font-bold text-text-primary">{t('rentalshome_popular_categories')}</Text>
            <Text
              className="text-sm font-semibold text-primary"
              onPress={() => setActiveCategory(null)}
            >
              {t('rentalshome_clear')}
            </Text>
          </View>
          <View className="flex-row flex-wrap justify-between">
            {categories.map((cat) => {
              const styleConfig = categoryStyles[cat.name] || {
                icon: cat.icon || 'home',
                iconFamily: 'Ionicons',
                color: cat.color || '#083281',
                bgLight: '#F3F0FF',
              };
              const displayLabel = cat.name === 'Add Property' ? t('rentalshome_add_property') : (labelMapping[cat.name] || cat.name);

              return (
                <CategoryCard
                  key={cat.id}
                  icon={styleConfig.icon}
                  iconFamily={styleConfig.iconFamily}
                  image={cat.image || styleConfig.image}
                  label={displayLabel}
                  color={styleConfig.color}
                  bgLight={styleConfig.bgLight}
                  dashed={styleConfig.dashed}
                  isActive={activeCategory === cat.id}
                  onPress={() => {
                    if (cat.name === 'Add Property') {
                      navigation.navigate('RentalsPost');
                    } else {
                      navigation.navigate('RentalsListing', { selectedType: cat.name });
                    }
                  }}
                />
              );
            })}
          </View>
        </View>

        {/* Featured Properties */}
        <View className="mb-8">
          <View className="flex-row items-center justify-between px-5 mb-3">
            <Text className="text-lg font-bold text-text-primary">{t('rentalshome_featured_properties')}</Text>
            <Text
              className="text-sm font-semibold text-primary"
              onPress={() => navigation.navigate('RentalsListing')}
            >
              {t('rentalshome_view_all')}
            </Text>
          </View>
          <FlatList
            data={filteredFeatured}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={filteredFeatured.length === 0 ? { paddingHorizontal: 0 } : { paddingHorizontal: 20 }}
            keyExtractor={(item) => String(item.id || item._id || Math.random())}
            renderItem={({ item }) => (
              <PropertyCard
                property={item}
                isFavorited={favoritePropertyIds.includes(item.id || item._id)}
                onFavorite={() => toggleFavorite(item.id || item._id)}
                onPress={() => navigation.navigate('RentalsPropertyDetail', { id: item.id || item._id, property: item })}
              />
            )}
            ListEmptyComponent={
              <View className="py-10 px-5 items-center justify-center bg-gray-50/50 rounded-2xl border border-dashed border-gray-200" style={{ width: emptyCardWidth, marginHorizontal: 20 }}>
                <Text className="text-sm font-medium text-text-secondary text-center">
                  {t('rentalshome_no_properties_found').replace('{category}', activeCategoryName || '')}
                </Text>
              </View>
            }
          />
        </View>

        {/* Recommended Near You */}
        <View className="mb-8">
          <View className="flex-row items-center justify-between px-5 mb-3">
            <Text className="text-lg font-bold text-text-primary">{t('rentalshome_recommended_near_you')}</Text>
            <Text className="text-sm font-semibold text-primary" onPress={() => navigation.navigate('RentalsListing')}>{t('rentalsdetail_see_all')}</Text>
          </View>
          <FlatList
            data={filteredRecommended}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={filteredRecommended.length === 0 ? { paddingHorizontal: 0 } : { paddingHorizontal: 20 }}
            keyExtractor={(item) => `rec-${item.id || item._id || Math.random()}`}
            renderItem={({ item }) => (
              <PropertyCard
                property={item}
                isFavorited={favoritePropertyIds.includes(item.id || item._id)}
                onFavorite={() => toggleFavorite(item.id || item._id)}
                onPress={() => navigation.navigate('RentalsPropertyDetail', { id: item.id || item._id, property: item })}
              />
            )}
            ListEmptyComponent={
              <View className="py-10 px-5 items-center justify-center bg-gray-50/50 rounded-2xl border border-dashed border-gray-200" style={{ width: emptyCardWidth, marginHorizontal: 20 }}>
                <Text className="text-sm font-medium text-text-secondary text-center">
                  {t('rentalshome_no_recommended_found').replace('{category}', activeCategoryName || '')}
                </Text>
              </View>
            }
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
