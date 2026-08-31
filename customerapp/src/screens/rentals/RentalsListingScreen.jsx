import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import PropertyListCard from './components/PropertyListCard';
import { useStore } from '../../store/useStore';

export default function ListingScreen({ navigation, route }) {
  const { properties } = useStore();
  const [favorites, setFavorites] = useState([]);
  const [sortBy, setSortBy] = useState('newest');

  const selectedType = route.params?.selectedType;
  const matchesCategory = (propertyType, catName) => {
    if (!catName) return true;
    if (propertyType === catName) return true;
    if ((catName === 'Villa' || catName === 'Villas') && (propertyType === 'Villa' || propertyType === 'Villas')) return true;
    if ((catName === 'PG / Hostel' || catName === 'PG/Hostel') && (propertyType === 'PG/Hostel' || propertyType === 'PG / Hostel')) return true;
    if ((catName === 'Commercial' || catName === 'Commercial Space') && (propertyType === 'Commercial' || propertyType === 'Commercial Space')) return true;
    return false;
  };
  const filteredProperties = selectedType
    ? properties.filter(p => matchesCategory(p.type, selectedType))
    : properties;

  const toggleFavorite = (id) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((fid) => fid !== id) : [...prev, id]
    );
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      {/* Header */}
      <View className="flex-row items-center justify-between px-5 py-3">
        <View className="flex-row items-center">
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            className="w-10 h-10 rounded-full bg-gray-50 items-center justify-center mr-3"
          >
            <Ionicons name="arrow-back" size={20} color="#111827" />
          </TouchableOpacity>
          <View>
            <Text className="text-lg font-bold text-text-primary">
              {selectedType ? `${selectedType}s` : 'Properties'}
            </Text>
            <Text className="text-xs text-text-secondary">{filteredProperties.length} properties found</Text>
          </View>
        </View>
        <View className="flex-row gap-2">
          <TouchableOpacity
            className="w-10 h-10 rounded-full bg-primary/10 items-center justify-center"
            activeOpacity={0.7}
          >
            <Ionicons name="swap-vertical" size={20} color="#083281" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('RentalsSearch', { openFilters: 'true' })}
            className="w-10 h-10 rounded-full bg-primary/10 items-center justify-center"
            activeOpacity={0.7}
          >
            <Ionicons name="filter" size={20} color="#083281" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Sort Chips */}
      <View className="flex-row px-5 mb-3">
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

      {/* Property List */}
      <FlatList
        data={filteredProperties}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 4, paddingBottom: 20 }}
        keyExtractor={(item) => String(item.id || item._id || Math.random())}
        renderItem={({ item }) => (
          <PropertyListCard
            property={item}
            isFavorited={favorites.includes(item.id || item._id)}
            onFavorite={() => toggleFavorite(item.id || item._id)}
            onPress={() => navigation.navigate('RentalsPropertyDetail', { id: item.id || item._id, property: item })}
          />
        )}
      />
    </SafeAreaView>
  );
}
