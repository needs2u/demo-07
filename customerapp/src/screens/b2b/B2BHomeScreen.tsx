import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { VoiceSearchButton } from '../../components/VoiceSearchButton';
import { useStore } from '../../store/useStore';
import { useBottomTabBarClearance } from '../../lib/tabBarShared';
import useResponsive from '../../lib/useResponsive';
import { b2bApi, B2BBusiness, B2BCategory } from './b2bApi';
import { B, BusinessCard, CategoryTile, SearchField, SectionHeader, Loading } from './b2bUi';
import { useSaveToggle } from './useSaveToggle';
import { useLiveEvent } from '../../lib/liveEvents';

// The three ways into the marketplace, straight under the hero.
const ENTRIES = [
  { key: 'businesses', title: 'Businesses', subtitle: 'Find companies', icon: 'Building2', bg: '#DBEAFE', fg: '#1D4ED8' },
  { key: 'products', title: 'Products', subtitle: 'Find products', icon: 'Package', bg: '#DCFCE7', fg: '#16A34A' },
  { key: 'services', title: 'Services', subtitle: 'Find services', icon: 'Wrench', bg: '#FFEDD5', fg: '#EA580C' },
] as const;

// How many category tiles Home shows before the "More" tile.
const POPULAR_LIMIT = 11;

