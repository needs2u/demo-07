import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image, RefreshControl, Alert, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { SERVICE_IMAGES, SUB_SERVICES_METADATA } from '../constants/mockData';
import { useTranslation } from '../constants/translations';
import { resolveImageUrl } from '../api/client';
import { useResponsive } from '../lib/useResponsive';

// Utility to fix localhost image URLs for physical devices
const getImageUrl = (url?: string) => {
  return resolveImageUrl(url);
};

const getIconColorSettings = (subcatId: string) => {
  const mapping: Record<string, { bg: string; color: string }> = {
    // House Workers
    'maid': { bg: 'bg-pink-50', color: '#db2777' },
    'house-cleaning': { bg: 'bg-cyan-50', color: '#0891b2' },
    'cook': { bg: 'bg-orange-50', color: '#ea580c' },
    'babysitter': { bg: 'bg-violet-50', color: '#7c3aed' },
    'elder-care': { bg: 'bg-rose-50', color: '#e11d48' },
    'adult-care': { bg: 'bg-rose-50', color: '#e11d48' },
    'patient-care': { bg: 'bg-teal-50', color: '#0d9488' },
    'laundry-helper': { bg: 'bg-primary-50', color: '#063970' },
    'gardening': { bg: 'bg-[#eaf5e8]', color: '#059669' },
    'security-guard': { bg: 'bg-slate-100', color: '#475569' },
    'driver': { bg: 'bg-amber-50', color: '#b45309' },

    // Daily Workers
    'coolie': { bg: 'bg-amber-50', color: '#b45309' },
    'construction-labor': { bg: 'bg-orange-50', color: '#c2410c' },
    'loading-unloading': { bg: 'bg-sky-50', color: '#0369a1' },
    'warehouse-worker': { bg: 'bg-primary-50', color: '#4f46e5' },
    'factory-helper': { bg: 'bg-slate-50', color: '#475569' },
    'farm-worker': { bg: 'bg-green-50', color: '#15803d' },
    'farm-helper': { bg: 'bg-green-50', color: '#15803d' },
    'event-setup': { bg: 'bg-pink-50', color: '#db2777' },
    'roadside-helper': { bg: 'bg-teal-50', color: '#0d9488' },
    'packers-helper': { bg: 'bg-amber-50', color: '#d97706' },
   
    // Skilled Professionals
    'electrician': { bg: 'bg-yellow-50', color: '#ca8a04' },
    'plumber': { bg: 'bg-sky-50', color: '#0284c7' },
    'carpenter': { bg: 'bg-amber-50', color: '#854d0e' },
    'ac-cooling': { bg: 'bg-primary-50', color: '#3b82f6' },
    'appliance-repair': { bg: 'bg-primary-50', color: '#6366f1' },
    'painting': { bg: 'bg-[#eaf5e8]', color: '#2ea01b' },
    'welding-fabrication': { bg: 'bg-red-50', color: '#ef4444' },
    'cctv-security': { bg: 'bg-slate-100', color: '#64748b' },
    'internet-network': { bg: 'bg-teal-50', color: '#14b8a6' },
    'home-automation': { bg: 'bg-violet-50', color: '#8b5cf6' },
    'mobile-computer': { bg: 'bg-pink-50', color: '#ec4899' },
    'mason-tile': { bg: 'bg-orange-50', color: '#f97316' },
    'false-ceiling': { bg: 'bg-cyan-50', color: '#06b6d4' },
    'glass-aluminium': { bg: 'bg-sky-100', color: '#0369a1' },

    // Delivery & Logistics
    'delivery-bike': { bg: 'bg-[#eaf5e8]', color: '#059669' },
    'delivery-auto': { bg: 'bg-amber-50', color: '#d97706' },
    'delivery-trolley': { bg: 'bg-primary-50', color: '#4f46e5' },
  };

  return mapping[subcatId] || { bg: 'bg-primary-50', color: '#063970' };
};

