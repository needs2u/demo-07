import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, ScrollView, TouchableOpacity, Modal, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import useResponsive from '../../lib/useResponsive';
import { b2bApi, B2BItem, ItemQuery, sortByName } from './b2bApi';
import { B, B2BHeader, Chip, ItemGridCard, ItemRow, SearchField, Loading, Empty } from './b2bUi';

type ItemType = 'product' | 'service';
type Sort = NonNullable<ItemQuery['sort']>;
const SORTS: { key: Sort; label: string }[] = [
  { key: 'newest', label: 'Newest first' },
  { key: 'price_asc', label: 'Price: low to high' },
  { key: 'price_desc', label: 'Price: high to low' },
];

// Products / Services.
//  - With `businessId`: one business's catalogue ("Products & Services"),
//    as a list with a Products | Services switch.
//  - Without: every verified business's products (or services) as a grid,
//    narrowed by category chips.
// In both, "+" starts a quote request with the business that lists the item.
export default function B2BItemsScreen({ navigation, route }: any) {
  const params = route.params || {};
  const businessId: string | undefined = params.businessId;
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { isTablet, gridColumns } = useResponsive();
  const [type, setType] = useState<ItemType>(params.type === 'service' ? 'service' : 'product');
  const [query, setQuery] = useState<string>(params.q || '');
  const [category, setCategory] = useState<string>(params.category || '');
  const [categories, setCategories] = useState<string[]>([]);
  const [sort, setSort] = useState<Sort>('newest');
  const [sortOpen, setSortOpen] = useState(false);
  const [items, setItems] = useState<B2BItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (businessId) return;
    // Every category, the same list All Categories shows: an item is filed
    // under its business's category, which may be one an owner typed in.
    b2bApi.categories().then((rows) => setCategories(sortByName(rows).map((c) => c.name))).catch(() => undefined);
  }, [businessId]);

  const load = useCallback(async () => {
    try {
      setItems(await b2bApi.items({
        type,
        businessId,
        category: businessId ? undefined : category,
        q: query.trim(),
        sort,
        // A price range chosen on the Search screen.
        minPrice: params.minPrice,
        maxPrice: params.maxPrice,
      }));
    } catch (error) {
      console.warn('Failed to load B2B items:', error);
    } finally {
      setLoading(false);
    }
  }, [type, businessId, category, query, sort, params.minPrice, params.maxPrice]);

  // Typing refetches after a short pause rather than on every keystroke.
  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(load, 300);
    return () => clearTimeout(timer);
  }, [load]);

  const requestQuote = (item: B2BItem) =>
    navigation.navigate('B2BRequestQuote', {
      businessId: item.b2bBusinessId,
      businessName: item.business?.name || params.businessName,
      item,
    });

  const columns = isTablet ? Math.max(2, gridColumns) : 2;
  const gap = 12;
  const cardWidth = Math.floor((windowWidth - 32 - gap * (columns - 1)) / columns);
  const noun = type === 'product' ? 'products' : 'services';

  const header = (
    <>
      {businessId ? (
        <View style={{ flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: B.border, padding: 3, marginBottom: 12 }}>
          {(['product', 'service'] as ItemType[]).map((key) => {
            const active = type === key;
            return (
              <TouchableOpacity key={key} onPress={() => setType(key)} activeOpacity={0.85} style={{ flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center', backgroundColor: active ? B.primary : 'transparent' }}>
                <Text style={{ color: active ? '#fff' : B.muted, fontWeight: '700', fontSize: 13 }}>{key === 'product' ? 'Products' : 'Services'}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
        <SearchField value={query} onChangeText={setQuery} placeholder={`Search ${noun}...`} style={{ flex: 1 }} />
        <TouchableOpacity onPress={() => setSortOpen(true)} style={{ width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: B.border, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', marginLeft: 8 }}>
          <LucideIcon name="SlidersHorizontal" size={18} color={B.text} />
        </TouchableOpacity>
      </View>

      {!businessId && categories.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, marginBottom: 12 }} contentContainerStyle={{ paddingHorizontal: 16 }}>
          <Chip label="All" active={!category} onPress={() => setCategory('')} />
          {categories.map((name) => (
            <Chip key={name} label={name} active={category === name} onPress={() => setCategory(category === name ? '' : name)} />
          ))}
        </ScrollView>
      ) : null}
    </>
  );

  const empty = loading ? (
    <Loading />
  ) : (
    <Empty
      icon={type === 'product' ? 'Package' : 'Wrench'}
      title={`No ${noun} found`}
      subtitle={query.trim() || category ? 'Try a different search or category.' : `${type === 'product' ? 'Products' : 'Services'} listed by businesses will appear here.`}
    />
  );

  return (
    <View style={{ flex: 1, backgroundColor: B.page }}>
      <B2BHeader title={businessId ? 'Products & Services' : type === 'product' ? 'Products' : 'Services'} onBack={() => navigation.goBack()} />

      {businessId ? (
        <FlatList
          key="list"
          data={loading ? [] : items}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          renderItem={({ item }) => <ItemRow item={item} onAdd={() => requestQuote(item)} />}
        />
      ) : (
        <FlatList
          // A new key when the column count changes: FlatList cannot change
          // numColumns on the fly.
          key={`grid-${columns}`}
          data={loading ? [] : items}
          keyExtractor={(item) => item.id}
          numColumns={columns}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}
          columnWrapperStyle={{ gap }}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          renderItem={({ item }) => (
            <ItemGridCard
              item={item}
              width={cardWidth}
              onPress={() => navigation.navigate('B2BProfile', { id: item.b2bBusinessId })}
              onAdd={() => requestQuote(item)}
            />
          )}
        />
      )}

      <Modal visible={sortOpen} transparent animationType="fade" onRequestClose={() => setSortOpen(false)}>
        <TouchableOpacity activeOpacity={1} onPress={() => setSortOpen(false)} style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, paddingBottom: insets.bottom + 16 }}>
            <Text style={{ color: B.text, fontWeight: '800', fontSize: 16, marginBottom: 8 }}>Sort by</Text>
            {SORTS.map((option) => (
              <TouchableOpacity key={option.key} onPress={() => { setSort(option.key); setSortOpen(false); }} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 13 }}>
                <Text style={{ flex: 1, color: B.text, fontWeight: '600', fontSize: 14.5 }}>{option.label}</Text>
                {sort === option.key ? <LucideIcon name="Check" size={18} color={B.primary} /> : null}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}