export default function B2BHomeScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const tabBarClearance = useBottomTabBarClearance();
  const { isTablet, gridColumns } = useResponsive();
  const location = useStore((state) => state.location);
  const [categories, setCategories] = useState<B2BCategory[]>([]);
  // Businesses whose package includes Premium Promotion.
  const [promoted, setPromoted] = useState<B2BBusiness[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const toggleSave = useSaveToggle(setPromoted);

  const load = useCallback(async () => {
    try {
      const [rows, promotedRows] = await Promise.all([
        b2bApi.browseCategories(),
        b2bApi.businesses({ promoted: 1, sort: 'relevance', limit: 10 }).catch(() => [] as B2BBusiness[]),
      ]);
      setCategories(rows);
      setPromoted(promotedRows.filter((row) => row.isPromoted));
    } catch (error) {
      console.warn('Failed to load B2B categories:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Refetched on every visit so a category admin adds or switches off shows
  // up without restarting the app.
  useFocusEffect(useCallback(() => { load(); }, [load]));
  // Admin changed a category or its icon: show it now.
  useLiveEvent('b2b_catalog_updated', () => { load(); });

  // Busiest categories first; ties keep admin's alphabetical order.
  const popular = [...categories].sort((a, b) => b.businessCount - a.businessCount).slice(0, POPULAR_LIMIT);
  const columns = isTablet ? Math.max(4, gridColumns) : 4;
  const tileWidth = `${100 / columns}%` as `${number}%`;

  // "Hyderabad, Telangana, India" -> "Hyderabad"
  const city = location && location !== 'Select Location' ? location.split(',')[0].trim() : 'Set location';

  const openEntry = (key: typeof ENTRIES[number]['key']) => {
    if (key === 'businesses') navigation.navigate('B2BBusinessList', { title: 'Businesses Near You' });
    else navigation.navigate('B2BItems', { type: key === 'products' ? 'product' : 'service' });
  };

  return (
    <View style={{ flex: 1, backgroundColor: B.page }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: tabBarClearance }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={B.primary} />}
      >
        <LinearGradient
          colors={[B.headerTop, B.headerBottom]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ paddingTop: insets.top + 10, paddingHorizontal: 16, paddingBottom: 22, borderBottomLeftRadius: 22, borderBottomRightRadius: 22 }}
        >
          <StatusBar style="dark" />
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity onPress={() => navigation.navigate('HomeTab')} hitSlop={12} style={{ marginRight: 10 }}>
              <LucideIcon name="ArrowLeft" size={22} color={B.headerText} />
            </TouchableOpacity>
            <Text style={{ color: B.headerText, fontWeight: '800', fontSize: 20 }}>Needs2U</Text>
            <View style={{ backgroundColor: B.primary, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2, marginLeft: 8 }}>
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11 }}>B2B</Text>
            </View>
            <View style={{ flex: 1 }} />
            <TouchableOpacity onPress={() => navigation.navigate('Address')} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', maxWidth: 150 }}>
              <LucideIcon name="MapPin" size={14} color={B.headerText} />
              <Text style={{ color: B.headerText, fontWeight: '700', fontSize: 13, marginLeft: 4, flexShrink: 1 }} numberOfLines={1}>{city}</Text>
              <LucideIcon name="ChevronDown" size={14} color={B.headerText} />
            </TouchableOpacity>
          </View>

          <Text style={{ color: B.headerText, fontWeight: '800', fontSize: 22, lineHeight: 28, marginTop: 18 }}>
            Find the right businesses,{'\n'}products & services for your needs
          </Text>
          <Text style={{ color: B.headerSub, fontSize: 13, marginTop: 6, lineHeight: 18 }}>
            Connect with trusted suppliers, manufacturers and service providers.
          </Text>

          <SearchField
            onPress={() => navigation.navigate('B2BSearch', { fresh: Date.now() })}
            style={{ marginTop: 16, borderWidth: 1, borderColor: '#D6E0F5' }}
            right={<VoiceSearchButton finalOnly onResult={(text) => navigation.navigate('B2BSearch', { query: text, fresh: Date.now() })} size={16} color={B.primary} />}
          />
        </LinearGradient>

        <View style={{ flexDirection: 'row', paddingHorizontal: 16, marginTop: 16 }}>
          {ENTRIES.map((entry, index) => (
            <TouchableOpacity
              key={entry.key}
              activeOpacity={0.85}
              onPress={() => openEntry(entry.key)}
              style={{
                flex: 1,
                backgroundColor: '#fff',
                borderRadius: 14,
                borderWidth: 1,
                borderColor: B.border,
                paddingVertical: 12,
                alignItems: 'center',
                marginLeft: index === 0 ? 0 : 10,
              }}
            >
              <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: entry.bg, alignItems: 'center', justifyContent: 'center' }}>
                <LucideIcon name={entry.icon} size={21} color={entry.fg} />
              </View>
              <Text style={{ color: B.text, fontWeight: '700', fontSize: 13, marginTop: 7 }}>{entry.title}</Text>
              <Text style={{ color: B.muted, fontSize: 11, marginTop: 1 }}>{entry.subtitle}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ paddingHorizontal: 16, marginTop: 22 }}>
          <SectionHeader title="Popular Categories" actionLabel="View All" onAction={() => navigation.navigate('B2BCategories')} />
          {loading ? (
            <Loading />
          ) : categories.length === 0 ? (
            <Text style={{ color: B.muted, fontSize: 13, paddingVertical: 12 }}>No categories yet.</Text>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {popular.map((category, index) => (
                <CategoryTile
                  key={category.id}
                  name={category.name}
                  icon={category.icon}
                  image={category.image}
                  index={index}
                  width={tileWidth}
                  onPress={() => navigation.navigate('B2BCategory', { name: category.name })}
                />
              ))}
              {categories.length > POPULAR_LIMIT ? (
                <CategoryTile name="More" icon="MoreHorizontal" index={4} width={tileWidth} onPress={() => navigation.navigate('B2BCategories')} />
              ) : null}
            </View>
          )}
        </View>

        {promoted.length > 0 ? (
          <View style={{ marginTop: 14 }}>
            <View style={{ paddingHorizontal: 16 }}>
              <SectionHeader title="Promoted Businesses" />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
              {promoted.map((business) => (
                <View key={business.id} style={{ width: 270 }}>
                  <BusinessCard
                    business={business}
                    onPress={() => navigation.navigate('B2BProfile', { id: business.id })}
                    onToggleSave={() => toggleSave(business)}
                  />
                </View>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={{ paddingHorizontal: 16, marginTop: 6 }}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigation.navigate('B2BBusinessList', { title: 'Verified Businesses', sort: 'rating' })}
            style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: B.primarySoft, borderRadius: 14, padding: 14 }}
          >
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: B.greenSoft, alignItems: 'center', justifyContent: 'center' }}>
              <LucideIcon name="ShieldCheck" size={22} color={B.green} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ color: B.text, fontWeight: '800', fontSize: 14.5 }}>Verified Businesses</Text>
              <Text style={{ color: B.muted, fontSize: 12, marginTop: 2 }}>Trusted · Verified · Reliable</Text>
            </View>
            <LucideIcon name="ChevronRight" size={18} color={B.muted} />
          </TouchableOpacity>

          {/* Listing a business was a form built into the old home screen;
              it now opens the same add/edit screen owners already use. */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigation.navigate('EditB2BBusiness')}
            style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: B.border, padding: 14, marginTop: 10 }}
          >
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: B.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <LucideIcon name="Store" size={21} color={B.primary} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ color: B.text, fontWeight: '800', fontSize: 14.5 }}>List your business</Text>
              <Text style={{ color: B.muted, fontSize: 12, marginTop: 2 }}>Reach buyers looking for what you offer</Text>
            </View>
            <LucideIcon name="ChevronRight" size={18} color={B.muted} />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}
