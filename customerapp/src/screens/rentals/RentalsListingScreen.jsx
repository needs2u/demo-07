import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import PropertyListCard from './components/PropertyListCard';
import PropertyCard from './components/PropertyCard';
import { useStore } from '../../store/useStore';

export default function ListingScreen({ navigation }) {
  const { properties } = useStore();
  const [favorites, setFavorites] = useState([]);
  const [sortBy, setSortBy] = useState('newest');

  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = windowWidth >= 1024;

  const toggleFavorite = (id) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((fid) => fid !== id) : [...prev, id]
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#ffffff' }} className="bg-white">
      <View style={{ flex: 1, width: '100%', maxWidth: 1200, alignSelf: 'center', paddingHorizontal: isDesktop ? 20 : 0 }}>
        {/* Header */}
        <View className="flex-row items-center justify-between px-5 py-3">
          <View className="flex-row items-center">
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              className="w-10 h-10 rounded-full bg-gray-50 items-center justify-center mr-3"
            >
              <LucideIcon name="ArrowLeft" size={20} color="#111827" />
            </TouchableOpacity>
            <View>
              <Text className="text-lg font-bold text-text-primary">Properties</Text>
              <Text className="text-xs text-text-secondary">{properties.length} properties found</Text>
            </View>
          </View>
          <View className="flex-row gap-2">
            <TouchableOpacity
              className="w-10 h-10 rounded-full bg-primary/10 items-center justify-center"
              activeOpacity={0.7}
            >
              <LucideIcon name="ArrowUpDown" size={20} color="#083281" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('RentalsSearch', { openFilters: 'true' })}
              className="w-10 h-10 rounded-full bg-primary/10 items-center justify-center"
              activeOpacity={0.7}
            >
              <LucideIcon name="SlidersHorizontal" size={20} color="#083281" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Sort Chips */}
        <View className="flex-row px-5 mb-5">
          {['Newest', 'Price: Low', 'Price: High', 'Rating'].map((label) => {
            const key = label.toLowerCase().replace(/[:\s]+/g, '_');
            return (
              <TouchableOpacity
                key={key}
                onPress={() => setSortBy(key)}
                className={`px-3.5 py-2 rounded-xl mr-2 ${sortBy === key ? 'bg-primary' : 'bg-gray-50'}`}
              >
                <Text className={`text-xs font-semibold ${sortBy === key ? 'text-white' : 'text-text-secondary'}`}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Property Grid/List */}
        <FlatList
          key={isDesktop ? 'grid-4' : 'list-1'}
          numColumns={isDesktop ? 4 : 1}
          data={properties}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ 
            paddingTop: 4, 
            paddingBottom: 20, 
            paddingHorizontal: isDesktop ? 8 : 5 
          }}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => {
            if (isDesktop) {
              return (
                <View style={{ flex: 1, padding: 12, maxWidth: '25%' }}>
                  <PropertyCard
                    property={item}
                    isFavorited={favorites.includes(item.id)}
                    onFavorite={() => toggleFavorite(item.id)}
                    onPress={() => navigation.navigate('RentalsPropertyDetail', { id: item.id })}
                    style={{ width: '100%', marginRight: 0 }}
                    flat={true}
                  />
                </View>
              );
            }
            return (
              <PropertyListCard
                property={item}
                isFavorited={favorites.includes(item.id)}
                onFavorite={() => toggleFavorite(item.id)}
                onPress={() => navigation.navigate('RentalsPropertyDetail', { id: item.id })}
              />
            );
          }}
        />
      </View>
    </SafeAreaView>
  );
}
