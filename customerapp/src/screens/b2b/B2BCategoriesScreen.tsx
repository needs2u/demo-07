import React, { useCallback, useState } from 'react';
import { View, ScrollView } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useBottomTabBarClearance } from '../../lib/tabBarShared';
import useResponsive from '../../lib/useResponsive';
import { b2bApi, B2BCategory, sortByName } from './b2bApi';
import { B, B2BHeader, CategoryTile, SearchField, Loading, Empty } from './b2bUi';
import { useLiveEvent } from '../../lib/liveEvents';

// "All Categories" — also the Categories tab of the B2B bottom bar.
export default function B2BCategoriesScreen({ navigation }: any) {
  const tabBarClearance = useBottomTabBarClearance();
  const { isTablet, gridColumns } = useResponsive();
  const [categories, setCategories] = useState<B2BCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      b2bApi.browseCategories()
        .then((rows) => { if (!cancelled) setCategories(sortByName(rows)); })
        .catch((error) => console.warn('Failed to load B2B categories:', error))
        .finally(() => { if (!cancelled) setLoading(false); });
      return () => { cancelled = true; };
    }, [])
  );
  // Admin changed a category or its icon: show it now.
  useLiveEvent('b2b_catalog_updated', () => { b2bApi.browseCategories().then((rows) => setCategories(sortByName(rows))).catch(() => undefined); });

  const term = query.trim().toLowerCase();
  // A search also matches sub-category names, so typing "clinic" finds
  // Healthcare.
  const visible = term
    ? categories.filter((c) => c.name.toLowerCase().includes(term) || c.subCategories.some((s) => s.name.toLowerCase().includes(term)))
    : categories;
  const columns = isTablet ? Math.max(4, gridColumns) : 4;

  return (
    <View style={{ flex: 1, backgroundColor: B.page }}>
      <B2BHeader title="All Categories" onBack={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('B2BMain'))} />
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: tabBarClearance }}>
        <SearchField value={query} onChangeText={setQuery} placeholder="Search categories..." style={{ marginBottom: 18 }} />
        {loading ? (
          <Loading />
        ) : visible.length === 0 ? (
          <Empty icon="LayoutGrid" title={term ? `No categories match "${query.trim()}"` : 'No categories yet'} />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {visible.map((category, index) => (
              <CategoryTile
                key={category.id}
                name={category.name}
                icon={category.icon}
                image={category.image}
                index={index}
                width={`${100 / columns}%`}
                onPress={() => navigation.navigate('B2BCategory', { name: category.name })}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
