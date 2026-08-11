import React, { useState } from 'react';
import { View, Text, ScrollView, FlatList } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Header from '../../components/Header';
import SearchBar from '../../components/SearchBar';
import PromoBanner from '../../components/PromoBanner';
import CategoryCard from '../../components/CategoryCard';
import PropertyCard from '../../components/PropertyCard';
import { categories, featuredProperties } from '../../data/mockData';

export default function HomeScreen() {
  const router = useRouter();
  const [favorites, setFavorites] = useState([]);
  const [activeCategory, setActiveCategory] = useState(null);

  const toggleFavorite = (id) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((fid) => fid !== id) : [...prev, id]
    );
  };

  const activeCategoryName = activeCategory
    ? categories.find(c => c.id === activeCategory)?.name
    : null;

  const filteredFeatured = activeCategoryName
    ? featuredProperties.filter(p => p.type === activeCategoryName)
    : featuredProperties;

  const filteredRecommended = activeCategoryName
    ? [...featuredProperties].reverse().filter(p => p.type === activeCategoryName)
    : [...featuredProperties].reverse().slice(0, 4);

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        <Header
          location="Bangalore, India"
          onSavedPress={() => router.push('/saved')}
        />

        <SearchBar
          onPress={() => router.push('/search?openFilters=false')}
          onFilterPress={() => router.push('/search?openFilters=true')}
          editable={false}
        />

        <PromoBanner onExplore={() => router.push('/listing')} />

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
            {categories.map((cat) => (
              <CategoryCard
                key={cat.id}
                icon={cat.icon}
                label={cat.name}
                isActive={activeCategory === cat.id}
                onPress={() => {
                  if (cat.name === 'Add Property') {
                    router.push('/post');
                  } else {
                    setActiveCategory(activeCategory === cat.id ? null : cat.id);
                  }
                }}
              />
            ))}
          </View>
        </View>

        {/* Featured Properties */}
        <View className="mb-8">
          <View className="flex-row items-center justify-between px-5 mb-3">
            <Text className="text-lg font-bold text-text-primary">Featured Properties</Text>
            <Text
              className="text-sm font-semibold text-primary"
              onPress={() => router.push('/listing')}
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
                onPress={() => router.push(`/property/${item.id}`)}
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
                onPress={() => router.push(`/property/${item.id}`)}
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
