import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import PropertyListCard from './components/PropertyListCard';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../../constants/translations';

export default function ListingScreen({ navigation, route }) {
  const { properties, favoritePropertyIds, toggleFavorite } = useStore(
    useShallow((state) => ({
      properties: state.properties,
      favoritePropertyIds: state.favoritePropertyIds,
      toggleFavorite: state.toggleFavorite,
    }))
  );
  const { t } = useTranslation();
  const [sortBy, setSortBy] = useState('newest');
  // The sort chips only ever updated this and never actually reordered
  // anything — selecting a sort option changed the chip highlight only.
  const [sortAsc, setSortAsc] = useState(false);

  const selectedType = route.params?.selectedType;
  const matchesCategory = (propertyType, catName) => {
    if (!catName) return true;
    if (propertyType === catName) return true;
    if ((catName === 'Villa' || catName === 'Villas') && (propertyType === 'Villa' || propertyType === 'Villas')) return true;
    if ((catName === 'PG / Hostel' || catName === 'PG/Hostel') && (propertyType === 'PG/Hostel' || propertyType === 'PG / Hostel')) return true;
    if ((catName === 'Commercial' || catName === 'Commercial Space') && (propertyType === 'Commercial' || propertyType === 'Commercial Space')) return true;
    return false;
  };
  // Pending/rejected listings never show in general browsing — only in My
  // Properties, where status is tracked.
  const verifiedProperties = properties.filter(p => p.verified);
  const filteredProperties = selectedType
    ? verifiedProperties.filter(p => matchesCategory(p.type, selectedType))
    : verifiedProperties;

  const sortedProperties = [...filteredProperties].sort((a, b) => {
    let result;
    switch (sortBy) {
      case 'price_low':
        result = (a.price || 0) - (b.price || 0);
        break;
      case 'price_high':
        result = (b.price || 0) - (a.price || 0);
        break;
      case 'rating':
        result = (b.rating || 0) - (a.rating || 0);
        break;
      case 'newest':
      default:
        result = new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    }
    return sortAsc ? -result : result;
  });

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
              {selectedType ? `${selectedType}s` : t('rentalslisting_default_title')}
            </Text>
            <Text className="text-xs text-text-secondary">{filteredProperties.length} {t('rentalslisting_count_suffix')}</Text>
          </View>
        </View>
        <View className="flex-row gap-2">
          <TouchableOpacity
            onPress={() => setSortAsc((prev) => !prev)}
            className={`w-10 h-10 rounded-full items-center justify-center ${sortAsc ? 'bg-primary' : 'bg-primary/10'}`}
            activeOpacity={0.7}
          >
            <Ionicons name="swap-vertical" size={20} color={sortAsc ? '#ffffff' : '#083281'} />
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
        {[
          { key: 'newest', label: t('rentalslisting_sort_newest') },
          { key: 'price_low', label: t('rentalslisting_sort_price_low') },
          { key: 'price_high', label: t('rentalslisting_sort_price_high') },
          { key: 'rating', label: t('rentalslisting_sort_rating') },
        ].map(({ key, label }) => (
          <TouchableOpacity
            key={key}
            onPress={() => setSortBy(key)}
            className={`px-3.5 py-2 rounded-xl mr-2 ${sortBy === key ? 'bg-primary' : 'bg-gray-50'}`}
          >
            <Text className={`text-xs font-semibold ${sortBy === key ? 'text-white' : 'text-text-secondary'}`}>
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Property List */}
      <FlatList
        data={sortedProperties}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 4, paddingBottom: 20 }}
        keyExtractor={(item) => String(item.id || item._id || Math.random())}
        renderItem={({ item }) => (
          <PropertyListCard
            property={item}
            isFavorited={favoritePropertyIds.includes(item.id || item._id)}
            onFavorite={() => toggleFavorite(item.id || item._id)}
            onPress={() => navigation.navigate('RentalsPropertyDetail', { id: item.id || item._id, property: item })}
          />
        )}
      />
    </SafeAreaView>
  );
}
