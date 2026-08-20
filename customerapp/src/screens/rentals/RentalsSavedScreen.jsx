import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import PropertyListCard from './components/PropertyListCard';
import { useStore } from '../../store/useStore';

export default function SavedScreen({ navigation }) {
  const { properties } = useStore();
  const [savedProperties] = useState(properties.slice(0, 3));

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      <View className="px-5 py-3">
        <Text className="text-2xl font-bold text-text-primary">Saved Properties</Text>
        <Text className="text-sm text-text-secondary mt-1">
          {savedProperties.length} properties saved
        </Text>
      </View>

      {savedProperties.length > 0 ? (
        <FlatList
          data={savedProperties}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingTop: 8, paddingBottom: 20 }}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <PropertyListCard
              property={item}
              isFavorited={true}
              onFavorite={() => {}}
              onPress={() => navigation.navigate('RentalsPropertyDetail', { id: item.id })}
            />
          )}
        />
      ) : (
        <View className="flex-1 items-center justify-center px-10">
          <View className="w-20 h-20 rounded-full bg-primary/10 items-center justify-center mb-4">
            <LucideIcon name="Heart" size={40} color="#083281" />
          </View>
          <Text className="text-lg font-bold text-text-primary text-center">No Saved Properties</Text>
          <Text className="text-sm text-text-secondary text-center mt-2">
            Start saving properties you like by tapping the heart icon
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}
