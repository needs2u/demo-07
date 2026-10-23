import React from 'react';
import { View, Text, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import PropertyListCard from './components/PropertyListCard';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../../constants/translations';
import { BackButton } from '../../components/BackButton';

export default function SavedScreen({ navigation }) {
  const { properties, favoritePropertyIds, toggleFavorite } = useStore(
    useShallow((state) => ({
      properties: state.properties,
      favoritePropertyIds: state.favoritePropertyIds,
      toggleFavorite: state.toggleFavorite,
    }))
  );
  const { t } = useTranslation();
  // Same reasoning as Home/Listing/Search — a listing you favorited before
  // it was rejected (or before admin re-reviews it) shouldn't keep showing
  // in full here.
  const savedProperties = properties.filter((p) => p.verified && favoritePropertyIds.includes(p.id || p._id));

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      <View className="px-5 py-3 flex-row items-center">
        <BackButton onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main', { screen: 'RentalsHome' }))} style={{ marginRight: 12 }} />
        <View className="flex-1">
          <Text className="text-2xl font-bold text-text-primary">{t('rentalssaved_title')}</Text>
          <Text className="text-sm text-text-secondary mt-1">
            {savedProperties.length} {t('rentalssaved_count_suffix')}
          </Text>
        </View>
      </View>

      {savedProperties.length > 0 ? (
        <FlatList
          data={savedProperties}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingTop: 8, paddingBottom: 20 }}
          keyExtractor={(item) => item.id || item._id}
          renderItem={({ item }) => (
            <PropertyListCard
              property={item}
              isFavorited={true}
              onFavorite={() => toggleFavorite(item.id || item._id)}
              onPress={() => navigation.navigate('RentalsPropertyDetail', { id: item.id || item._id })}
            />
          )}
        />
      ) : (
        <View className="flex-1 items-center justify-center px-10">
          <View className="w-20 h-20 rounded-full bg-primary/10 items-center justify-center mb-4">
            <Ionicons name="heart-outline" size={40} color="#083281" />
          </View>
          <Text className="text-lg font-bold text-text-primary text-center">{t('rentalssaved_empty_title')}</Text>
          <Text className="text-sm text-text-secondary text-center mt-2">
            {t('rentalssaved_empty_body')}
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}
