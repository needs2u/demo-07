import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, Alert, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { Subcategory } from '../types';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { SERVICE_IMAGES } from '../constants/mockData';
import { useTranslation } from '../constants/translations';
import { resolveThumbnailUrl } from '../api/client';
import { useDynamicTexts } from '../lib/useDynamicTranslation';
import { useResponsive } from '../lib/useResponsive';
import { VoiceSearchModal } from '../components/VoiceSearchModal';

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
  const { categories, subcategories, setSelectedCategory, setSelectedSubcategory, loadAllSubcategories, loadSubcategories, cart, addToCart, removeFromCart, updateCartQuantity } = useStore(
    useShallow((state) => ({
      categories: state.categories,
      subcategories: state.subcategories,
      setSelectedCategory: state.setSelectedCategory,
      setSelectedSubcategory: state.setSelectedSubcategory,
      loadAllSubcategories: state.loadAllSubcategories,
      loadSubcategories: state.loadSubcategories,
      cart: state.cart,
      addToCart: state.addToCart,
      removeFromCart: state.removeFromCart,
      updateCartQuantity: state.updateCartQuantity,
    }))
  );
  const { t } = useTranslation();
  const { width: screenWidth, spacing, layout, typography, isTablet, gridColumns } = useResponsive();
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);

  useEffect(() => {
    if (categoryId === 'b2b') {
      navigation.replace('B2BMain');
    }
  }, [categoryId]);

  // Previously only refetched when categoryId itself changed, so revisiting
  // the same category (e.g. Skilled -> back -> Skilled again) kept showing
  // whatever was fetched the first time — an admin price/image/service edit
  // never appeared without a full app reload. Refetch on every focus too.
  useEffect(() => {
    if (categoryId === 'b2b') return;
    const unsubscribe = navigation.addListener('focus', () => {
      loadSubcategories(categoryId);
    });
    return unsubscribe;
  }, [navigation, categoryId]);



  const onRefresh = async () => {
    setRefreshing(true);
    await loadAllSubcategories();
    setRefreshing(false);
  };

  const currentCategory = categories.find((c) => c.id === categoryId);
  // t() returns the key itself when no translation exists, so it's never
  // falsy — `t(s.id) || s.name` would always keep the (possibly untranslated,
  // raw-id) result and never actually reach s.name. Only fall through to the
  // translation when it's genuinely different from the key. Anything admin
  // added/renamed with no manually-curated static entry falls through again
  // to the backend's on-demand translation (useDynamicTexts) instead of
  // silently staying in English.
  const untranslatedSubcatNames = subcategories
    .filter((s) => s.categoryId === categoryId && t(s.id) === s.id)
    .map((s) => s.name);
  const dynamicTranslatedNames = useDynamicTexts(untranslatedSubcatNames);
  const dynamicNameMap: Record<string, string> = {};
  untranslatedSubcatNames.forEach((name, i) => { dynamicNameMap[name] = dynamicTranslatedNames[i]; });

  const resolvedName = (s: Subcategory) => {
    const translated = t(s.id);
    if (translated !== s.id) return translated;
    return dynamicNameMap[s.name] || s.name;
  };
  const filteredSubcategories = subcategories
    .filter((s) => s.categoryId === categoryId)
    .filter((s) => s.id !== 'appliance-repair' && s.id !== 'roadside-helper')
    .filter((s) => {
      const name = resolvedName(s).toLowerCase();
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
      return resolvedName(a).toLowerCase().localeCompare(resolvedName(b).toLowerCase());
    });



  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar style="dark" />
 
      {/* Header */}
      <View className="bg-white px-6 py-4 border-b border-slate-100/60 shadow-sm shadow-slate-100/40">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center flex-1">
            <TouchableOpacity
              className="bg-slate-50 border border-slate-100 p-2.5 rounded-full mr-4 active:scale-95"
              onPress={() => navigation.goBack()}
            >
              <LucideIcon name="ArrowLeft" size={18} color="#334155" />
            </TouchableOpacity>
            <Text className="text-slate-800 font-extrabold text-lg">
              {t(currentCategory?.id || '') || currentCategory?.title || t('subcategories')}
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => navigation.navigate('Cart')}
            className="p-2.5 rounded-full relative active:scale-95"
            style={{ backgroundColor: '#1D4ED8' }}
          >
            <LucideIcon name="ShoppingCart" size={18} color="#FFFFFF" />
            {cart.length > 0 && (
              <View className="absolute -top-1 -right-1 bg-primary-600 w-5 h-5 rounded-full items-center justify-center border-2 border-white">
                <Text className="text-white text-[9px] font-bold">{cart.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Search Bar — inside the header, below the title row */}
        <View className="pt-3">
          <View className="bg-white flex-row items-center px-4 py-3 rounded-[28px] border-2 border-[#083281]/30 shadow-lg shadow-slate-900/12">
            <LucideIcon name="Search" size={16} color="#94a3b8" className="mr-2.5" />
            <TextInput
              placeholder="Search services..."
              placeholderTextColor="#94a3b8"
              value={searchQuery}
              onChangeText={setSearchQuery}
              className="flex-1 text-slate-800 text-sm font-bold p-0"
            />
            {searchQuery.length > 0 ? (
              <TouchableOpacity onPress={() => setSearchQuery('')} className="p-1">
                <LucideIcon name="X" size={15} color="#94a3b8" />
              </TouchableOpacity>
            ) : null}
            {/* Mic (voice search) button disabled — kept commented, not deleted.
            <TouchableOpacity onPress={() => setVoiceModalOpen(true)} className="p-1 active:scale-90">
                <LucideIcon name="Mic" size={16} color="#083281" />
            </TouchableOpacity>
            */}
          </View>
        </View>
      </View>
      {/*
      <VoiceSearchModal
        visible={voiceModalOpen}
        onClose={() => setVoiceModalOpen(false)}
        onSpeechResult={(result) => setSearchQuery(result)}
      />
      */}
 
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        className="flex-1 px-5 pt-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4f46e5" />}
      >

        {searchQuery.trim().length > 0 && filteredSubcategories.length === 0 && (
          <View className="items-center py-16">
            <LucideIcon name="SearchX" size={36} color="#cbd5e1" />
            <Text className="text-slate-400 font-bold text-sm mt-3 text-center">No services found for "{searchQuery}"</Text>
          </View>
        )}

        {/* Subcategory List View */}
        <View style={isTablet ? { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' } : {}} className="mb-6">
          {filteredSubcategories.map((subcat) => {
            const getServiceImage = (s: typeof subcat) => {
              if (s.imageKey && s.imageKey.startsWith('http')) {
                return { uri: resolveThumbnailUrl(s.imageKey, 300) };
              }
              const specificKey = s.id.replace(/-/g, '_');
              if (SERVICE_IMAGES[specificKey]) {
                return SERVICE_IMAGES[specificKey];
              }
              const key = s.imageKey || specificKey;
              return SERVICE_IMAGES[key] || require('../../assets/n2pics/help.png');
            };

            const finalImage = getServiceImage(subcat);

            const metadata = {
              rating: '4.8',
              reviews: '1.2K',
              duration: subcat.estimatedTime || '1 - 2 Hours',
              price: `₹${subcat.price || 299}`,
              image: finalImage,
              iconName: 'Grid',
              iconColor: '#063970',
              iconBg: '#EEF2FF'
            };
            // subcat.price is the base/original price; discount is applied
            // on top of it (same convention as BookingScreen.tsx, which
            // uses this exact calculation for what actually gets charged)
            // to get the current price — this card used to show the base
            // price as the prominent figure and a hardcoded "₹999"
            // strikethrough above it, regardless of the real price or
            // whether any discount was even configured.
            const cardBasePrice = subcat.price || 299;
            const cardDiscountAmount = subcat.discount
              ? (subcat.discountType === 'flat' ? subcat.discount : (cardBasePrice * subcat.discount) / 100)
              : 0;
            const cardCurrentPrice = Math.max(0, cardBasePrice - cardDiscountAmount);
            // A directly admin-entered strikeout price (no discount math
            // needed on their end) takes priority over the discount-derived
            // one when set.
            const cardOriginalPrice = (subcat.strikeoutPrice && subcat.strikeoutPrice > cardCurrentPrice) ? subcat.strikeoutPrice : cardBasePrice;
            const cardHasDiscount = cardOriginalPrice > cardCurrentPrice;

            const isInCart = cart.some(x => x.id === subcat.id);
            const needsForm = subcat.categoryId === 'house-workers' ||
                              subcat.categoryId === 'skilled-professionals' ||
                              subcat.categoryId === 'delivery-logistics' ||
                              subcat.categoryId === 'apartment-community';

            // Custom dynamic styles matching mockup details
            const badgeConfig = subcat.id.includes('electrician') || subcat.id.includes('maid')
              ? { text: 'Bestseller', bg: 'bg-[#eaf5e8]', textClass: 'text-emerald-700' }
              : subcat.id.includes('plumber') || subcat.id.includes('cleaning')
              ? { text: 'Most Booked', bg: 'bg-primary-50', textClass: 'text-indigo-700' }
              : { text: 'Top Rated', bg: 'bg-amber-50', textClass: 'text-amber-700' };

             const subcatSub = subcat.id.includes('electrician')
               ? 'Installation • Repair • Maintenance'
               : subcat.id.includes('plumber') || subcat.id === 'apt-plumbing'
               ? 'Leakage • Installation • Repair'
               : subcat.id.includes('carpenter')
               ? 'Furniture • Repair • Installation'
               : subcat.id.includes('ac-cooling') || subcat.id === 'apt-ac'
               ? 'AC Repair • Installation • Servicing'
               : subcat.id === 'apt-maid' || subcat.id === 'maid'
               ? 'Regular Cleaning • Dusting • Wiping'
               : subcat.id === 'apt-housekeeping'
               ? 'Common Area Cleaning • Deep Scrubbing'
               : subcat.id === 'apt-security'
               ? 'Gate Entry Control • Patrol • Visitor Logs'
               : subcat.id === 'apt-pest-control'
               ? 'Anti-Termite • Mosquito Spray • Sanitization'
               : subcat.id === 'apt-laundry'
               ? 'Wash & Fold • Steam Press • Doorstep Delivery'
               : subcat.id === 'apt-car-wash'
               ? 'Exterior Foam Wash • Vacuum • Polish'
               : subcat.id === 'apt-care'
               ? 'Newborn Care • Elder Assistance'
               : subcat.id === 'apt-lift'
               ? 'Elevator Inspection • Safety Check'
               : 'Professional • Reliable • Quick Service';
 
             const subcatIcon = subcat.id.includes('electrician')
               ? { name: 'Zap', color: '#ea580c', bg: '#FFFBEB' }
               : subcat.id.includes('plumber')
               ? { name: 'Droplet', color: '#3B82F6', bg: '#EFF6FF' }
               : subcat.id.includes('carpenter')
               ? { name: 'Wrench', color: '#b45309', bg: '#FFFBEB' }
               : subcat.id.includes('ac-cooling')
               ? { name: 'Snowflake', color: '#06B6D4', bg: '#ECFEFF' }
               : { name: 'Sparkles', color: '#2ea01b', bg: '#ECFDF5' };
 
             const isDirectToDetails = categoryId === 'house-workers' || 
                                      categoryId === 'daily-workers' ||
                                      (categoryId === 'apartment-community' && 
                                       !['apt-electrician', 'apt-plumbing', 'apt-ac'].includes(subcat.id));
             const isHouseHelper = categoryId === 'house-workers' || subcat.categoryId === 'house-workers';
             const CardContainer = TouchableOpacity;
             const containerProps = {
               onPress: () => {
                 if (isDirectToDetails) {
                   navigation.navigate('HouseWorkerDetails', { subcategoryId: subcat.id });
                 } else if (needsForm) {
                   navigation.navigate('ServiceForm', { subcategoryId: subcat.id });
                 } else {
                  setSelectedSubcategory(subcat);
                  navigation.navigate('Booking', { workerId: 'broadcast' });
                }
              },
              activeOpacity: 0.9
            };

            // Kept single-column (one card per row) even on tablet — this
            // list's row-style cards (wide image + text) are meant to stay
            // one per row, not reflow into a multi-column grid.
            const cardWidth = '100%';
            const imageWidth = isTablet ? 140 : (screenWidth < 360 ? 110 : 125);

            return (
              <CardContainer
                key={subcat.id}
                {...containerProps}
                style={{ width: cardWidth === '100%' ? '100%' : (cardWidth as any), marginBottom: spacing.md }}
                className="bg-white rounded-[24px] border border-slate-400 flex-row items-stretch shadow-sm shadow-slate-100/20 overflow-hidden"
              >
                {/* Left side Service Cover Image (Stretched dynamically with NO padding) */}
                <View style={{ width: imageWidth, height: '100%', position: 'relative', overflow: 'hidden' }}>
                  <Image
                    source={finalImage}
                    style={{ width: '100%', height: '100%' }}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                  />
                  {isHouseHelper && (
                    <View
                      style={{
                        position: 'absolute',
                        top: 8,
                        left: 8,
                        backgroundColor: '#FEF3C7',
                        borderColor: '#F59E0B',
                        borderWidth: 1,
                        borderRadius: 12,
                        paddingHorizontal: 7,
                        paddingVertical: 2.5,
                        flexDirection: 'row',
                        alignItems: 'center',
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: 1 },
                        shadowOpacity: 0.15,
                        shadowRadius: 2,
                        elevation: 3,
                        zIndex: 10,
                      }}
                    >
                      <LucideIcon name="Zap" size={10} color="#D97706" fill="#F59E0B" style={{ marginRight: 3 }} />
                      <Text style={{ fontSize: 9.5, color: '#B45309', fontWeight: '900', letterSpacing: 0.3 }}>
                        {t('Instant') || 'Instant'}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Right side Details layout */}
                <View className="flex-1 justify-between pl-2 pr-4 py-3.5">
                  <View>
                    {/* Title */}
                    <Text className="text-slate-800 font-extrabold leading-5" style={{ fontSize: typography.headline + 1 }} numberOfLines={1}>
                      {resolvedName(subcat)}
                    </Text>

                    {/* Subtitle */}
                    <Text className="text-slate-400 font-semibold mt-0.5" style={{ fontSize: typography.caption }} numberOfLines={1}>
                      {subcatSub}
                    </Text>

                    {/* Rating & Duration Row */}
                    <View className="flex-row items-center mt-2 space-x-3.5">
                      <View className="flex-row items-center">
                        <LucideIcon name="Star" size={12} color="#F59E0B" fill="#F59E0B" className="mr-0.5" />
                        <Text className="text-slate-800 font-extrabold" style={{ fontSize: typography.small + 1 }}>
                          {metadata.rating} <Text className="text-slate-400 font-semibold" style={{ fontSize: typography.small }}>({metadata.reviews})</Text>
                        </Text>
                      </View>
                      <View className="flex-row items-center">
                        <LucideIcon name="Clock" size={12} color="#94a3b8" className="mr-0.5" />
                        <Text className="text-slate-500 font-bold" style={{ fontSize: typography.small + 1 }}>{metadata.duration}</Text>
                      </View>
                    </View>

                    {/* Verified & Experts / Warranty Badge */}
                    {isDirectToDetails ? (
                      <View className="flex-row items-center mt-2 space-x-1.5 flex-wrap">
                        {isHouseHelper && (
                          <View className="bg-amber-50 rounded-md px-1.5 py-0.5 flex-row items-center border border-amber-200/80 mr-1 mb-1">
                            <LucideIcon name="Zap" size={10} color="#D97706" fill="#F59E0B" className="mr-1" />
                            <Text className="text-amber-800 font-extrabold" style={{ fontSize: Math.max(9, typography.small - 2) }}>
                              {t('Instant') || 'Instant'}
                            </Text>
                          </View>
                        )}
                        <View className="bg-emerald-50 rounded-md px-1.5 py-0.5 flex-row items-center border border-emerald-100/30 mb-1">
                          <LucideIcon name="ShieldCheck" size={11} color="#10B981" className="mr-1" />
                          <Text className="text-emerald-700 font-extrabold" style={{ fontSize: Math.max(9, typography.small - 2) }}>Verified</Text>
                        </View>
                        <View className="bg-blue-50 rounded-md px-1.5 py-0.5 flex-row items-center border border-blue-100/30 mb-1">
                          <LucideIcon name="Award" size={11} color="#3B82F6" className="mr-1" />
                          <Text className="text-blue-700 font-extrabold" style={{ fontSize: Math.max(9, typography.small - 2) }}>Experts</Text>
                        </View>
                      </View>
                    ) : (
                      <View className="flex-row items-center mt-2">
                        <View className="bg-primary-50/50 rounded-md px-1.5 py-0.5 flex-row items-center border border-blue-100/30">
                          <LucideIcon name="ShieldCheck" size={11} color="#3B82F6" className="mr-1" />
                          <Text className="text-slate-600 font-extrabold" style={{ fontSize: Math.max(9, typography.small - 2) }}>30-Day Warranty</Text>
                        </View>
                      </View>
                    )}
                  </View>

                  {/* Starting Price and Book Now button row */}
                  <View className="flex-row justify-between items-center mt-1.5 pt-2 border-t border-slate-100/60">
                    <View>
                      <Text className="text-primary font-semibold tracking-wider mb-0.5" style={{ fontSize: Math.max(8, typography.small - 3) }}>
                        {t('starts_at') || 'Starts'}
                      </Text>
                      <View className="flex-row items-baseline">
                        <Text className="text-primary-600 font-bold leading-5" style={{ fontSize: typography.body + 2 }}>
                          ₹{cardCurrentPrice.toFixed(0)}
                        </Text>
                        {cardHasDiscount && (
                          <Text className="font-medium text-neutral-500 line-through ml-1.5" style={{ fontSize: typography.small + 2 }}>
                            ₹{cardOriginalPrice.toFixed(0)}
                          </Text>
                        )}
                      </View>
                    </View>

                    <View className="bg-slate-50 p-1.5 rounded-full border border-slate-100">
                      <LucideIcon name="ChevronRight" size={14} color="#64748B" />
                    </View>
                  </View>
                </View>
              </CardContainer>
            );
          })}
        </View>
 
        {/* Requirements Help Banner at the bottom */}
        <View className="bg-[#eaf5e8]/70 rounded-[28px] p-5 mb-8 border border-emerald-100/50 flex-row items-center justify-between shadow-sm shadow-emerald-100/10">
          <View className="flex-1 pr-4">
            <View className="flex-row items-center mb-1">
              <LucideIcon name="HelpCircle" size={16} color="#059669" className="mr-2" />
              <Text className="text-emerald-800 text-sm font-bold uppercase tracking-wider">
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
      </KeyboardAvoidingView>

    </SafeAreaView>
  );
};

export default SubcategoryScreen;
