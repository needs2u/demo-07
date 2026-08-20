import React, { useState } from 'react';
import { View, Text, ScrollView, FlatList, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Header from './components/Header';
import SearchBar from './components/SearchBar';
import PromoBanner from './components/PromoBanner';
import CategoryCard from './components/CategoryCard';
import PropertyCard from './components/PropertyCard';
import { useStore } from '../../store/useStore';
import { categories as mockCategories } from '../../constants/rentalsMockData';

import { useFocusEffect } from '@react-navigation/native';

export default function HomeScreen({ navigation, route }) {
  const { subcategories, properties, loadProperties, loadAllSubcategories, location, setLocation } = useStore();
  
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
      icon: 'Home',
      color: '#083281',
      bgLight: '#F3F0FF',
    },
    'Apartment': {
      icon: 'Building',
      color: '#083281',
      bgLight: '#EFF6FF',
    },
    'PG/Hostel': {
      icon: 'BedDouble',
      color: '#2CA01C',
      bgLight: '#ECFDF5',
    },
    'PG / Hostel': {
      icon: 'BedDouble',
      color: '#2CA01C',
      bgLight: '#ECFDF5',
    },
    'Villa': {
      icon: 'Home',
      color: '#EA580C',
      bgLight: '#FFF7ED',
    },
    'Commercial Space': {
      icon: 'Store',
      color: '#DB2777',
      bgLight: '#FDF2F8',
    },
    'Commercial': {
      icon: 'Store',
      color: '#DB2777',
      bgLight: '#FDF2F8',
    },
    'Warehouse': {
      icon: 'Warehouse',
      color: '#083281',
      bgLight: '#EEF2FF',
    },
    'Coworking': {
      icon: 'Briefcase',
      color: '#8B5CF6',
      bgLight: '#F5F3FF',
    },
    'Add Property': {
      icon: 'PlusCircle',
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
    
  const finalDbCategories = dbCategories.length > 0
    ? dbCategories
    : mockCategories
        .filter(c => c.name !== 'Add Property')
        .map(c => ({
          id: c.id,
          name: c.name,
          icon: iconMapping[c.icon] || c.icon || 'home',
          color: c.color || '#083281'
        }));

  const hasVilla = finalDbCategories.some(c => c.name.toLowerCase() === 'villa');
  const finalCategoriesWithVilla = [...finalDbCategories];
  if (!hasVilla) {
    const insertIdx = finalCategoriesWithVilla.findIndex(c => c.name.toLowerCase().includes('pg') || c.name.toLowerCase().includes('hostel'));
    finalCategoriesWithVilla.splice(insertIdx !== -1 ? insertIdx + 1 : 3, 0, {
      id: 'rental-villa',
      name: 'Villa',
      icon: 'home',
      color: '#EA580C'
    });
  }

  const categories = [
    ...finalCategoriesWithVilla,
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

  const filteredFeatured = activeCategoryName
    ? properties.filter(p => p.type === activeCategoryName)
    : properties;

  const filteredRecommended = activeCategoryName
    ? [...properties].reverse().filter(p => p.type === activeCategoryName)
    : [...properties].reverse().slice(0, 4);

  const isEmbedded = route?.params?.embedded;
  const ContainerComponent = isEmbedded ? View : SafeAreaView;

  return (
    <ContainerComponent style={{ flex: 1 }} className="bg-bg">
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        {!isEmbedded && (
          <Header
            location={location}
            onSavedPress={() => navigation.navigate('RentalsSaved')}
            onLocationPress={async () => {
              if (Platform.OS === 'web') {
                const choice = window.confirm("Would you like to automatically detect your current location? (Cancel to enter manually)");
                if (choice) {
                  if (navigator.geolocation) {
                    navigator.geolocation.getCurrentPosition(async (position) => {
                      try {
                        const { latitude, longitude } = position.coords;
                        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`);
                        const data = await response.json();
                        const city = data.address.city || data.address.town || data.address.village || data.address.suburb || data.address.state || 'Unknown Location';
                        const country = data.address.country || 'India';
                        setLocation(`${city}, ${country}`);
                      } catch (err) {
                        alert("Could not detect location automatically. Please enter it manually.");
                        const newLoc = window.prompt("Enter your location:", location);
                        if (newLoc !== null && newLoc.trim() !== '') setLocation(newLoc.trim());
                      }
                    }, () => {
                      alert("Permission to access location was denied. Please enter it manually.");
                      const newLoc = window.prompt("Enter your location:", location);
                      if (newLoc !== null && newLoc.trim() !== '') setLocation(newLoc.trim());
                    });
                  } else {
                    alert("Geolocation is not supported by your browser.");
                  }
                } else {
                  const newLoc = window.prompt("Enter your current location:", location);
                  if (newLoc !== null && newLoc.trim() !== '') {
                    setLocation(newLoc.trim());
                  }
                }
              } else {
                const newLoc = window.prompt ? window.prompt("Enter your current location:", location) : null;
                if (newLoc && newLoc.trim() !== '') setLocation(newLoc.trim());
              }
            }}
            onBackPress={() => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate('Main', { screen: 'HomeTab' });
              }
            }}
          />
        )}

        <SearchBar
          onPress={() => navigation.navigate('RentalsSearch', { openFilters: 'false' })}
          onFilterPress={() => navigation.navigate('RentalsSearch', { openFilters: 'true' })}
          editable={false}
        />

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
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, rowGap: 10 }}>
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
                  label={displayLabel}
                  color={styleConfig.color}
                  bgLight={styleConfig.bgLight}
                  dashed={styleConfig.dashed}
                  isActive={activeCategory === cat.id}
                  onPress={() => {
                    if (cat.name === 'Add Property') {
                      navigation.navigate('RentalsPost');
                    } else {
                      setActiveCategory(activeCategory === cat.id ? null : cat.id);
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
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <PropertyCard
                property={item}
                isFavorited={favorites.includes(item.id)}
                onFavorite={() => toggleFavorite(item.id)}
                onPress={() => navigation.navigate('RentalsPropertyDetail', { id: item.id })}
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
            <Text className="text-sm font-semibold text-primary">See All</Text>
          </View>
          <FlatList
            data={filteredRecommended}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={filteredRecommended.length === 0 ? { paddingHorizontal: 0 } : { paddingHorizontal: 20 }}
            keyExtractor={(item) => `rec-${item.id}`}
            renderItem={({ item }) => (
              <PropertyCard
                property={item}
                isFavorited={favorites.includes(item.id)}
                onFavorite={() => toggleFavorite(item.id)}
                onPress={() => navigation.navigate('RentalsPropertyDetail', { id: item.id })}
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
    </ContainerComponent>
  );
}
