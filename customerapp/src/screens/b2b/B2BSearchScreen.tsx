import { View, Text, ScrollView, TextInput, StyleSheet, TouchableOpacity, Platform, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { colors, globalStyles } from './b2bStyles';
import B2BBusinessCard from '../../components/b2b/B2BBusinessCard';
import { useStore } from '../../store/useStore';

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
  const { subcategories, loadSubcategories } = useStore();
  const [businesses, setBusinesses] = useState<any[]>([]);

  const fetchBusinesses = async () => {
    try {
      const res = await apiClient.get('/b2b');
      if (res.data && Array.isArray(res.data)) {
        setBusinesses(res.data);
      }
    } catch (error) {
      console.warn('Failed to fetch businesses from API:', error);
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

  const filters = ['All', ...activeB2bSubcats.map(s => s.name)];

  const initialCategory = route?.params?.category || 'All';
  const [activeFilter, setActiveFilter] = useState(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setActiveFilter(route?.params?.category || 'All');
  }, [route?.params?.category]);

  const filteredBusinesses = businesses.map(b => ({
    ...b,
    image: b.images?.[0] || b.image || 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&q=80&w=600'
  })).filter(b => {
    const matchesCategory = activeFilter === 'All' || b.category === activeFilter;
    const matchesSearch = b.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const isEmbedded = route?.params?.embedded;
  const ContainerComponent = isEmbedded ? View : SafeAreaView;

  return (
    <ContainerComponent style={globalStyles.container}>
      <View style={styles.header}>
        {!isEmbedded ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 15 }}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
              <LucideIcon name="ArrowLeft" size={24} color={colors.textMain} />
            </TouchableOpacity>
            <Text style={globalStyles.heading1}>Search B2B</Text>
          </View>
        ) : (
          <Text style={[globalStyles.heading1, { marginBottom: 15 }]}>Search B2B</Text>
        )}
        <View style={styles.searchContainer}>
          <LucideIcon name="Search" size={20} color={colors.textMuted} />
          <TextInput 
            style={styles.searchInput} 
            placeholder="Search businesses..." 
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          <TouchableOpacity>
            <LucideIcon name="SlidersHorizontal" size={24} color={colors.primary} />
          </TouchableOpacity>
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

      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={styles.resultsContainer}>
        <Text style={styles.resultsCount}>{filteredBusinesses.length} results found</Text>
        
        {filteredBusinesses.length > 0 ? (
          <View style={styles.resultsGrid}>
            {filteredBusinesses.map(business => (
              <View key={business.id} style={styles.gridCardWrapper}>
                <B2BBusinessCard 
                  business={business} 
                  onPress={() => navigation.navigate('B2BProfile', { id: business.id, business })}
                  compact
                />
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <LucideIcon name="Building" size={60} color={colors.textMuted} />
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
    </ContainerComponent>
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
    backgroundColor: colors.background,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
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
    paddingBottom: 40,
  },
  resultsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  gridCardWrapper: {
    width: Platform.OS === 'web' ? 'calc(25% - 12px)' : '48%',
  } as any,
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
