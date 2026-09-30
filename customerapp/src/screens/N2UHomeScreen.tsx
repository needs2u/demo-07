import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../components/LucideIcon';
import { getServiceIcon } from '../constants/ServiceIcons';
import { MainTabScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import apiClient from '../api/client';
import { useResponsive } from '../lib/useResponsive';

export default function N2UHomeScreen({ navigation }: MainTabScreenProps<'N2UTab'>) {
  const { cart } = useStore(
    useShallow((state) => ({ cart: state.cart }))
  );
  // Card width used to come from a module-scope Dimensions.get('window')
  // snapshot baked into a fixed 3-column StyleSheet width — stale on
  // rotation/fold and always 3 columns even on a tablet. useResponsive()
  // re-renders on resize and widens the grid on larger screens instead.
  const { width: screenWidth, isTablet, isLargeTablet } = useResponsive();
  const n2uGridColumns = isLargeTablet ? 5 : isTablet ? 4 : 3;
  const n2uCardWidth = (screenWidth - 40 - (n2uGridColumns - 1) * 12) / n2uGridColumns;
  const [activeTab, setActiveTab] = useState('all');
  const [b2bCategories, setB2bCategories] = useState<any[]>([]);
  const [loadingCats, setLoadingCats] = useState(true);

  useEffect(() => {
    apiClient.get('/categories')
      .then(res => {
        const n2uCats = res.data
          .filter((c: any) => (c._id || c.id || '').startsWith('b2b-'))
          .map((c: any) => ({
            id: c._id || c.id,
            name: c.title,
            icon: c.icon || 'ShoppingBag'
          }));
        setB2bCategories(n2uCats);
        setLoadingCats(false);
      })
      .catch(err => {
        console.error('Error fetching N2U categories:', err);
        setLoadingCats(false);
      });
  }, []);

  const handleCategoryPress = (category: typeof b2bCategories[0]) => {
    navigation.navigate('N2UCategories', { categoryId: category.id, categoryName: category.name });
  };

  const handleViewAll = () => {
    if (b2bCategories.length > 0) {
      navigation.navigate('N2UCategories', { categoryId: b2bCategories[0].id, categoryName: b2bCategories[0].name });
    }
  };

  const filterTabs = [
    { id: 'all', name: 'All', icon: 'LayoutGrid' },
    ...b2bCategories.map(cat => ({ id: cat.id, name: cat.name, icon: cat.icon }))
  ];

  // Simple filter logic for demonstration based on the tabs. In reality, this would filter by category tags/IDs.
  const displayedCategories = b2bCategories.filter(cat => {
    if (activeTab === 'all') return true;
    return cat.id === activeTab;
  });

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Top Header Bar */}
      <View style={styles.topHeader}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginRight: 12 }}>
            <LucideIcon name="ArrowLeft" size={24} color="#083281" />
          </TouchableOpacity>
          <Text style={styles.topHeaderTitle}>N2U</Text>
        </View>
        <TouchableOpacity 
          onPress={() => navigation.navigate('Cart')}
          style={styles.cartButton}
        >
          <LucideIcon name="ShoppingCart" size={20} color="#FFFFFF" />
          {cart && cart.length > 0 && (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{cart.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Browse Categories</Text>
        <TouchableOpacity onPress={handleViewAll}>
          <Text style={styles.viewAllText}>View All</Text>
        </TouchableOpacity>
      </View>

      {/* Filter Tabs */}
      <View style={styles.tabsWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsContainer}>
          {filterTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.tabButton, isActive && styles.tabButtonActive]}
                onPress={() => setActiveTab(tab.id)}
                activeOpacity={0.7}
              >
                <LucideIcon 
                  name={tab.icon as any} 
                  size={22} 
                  color={isActive ? '#10B981' : '#94a3b8'} 
                />
                <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                  {tab.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Main Grid Content Area (White Background) */}
      <View style={styles.mainContentArea}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <View style={styles.grid}>
            {displayedCategories.map((cat) => (
              <TouchableOpacity 
                key={cat.id}
                style={[styles.card, { width: n2uCardWidth }]}
                onPress={() => handleCategoryPress(cat)}
                activeOpacity={0.8}
              >
                <View style={styles.iconCircle}>
                  <Image source={{ uri: getServiceIcon(cat.id) }} style={{ width: 28, height: 28 }} contentFit="contain" />
                </View>
                <Text style={styles.cardText} numberOfLines={2}>
                  {cat.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#e6f3fb', // Light blue background for the top area matching the image
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  topHeaderTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#083281',
  },
  cartButton: {
    padding: 8,
    backgroundColor: '#1D4ED8',
    borderRadius: 20,
    position: 'relative',
  },
  cartBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#ef4444',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: 'bold',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 15,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0f172a',
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1e40af',
  },
  tabsWrapper: {
    height: 68,
  },
  tabsContainer: {
    paddingHorizontal: 15,
    alignItems: 'flex-end',
  },
  tabButton: {
    width: 72,
    height: 68,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 5,
    paddingBottom: 5,
  },
  tabButtonActive: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
    marginTop: 6,
  },
  tabTextActive: {
    color: '#10B981',
    fontWeight: 'bold',
  },
  mainContentArea: {
    flex: 1,
    backgroundColor: '#ffffff', // White container below tabs
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 25,
    paddingBottom: 100,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 15,
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#64748b',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  iconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  cardText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1e293b',
    textAlign: 'center',
    minHeight: 32,
  },
});
