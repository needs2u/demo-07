import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, useWindowDimensions, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { Image } from 'expo-image';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LucideIcon } from '../components/LucideIcon';
import apiClient, { resolveImageUrl } from '../api/client';
import { VoiceSearchModal } from '../components/VoiceSearchModal';

type Props = NativeStackScreenProps<RootStackParamList, 'N2UCategories'>;

export default function N2UCategoriesScreen({ route, navigation }: Props) {
  const { categoryId, categoryName } = route.params || {};
  // Was a module-scope Dimensions.get('window') snapshot baked into a fixed
  // 3-column StyleSheet width — never updated on rotation/fold, and never
  // added more columns on a tablet. useWindowDimensions() re-renders live,
  // and the column count now scales with the actual space left after the
  // 90px sidebar + 40px content padding.
  const { width } = useWindowDimensions();
  const mainAreaWidth = width - 90 - 40;
  const n2uColumns = mainAreaWidth >= 700 ? 5 : mainAreaWidth >= 500 ? 4 : 3;
  const n2uGridItemWidth = (mainAreaWidth - 10 * (n2uColumns - 1)) / n2uColumns;

  const [b2bCategories, setB2bCategories] = useState<any[]>([]);
  const [selectedCatId, setSelectedCatId] = useState(categoryId || '');
  const [searchQuery, setSearchQuery] = useState('');
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  
  const [products, setProducts] = useState<any[]>([]);
  const [loadingCats, setLoadingCats] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);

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
        if (!selectedCatId && n2uCats.length > 0) {
          setSelectedCatId(n2uCats[0].id);
        }
      })
      .catch(err => {
        console.error('Error fetching N2U categories:', err);
        setLoadingCats(false);
      });
  }, []);

  useEffect(() => {
    if (selectedCatId) {
      setLoadingProducts(true);
      apiClient.get(`/categories/${selectedCatId}/subcategories`)
        .then(res => {
          setProducts(res.data);
          setLoadingProducts(false);
        })
        .catch(err => {
          console.error('Error fetching N2U products:', err);
          setLoadingProducts(false);
        });
    }
  }, [selectedCatId]);

  const selectedCategory = b2bCategories.find(c => c.id === selectedCatId) || b2bCategories[0] || {};
  
  const filteredProducts = products.filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.content}>
        
        {/* Left Sidebar */}
        <View style={styles.sidebar}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#ffffff" />
          </TouchableOpacity>

          {loadingCats ? (
            <ActivityIndicator size="small" color="#ffffff" style={{ marginTop: 20 }} />
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sidebarScroll}>
              {b2bCategories.map((cat) => {
                const isSelected = cat.id === selectedCatId;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={[
                      styles.sidebarItem,
                      isSelected && styles.sidebarItemSelected
                    ]}
                    onPress={() => setSelectedCatId(cat.id)}
                  >
                    <View style={{ width: 28, height: 28, justifyContent: 'center', alignItems: 'center' }}>
                      <LucideIcon name={cat.icon as any} size={22} color={isSelected ? "#083281" : "#ffffff"} />
                    </View>
                    <Text style={[
                      styles.sidebarText,
                      isSelected && styles.sidebarTextSelected
                    ]}>
                      {cat.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* Right Main Content Area */}
        <View style={styles.mainArea}>
          <View style={styles.mainAreaInner}>
            
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.headerTitle}>{selectedCategory.name || 'Loading...'}</Text>
              <TouchableOpacity style={styles.cartButton}>
                <Ionicons name="cart-outline" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>

            {/* Search Bar */}
            <View style={styles.searchContainer}>
              <Ionicons name="search" size={20} color="#94a3b8" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search products"
                placeholderTextColor="#94a3b8"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 ? (
                <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 4 }}>
                  <LucideIcon name="X" size={16} color="#94a3b8" />
                </TouchableOpacity>
              ) : null}
              {/* Mic (voice search) button disabled — kept commented, not deleted.
              <TouchableOpacity onPress={() => setVoiceModalOpen(true)} style={{ padding: 4 }}>
                  <LucideIcon name="Mic" size={18} color="#083281" />
              </TouchableOpacity>
              */}
            </View>
            {/*
            <VoiceSearchModal
              visible={voiceModalOpen}
              onClose={() => setVoiceModalOpen(false)}
              onSpeechResult={(result) => setSearchQuery(result)}
              sampleSuggestions={['Textiles', 'Machinery', 'Chemicals', 'Electronics', 'Packaging']}
            />
            */}

            {/* Products Grid */}
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
              <ScrollView showsVerticalScrollIndicator={false}>
                {loadingProducts ? (
                  <ActivityIndicator size="large" color="#083281" style={{ marginTop: 50 }} />
                ) : (
                  <View style={styles.grid}>
                    {filteredProducts.map((sub) => (
                      <TouchableOpacity
                        key={sub._id}
                        style={[styles.gridItem, { width: n2uGridItemWidth }]}
                        onPress={() => navigation.navigate('N2UProduct' as any, { product: sub })}
                      >
                        <View style={styles.gridIconContainer}>
                          {sub.imageKey || (sub.images && sub.images.length > 0) ? (
                            <Image
                              source={{ uri: resolveImageUrl(sub.images && sub.images.length > 0 ? sub.images[0] : sub.imageKey) || '' }}
                              style={styles.productImage}
                              contentFit="cover"
                            />
                          ) : (
                            <LucideIcon name={(sub.icon as any) || 'Package'} size={24} color="#083281" />
                          )}
                        </View>
                        <Text style={styles.gridItemText} numberOfLines={2}>{sub.name}</Text>
                        <Text style={styles.priceText}>₹{Number(sub.price || 0).toFixed(0)}</Text>
                      </TouchableOpacity>
                    ))}
                    {filteredProducts.length === 0 && (
                      <Text style={{ textAlign: 'center', marginTop: 40, color: '#94a3b8', width: '100%' }}>
                        No products found.
                      </Text>
                    )}
                  </View>
                )}
              </ScrollView>
            </KeyboardAvoidingView>

          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#083281',
  },
  content: {
    flex: 1,
    flexDirection: 'row',
  },
  sidebar: {
    width: 90,
    backgroundColor: '#083281',
    alignItems: 'center',
  },
  sidebarScroll: {
    paddingVertical: 10,
    alignItems: 'center',
    paddingBottom: 40,
  },
  backButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    marginBottom: 20,
  },
  sidebarItem: {
    width: 70,
    height: 75,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
    borderRadius: 16,
    padding: 5,
  },
  sidebarItemSelected: {
    backgroundColor: '#ffffff',
  },
  sidebarText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '500',
    marginTop: 6,
    textAlign: 'center',
  },
  sidebarTextSelected: {
    color: '#083281',
    fontWeight: '700',
  },
  mainArea: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 30,
    borderBottomLeftRadius: 30,
    overflow: 'hidden',
  },
  mainAreaInner: {
    padding: 20,
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
    marginTop: 5,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
    flex: 1,
  },
  cartButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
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
    marginBottom: 30,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 5,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 15,
    color: '#334155',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridItem: {
    alignItems: 'center',
    marginBottom: 20,
  },
  gridIconContainer: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 16,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  gridItemText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
    textAlign: 'center',
    marginBottom: 4,
  },
  priceText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#083281',
  },
});
