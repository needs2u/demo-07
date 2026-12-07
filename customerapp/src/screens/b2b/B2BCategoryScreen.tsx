import React, { useCallback, useState, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import useResponsive from '../../lib/useResponsive';
import { b2bApi, B2BBusiness, B2BCategory, B2BItem } from './b2bApi';
import { B, B2BHeader, HeaderAction, CategoryTile, BusinessCard, ItemRow, SectionHeader, Loading, Empty } from './b2bUi';
import { useSaveToggle } from './useSaveToggle';
import { useLiveEvent } from '../../lib/liveEvents';

type Tab = 'businesses' | 'products' | 'services';
const TABS: { key: Tab; label: string }[] = [
  { key: 'businesses', label: 'Businesses' },
  { key: 'products', label: 'Products' },
  { key: 'services', label: 'Services' },
];

// How many providers the landing page previews before "View All".
const TOP_LIMIT = 5;

// A category's landing page (e.g. Healthcare): its sub-categories, its top
// providers, and the products and services listed under it.
export default function B2BCategoryScreen({ navigation, route }: any) {
  const name: string = route.params?.name || '';
  const insets = useSafeAreaInsets();
  const { isTablet, gridColumns } = useResponsive();
  const [tab, setTab] = useState<Tab>('businesses');
  const [category, setCategory] = useState<B2BCategory | null>(null);
  const [businesses, setBusinesses] = useState<B2BBusiness[]>([]);
  const [items, setItems] = useState<B2BItem[]>([]);
  const [loading, setLoading] = useState(true);
  const toggleSave = useSaveToggle(setBusinesses);

  // Its sub-categories, businesses and items. Only the latest request is
  // used, so a slow older one cannot overwrite a newer one.
  const requestId = useRef(0);
  const load = useCallback(() => {
    const mine = ++requestId.current;
    Promise.all([
      b2bApi.categories(),
      b2bApi.businesses({ category: name, sort: 'relevance' }),
      b2bApi.items({ category: name }),
    ])
      .then(([categories, businessRows, itemRows]) => {
        if (mine !== requestId.current) return;
        setCategory(categories.find((c) => c.name === name) || null);
        setBusinesses(businessRows);
        setItems(itemRows);
      })
      .catch((error) => console.warn('Failed to load B2B category:', error))
      .finally(() => { if (mine === requestId.current) setLoading(false); });
  }, [name]);

  useFocusEffect(useCallback(() => {
    load();
    return () => { requestId.current += 1; };
  }, [load]));
  // Admin changed categories: an icon, a sub-category, or listings moved
  // into this category from one an owner typed. Show it now.
  useLiveEvent('b2b_catalog_updated', load);

  const columns = isTablet ? Math.max(4, gridColumns) : 4;
  const tabItems = items.filter((item) => item.type === (tab === 'products' ? 'product' : 'service'));
  const requestQuote = (item: B2BItem) =>
    navigation.navigate('B2BRequestQuote', { businessId: item.b2bBusinessId, businessName: item.business?.name, item });

  return (
    <View style={{ flex: 1, backgroundColor: B.page }}>
      <B2BHeader
        title={name}
        onBack={() => navigation.goBack()}
        right={<HeaderAction icon="Search" onPress={() => navigation.navigate('B2BSearch', { category: name, fresh: Date.now() })} />}
      />

      <View style={{ flexDirection: 'row', backgroundColor: '#fff', margin: 16, marginBottom: 0, borderRadius: 12, borderWidth: 1, borderColor: B.border, padding: 3 }}>
        {TABS.map((entry) => {
          const active = tab === entry.key;
          return (
            <TouchableOpacity
              key={entry.key}
              onPress={() => setTab(entry.key)}
              activeOpacity={0.85}
              style={{ flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center', backgroundColor: active ? B.primary : 'transparent' }}
            >
              <Text style={{ color: active ? '#fff' : B.muted, fontWeight: '700', fontSize: 13 }}>{entry.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}>
        {loading ? (
          <Loading />
        ) : tab === 'businesses' ? (
          <>
            {category && category.subCategories.some((sub: any) => (sub.businessCount ?? 1) > 0) ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 }}>
                {category.subCategories.filter((sub: any) => (sub.businessCount ?? 1) > 0).map((sub, index) => (
                  <CategoryTile
                    key={sub.id}
                    name={sub.name}
                    icon={sub.icon}
                    image={sub.image}
                    index={index}
                    width={`${100 / columns}%`}
                    onPress={() => navigation.navigate('B2BBusinessList', { title: sub.name, category: name, subCategory: sub.name })}
                  />
                ))}
              </View>
            ) : null}

            <SectionHeader
              title={`Top ${name} Providers`}
              actionLabel={businesses.length > TOP_LIMIT ? 'View All' : undefined}
              onAction={() => navigation.navigate('B2BBusinessList', { title: name, category: name })}
            />
            {businesses.length === 0 ? (
              <Empty icon="Building2" title={`No ${name} businesses yet`} subtitle="Businesses in this category will appear here once they are listed and verified." />
            ) : (
              businesses.slice(0, TOP_LIMIT).map((business) => (
                <BusinessCard
                  key={business.id}
                  business={business}
                  onPress={() => navigation.navigate('B2BProfile', { id: business.id })}
                  onToggleSave={() => toggleSave(business)}
                />
              ))
            )}
          </>
        ) : tabItems.length === 0 ? (
          <Empty
            icon={tab === 'products' ? 'Package' : 'Wrench'}
            title={`No ${tab} in ${name} yet`}
            subtitle={`${tab === 'products' ? 'Products' : 'Services'} listed by ${name} businesses will appear here.`}
          />
        ) : (
          tabItems.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              showBusiness
              onPress={() => navigation.navigate('B2BProfile', { id: item.b2bBusinessId })}
              onAdd={() => requestQuote(item)}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}
