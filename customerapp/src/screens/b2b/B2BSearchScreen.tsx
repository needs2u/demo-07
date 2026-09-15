import { View, Text, ScrollView, TextInput, StyleSheet, TouchableOpacity, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { colors, globalStyles } from './b2bStyles';
import B2BBusinessCard from '../../components/b2b/B2BBusinessCard';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useBottomTabBarClearance } from '../../lib/tabBarShared';
import { useResponsive } from '../../lib/useResponsive';

const fallbackB2bSubcategories = [
  { id: 'b2b-pharmaceuticals', name: 'Pharmaceuticals', icon: 'flask-outline' },
  { id: 'b2b-electronics', name: 'Electronics', icon: 'hardware-chip-outline' },
  { id: 'b2b-textiles', name: 'Textiles', icon: 'shirt-outline' },
  { id: 'b2b-agriculture', name: 'Agriculture', icon: 'leaf-outline' },
  { id: 'b2b-machinery', name: 'Machinery', icon: 'construct-outline' },
  { id: 'b2b-furniture', name: 'Furniture', icon: 'bed-outline' },
  { id: 'b2b-solar-renewable', name: 'Solar & Renewable', icon: 'sunny-outline' },
  { id: 'b2b-medical-equipment', name: 'Medical Equipment', icon: 'medkit-outline' },
  { id: 'b2b-jewellery', name: 'Jewellery', icon: 'diamond-outline' },
  { id: 'b2b-toys', name: 'Toys', icon: 'cube-outline' },
  { id: 'b2b-packaging', name: 'Packaging', icon: 'cube' },
  { id: 'b2b-food-processing', name: 'Food Processing', icon: 'restaurant-outline' },
  { id: 'b2b-software-ai', name: 'Software & AI', icon: 'code-slash-outline' },
  { id: 'b2b-healthcare', name: 'Healthcare', icon: 'fitness-outline' },
  { id: 'b2b-medical-coding-bpo', name: 'Medical Coding / BPO', icon: 'headset-outline' },
  { id: 'b2b-logistics-freight', name: 'Logistics & Freight', icon: 'bus-outline' },
  { id: 'b2b-legal-ca', name: 'Legal & CA', icon: 'scale-outline' },
  { id: 'b2b-education-training', name: 'Education & Training', icon: 'school-outline' }
];

import apiClient from '../../api/client';

import { useFocusEffect } from '@react-navigation/native';
import React, { useState, useEffect, useCallback } from 'react';

