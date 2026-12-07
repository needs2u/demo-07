import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Switch } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { VoiceSearchButton } from '../../components/VoiceSearchButton';
import { useStore } from '../../store/useStore';
import { useBottomTabBarClearance } from '../../lib/tabBarShared';
import { b2bApi, B2BCategory, sortByName } from './b2bApi';
import { B, B2BHeader, CategoryTile, Chip, PrimaryButton, SearchField, SectionHeader, ui } from './b2bUi';
import { BUSINESS_TYPES } from './B2BBusinessListScreen';
import { useLiveEvent } from '../../lib/liveEvents';

type Scope = 'businesses' | 'products' | 'services';
const SCOPES: { key: Scope; label: string }[] = [
  { key: 'businesses', label: 'Businesses' },
  { key: 'products', label: 'Products' },
  { key: 'services', label: 'Services' },
];

const RATINGS = [
  { value: 0, label: 'Any rating' },
  { value: 3, label: '3★ & above' },
  { value: 4, label: '4★ & above' },
  { value: 4.5, label: '4.5★ & above' },
];

const RECENT_KEY = 'b2b_recent_searches';
const RECENT_LIMIT = 8;

type Row = 'location' | 'type' | 'category' | 'rating' | 'price' | null;

// Search with filters. "Apply" opens the matching result list — businesses,
// or the products/services grid — carrying everything chosen here.
export default function B2BSearchScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const tabBarClearance = useBottomTabBarClearance();
  const storeLocation = useStore((state) => state.location);

  const [scope, setScope] = useState<Scope>('businesses');
  const [query, setQuery] = useState<string>(route.params?.query || '');
  const [recent, setRecent] = useState<string[]>([]);
  const [categories, setCategories] = useState<B2BCategory[]>([]);

  const [open, setOpen] = useState<Row>(null);
  const [location, setLocation] = useState('');
  const [types, setTypes] = useState<string[]>([]);
  const [category, setCategory] = useState<string>(route.params?.category || '');
  const [minRating, setMinRating] = useState(0);
  const [openNow, setOpenNow] = useState(false);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [count, setCount] = useState<number | null>(null);

  // This is a tab screen: it stays mounted, so without this it would reopen
  // showing the previous search's text and filters. Every screen that opens
  // it passes a new `fresh` value, which starts it clean with whatever that
  // screen handed over (a spoken query from Home, a category from its page).
  useEffect(() => {
    if (route.params?.fresh === undefined) return;
    setScope('businesses');
    setQuery(route.params?.query || '');
    setCategory(route.params?.category || '');
    setLocation('');
    setTypes([]);
    setMinRating(0);
    setOpenNow(false);
    setMinPrice('');
    setMaxPrice('');
    setOpen(null);
  }, [route.params?.fresh]);

  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem(RECENT_KEY)
        .then((raw) => setRecent(raw ? JSON.parse(raw) : []))
        .catch(() => setRecent([]));
      b2bApi.browseCategories().then(setCategories).catch(() => undefined);
    }, [])
  );
  // Admin changed a category or its icon: show it now.
  useLiveEvent('b2b_catalog_updated', () => { b2bApi.browseCategories().then(setCategories).catch(() => undefined); });

  const isBusinesses = scope === 'businesses';
  const term = query.trim();

  // The live "(N results)" on the Apply button, refreshed shortly after the
  // last change.
  useEffect(() => {
    setCount(null);
    const timer = setTimeout(async () => {
      try {
        if (isBusinesses) {
          const rows = await b2bApi.businesses({ q: term, category, businessType: types.join(','), minRating, location: location.trim(), openNow });
          setCount(rows.length);
        } else {
          const rows = await b2bApi.items({
            q: term, category, type: scope === 'products' ? 'product' : 'service',
            minPrice: minPrice ? Number(minPrice) : undefined, maxPrice: maxPrice ? Number(maxPrice) : undefined,
          });
          setCount(rows.length);
        }
      } catch {
        setCount(null);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [isBusinesses, scope, term, category, types, minRating, location, openNow, minPrice, maxPrice]);

  const remember = async (text: string) => {
    if (!text) return;
    const next = [text, ...recent.filter((r) => r.toLowerCase() !== text.toLowerCase())].slice(0, RECENT_LIMIT);
    setRecent(next);
    AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => undefined);
  };

  const clearRecent = () => {
    setRecent([]);
    AsyncStorage.removeItem(RECENT_KEY).catch(() => undefined);
  };

  const apply = (overrideQuery?: string) => {
    const q = (overrideQuery ?? term).trim();
    remember(q);
    if (isBusinesses) {
      navigation.navigate('B2BBusinessList', {
        q: q || undefined,
        category: category || undefined,
        businessType: types.join(',') || undefined,
        minRating: minRating || undefined,
        location: location.trim() || undefined,
        openNow: openNow || undefined,
        title: q ? undefined : category || 'Businesses',
      });
    } else {
      navigation.navigate('B2BItems', {
        type: scope === 'products' ? 'product' : 'service',
        q: q || undefined,
        category: category || undefined,
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
      });
    }
  };

  const reset = () => {
    setLocation('');
    setTypes([]);
    setCategory('');
    setMinRating(0);
    setOpenNow(false);
    setMinPrice('');
    setMaxPrice('');
    setOpen(null);
  };

  const toggleType = (type: string) => setTypes((rows) => (rows.includes(type) ? rows.filter((t) => t !== type) : [...rows, type]));

  const filterRow = (key: Exclude<Row, null>, icon: string, label: string, value: string, body: React.ReactNode) => (
    <View style={{ backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: B.border, marginBottom: 8 }}>
      <TouchableOpacity activeOpacity={0.85} onPress={() => setOpen(open === key ? null : key)} style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
        <LucideIcon name={icon} size={17} color={B.muted} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={{ color: B.text, fontWeight: '700', fontSize: 13.5 }}>{label}</Text>
          <Text style={{ color: B.muted, fontSize: 12, marginTop: 1 }} numberOfLines={1}>{value}</Text>
        </View>
        <LucideIcon name={open === key ? 'ChevronDown' : 'ChevronRight'} size={16} color={B.faint} />
      </TouchableOpacity>
      {open === key ? <View style={{ paddingHorizontal: 12, paddingBottom: 12 }}>{body}</View> : null}
    </View>
  );

  const cityHint = storeLocation && storeLocation !== 'Select Location' ? storeLocation.split(',')[0].trim() : '';
  const applyLabel = `Apply Filters${count != null ? ` (${count} ${count === 1 ? 'result' : 'results'})` : ''}`;

  return (
    <View style={{ flex: 1, backgroundColor: B.page }}>
      <B2BHeader title="Search B2B" onBack={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('B2BMain'))} />

      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 16 }}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          onSubmit={() => apply()}
          autoFocus={!route.params?.category}
          right={<VoiceSearchButton onResult={setQuery} size={16} color={B.primary} style={{ marginLeft: 6 }} />}
        />

        <View style={{ flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: B.border, padding: 3, marginTop: 12 }}>
          {SCOPES.map((entry) => {
            const active = scope === entry.key;
            return (
              <TouchableOpacity key={entry.key} onPress={() => { setScope(entry.key); setOpen(null); }} activeOpacity={0.85} style={{ flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center', backgroundColor: active ? B.primary : 'transparent' }}>
                <Text style={{ color: active ? '#fff' : B.muted, fontWeight: '700', fontSize: 13 }}>{entry.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {recent.length > 0 ? (
          <View style={{ marginTop: 20 }}>
            <SectionHeader title="Recent Searches" actionLabel="Clear All" onAction={clearRecent} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {recent.map((text) => (
                <Chip key={text} label={text} onPress={() => { setQuery(text); apply(text); }} style={{ marginBottom: 8 }} />
              ))}
            </View>
          </View>
        ) : null}

        {categories.length > 0 ? (
          <View style={{ marginTop: 14 }}>
            <SectionHeader title="Categories" actionLabel="View All" onAction={() => navigation.navigate('B2BCategories')} />
            <View style={{ flexDirection: 'row' }}>
              {categories.slice(0, 4).map((entry, index) => (
                <CategoryTile key={entry.id} name={entry.name} icon={entry.icon} image={entry.image} index={index} width="25%" onPress={() => navigation.navigate('B2BCategory', { name: entry.name })} />
              ))}
            </View>
          </View>
        ) : null}

        <View style={{ marginTop: 6 }}>
          <SectionHeader title="Filters" actionLabel="Reset" onAction={reset} />

          {isBusinesses ? filterRow('location', 'MapPin', 'Location', location.trim() || 'Any location', (
            <>
              <TextInput value={location} onChangeText={setLocation} placeholder="Area or city, e.g. Kukatpally" placeholderTextColor={B.faint} style={ui.input} />
              {cityHint && location.trim().toLowerCase() !== cityHint.toLowerCase() ? (
                <TouchableOpacity onPress={() => setLocation(cityHint)} style={{ marginTop: 8 }}>
                  <Text style={{ color: B.primary, fontWeight: '700', fontSize: 12.5 }}>Use {cityHint}</Text>
                </TouchableOpacity>
              ) : null}
            </>
          )) : null}

          {isBusinesses ? filterRow('type', 'Briefcase', 'Business Type', types.length ? types.join(', ') : 'Manufacturer, Supplier, Service Provider...', (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {BUSINESS_TYPES.map((type) => (
                <Chip key={type} label={type} active={types.includes(type)} onPress={() => toggleType(type)} style={{ marginBottom: 8 }} />
              ))}
            </View>
          )) : null}

          {filterRow('category', 'LayoutGrid', 'Category', category || 'Select Category', (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              <Chip label="All" active={!category} onPress={() => setCategory('')} style={{ marginBottom: 8 }} />
              {sortByName(categories).map((entry) => (
                <Chip key={entry.id} label={entry.name} active={category === entry.name} onPress={() => setCategory(category === entry.name ? '' : entry.name)} style={{ marginBottom: 8 }} />
              ))}
            </View>
          ))}

          {isBusinesses ? filterRow('rating', 'Star', 'Rating', RATINGS.find((r) => r.value === minRating)?.label || 'Any rating', (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {RATINGS.map((entry) => (
                <Chip key={entry.value} label={entry.label} active={minRating === entry.value} onPress={() => setMinRating(entry.value)} style={{ marginBottom: 8 }} />
              ))}
            </View>
          )) : null}

          {/* Every listing shown to buyers is already admin-verified, so a
              "verified only" switch would change nothing; this narrows to
              businesses that are open right now instead. */}
          {isBusinesses ? (
            <View style={{ backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: B.border, marginBottom: 8, flexDirection: 'row', alignItems: 'center', padding: 12 }}>
              <LucideIcon name="Clock" size={17} color={B.muted} />
              <Text style={{ flex: 1, marginLeft: 12, color: B.text, fontWeight: '700', fontSize: 13.5 }}>Open Now</Text>
              <Switch value={openNow} onValueChange={setOpenNow} trackColor={{ true: B.primary, false: '#CBD5E1' }} thumbColor="#fff" />
            </View>
          ) : null}

          {!isBusinesses ? filterRow('price', 'Tag', 'Price Range', minPrice || maxPrice ? `₹${minPrice || '0'} - ${maxPrice ? `₹${maxPrice}` : 'any'}` : 'Select range', (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TextInput value={minPrice} onChangeText={(t) => setMinPrice(t.replace(/[^0-9]/g, ''))} placeholder="Min ₹" placeholderTextColor={B.faint} keyboardType="numeric" style={[ui.input, { flex: 1 }]} />
              <Text style={{ color: B.muted, marginHorizontal: 8 }}>to</Text>
              <TextInput value={maxPrice} onChangeText={(t) => setMaxPrice(t.replace(/[^0-9]/g, ''))} placeholder="Max ₹" placeholderTextColor={B.faint} keyboardType="numeric" style={[ui.input, { flex: 1 }]} />
            </View>
          )) : null}
        </View>
      </ScrollView>

      <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: Math.max(tabBarClearance - 12, insets.bottom + 12), backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: B.border }}>
        <PrimaryButton label={applyLabel} onPress={() => apply()} />
      </View>
    </View>
  );
}
