import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Dimensions, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'N2UCategories'>;

const { width } = Dimensions.get('window');

// We use the exact B2B categories as the sidebar items
const b2bCategories = [
  { id: 'b2b-textiles', name: 'Textiles', icon: 'ShoppingBag' },
  { id: 'b2b-agriculture', name: 'Agriculture', icon: 'Sprout' },
  { id: 'b2b-machinery', name: 'Machinery', icon: 'Settings' },
  { id: 'b2b-furniture', name: 'Furniture', icon: 'Focus' },
  { id: 'b2b-solar-renewable', name: 'Solar & Renewable', icon: 'Focus' },
  { id: 'b2b-medical-equipment', name: 'Medical Equipment', icon: 'Briefcase' },
  { id: 'b2b-jewellery', name: 'Jewellery', icon: 'ShoppingBag' },
  { id: 'b2b-pharmaceuticals', name: 'Pharmaceuticals', icon: 'Briefcase' },
  { id: 'b2b-electronics', name: 'Electronics', icon: 'Monitor' },
  { id: 'b2b-toys', name: 'Toys', icon: 'ShoppingBag' },
  { id: 'b2b-packaging', name: 'Packaging', icon: 'Package' },
  { id: 'b2b-food-processing', name: 'Food Processing', icon: 'Sprout' },
];

export default function N2UCategoriesScreen({ route, navigation }: Props) {
  const { categoryId, categoryName } = route.params || {};
  
  const [selectedCatId, setSelectedCatId] = useState(categoryId || b2bCategories[0].id);
  const [searchQuery, setSearchQuery] = useState('');

  const selectedCategory = b2bCategories.find(c => c.id === selectedCatId) || b2bCategories[0];

  // Dummy subcategories for the right pane based on selection
  const dummySubcategories = [
    { id: 1, name: `Premium ${selectedCategory.name}`, icon: 'Star' },
    { id: 2, name: `Wholesale ${selectedCategory.name}`, icon: 'Package' },
    { id: 3, name: `Export ${selectedCategory.name}`, icon: 'Globe' },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.content}>
        
        {/* Left Sidebar */}
        <View style={styles.sidebar}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <LucideIcon name="ArrowLeft" size={24} color="#ffffff" />
          </TouchableOpacity>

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
                  <LucideIcon 
                    name={cat.icon} 
                    size={22} 
                    color={isSelected ? '#083281' : '#ffffff'} 
                  />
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
        </View>

        {/* Right Main Content Area */}
        <View style={styles.mainArea}>
          <View style={styles.mainAreaInner}>
            
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.headerTitle}>{selectedCategory.name}</Text>
              <TouchableOpacity style={styles.cartButton}>
                <LucideIcon name="ShoppingCart" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>

            {/* Search Bar */}
            <View style={styles.searchContainer}>
              <View style={{ marginRight: 6 }}>
                <LucideIcon name="Search" size={20} color="#94a3b8" />
              </View>
              <TextInput
                style={styles.searchInput}
                placeholder="search_here"
                placeholderTextColor="#94a3b8"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
            </View>

            {/* Subcategories Grid */}
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.grid}>
                  {dummySubcategories.map((sub) => (
                    <TouchableOpacity
                      key={sub.id}
                      style={styles.gridItem}
                      onPress={() => navigation.navigate('B2BSearch', { category: selectedCategory.name })}
                    >
                      <View style={styles.gridIconContainer}>
                        <LucideIcon name={sub.icon} size={28} color="#083281" />
                      </View>
                      <Text style={styles.gridItemText}>{sub.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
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
    backgroundColor: '#083281', // The dark blue sidebar color
  },
  content: {
    flex: 1,
    flexDirection: 'row',
  },
  sidebar: {
    width: 90,
    backgroundColor: '#083281',
    alignItems: 'center',
    paddingTop: 10,
  },
  backButton: {
    marginBottom: 20,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sidebarScroll: {
    paddingBottom: 40,
    alignItems: 'center',
  },
  sidebarItem: {
    width: 90,
    paddingVertical: 15,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sidebarItemSelected: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 30,
    borderBottomLeftRadius: 30,
    // Shift slightly to right to overlap the border radius of main area visually
    marginLeft: 10,
    width: 80,
  },
  sidebarText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 8,
  },
  sidebarTextSelected: {
    color: '#083281',
    fontWeight: 'bold',
  },
  mainArea: {
    flex: 1,
    backgroundColor: '#083281',
  },
  mainAreaInner: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 30,
    // borderBottomLeftRadius: 30,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    marginTop: 10,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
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
    width: (width - 90 - 40 - 20) / 3, // fit 3 in a row
    alignItems: 'center',
    marginBottom: 15,
  },
  gridIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  gridItemText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
    textAlign: 'center',
  },
});