export default function B2BSearchScreen({ route, navigation }: any) {
  // This screen is a Tab.Screen, so the redesigned flush bottom bar sits
  // over its content — had only a static `padding: 20`, letting the last
  // result sit under/behind the bar.
  const tabBarClearance = useBottomTabBarClearance();
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const { subcategories, loadSubcategories } = useStore(
    useShallow((state) => ({
      subcategories: state.subcategories,
      loadSubcategories: state.loadSubcategories,
    }))
  );
  const [businesses, setBusinesses] = useState<any[]>([]);
  const [loadError, setLoadError] = useState(false);

  const fetchBusinesses = async () => {
    try {
      const res = await apiClient.get('/b2b');
      if (res.data && Array.isArray(res.data)) {
        setBusinesses(res.data);
        setLoadError(false);
      }
    } catch (error) {
      console.warn('Failed to fetch businesses from API:', error);
      // Was silently swallowed — a failed load rendered identically to a
      // genuine "0 results found", with no way to tell the two apart or
      // retry.
      setLoadError(true);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadSubcategories('b2b');
      fetchBusinesses();
    }, [])
  );

  const b2bSubcategories = subcategories.filter(s => s.categoryId === 'b2b');
  const activeB2bSubcats = b2bSubcategories.length > 0 ? b2bSubcategories : fallbackB2bSubcategories;

  const getDynamicFilters = () => {
    const list = ['All'];
    
    // Add predefined ones first
    activeB2bSubcats.forEach(s => {
      if (!list.includes(s.name)) {
        list.push(s.name);
      }
    });
    
    // Add any custom ones from businesses
    businesses.forEach(biz => {
      if (biz.category && !list.some(name => name.toLowerCase().trim() === biz.category.toLowerCase().trim())) {
        list.push(biz.category);
      }
    });
    
    return list;
  };

  const filters = getDynamicFilters();

  // Initialize from route params or fallback to 'All'
  const initialCategory = route?.params?.category || 'All';
  const [activeFilter, setActiveFilter] = useState(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');

  // Update activeFilter if the tab is pressed again with a new parameter
  useEffect(() => {
    if (route?.params?.category) {
      setActiveFilter(route.params.category);
    }
  }, [route?.params?.category]);

  const isCategoryMatch = (bizCategory: string, filterName: string) => {
    if (!bizCategory || !filterName) return false;
    
    const normBiz = bizCategory.toLowerCase().trim().replace(/[^a-z0-9]/g, '');
    const normFilter = filterName.toLowerCase().trim().replace(/[^a-z0-9]/g, '');
    
    // 1. Exact string match after cleaning
    if (normBiz === normFilter) return true;
    
    // 2. Substring match
    if (normBiz.includes(normFilter) || normFilter.includes(normBiz)) return true;
    
    // 3. Subcategory ID to Subcategory Name resolution
    const subcat = activeB2bSubcats.find(s => s.name.toLowerCase().trim() === filterName.toLowerCase().trim());
    if (subcat) {
      const normSubcatId = subcat.id.toLowerCase().trim().replace(/[^a-z0-9]/g, '');
      if (normBiz === normSubcatId || normBiz.includes(normSubcatId) || normSubcatId.includes(normBiz)) {
        return true;
      }
    }

    return false;
  };

  const filteredBusinesses = businesses.map(b => ({
    ...b,
    image: b.images?.[0] || b.image || 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&q=80&w=600'
  })).filter(b => {
    const matchesCategory = activeFilter === 'All' || isCategoryMatch(b.category, activeFilter);
    const matchesSearch = b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (b.description && b.description.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  return (
    <SafeAreaView style={globalStyles.container}>
      <View style={[styles.header, centerOnTablet]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 15 }}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <LucideIcon name="ArrowLeft" size={24} color={colors.textMain} />
          </TouchableOpacity>
          <Text style={globalStyles.heading1}>Search B2B</Text>
        </View>
        <View style={styles.searchContainer}>
          <View style={{ marginRight: 6 }}>
            <LucideIcon name="Search" size={20} color={colors.textMuted} />
          </View>
          <TextInput
            style={styles.searchInput}
            placeholder="Search businesses..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 4 }}>
              <LucideIcon name="X" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
          <View style={styles.filterContainer}>
            {filters.map(filter => (
              <TouchableOpacity 
                key={filter} 
                style={[styles.filterChip, activeFilter === filter && styles.filterChipActive]}
                onPress={() => setActiveFilter(filter)}
              >
                <Text style={[styles.filterText, activeFilter === filter && styles.filterTextActive]}>{filter}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
        <ScrollView showsVerticalScrollIndicator={false} style={[styles.resultsContainer, centerOnTablet]} contentContainerStyle={{ paddingBottom: tabBarClearance }}>
          <Text style={styles.resultsCount}>{filteredBusinesses.length} results found</Text>

          {filteredBusinesses.length > 0 ? (
            filteredBusinesses.map(business => (
              <B2BBusinessCard
                key={business.id}
                business={business}
                onPress={() => navigation.navigate('B2BProfile', { id: business.id, business })}
              />
            ))
          ) : loadError ? (
            <View style={styles.emptyState}>
              <LucideIcon name="AlertTriangle" size={60} color={colors.danger} />
              <Text style={styles.emptyTitle}>Couldn't load businesses</Text>
              <Text style={styles.emptyText}>Check your connection and try again.</Text>
              <TouchableOpacity
                style={[globalStyles.btnOutline, { marginTop: 20 }]}
                onPress={fetchBusinesses}
              >
                <Text style={globalStyles.btnOutlineText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.emptyState}>
              <LucideIcon name="Briefcase" size={60} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>No businesses found</Text>
              <Text style={styles.emptyText}>Try selecting a different category or adjusting your search.</Text>
              <TouchableOpacity
                style={[globalStyles.btnOutline, { marginTop: 20 }]}
                onPress={() => setActiveFilter('All')}
              >
                <Text style={globalStyles.btnOutlineText}>View All Categories</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    padding: 20,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    padding: 5,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 28,
    borderWidth: 2,
    borderColor: 'rgba(8, 50, 129, 0.3)',
    paddingHorizontal: 20,
    height: 54,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 5,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    marginLeft: 8,
    fontSize: 16,
    color: colors.textMain,
  },
  filterScroll: {
    backgroundColor: colors.surface,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingRight: 40,
    gap: 10,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {
    color: colors.textMain,
    fontWeight: '600',
  },
  filterTextActive: {
    color: '#fff',
  },
  resultsContainer: {
    padding: 20,
  },
  resultsCount: {
    color: colors.textMuted,
    marginBottom: 16,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.textMain,
    marginTop: 15,
  },
  emptyText: {
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: '80%',
  }
});
