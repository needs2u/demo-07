import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Header from './components/Header';
import SearchBar from './components/SearchBar';
import PromoBanner from './components/PromoBanner';
import CategoryCard from './components/CategoryCard';
import PropertyCard from './components/PropertyCard';
import { useStore } from '../../store/useStore';
import { categories as mockCategories } from '../../constants/rentalsMockData';

import { useFocusEffect } from '@react-navigation/native';

export default function HomeScreen({ navigation, route }) {
  const { location, subcategories, properties, loadProperties, loadAllSubcategories } = useStore();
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
    .map(s => ({
      id: s.id,
      name: s.name,
      icon: iconMapping[s.icon] || s.icon || 'home',
      color: '#083281'
    }));
    
  let baseCategories = dbCategories.length > 0
    ? [...dbCategories]
    : mockCategories
        .filter(c => c.name !== 'Add Property')
        .map(c => ({
          id: c.id,
          name: c.name,
          icon: iconMapping[c.icon] || c.icon || 'home',
          color: c.color || '#083281'
        }));

  // Ensure 'Villa' is always included in the categories list
  if (!baseCategories.some(c => c.name === 'Villa' || c.name === 'Villas')) {
    const insertIdx = baseCategories.findIndex(c => c.name === 'PG/Hostel' || c.name === 'PG / Hostel') + 1;
    const targetIdx = insertIdx > 0 ? insertIdx : 2;
    baseCategories.splice(targetIdx, 0, {
      id: 'villa-cat',
      name: 'Villa',
      icon: 'home',
      color: '#EA580C'
    });
  }

  const categories = [
    ...baseCategories,
    { id: 'add-property', name: 'Add Property', icon: 'add-circle', color: '#2CA01C' }
  ];

  const [favorites, setFavorites] = useState([]);
  const [activeCategory, setActiveCategory] = useState(route?.params?.activeCategory || null);

  React.useEffect(() => {
    if (route?.params?.activeCategory !== undefined) {
      setActiveCategory(route?.params?.activeCategory);
    }
  }, [route?.params?.activeCategory]);

  const toggleFavorite = (id) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((fid) => fid !== id) : [...prev, id]
    );
  };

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

  const filteredFeatured = activeCategoryName
    ? properties.filter(p => matchesCategory(p.type, activeCategoryName))
    : properties;

  const filteredRecommended = activeCategoryName
    ? [...properties].reverse().filter(p => matchesCategory(p.type, activeCategoryName))
    : [...properties].reverse().slice(0, 6);

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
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
          location={location || 'Select Location'}
          onLocationPress={() => navigation.navigate('Address')}
          onMyPropertiesPress={() => navigation.navigate('RentalsMyProperties')}
          onChatsPress={() => navigation.navigate('RentalsChats')}
          onSavedPress={() => navigation.navigate('RentalsSaved')}
          onBackPress={() => navigation.navigate('HomeTab')}
        />

        <SearchBar
          onPress={() => navigation.navigate('RentalsSearch', { openFilters: 'false' })}
          onFilterPress={() => navigation.navigate('RentalsSearch', { openFilters: 'true' })}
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
                <Text className="text-white font-black text-sm">Landlord & Owner Hub</Text>
                <Text className="text-blue-100 text-xs font-medium">Manage your properties & leads</Text>
              </View>
            </View>
            <View className="bg-white/20 px-3 py-1.5 rounded-full flex-row items-center">
              <Text className="text-white text-xs font-bold mr-1">My Properties</Text>
              <Ionicons name="chevron-forward" size={12} color="#FFFFFF" />
            </View>
          </TouchableOpacity>
        </View>

        <PromoBanner onExplore={() => navigation.navigate('RentalsListing')} />

        {/* Popular Categories */}
        <View className="px-5 mb-5">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-lg font-bold text-text-primary">Popular Categories</Text>
            <Text
              className="text-sm font-semibold text-primary"
              onPress={() => setActiveCategory(null)}
            >
              Clear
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
              const displayLabel = labelMapping[cat.name] || cat.name;

              return (
                <CategoryCard
                  key={cat.id}
                  icon={styleConfig.icon}
                  iconFamily={styleConfig.iconFamily}
                  image={styleConfig.image}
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
            <Text className="text-lg font-bold text-text-primary">Featured Properties</Text>
            <Text
              className="text-sm font-semibold text-primary"
              onPress={() => navigation.navigate('RentalsListing')}
            >
              View All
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
                isFavorited={favorites.includes(item.id || item._id)}
                onFavorite={() => toggleFavorite(item.id || item._id)}
                onPress={() => navigation.navigate('RentalsPropertyDetail', { id: item.id || item._id, property: item })}
              />
            )}
            ListEmptyComponent={
              <View className="py-10 px-5 items-center justify-center bg-gray-50/50 rounded-2xl border border-dashed border-gray-200" style={{ width: 335, marginHorizontal: 20 }}>
                <Text className="text-sm font-medium text-text-secondary text-center">
                  No {activeCategoryName} properties found
                </Text>
              </View>
            }
          />
        </View>

        {/* Recommended Near You */}
        <View className="mb-8">
          <View className="flex-row items-center justify-between px-5 mb-3">
            <Text className="text-lg font-bold text-text-primary">Recommended Near You</Text>
            <Text className="text-sm font-semibold text-primary" onPress={() => navigation.navigate('RentalsListing')}>See All</Text>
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
                isFavorited={favorites.includes(item.id || item._id)}
                onFavorite={() => toggleFavorite(item.id || item._id)}
                onPress={() => navigation.navigate('RentalsPropertyDetail', { id: item.id || item._id, property: item })}
              />
            )}
            ListEmptyComponent={
              <View className="py-10 px-5 items-center justify-center bg-gray-50/50 rounded-2xl border border-dashed border-gray-200" style={{ width: 335, marginHorizontal: 20 }}>
                <Text className="text-sm font-medium text-text-secondary text-center">
                  No recommended {activeCategoryName} properties found
                </Text>
              </View>
            }
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