export const SubcategoryScreen: React.FC<RootStackScreenProps<'Subcategory'>> = ({ route, navigation }) => {
  const { categoryId } = route.params;
  const { width: screenWidth, spacing, layout, isTablet } = useResponsive();
  const { categories, subcategories, setSelectedCategory, setSelectedSubcategory, loadAllSubcategories, loadSubcategories, cart, addToCart, removeFromCart, updateCartQuantity } = useStore();
  const { t, getDisplayName } = useTranslation();
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (categoryId === 'b2b') {
      navigation.replace('ServiceForm', { subcategoryId: 'b2b', categoryId: 'b2b' });
    } else {
      loadSubcategories(categoryId);
    }
  }, [categoryId]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAllSubcategories();
    setRefreshing(false);
  };

  const currentCategory = categories.find((c) => c.id === categoryId);
  const filteredSubcategories = subcategories
    .filter((s) => s.categoryId === categoryId)
    .filter((s) => s.id !== 'appliance-repair')
    .filter((s) => {
      const name = getDisplayName(s, t).toLowerCase();
      const sub = s.id.includes('electrician')
        ? 'installation repair maintenance'
        : s.id.includes('plumber')
        ? 'leakage installation repair'
        : s.id.includes('carpenter')
        ? 'furniture repair installation'
        : s.id.includes('ac-cooling')
        ? 'ac repair installation servicing'
        : 'professional reliable quick service';
      const query = searchQuery.toLowerCase().trim();
      return name.includes(query) || sub.toLowerCase().includes(query);
    })
    .sort((a, b) => {
      const isAFirst = a.id === 'hourly-bookings' || a.id.includes('advisor');
      const isBFirst = b.id === 'hourly-bookings' || b.id.includes('advisor');
      if (isAFirst && !isBFirst) return -1;
      if (!isAFirst && isBFirst) return 1;
      const nameA = getDisplayName(a, t).toLowerCase();
      const nameB = getDisplayName(b, t).toLowerCase();
      return nameA.localeCompare(nameB);
    });



  return (
    <SafeAreaView className="flex-1 bg-slate-50">
      <StatusBar style="dark" />
 
      {/* Header */}
      <View className="bg-white px-6 py-4 border-b border-slate-100/60 flex-row items-center justify-between shadow-sm shadow-slate-100/40">
        <View className="flex-row items-center flex-1">
          <TouchableOpacity
            className="bg-slate-50 border border-slate-100 p-2.5 rounded-full mr-4 active:scale-95"
            onPress={() => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate('Main', { screen: 'HomeTab' } as any);
              }
            }}
          >
            <LucideIcon name="ArrowLeft" size={18} color="#334155" />
          </TouchableOpacity>
          <Text className="text-slate-800 font-extrabold text-lg">
            {getDisplayName(currentCategory, t) || t('subcategories')}
          </Text>
        </View>

        <TouchableOpacity 
          onPress={() => navigation.navigate('Cart')}
          className="p-2.5 bg-slate-50 border border-slate-100 rounded-full relative active:scale-95"
        >
          <LucideIcon name="ShoppingCart" size={18} color="#334155" />
          {cart.length > 0 && (
            <View className="absolute -top-1 -right-1 bg-primary-600 w-5 h-5 rounded-full items-center justify-center border-2 border-white">
              <Text className="text-white text-[9px] font-black">{cart.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View className="px-5 py-3 bg-white border-b border-slate-100/60">
        <View className="flex-row items-center bg-slate-50 border border-slate-100/80 rounded-[20px] px-4 py-2 shadow-sm shadow-slate-100/10">
          <LucideIcon name="Search" size={16} color="#94a3b8" className="mr-2" />
          <TextInput
            placeholder="Search services..."
            placeholderTextColor="#94a3b8"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            // @ts-ignore
            importantForAutofill="no"
            className="flex-1 text-slate-800 text-sm font-semibold p-0"
          />
        </View>
      </View>
 
      <ScrollView 
        showsVerticalScrollIndicator={false} 
        className="flex-1 px-5 pt-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4f46e5" />}
      >
        {/* Helper text */}
        <Text className="text-slate-400 text-xs font-black uppercase tracking-wider mb-4 px-1">
          {t('select_sub_service')}
        </Text>
 
        {/* Subcategory List View */}
        <View className="mb-6" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          {filteredSubcategories.map((subcat) => {
            const resolvedImage = (subcat.imageKey && SERVICE_IMAGES[subcat.imageKey])
              || SERVICE_IMAGES[subcat.id]
              || SERVICE_IMAGES[subcat.id.replace(/-/g, '_')];

            const fallbackImage = resolvedImage || require('../../assets/n2pics/help.png');

            const metadata = SUB_SERVICES_METADATA[subcat.id] || {
              rating: '4.8',
              reviews: '1.2K',
              duration: '1 - 2 Hours',
              price: `₹${subcat.price || 1}`,
              image: fallbackImage,
              iconName: 'Grid',
              iconColor: '#063970',
              iconBg: '#EEF2FF'
            };
            const finalImage = resolvedImage || metadata.image || fallbackImage;
            const isInCart = cart.some(x => x.id === subcat.id);
            const needsForm = true;

            // Custom dynamic styles matching mockup details
            const badgeConfig = subcat.id.includes('electrician') || subcat.id.includes('maid')
              ? { text: 'Bestseller', bg: 'bg-[#eaf5e8]', textClass: 'text-emerald-700' }
              : subcat.id.includes('plumber') || subcat.id.includes('cleaning')
              ? { text: 'Most Booked', bg: 'bg-primary-50', textClass: 'text-indigo-700' }
              : { text: 'Top Rated', bg: 'bg-amber-50', textClass: 'text-amber-700' };

            const subcatSub = subcat.id.includes('electrician')
              ? 'Installation • Repair • Maintenance'
              : subcat.id.includes('plumber')
              ? 'Leakage • Installation • Repair'
              : subcat.id.includes('carpenter')
              ? 'Furniture • Repair • Installation'
              : subcat.id.includes('ac-cooling')
              ? 'AC Repair • Installation • Servicing'
              : 'Professional • Reliable • Quick Service';

            const subcatIcon = subcat.id.includes('electrician')
              ? { name: 'Zap', color: '#ea580c', bg: '#FFFBEB' }
              : subcat.id.includes('plumber')
              ? { name: 'Droplet', color: '#3B82F6', bg: '#EFF6FF' }
              : subcat.id.includes('carpenter')
            return (
              <TouchableOpacity
                key={subcat.id}
                onPress={() => {
                  setSelectedSubcategory({
                    ...subcat,
                    image: finalImage,
                  });
                  if (screenWidth < 768) {
                    if (subcat.categoryId === 'skilled-professionals') {
                      navigation.navigate('SubserviceList', { subcategoryId: subcat.id });
                    } else {
                      navigation.navigate('ServiceDetail', { subcategoryId: subcat.id, image: finalImage });
                    }
                  } else {
                    navigation.navigate('ServiceForm', { subcategoryId: subcat.id });
                  }
                }}
                style={{ width: isTablet ? '49%' : '100%', marginBottom: 14 }}
                className="bg-white rounded-[24px] border border-slate-100/80 flex-row items-stretch shadow-sm shadow-slate-100/20 overflow-hidden"
                activeOpacity={0.9}
              >
                {/* Left side Service Cover Image (Stretched dynamically with NO padding) */}
                <Image
                  source={finalImage}
                  style={{ width: 120, height: '100%' }}
                  resizeMode="cover"
                />

                {/* Right side Details layout */}
                <View className="flex-1 justify-between p-3.5 pr-4">
                  <View>
                    {/* Title */}
                    <Text className="text-slate-800 font-extrabold text-[15px] leading-5" numberOfLines={1}>
                      {getDisplayName(subcat, t)}
                    </Text>

                    {/* Subtitle */}
                    <Text className="text-slate-400 font-semibold text-[10px] mt-0.5" numberOfLines={1}>
                      {subcatSub}
                    </Text>

                    {/* Rating & Duration Row */}
                    <View className="flex-row items-center mt-2 space-x-3">
                      <View className="flex-row items-center">
                        <LucideIcon name="Star" size={10} color="#F59E0B" className="mr-0.5 fill-[#F59E0B]" />
                        <Text className="text-slate-800 font-extrabold text-[10px]">
                          {metadata.rating} <Text className="text-slate-400 font-semibold">({metadata.reviews})</Text>
                        </Text>
                      </View>
                      <View className="flex-row items-center">
                        <LucideIcon name="Clock" size={10} color="#94a3b8" className="mr-0.5" />
                        <Text className="text-slate-500 font-bold text-[10px]">{metadata.duration}</Text>
                      </View>
                    </View>

                    {/* 30-Day Warranty Badge */}
                    <View className="flex-row items-center mt-2">
                      <View className="bg-primary-50/50 rounded-md px-1.5 py-0.5 flex-row items-center border border-blue-100/30">
                        <LucideIcon name="ShieldCheck" size={11} color="#3B82F6" className="mr-1" />
                        <Text className="text-slate-600 font-extrabold text-[9px]">30-Day Warranty</Text>
                      </View>
                    </View>
                  </View>

                  {/* Starting Price and Book Now button row */}
                  <View className="flex-row justify-between items-center mt-1.5 pt-2 border-t border-slate-100/60">
                    <View>
                      <Text className="text-primary-600 font-black text-[17px] leading-5">
                        ₹{subcat.price || metadata.price.replace('₹', '')}
                      </Text>
                    </View>

                    {needsForm ? (
                      <TouchableOpacity
                        onPress={() => {
                          setSelectedSubcategory({
                            ...subcat,
                            image: finalImage,
                          });
                          if (screenWidth < 768) {
                            if (subcat.categoryId === 'skilled-professionals') {
                              navigation.navigate('SubserviceList', { subcategoryId: subcat.id });
                            } else {
                              navigation.navigate('ServiceDetail', { subcategoryId: subcat.id, image: finalImage });
                            }
                          } else {
                            navigation.navigate('ServiceForm', { subcategoryId: subcat.id });
                          }
                        }}
                        className="bg-primary-600 px-5 py-2.5 rounded-[18px] active:scale-95 shadow-sm flex-row items-center"
                      >
                        <Text className="text-white text-[13px] font-black mr-1.5">
                          Book Now
                        </Text>
                        <LucideIcon name="ArrowRight" size={13} color="#ffffff" />
                      </TouchableOpacity>
                    ) : (
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        {/* Add to Cart Button */}
                        <TouchableOpacity
                          onPress={() => {
                            const inCart = cart.some(x => x.id === subcat.id);
                            if (!inCart) {
                              addToCart({
                                ...subcat,
                                image: finalImage,
                              });
                              Alert.alert('Success', `${getDisplayName(subcat, t)} added to cart!`);
                            } else {
                              Alert.alert('Already Added', `${getDisplayName(subcat, t)} is already in your cart.`);
                            }
                          }}
                          style={{
                            paddingHorizontal: 12,
                            paddingVertical: 8,
                            borderRadius: 10,
                            borderWidth: 1,
                            borderColor: isInCart ? '#bfdbfe' : '#cbd5e1',
                            backgroundColor: isInCart ? '#eff6ff' : '#ffffff',
                            marginRight: 8
                          }}
                          activeOpacity={0.7}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '700', color: isInCart ? '#063970' : '#475569' }}>
                            {isInCart ? 'Added' : 'Add to Cart'}
                          </Text>
                        </TouchableOpacity>

                        {/* Book Now Button */}
                        <TouchableOpacity
                          onPress={() => {
                            if (screenWidth < 768) {
                              if (subcat.categoryId === 'skilled-professionals') {
                                navigation.navigate('SubserviceList', { subcategoryId: subcat.id });
                              } else {
                                navigation.navigate('ServiceDetail', { subcategoryId: subcat.id });
                              }
                            } else {
                              setSelectedSubcategory(subcat);
                              navigation.navigate('Booking', { workerId: 'broadcast' });
                            }
                          }}
                          style={{
                            backgroundColor: '#063970',
                            paddingHorizontal: 14,
                            paddingVertical: 8,
                            borderRadius: 10,
                          }}
                          activeOpacity={0.7}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '700', color: '#ffffff' }}>
                            Book Now
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
 
        {/* Requirements Help Banner at the bottom */}
        <View className="bg-[#eaf5e8]/70 rounded-[28px] p-5 mb-8 border border-emerald-100/50 flex-row items-center justify-between shadow-sm shadow-emerald-100/10">
          <View className="flex-1 pr-4">
            <View className="flex-row items-center mb-1">
              <LucideIcon name="HelpCircle" size={16} color="#059669" className="mr-2" />
              <Text className="text-emerald-800 text-sm font-black uppercase tracking-wider">
                {t('not_sure_msg')}
              </Text>
            </View>
            <Text className="text-[#2ea01b] text-[11px] font-bold mt-1">
              {t('not_sure_desc')}
            </Text>
          </View>
 
          <TouchableOpacity
            className="bg-[#2ea01b] py-3 px-5 rounded-2xl shadow-sm active:bg-emerald-700 active:scale-95"
            onPress={() => {
              // Direct help flow fallback
              navigation.navigate('Main', { screen: 'HelpTab' });
            }}
          >
            <Text className="text-white font-extrabold text-xs uppercase tracking-wider">{t('get_help')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

    </SafeAreaView>
  );
};

export default SubcategoryScreen;
