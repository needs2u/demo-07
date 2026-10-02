import { View, Text, ScrollView, TextInput, StyleSheet, TouchableOpacity, KeyboardAvoidingView, Platform, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { VoiceSearchButton } from '../../components/VoiceSearchButton';
import { colors, globalStyles } from './b2bStyles';
import B2BBusinessCard from '../../components/b2b/B2BBusinessCard';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useBottomTabBarClearance } from '../../lib/tabBarShared';
import { useResponsive } from '../../lib/useResponsive';
import apiClient from '../../api/client';
import { useFocusEffect } from '@react-navigation/native';
import React, { useState, useEffect, useCallback, useMemo } from 'react';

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

const getDistanceInKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

export default function B2BSearchScreen({ route, navigation }: any) {
  const tabBarClearance = useBottomTabBarClearance();
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;

  const { subcategories, loadSubcategories, userCoordinates } = useStore(
    useShallow((state) => ({
      subcategories: state.subcategories,
      loadSubcategories: state.loadSubcategories,
      userCoordinates: state.userCoordinates,
    }))
  );

  const [businesses, setBusinesses] = useState<any[]>([]);
  const [loadError, setLoadError] = useState(false);

  // Filter States
  const initialCategory = route?.params?.category || 'All';
  const [activeFilter, setActiveFilter] = useState(initialCategory);
  const [searchQuery, setSearchQuery] = useState(route?.params?.query || '');
  const [verificationFilter, setVerificationFilter] = useState<'all' | 'verified' | 'unverified'>('all');
  const [locationFilter, setLocationFilter] = useState<string>('All');
  const [areaSearchQuery, setAreaSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('default');
  // Filters container was always visible under the search bar, permanently
  // taking up screen space even when nobody wants to filter — now hidden by
  // default behind a Filters button, matching how a "filters" affordance
  // normally works (tap to reveal, not a fixed permanent panel).
  const [showFilters, setShowFilters] = useState(false);

  // Dropdown open modals/menus
  const [openDropdown, setOpenDropdown] = useState<'verification' | 'location' | 'sort' | null>(null);

  const fetchBusinesses = async () => {
    try {
      const res = await apiClient.get('/b2b');
      if (res.data && Array.isArray(res.data)) {
        setBusinesses(res.data);
        setLoadError(false);
      }
    } catch (error) {
      console.warn('Failed to fetch businesses from API:', error);
      setLoadError(true);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadSubcategories('b2b');
      fetchBusinesses();
    }, [])
  );

  useEffect(() => {
    if (route?.params?.category) {
      setActiveFilter(route.params.category);
    }
  }, [route?.params?.category]);

  useEffect(() => {
    if (route?.params?.query) {
      setSearchQuery(route.params.query);
    }
  }, [route?.params?.query]);

  const b2bSubcategories = subcategories.filter(s => s.categoryId === 'b2b');
  const activeB2bSubcats = b2bSubcategories.length > 0 ? b2bSubcategories : fallbackB2bSubcategories;

  const getDynamicFilters = () => {
    const list = ['All'];
    activeB2bSubcats.forEach(s => {
      if (!list.includes(s.name)) {
        list.push(s.name);
      }
    });
    businesses.forEach(biz => {
      if (biz.category && !list.some(name => name.toLowerCase().trim() === biz.category.toLowerCase().trim())) {
        list.push(biz.category);
      }
    });
    return list;
  };

  const filters = getDynamicFilters();

  const availableAreas = useMemo(() => {
    const set = new Set<string>();
    businesses.forEach(b => {
      if (b.location && typeof b.location === 'string') {
        const parts = b.location.split(',').map((s: string) => s.trim()).filter(Boolean);
        parts.forEach((part: string) => {
          if (part.length > 2 && !/^\d+$/.test(part)) {
            set.add(part);
          }
        });
        set.add(b.location.trim());
      }
    });
    return ['All', ...Array.from(set).slice(0, 15)];
  }, [businesses]);

  const activeFilterCount = (activeFilter !== 'All' ? 1 : 0) +
    (verificationFilter !== 'all' ? 1 : 0) +
    (locationFilter !== 'All' ? 1 : 0) +
    (areaSearchQuery.trim().length > 0 ? 1 : 0) +
    (sortBy !== 'default' ? 1 : 0);

  const clearAllFilters = () => {
    setActiveFilter('All');
    setVerificationFilter('all');
    setLocationFilter('All');
    setAreaSearchQuery('');
    setSortBy('default');
    setSearchQuery('');
  };

  const isCategoryMatch = (bizCategory: string, filterName: string) => {
    if (!bizCategory || !filterName) return false;
    const normBiz = bizCategory.toLowerCase().trim().replace(/[^a-z0-9]/g, '');
    const normFilter = filterName.toLowerCase().trim().replace(/[^a-z0-9]/g, '');
    if (normBiz === normFilter) return true;
    if (normBiz.includes(normFilter) || normFilter.includes(normBiz)) return true;
    const subcat = activeB2bSubcats.find(s => s.name.toLowerCase().trim() === filterName.toLowerCase().trim());
    if (subcat) {
      const normSubcatId = subcat.id.toLowerCase().trim().replace(/[^a-z0-9]/g, '');
      if (normBiz === normSubcatId || normBiz.includes(normSubcatId) || normSubcatId.includes(normBiz)) {
        return true;
      }
    }
    return false;
  };

  const filteredBusinesses = businesses
    .map(b => {
      let distanceKm: number | null = null;
      if (userCoordinates && b.lat != null && b.lng != null) {
        distanceKm = getDistanceInKm(userCoordinates.latitude, userCoordinates.longitude, Number(b.lat), Number(b.lng));
      }
      return {
        ...b,
        image: b.images?.[0] || b.image || 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&q=80&w=600',
        distanceKm,
      };
    })
    .filter(b => {
      const matchesCategory = activeFilter === 'All' || isCategoryMatch(b.category, activeFilter);
      const matchesSearch = !searchQuery ||
        b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (b.description && b.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (b.category && b.category.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (b.location && b.location.toLowerCase().includes(searchQuery.toLowerCase()));

      let matchesVerified = true;
      if (verificationFilter === 'verified') {
        matchesVerified = Boolean(b.isVerified || b.verified);
      } else if (verificationFilter === 'unverified') {
        matchesVerified = !b.isVerified && !b.verified;
      }

      let matchesLocation = true;
      if (locationFilter === '5km') {
        matchesLocation = b.distanceKm !== null ? b.distanceKm <= 5 : true;
      } else if (locationFilter === '10km') {
        matchesLocation = b.distanceKm !== null ? b.distanceKm <= 10 : true;
      } else if (locationFilter === '25km') {
        matchesLocation = b.distanceKm !== null ? b.distanceKm <= 25 : true;
      } else if (locationFilter === '50km') {
        matchesLocation = b.distanceKm !== null ? b.distanceKm <= 50 : true;
      } else if (locationFilter !== 'All') {
        matchesLocation = (b.location || '').toLowerCase().includes(locationFilter.toLowerCase());
      }

      if (matchesLocation && areaSearchQuery.trim().length > 0) {
        matchesLocation = (b.location || '').toLowerCase().includes(areaSearchQuery.trim().toLowerCase());
      }

      return matchesCategory && matchesSearch && matchesVerified && matchesLocation;
    })
    .sort((a, b) => {
      if (sortBy === 'name_asc') return (a.name || '').localeCompare(b.name || '');
      if (sortBy === 'name_desc') return (b.name || '').localeCompare(a.name || '');
      if (sortBy === 'nearest' && a.distanceKm !== null && b.distanceKm !== null) {
        return a.distanceKm - b.distanceKm;
      }
      return 0;
    });

  const getVerificationLabel = () => {
    if (verificationFilter === 'verified') return 'Verified';
    if (verificationFilter === 'unverified') return 'Unverified';
    return 'Status: All';
  };

  const getLocationLabel = () => {
    if (locationFilter === '5km') return 'Near Me (<5 km)';
    if (locationFilter === '10km') return 'Within 10 km';
    if (locationFilter === '25km') return 'Within 25 km';
    if (locationFilter === '50km') return 'Within 50 km';
    if (locationFilter !== 'All') return locationFilter;
    return 'Location: All';
  };

  const getSortLabel = () => {
    if (sortBy === 'name_asc') return 'Sort: A-Z';
    if (sortBy === 'name_desc') return 'Sort: Z-A';
    if (sortBy === 'nearest') return 'Sort: Nearest';
    return 'Sort: Default';
  };

  return (
    <SafeAreaView style={globalStyles.container}>
      {/* Header with Search & Filters Container */}
      <View style={[styles.header, centerOnTablet]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <LucideIcon name="ArrowLeft" size={24} color={colors.textMain} />
          </TouchableOpacity>
          <Text style={[globalStyles.heading1, { marginLeft: 10 }]}>Search B2B</Text>
        </View>

        {/* Main Search Input + Filters Toggle */}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={[styles.searchContainer, { flex: 1, marginRight: 8 }]}>
            <View style={{ marginRight: 6 }}>
              <LucideIcon name="Search" size={20} color={colors.textMuted} />
            </View>
            <TextInput
              style={styles.searchInput}
              placeholder="Search businesses or products..."
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 4 }}>
                <LucideIcon name="X" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            )}
            <VoiceSearchButton
              onResult={setSearchQuery}
              size={18}
              placeholderHint="Say a business or product..."
              sampleSuggestions={['Textiles', 'Machinery', 'Electronics', 'Packaging', 'Furniture']}
            />
          </View>

          <TouchableOpacity
            onPress={() => setShowFilters(prev => !prev)}
            style={[styles.filtersToggleBtn, showFilters && styles.filtersToggleBtnActive]}
          >
            <LucideIcon name="SlidersHorizontal" size={16} color={showFilters ? '#ffffff' : colors.primary} />
            <Text style={[styles.filtersToggleText, showFilters && styles.filtersToggleTextActive]}>Filters</Text>
            {activeFilterCount > 0 && (
              <View style={styles.filtersToggleBadge}>
                <Text style={styles.filtersToggleBadgeText}>{activeFilterCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Filters panel — hidden until the Filters button above is tapped */}
        {showFilters && (
        <View style={styles.filtersContainerCard}>
          {/* Row 1: Dropdown Action Buttons */}
          <View style={styles.dropdownRow}>
            {/* Location Dropdown Trigger */}
            <TouchableOpacity
              style={[styles.dropdownTriggerBtn, locationFilter !== 'All' && styles.dropdownTriggerBtnActive]}
              onPress={() => setOpenDropdown(openDropdown === 'location' ? null : 'location')}
            >
              <LucideIcon name="MapPin" size={14} color={locationFilter !== 'All' ? '#ffffff' : colors.primary} />
              <Text style={[styles.dropdownTriggerText, locationFilter !== 'All' && styles.dropdownTriggerTextActive]} numberOfLines={1}>
                {getLocationLabel()}
              </Text>
              <LucideIcon name="ChevronDown" size={14} color={locationFilter !== 'All' ? '#ffffff' : colors.textMuted} />
            </TouchableOpacity>

            {/* Verification Dropdown Trigger */}
            <TouchableOpacity
              style={[styles.dropdownTriggerBtn, verificationFilter !== 'all' && styles.dropdownTriggerBtnActive]}
              onPress={() => setOpenDropdown(openDropdown === 'verification' ? null : 'verification')}
            >
              <LucideIcon name="ShieldCheck" size={14} color={verificationFilter !== 'all' ? '#ffffff' : colors.primary} />
              <Text style={[styles.dropdownTriggerText, verificationFilter !== 'all' && styles.dropdownTriggerTextActive]}>
                {getVerificationLabel()}
              </Text>
              <LucideIcon name="ChevronDown" size={14} color={verificationFilter !== 'all' ? '#ffffff' : colors.textMuted} />
            </TouchableOpacity>

            {/* Sort Dropdown Trigger */}
            <TouchableOpacity
              style={[styles.dropdownTriggerBtn, sortBy !== 'default' && styles.dropdownTriggerBtnActive]}
              onPress={() => setOpenDropdown(openDropdown === 'sort' ? null : 'sort')}
            >
              <LucideIcon name="ArrowUpDown" size={14} color={sortBy !== 'default' ? '#ffffff' : colors.primary} />
              <Text style={[styles.dropdownTriggerText, sortBy !== 'default' && styles.dropdownTriggerTextActive]}>
                {getSortLabel()}
              </Text>
              <LucideIcon name="ChevronDown" size={14} color={sortBy !== 'default' ? '#ffffff' : colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Area / Locality Search Input & Quick Chips */}
          <View style={{ marginTop: 10 }}>
            <View style={styles.areaInputBox}>
              <LucideIcon name="MapPin" size={15} color={colors.textMuted} />
              <TextInput
                style={styles.areaInput}
                placeholder="Search specific locality (e.g. Madhapur, Gachibowli)..."
                placeholderTextColor={colors.textMuted}
                value={areaSearchQuery}
                onChangeText={setAreaSearchQuery}
              />
              {areaSearchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setAreaSearchQuery('')}>
                  <LucideIcon name="X" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              )}
              <VoiceSearchButton
                onResult={setAreaSearchQuery}
                placeholderHint="Say a locality e.g. Madhapur"
                sampleSuggestions={[]}
              />
            </View>

            {availableAreas.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {availableAreas.map(area => (
                    <TouchableOpacity
                      key={area}
                      style={[styles.smallChip, locationFilter === area && styles.smallChipActive]}
                      onPress={() => setLocationFilter(locationFilter === area ? 'All' : area)}
                    >
                      <Text style={[styles.smallChipText, locationFilter === area && styles.smallChipTextActive]}>{area}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            )}
          </View>

          {/* Reset button bar if active filters exist */}
          {activeFilterCount > 0 && (
            <View style={styles.resetRow}>
              <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>
                {activeFilterCount} filter{activeFilterCount > 1 ? 's' : ''} applied
              </Text>
              <TouchableOpacity onPress={clearAllFilters} style={styles.resetBtn}>
                <LucideIcon name="RotateCcw" size={13} color={colors.danger} />
                <Text style={styles.resetBtnText}>Reset Filters</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
        )}
      </View>

      {/* Categories Horizontal Scroll Bar */}
      <View style={{ backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 10 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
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

      {/* Main Results View */}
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
              <Text style={styles.emptyText}>Try adjusting your filters or search terms.</Text>
              <TouchableOpacity
                style={[globalStyles.btnOutline, { marginTop: 20 }]}
                onPress={clearAllFilters}
              >
                <Text style={globalStyles.btnOutlineText}>Clear All Filters</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Dropdown Selection Modal / Bottom Sheet */}
      <Modal visible={openDropdown !== null} transparent animationType="fade" onRequestClose={() => setOpenDropdown(null)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setOpenDropdown(null)}>
          <View style={styles.modalContentCard}>
            {openDropdown === 'location' && (
              <View>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Select Location / Distance</Text>
                  <TouchableOpacity onPress={() => setOpenDropdown(null)}>
                    <LucideIcon name="X" size={20} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
                {[
                  { id: 'All', label: 'All Locations' },
                  { id: '5km', label: 'Near Me (< 5 km)' },
                  { id: '10km', label: 'Within 10 km' },
                  { id: '25km', label: 'Within 25 km' },
                  { id: '50km', label: 'Within 50 km' },
                ].map(opt => (
                  <TouchableOpacity
                    key={opt.id}
                    style={[styles.modalOptionRow, locationFilter === opt.id && styles.modalOptionRowActive]}
                    onPress={() => { setLocationFilter(opt.id); setOpenDropdown(null); }}
                  >
                    <Text style={[styles.modalOptionText, locationFilter === opt.id && styles.modalOptionTextActive]}>{opt.label}</Text>
                    {locationFilter === opt.id && <LucideIcon name="Check" size={18} color={colors.primary} />}
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {openDropdown === 'verification' && (
              <View>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Verification Status</Text>
                  <TouchableOpacity onPress={() => setOpenDropdown(null)}>
                    <LucideIcon name="X" size={20} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
                {[
                  { id: 'all', label: 'All Statuses (Verified & Unverified)' },
                  { id: 'verified', label: 'Verified Businesses Only' },
                  { id: 'unverified', label: 'Unverified Businesses Only' },
                ].map(opt => (
                  <TouchableOpacity
                    key={opt.id}
                    style={[styles.modalOptionRow, verificationFilter === opt.id && styles.modalOptionRowActive]}
                    onPress={() => { setVerificationFilter(opt.id as any); setOpenDropdown(null); }}
                  >
                    <Text style={[styles.modalOptionText, verificationFilter === opt.id && styles.modalOptionTextActive]}>{opt.label}</Text>
                    {verificationFilter === opt.id && <LucideIcon name="Check" size={18} color={colors.primary} />}
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {openDropdown === 'sort' && (
              <View>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Sort Results</Text>
                  <TouchableOpacity onPress={() => setOpenDropdown(null)}>
                    <LucideIcon name="X" size={20} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
                {[
                  { id: 'default', label: 'Default' },
                  { id: 'nearest', label: 'Nearest First' },
                  { id: 'name_asc', label: 'Name (A to Z)' },
                  { id: 'name_desc', label: 'Name (Z to A)' },
                ].map(opt => (
                  <TouchableOpacity
                    key={opt.id}
                    style={[styles.modalOptionRow, sortBy === opt.id && styles.modalOptionRowActive]}
                    onPress={() => { setSortBy(opt.id); setOpenDropdown(null); }}
                  >
                    <Text style={[styles.modalOptionText, sortBy === opt.id && styles.modalOptionTextActive]}>{opt.label}</Text>
                    {sortBy === opt.id && <LucideIcon name="Check" size={18} color={colors.primary} />}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 14,
    backgroundColor: colors.surface,
  },
  backBtn: {
    padding: 4,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 28,
    borderWidth: 2,
    borderColor: 'rgba(8, 50, 129, 0.25)',
    paddingHorizontal: 16,
    height: 50,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  filtersToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 50,
    paddingHorizontal: 14,
    borderRadius: 28,
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: 'rgba(8, 50, 129, 0.25)',
  },
  filtersToggleBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filtersToggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
    marginLeft: 6,
  },
  filtersToggleTextActive: {
    color: '#ffffff',
  },
  filtersToggleBadge: {
    marginLeft: 6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  filtersToggleBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#ffffff',
  },
  searchInput: {
    flex: 1,
    height: '100%',
    marginLeft: 6,
    fontSize: 15,
    color: colors.textMain,
  },
  filtersContainerCard: {
    marginTop: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  dropdownRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dropdownTriggerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    gap: 4,
  },
  dropdownTriggerBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dropdownTriggerText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMain,
  },
  dropdownTriggerTextActive: {
    color: '#FFFFFF',
  },
  areaInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 10,
    height: 38,
  },
  areaInput: {
    flex: 1,
    height: '100%',
    marginLeft: 6,
    fontSize: 13,
    color: colors.textMain,
  },
  smallChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  smallChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  smallChipText: {
    fontSize: 11,
    color: colors.textMain,
    fontWeight: '600',
  },
  smallChipTextActive: {
    color: '#FFFFFF',
  },
  resetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  resetBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.danger,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 8,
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
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContentCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textMain,
  },
  modalOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 4,
  },
  modalOptionRowActive: {
    backgroundColor: colors.primaryLight,
  },
  modalOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textMain,
  },
  modalOptionTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
});

