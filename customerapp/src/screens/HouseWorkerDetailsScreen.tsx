import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, StyleSheet, Alert } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { LucideIcon } from '../components/LucideIcon';
import { VoiceSearchButton } from '../components/VoiceSearchButton';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { SERVICE_IMAGES } from '../constants/mockData';
import { useResponsive } from '../lib/useResponsive';
import { useSubServiceOptions, getEffectiveSubServiceCategoryId, resolveEffectivePricing } from '../lib/subServiceCatalog';
import { resolveAdvanceAmount } from '../lib/advancePayment';
import { resolveThumbnailUrl } from '../api/client';
import { useDynamicText, useDynamicTexts } from '../lib/useDynamicTranslation';
import { BackButton } from '../components/BackButton';
import { CardRating, hasCardRating } from '../components/CardRating';

export const HouseWorkerDetailsScreen: React.FC<RootStackScreenProps<'HouseWorkerDetails'>> = ({ route, navigation }) => {
  const { subcategoryId, selectedOption: preselectedOption } = route.params;
  // Admin-added sub-services for this subcategory (fetched below via
  // subServiceCatalog) were never actually shown anywhere for this screen —
  // selectedOption only ever came from a route param nothing upstream
  // actually set for this category, and even when it was known this screen
  // never rendered a picker to change it. Local state + the picker section
  // below is what actually lets the customer choose one.
  const [selectedOption] = useState<string | undefined>(preselectedOption);
  const [subServiceSearch, setSubServiceSearch] = useState('');
  const { subcategories, setSelectedSubcategory, cart, addToCart, loadAllSubcategories } = useStore(
    useShallow((state) => ({
      subcategories: state.subcategories,
      setSelectedSubcategory: state.setSelectedSubcategory,
      cart: state.cart,
      addToCart: state.addToCart,
      loadAllSubcategories: state.loadAllSubcategories,
    }))
  );

  // The service itself is fetched again each time this page is opened, so
  // what admin just saved for it (description, price, the four detail
  // sections) is what shows. Sub-services already refetch on focus; the
  // parent service used to be whatever an earlier screen had loaded.
  useEffect(() => navigation.addListener('focus', () => { loadAllSubcategories(); }), [navigation, loadAllSubcategories]);
  const { t, tName } = useTranslation();
  // Was destructuring only `spacing` even though useResponsive() was already
  // called — isTablet/layout were computed and simply never used, so none
  // of this screen's cards adapted to a tablet width at all.
  const { spacing, isTablet, layout } = useResponsive();
  const insets = useSafeAreaInsets();

  const subcat = subcategories.find((s) => s.id === subcategoryId);
  // The "Instant" badge belongs to House Workers only, same rule as every
  // other screen that shows it. This screen also serves Skilled Professionals
  // and the other categories, where it used to show the badge regardless.
  const isInstantService = subcat?.categoryId === 'house-workers';
  const staticTranslatedName = subcat ? tName(subcat.id, subcat.name) : null;
  const nameNeedsDynamicTranslation = !!subcat && !staticTranslatedName;
  // subcat.name/whatsIncluded/etc. are admin-entered — a manually-curated
  // static translation exists for a fixed set of known ids, but anything
  // the admin adds/renames/edits has no such entry. For that content, fall
  // back to the backend's on-demand translation instead of staying English.
  const dynamicName = useDynamicText(nameNeedsDynamicTranslation ? subcat!.name : null);
  const resolvedSubcatName = subcat
    ? (nameNeedsDynamicTranslation ? (dynamicName || subcat.name) : staticTranslatedName)
    : '';
  const displayName = selectedOption || resolvedSubcatName || 'Service Details';

  const subServiceCatalog = useSubServiceOptions(getEffectiveSubServiceCategoryId(subcat?.id));

  // The selected sub-service (e.g. "2BHK Cleaning") can override price,
  // discount, and strikeout price independently of its parent subcategory
  // (e.g. "Full House Cleaning") — same inherit-if-null convention used
  // everywhere else (BookingScreen, CartScreen, ServiceFormScreen's picker
  // cards). This screen previously priced itself off `subcat` alone even
  // when a specific sub-service was selected, so every option under a
  // subcategory showed the same (wrong) price regardless of which one was
  // actually picked.
  const selectedOptionRow = selectedOption
    ? subServiceCatalog.rowsByName[selectedOption.trim().toLowerCase()]
    : undefined;
  const effectivePricing = resolveEffectivePricing(selectedOptionRow, subcat);

  // Same inherit-from-parent rule for the detail sections: the sub-service's
  // own list wins when admin entered one, otherwise the parent subcategory's.
  // These used to read `subcat` only, so every sub-service showed its
  // parent's lists and whatever admin entered on the sub-service never
  // appeared.
  const pickSection = (own: string[] | undefined, parent: string[] | undefined) =>
    own && own.length > 0 ? own : parent && parent.length > 0 ? parent : null;
  const adminInclusions = pickSection(selectedOptionRow?.whatsIncluded, subcat?.whatsIncluded);
  const adminExclusions = pickSection(selectedOptionRow?.whatsNotIncluded, subcat?.whatsNotIncluded);
  const adminWhyChoose = pickSection(selectedOptionRow?.whyChooseUs, subcat?.whyChooseUs);
  const adminTrustSafety = pickSection(selectedOptionRow?.trustSafety, subcat?.trustSafety);

  const translatedInclusions = useDynamicTexts(adminInclusions || []);
  const translatedExclusions = useDynamicTexts(adminExclusions || []);
  const translatedWhyChoose = useDynamicTexts(adminWhyChoose || []);
  const translatedTrustSafety = useDynamicTexts(adminTrustSafety || []);

  // Dynamic fallback image resolver
  const getSubcatImage = () => {
    if (selectedOption) {
      const img = subServiceCatalog.imagesByName[selectedOption];
      if (img) {
        return { uri: resolveThumbnailUrl(img, 800) };
      }
      // Its own picture is not known yet. Show nothing for that moment
      // rather than the parent service's picture, which would then be
      // swapped for the right one.
      if (subServiceCatalog.loading) return null;
    }
    if (subcat) {
      if (subcat.imageKey && subcat.imageKey.startsWith('http')) {
        return { uri: resolveThumbnailUrl(subcat.imageKey, 800) };
      }
      const specificKey = subcat.id.replace(/-/g, '_');
      if (SERVICE_IMAGES[specificKey]) return SERVICE_IMAGES[specificKey];
      const key = subcat.imageKey || specificKey;
      if (SERVICE_IMAGES[key]) return SERVICE_IMAGES[key];
    }
    return require('../../assets/n2pics/help.png');
  };

  const subcatImage = getSubcatImage();

  const metadata = {

    duration: selectedOptionRow?.estimatedTime || subcat?.estimatedTime || '2 Hours',
    price: `₹${effectivePricing?.price || 499}`
  };

  // Pricing values — price is the base/original price; discount is applied
  // on top of it to get what the customer actually pays (same convention
  // as BookingScreen.tsx).
  const basePrice = effectivePricing?.price || 499;
  const discountAmount = effectivePricing?.discount
    ? (effectivePricing.discountType === 'flat' ? effectivePricing.discount : (basePrice * effectivePricing.discount) / 100)
    : 0;
  const currentPrice = Math.max(0, basePrice - discountAmount);
  // A directly admin-entered strikeout price (no discount math needed on
  // their end) takes priority over the discount-derived one when set.
  const originalPrice = (effectivePricing?.strikeoutPrice && effectivePricing.strikeoutPrice > currentPrice) ? effectivePricing.strikeoutPrice : basePrice;
  const hasDiscount = originalPrice > currentPrice;
  // The advance the selected sub-service needs with Cash on Delivery (its
  // own setting, else its parent service's) — told before booking.
  const advanceAmount = resolveAdvanceAmount(effectivePricing);

  // The four detail sections show exactly what admin entered for this
  // sub-service (or, failing that, its parent service) and nothing else. A
  // section admin left empty is not shown. They used to fall back to lists
  // built into the app — cleaning, baby care, plumbing and so on, picked by
  // the service's id — so customers were shown inclusions, exclusions and
  // promises that appear nowhere in admin and that nobody had approved for
  // that service.
  const inclusions = adminInclusions ? translatedInclusions.map((item) => ({ label: item })) : [];
  const exclusions = adminExclusions ? translatedExclusions.map((item) => ({ label: item })) : [];
  const whyChooseItems = adminWhyChoose ? translatedWhyChoose : [];
  const trustSafetyItems = adminTrustSafety ? translatedTrustSafety : [];

  const handleBookNow = () => {
    try {
      if (subcat) {
        setSelectedSubcategory(subcat);
      }
      navigation.navigate('Booking', {
        workerId: 'broadcast',
        subcategoryId: subcat?.id || subcategoryId,
        formRequirements: {
          subServicePreference: selectedOption || subcat?.name || 'General'
        }
      } as any);
    } catch (err) {
      console.error('Error navigating to Booking:', err);
    }
  };

  // Distinct sub-service selections under the same subcategory (e.g. "AC
  // Repair" vs "AC Installation") need their own cart identity — matching
  // the composite id pattern ServiceFormScreen already uses (and CartScreen
  // already knows how to resolve back to the real subcategoryId at
  // checkout via getOriginalSubcategoryId). Using the bare subcategoryId
  // here meant adding ANY one sub-service to the cart made every other
  // sub-service option under that same subcategory show as already in the
  // cart too, even though only the one actually added was there.
  const cartItemId = selectedOption
    ? `${subcategoryId}-${selectedOption.toLowerCase().replace(/[^a-z0-9]/g, '-')}`
    : subcategoryId;
  const isInCart = cart.some((x) => x.id === cartItemId);

  // Raw (non-thumbnail) image URL for the selected sub-service, if it has
  // its own — CartScreen's own resolver expects this raw string in
  // imageKey, same as ServiceFormScreen's picker cards. Falls back to the
  // parent subcategory's imageKey when the sub-service has no image of its
  // own configured.
  // A service's photo may be in its gallery rather than its main image field.
  const subcatImageKey = (selectedOption && subServiceCatalog.imagesByName[selectedOption])
    ? subServiceCatalog.imagesByName[selectedOption]
    : ((subcat as any)?.images?.find((url: string) => !!url) || subcat?.imageKey);

  const handleCartAction = () => {
    if (subcat) {
      if (isInCart) {
        navigation.navigate('Cart');
      } else {
        addToCart({
          ...effectivePricing,
          id: cartItemId,
          name: selectedOption ? `${subcat.name} - ${selectedOption}` : subcat.name,
          imageKey: subcatImageKey,
        });
        Alert.alert('Success', 'Service added to cart successfully!');
      }
    }
  };

  // True only while this is the "sub-category" browse step (real
  // admin-managed sub-services exist and none is picked yet) — mirrors the
  // skilled flow's shape (Main Category -> Sub-category -> Sub-service):
  // ServiceFormScreen is a plain picker page there, and the rich detail
  // page (this screen, with a selectedOption) only appears once a specific
  // sub-service is chosen. Subcategories with no admin sub-services skip
  // this step entirely and go straight to the rich detail page below.
  // A sub-service with Service Options (Skilled Professionals) is one more
  // step of the same kind: choose an option here, and its row opens the rich
  // detail page below.
  const serviceOptionNames = selectedOptionRow?.optionNames || [];
  const isChoosingServiceOption = serviceOptionNames.length > 0;
  const isBrowsingSubServices = (subServiceCatalog.hasData && !selectedOption) || isChoosingServiceOption;

  if (isBrowsingSubServices) {
    const browseOptions = isChoosingServiceOption ? serviceOptionNames : subServiceCatalog.options;
    const filteredOptions = browseOptions.filter((opt) =>
      opt.toLowerCase().includes(subServiceSearch.trim().toLowerCase())
    );

    return (
      <SafeAreaView className="flex-1 bg-white" edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />

        {/* Header — matches ServiceFormScreen.tsx's minimal sub-category
            browse header (back button + title + cart shortcut) instead of
            the rich single-service banner below. */}
        <View className="bg-white px-6 py-4 border-b border-slate-100/60 shadow-sm shadow-slate-100/40">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center flex-1">
              <BackButton onPress={() => navigation.goBack()} style={{ marginRight: 16 }} />
              <View className="flex-1">
                <Text className="text-slate-800 font-extrabold text-lg" numberOfLines={1}>
                  {isChoosingServiceOption ? selectedOption : (resolvedSubcatName || 'Service')}
                </Text>
                {isChoosingServiceOption && (
                  <Text className="text-slate-400 font-semibold text-xs mt-0.5">Choose an option</Text>
                )}
              </View>
            </View>

            <TouchableOpacity
              onPress={() => navigation.navigate('Cart')}
              className="p-2.5 rounded-full relative active:scale-95 ml-2"
              style={{ backgroundColor: '#1D4ED8' }}
            >
              <LucideIcon name="ShoppingCart" size={18} color="#FFFFFF" />
              {cart.length > 0 && (
                <View className="absolute -top-1 -right-1 bg-[#083281] w-5 h-5 rounded-full items-center justify-center border-2 border-white">
                  <Text className="text-white text-[9px] font-black">{cart.length}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {browseOptions.length > 1 && (
            <View className="pt-3">
              <View className="bg-white flex-row items-center px-3.5 py-1.5 rounded-[20px] border border-[#083281]/25 shadow-md shadow-slate-900/8">
                <LucideIcon name="Search" size={15} color="#94a3b8" className="mr-2" />
                <TextInput
                  placeholder={isChoosingServiceOption ? 'Search options...' : 'Search sub-services...'}
                  placeholderTextColor="#94a3b8"
                  value={subServiceSearch}
                  onChangeText={setSubServiceSearch}
                  className="flex-1 text-slate-800 font-bold text-[11px] p-0 h-7"
                />
                {subServiceSearch.length > 0 ? (
                  <TouchableOpacity onPress={() => setSubServiceSearch('')} className="p-1">
                    <LucideIcon name="X" size={14} color="#94a3b8" />
                  </TouchableOpacity>
                ) : null}
                <VoiceSearchButton
                  onResult={setSubServiceSearch}
                  size={14}
                  color="#10B981"
                />
              </View>
            </View>
          )}
        </View>

        <ScrollView showsVerticalScrollIndicator={false} className="flex-1 px-6 pt-5" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined} contentContainerStyle={{ paddingBottom: 30 }}>
          {subServiceSearch.trim().length > 0 && filteredOptions.length === 0 && (
            <View className="items-center py-10">
              <LucideIcon name="SearchX" size={32} color="#cbd5e1" />
              <Text className="text-slate-400 font-bold text-xs mt-2.5 text-center">No {isChoosingServiceOption ? 'options' : 'sub-services'} found for "{subServiceSearch}"</Text>
            </View>
          )}

          {filteredOptions.map((opt) => {
            const optImg = subServiceCatalog.imagesByName[opt];
            const cardImage = optImg
              ? { uri: resolveThumbnailUrl(optImg, 240) }
              : subcatImage;

            const optRow = subServiceCatalog.rowsByName[opt.trim().toLowerCase()];
            const optPricing = resolveEffectivePricing(optRow, subcat);
            const optBasePrice = optPricing?.price || basePrice;
            const optDiscountAmount = optPricing?.discount
              ? (optPricing.discountType === 'flat' ? optPricing.discount : (optBasePrice * optPricing.discount) / 100)
              : 0;
            const optCurrentPrice = Math.max(0, optBasePrice - optDiscountAmount);
            const optOriginalPrice = (optPricing?.strikeoutPrice && optPricing.strikeoutPrice > optCurrentPrice) ? optPricing.strikeoutPrice : optBasePrice;
            const optHasDiscount = optOriginalPrice > optCurrentPrice;

            return (
              <TouchableOpacity
                key={opt}
                activeOpacity={0.8}
                onPress={() => navigation.push('HouseWorkerDetails', { subcategoryId, selectedOption: opt })}
                style={{ marginBottom: spacing.md, minHeight: 104 }}
                className="bg-white rounded-[24px] border border-[#083281]/25 flex-row shadow-sm shadow-slate-100/20 overflow-hidden"
              >
                <View style={{ width: isTablet ? 150 : 120, alignSelf: 'stretch', position: 'relative', overflow: 'hidden', backgroundColor: '#F8FAFC' }}>
                  <Image
                    source={cardImage}
                    style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
                    contentFit="cover"
                  />
                </View>

                <View className="flex-1 flex-row items-center pl-2 pr-4 py-3.5">
                  <View className="flex-1 justify-between pr-2">
                    <View>
                      <Text className="text-slate-800 font-extrabold text-[15px] leading-5" numberOfLines={1}>
                        {optRow?.optionName || opt}
                      </Text>
                      {/* The description line only when there is one: an empty line here
                          left a band of white that made the card look unfinished. */}
                      {!!(optRow?.description || subcat?.description || '').trim() && (
                        <Text className="text-slate-400 font-semibold text-[10px] mt-0.5" numberOfLines={1}>
                          {optRow?.description || subcat?.description || ''}
                        </Text>
                      )}

                      <View className="flex-row items-center mt-2 space-x-3">
                        {/* Admin's rating for this sub-service, when one is set. */}
                        {hasCardRating(optRow?.displayRating) && (
                          <View style={{ marginRight: 10 }}>
                            <CardRating rating={optRow?.displayRating} reviews={optRow?.displayReviews} size={10} />
                          </View>
                        )}
                        <View className="flex-row items-center">
                          <LucideIcon name="Clock" size={10} color="#94a3b8" className="mr-0.5" />
                          <Text className="text-slate-500 font-bold text-[10px]">
                            {optRow?.estimatedTime || metadata.duration}
                          </Text>
                        </View>
                      </View>

                      <View className="flex-row items-center mt-2 space-x-1.5 flex-wrap">
                        <View className="bg-emerald-50 rounded-md px-1.5 py-0.5 flex-row items-center border border-emerald-100/30 mr-1 mb-1">
                          <LucideIcon name="ShieldCheck" size={11} color="#10B981" className="mr-1" />
                          <Text className="text-emerald-700 font-extrabold text-[9px]">Verified</Text>
                        </View>
                        <View className="bg-blue-50 rounded-md px-1.5 py-0.5 flex-row items-center border border-blue-100/30 mb-1">
                          <LucideIcon name="Award" size={11} color="#3B82F6" className="mr-1" />
                          <Text className="text-blue-700 font-extrabold text-[9px]">Experts</Text>
                        </View>
                        {/* Instant: next to Experts, in green (it used to sit on the picture). */}
                        {isInstantService && (
                          <View className="bg-emerald-50 rounded-md px-1.5 py-0.5 flex-row items-center border border-emerald-100/30 ml-1 mb-1">
                            <LucideIcon name="Zap" size={11} color="#10B981" className="mr-1" />
                            <Text className="text-emerald-700 font-extrabold" style={{ fontSize: 9 }}>{t('Instant') || 'Instant'}</Text>
                          </View>
                        )}
                      </View>
                    </View>

                    <View className="flex-row justify-between items-center mt-2 pt-2 border-t border-slate-100/60">
                      <View className="flex-row items-baseline">
                        <Text className="text-[#083281] font-black text-[17px] leading-5 mr-2">
                          ₹{optCurrentPrice.toFixed(2)}
                        </Text>
                        {optHasDiscount && (
                          <Text style={{ textDecorationLine: 'line-through' }} className="text-slate-400 text-xs font-bold">
                            ₹{optOriginalPrice.toFixed(2)}
                          </Text>
                        )}
                      </View>
                    </View>
                  </View>

                  <View className="justify-center items-center">
                    <LucideIcon name="ChevronRight" size={16} color="#94a3b8" />
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      {/* Transparent Overlay Back Button */}
      <View style={[styles.backButtonContainer, { top: 12 + insets.top }]} className="z-50">
        <BackButton onPress={() => navigation.goBack()} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} className="flex-1" contentContainerStyle={{ paddingBottom: 110 }}>
        {/* Cover Photo Carousel Banner */}
        <View style={styles.imageBannerContainer}>
          <Image
            source={subcatImage}
            style={styles.bannerImage}
            contentFit="cover"
          />
        </View>

        {/* Main Service Header Detail */}
        <View className="bg-white rounded-t-[32px] px-6 pt-6 pb-4 -mt-6 border-b border-slate-50">
          <Text className="text-slate-800 font-extrabold text-3xl leading-9">
            {displayName}
          </Text>

          <View className="flex-row items-center mt-3 space-x-3 flex-wrap">
            <View className="flex-row items-center space-x-1">
              <LucideIcon name="Clock" size={14} color="#64748b" />
              <Text className="text-slate-600 font-extrabold text-sm">{metadata.duration}</Text>
            </View>
          </View>

          {/* Trust Badges */}
          <View className="flex-row items-center flex-wrap gap-2 mt-5">
            {isInstantService && (
              <View className="flex-row items-center px-2 py-1 bg-emerald-50 rounded-full border border-emerald-200/80">
                <LucideIcon name="Zap" size={11} color="#10B981" className="mr-1" />
                <Text className="text-emerald-700 font-extrabold text-[9px]">{t('Instant') || 'Instant'}</Text>
              </View>
            )}
            <View className="flex-row items-center px-2 py-1 bg-slate-50 rounded-full border border-slate-100">
              <LucideIcon name="ShieldCheck" size={11} color="#083281" className="mr-1" />
              <Text className="text-slate-700 font-extrabold text-[9px]">Verified</Text>
            </View>
            <View className="flex-row items-center px-2 py-1 bg-slate-50 rounded-full border border-slate-100">
              <LucideIcon name="UserCheck" size={11} color="#083281" className="mr-1" />
              <Text className="text-slate-700 font-extrabold text-[9px]">Background Checked</Text>
            </View>
            <View className="flex-row items-center px-2 py-1 bg-slate-50 rounded-full border border-slate-100">
              <LucideIcon name="Clock" size={11} color="#083281" className="mr-1" />
              <Text className="text-slate-700 font-extrabold text-[9px]">On-time</Text>
            </View>
          </View>
        </View>

        {/* What's Included List View */}
        {inclusions.length > 0 && (
        <View className="mt-6 px-6">
          <Text className="text-slate-800 font-bold text-lg mb-3">What's Included</Text>
          <View className="space-y-3.5 px-0.5">
            {inclusions.map((item, idx) => (
              <View key={idx} className="flex-row items-center py-0.5">
                <LucideIcon name="Check" size={16} color="#10B981" />
                <View className="flex-1 justify-center ml-4">
                  <Text className="text-slate-700 font-bold text-sm leading-snug">
                    {item.label.replace(/\n/g, ' ')}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>
        )}

        {/* What's Not Included List View */}
        {exclusions.length > 0 && (
        <View className="mt-7 px-6">
          <Text className="text-slate-800 font-bold text-lg mb-3">What's Not Included</Text>
          <View className="space-y-3.5 px-0.5">
            {exclusions.map((item, idx) => (
              <View key={idx} className="flex-row items-center py-0.5">
                <LucideIcon name="X" size={16} color="#EF4444" />
                <View className="flex-1 justify-center ml-4">
                  <Text className="text-slate-500 font-medium text-sm leading-snug">
                    {item.label}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>
        )}

        {/* Why Choose Section */}
        {(() => {
          const defaultWhyChooseIcons = ['Users', 'Sparkles', 'ShieldCheck', 'Clock'];
          if (whyChooseItems.length === 0) return null;
          return (
            <View className="mt-8 px-6">
              <Text className="text-slate-800 font-bold text-lg mb-4">Why Choose Needs2U?</Text>
              <View className="space-y-6">
                {whyChooseItems.map((item, idx) => (
                  <View key={idx} className="flex-row items-center">
                    <View className="w-7.5 items-center justify-center">
                      <LucideIcon name={(defaultWhyChooseIcons[idx % defaultWhyChooseIcons.length] as any)} size={18} color="#083281" />
                    </View>
                    <Text className="ml-3 text-slate-700 font-bold text-sm flex-1">{item}</Text>
                  </View>
                ))}
              </View>
            </View>
          );
        })()}

        {/* Trust & Safety Segment */}
        {(() => {
          const defaultTrustIcons = ['ShieldCheck', 'ShieldAlert', 'Lock', 'ThumbsUp'];
          if (trustSafetyItems.length === 0) return null;
          return (
            <View className="mt-8 px-6">
              <Text className="text-slate-800 font-bold text-lg mb-4">Trust & Safety</Text>
              <View className="space-y-5 px-0.5">
                {trustSafetyItems.map((item, idx) => (
                  <View key={idx} className="flex-row items-center">
                    <View style={{ marginRight: 18 }}>
                      <LucideIcon name={(defaultTrustIcons[idx % defaultTrustIcons.length] as any)} size={18} color="#083281" />
                    </View>
                    <Text className="text-slate-700 font-bold text-sm flex-1">{item}</Text>
                  </View>
                ))}
              </View>
            </View>
          );
        })()}
      </ScrollView>

      {/* Fixed Sticky Footer Navigation Booking Bar */}
      <View style={[styles.bookingFooter, { paddingBottom: 14 + Math.max(insets.bottom, 20) }]} className="border-t border-slate-100 bg-white">
        <View style={styles.footerContent}>
          <View>
            <View className="flex-row items-baseline">
              <Text className="text-2xl font-bold text-slate-800">₹{Number(currentPrice || 0).toFixed(2)}</Text>
              {hasDiscount && (
                <Text className="text-sm font-semibold text-slate-400 line-through ml-2">₹{Number(originalPrice || 0).toFixed(2)}</Text>
              )}
            </View>
            {advanceAmount > 0 && (
              <Text className="text-amber-700 text-[10px] font-bold mt-0.5">₹{advanceAmount.toFixed(2)} advance online for cash payment</Text>
            )}
          </View>

          <View className="flex-row items-center flex-1 ml-3" style={{ gap: 8 }}>
            {/* Add to Cart / Go to Cart — icon only */}
            <TouchableOpacity
              onPress={handleCartAction}
              accessibilityLabel={isInCart ? 'Go to Cart' : 'Add to Cart'}
              className={`items-center justify-center px-4 py-3 rounded-xl border active:scale-95 ${
                isInCart 
                  ? 'bg-emerald-50 border-emerald-200' 
                  : 'bg-white border-slate-200'
              }`}
            >
              <LucideIcon 
                name={isInCart ? "Check" : "ShoppingCart"} 
                size={18} 
                color={isInCart ? "#059669" : "#083281"} 
              />
            </TouchableOpacity>

            {/* Book Now */}
            <TouchableOpacity
              onPress={handleBookNow}
              className="flex-1 flex-row items-center justify-center bg-[#083281] py-3 rounded-xl active:scale-95 shadow-md shadow-blue-900/10"
            >
              <Text numberOfLines={1} className="text-white font-bold text-[13px]">Book Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  backButtonContainer: {
    position: 'absolute',
    top: 36,
    left: 20,
  },
  imageBannerContainer: {
    width: '100%',
    height: 290,
    position: 'relative',
    backgroundColor: '#f8fafc',
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  imageCounter: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 99,
  },
  bookingFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingVertical: 14,
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 10,
  },
  footerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    maxWidth: 500,
    alignSelf: 'center',
    width: '100%',
  },
});

export default HouseWorkerDetailsScreen;
