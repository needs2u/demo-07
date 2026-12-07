import React, { useCallback, useEffect, useState, useRef } from 'react';
import { View, Text, FlatList, ScrollView, TouchableOpacity, Modal, RefreshControl, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { useStore } from '../../store/useStore';
import { b2bApi, B2BBusiness, BusinessQuery } from './b2bApi';
import { B, B2BHeader, HeaderAction, BusinessCard, Chip, Loading, Empty } from './b2bUi';
import { useSaveToggle } from './useSaveToggle';
import { useLiveEvent } from '../../lib/liveEvents';

export const BUSINESS_TYPES = ['Manufacturer', 'Supplier', 'Wholesaler', 'Retailer', 'Service Provider'];

// Businesses fetched per request.
const PAGE_SIZE = 30;

type Sort = NonNullable<BusinessQuery['sort']>;
const SORTS: { key: Sort; label: string; hint: string }[] = [
  { key: 'relevance', label: 'Relevance', hint: 'Featured first, then best rated' },
  { key: 'rating', label: 'Rating', hint: 'Highest rated first' },
  { key: 'distance', label: 'Nearest', hint: 'Closest to your location' },
  { key: 'newest', label: 'Newest', hint: 'Recently listed first' },
];

// Business results: "Businesses Near You", a category or sub-category, a
// text search, or whatever the Search screen's filters were set to. Every
// route param is an optional filter.
export default function B2BBusinessListScreen({ navigation, route }: any) {
  const params = route.params || {};
  const insets = useSafeAreaInsets();
  const userCoordinates = useStore((state) => state.userCoordinates);
  const [businesses, setBusinesses] = useState<B2BBusiness[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sort, setSort] = useState<Sort>(params.sort || 'relevance');
  const [sortOpen, setSortOpen] = useState(false);
  // The type chips narrow the loaded list on the device, so switching is
  // instant. (Types chosen on the Search screen arrive as
  // params.businessType and are applied by the server.)
  const [businessType, setBusinessType] = useState<string>('');
  const toggleSave = useSaveToggle(setBusinesses);

  const hasLocation = userCoordinates?.latitude != null && userCoordinates?.longitude != null;

  // Loaded a page at a time; the next page is fetched as the list nears its end.
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const requestId = useRef(0);

  const fetchPage = useCallback((offset: number) => b2bApi.businesses({
    q: params.q,
    category: params.category,
    subCategory: params.subCategory,
    minRating: params.minRating,
    location: params.location,
    openNow: params.openNow,
    // A type chosen with the chips here, or on the Search screen.
    businessType: businessType || params.businessType,
    sort,
    // Sent whenever known, so cards can show how far each business is.
    lat: hasLocation ? userCoordinates!.latitude : undefined,
    lng: hasLocation ? userCoordinates!.longitude : undefined,
    limit: PAGE_SIZE,
    offset,
    // These are shown to the buyer: the businesses listed learn they were found.
    track: 1,
  }), [params.q, params.category, params.subCategory, params.minRating, params.location, params.openNow, params.businessType, businessType, sort, hasLocation, userCoordinates]);

  const load = useCallback(async () => {
    const mine = ++requestId.current;
    try {
      const rows = await fetchPage(0);
      if (mine !== requestId.current) return;
      setBusinesses(rows);
      // Exactly a full page means there may be more. More than a page means
      // an older server that sent everything at once.
      setHasMore(rows.length === PAGE_SIZE);
    } catch (error) {
      console.warn('Failed to load B2B businesses:', error);
    } finally {
      if (mine === requestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [fetchPage]);
  // Admin moved listings between categories (or changed them): reload.
  useLiveEvent('b2b_catalog_updated', () => { load(); });

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore || loading) return;
    const mine = requestId.current;
    setLoadingMore(true);
    try {
      const rows = await fetchPage(businesses.length);
      if (mine !== requestId.current) return;
      const known = new Set(businesses.map((b) => b.id));
      const fresh = rows.filter((b) => !known.has(b.id));
      setBusinesses((current) => [...current, ...fresh]);
      // Nothing new means the end (or a server that does not page).
      setHasMore(rows.length === PAGE_SIZE && fresh.length > 0);
    } catch (error) {
      console.warn('Failed to load more B2B businesses:', error);
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, loading, fetchPage, businesses]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  // Coming back from a profile may have changed a heart or a rating.
  useEffect(() => navigation.addListener('focus', load), [navigation, load]);

  // The server applies the type; this also covers an older server that does not.
  const visible = businessType ? businesses.filter((b) => b.businessType === businessType) : businesses;

  const title = params.title || (params.q ? `Results for "${params.q}"` : params.subCategory || params.category || 'Businesses');
  const sortLabel = SORTS.find((s) => s.key === sort)?.label || 'Sort';

  return (
    <View style={{ flex: 1, backgroundColor: B.page }}>
      <B2BHeader title={title} onBack={() => navigation.goBack()} right={<HeaderAction icon="ArrowUpDown" label="Sort" onPress={() => setSortOpen(true)} />} />

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12 }}>
          <Chip label="All" active={!businessType} onPress={() => setBusinessType('')} />
          {BUSINESS_TYPES.map((type) => (
            <Chip key={type} label={`${type}s`} active={businessType === type} onPress={() => setBusinessType(businessType === type ? '' : type)} />
          ))}
        </ScrollView>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 8 }}>
        <Text style={{ color: B.muted, fontSize: 13, fontWeight: '600' }}>
          {loading ? 'Searching...' : `${visible.length} ${visible.length === 1 ? 'result' : 'results'}`}
        </Text>
        <Text style={{ color: B.faint, fontSize: 12 }}>Sorted by {sortLabel.toLowerCase()}</Text>
      </View>

      {loading ? (
        <Loading />
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={B.primary} />}
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          ListFooterComponent={loadingMore ? <ActivityIndicator color={B.primary} style={{ marginVertical: 16 }} /> : undefined}
          ListEmptyComponent={
            <Empty
              icon="Building2"
              title={businessType ? `No ${businessType.toLowerCase()}s here` : 'No businesses found'}
              subtitle={businessType ? 'Tap "All" to see every business in this list.' : 'Try a different search, or remove a filter.'}
            />
          }
          renderItem={({ item }) => (
            <BusinessCard
              business={item}
              onPress={() => navigation.navigate('B2BProfile', { id: item.id })}
              onToggleSave={() => toggleSave(item)}
            />
          )}
        />
      )}

      <Modal visible={sortOpen} transparent animationType="fade" onRequestClose={() => setSortOpen(false)}>
        <TouchableOpacity activeOpacity={1} onPress={() => setSortOpen(false)} style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, paddingBottom: insets.bottom + 16 }}>
            <Text style={{ color: B.text, fontWeight: '800', fontSize: 16, marginBottom: 8 }}>Sort by</Text>
            {SORTS.map((option) => {
              const disabled = option.key === 'distance' && !hasLocation;
              const active = sort === option.key;
              return (
                <TouchableOpacity
                  key={option.key}
                  disabled={disabled}
                  onPress={() => { setSort(option.key); setSortOpen(false); }}
                  style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, opacity: disabled ? 0.45 : 1 }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: B.text, fontWeight: '700', fontSize: 14.5 }}>{option.label}</Text>
                    <Text style={{ color: B.muted, fontSize: 12, marginTop: 1 }}>
                      {disabled ? 'Turn on location to use this' : option.hint}
                    </Text>
                  </View>
                  {active ? <LucideIcon name="Check" size={18} color={B.primary} /> : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}
