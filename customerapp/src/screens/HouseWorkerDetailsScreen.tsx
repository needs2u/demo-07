import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, Platform } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { SERVICE_IMAGES, SUB_SERVICES_METADATA } from '../constants/mockData';
import { useResponsive } from '../lib/useResponsive';
import { SUB_SERVICE_IMAGES } from './ServiceFormScreen';

export const HouseWorkerDetailsScreen: React.FC<RootStackScreenProps<'HouseWorkerDetails'>> = ({ route, navigation }) => {
  const { subcategoryId, selectedOption } = route.params;
  const { subcategories, setSelectedSubcategory, cart, addToCart, removeFromCart } = useStore();
  const { t } = useTranslation();
  const { width: screenWidth, spacing, layout, typography, isTablet } = useResponsive();

  const subcat = subcategories.find((s) => s.id === subcategoryId);
  const displayName = selectedOption || t(subcat?.id || '') || (subcat?.name ? subcat.name.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Service Details');

  // Dynamic fallback image resolver
  const getSubcatImage = () => {
    if (selectedOption) {
      const lookupKey = `${subcat?.id || ''}-${selectedOption}`;
      const img = SUB_SERVICE_IMAGES[lookupKey] || SUB_SERVICE_IMAGES[selectedOption];
      if (img) {
        if (typeof img === 'string' && (img.startsWith('http') || img.startsWith('https'))) {
          return { uri: img };
        }
        return img;
      }
    }
    if (subcat) {
      const specificKey = subcat.id.replace(/-/g, '_');
      if (SERVICE_IMAGES[specificKey]) return SERVICE_IMAGES[specificKey];
      const key = subcat.imageKey || specificKey;
      if (SERVICE_IMAGES[key]) return SERVICE_IMAGES[key];
    }
    return require('../../assets/n2pics/help.png');
  };

  const subcatImage = getSubcatImage();
  const metadataKey = selectedOption ? selectedOption.toLowerCase().replace(/[^a-z0-9]/g, '-') : subcategoryId;
  const metadata = SUB_SERVICES_METADATA[metadataKey] || SUB_SERVICES_METADATA[subcategoryId] || {
    rating: '4.9',
    reviews: '20K+',
    duration: subcat?.estimatedTime || '2 Hours',
    price: `₹${subcat?.price || 499}`
  };

  // Pricing values
  const currentPrice = subcat?.price || 499;
  const originalPrice = 999;

  // Inclusions depending on the subservice type
  const getInclusions = () => {
    if (metadata && 'inclusions' in metadata && metadata.inclusions && metadata.inclusions.length > 0) {
      return metadata.inclusions;
    }
    const cleaningInclusions = [
      { label: 'Kitchen\nCleaning', icon: 'ChefHat' },
      { label: 'Bathroom\nCleaning', icon: 'Trash2' },
      { label: 'Dusting\n& Wiping', icon: 'Sparkles' },
      { label: 'Floor\nMopping', icon: 'Brush' },
      { label: 'Trash\nRemoval', icon: 'Trash' }
    ];

    const babyCareInclusions = [
      { label: 'Baby\nFeeding', icon: 'Baby' },
      { label: 'Diaper\nChanging', icon: 'ShieldAlert' },
      { label: 'Story\nReading', icon: 'BookOpen' },
      { label: 'Naptime\nMonitoring', icon: 'Moon' },
      { label: 'Stroller\nWalking', icon: 'Compass' }
    ];

    const elderCareInclusions = [
      { label: 'Mobility\nSupport', icon: 'UserCheck' },
      { label: 'Medication\nReminders', icon: 'Bell' },
      { label: 'Friendly\nCompanionship', icon: 'Heart' },
      { label: 'Healthy\nMeal Prep', icon: 'ChefHat' },
      { label: 'Vitals\nMonitoring', icon: 'Activity' }
    ];

    const generalInclusions = [
      { label: 'General\nWiping', icon: 'Sparkles' },
      { label: 'Organizer\nSupport', icon: 'Grid' },
      { label: 'Laundry\nFolding', icon: 'Shirt' },
      { label: 'Errand\nAssistance', icon: 'Compass' },
      { label: 'Trash\nClearing', icon: 'Trash2' }
    ];

    const electricianInclusions = [
      { label: 'Wiring\nChecks', icon: 'Zap' },
      { label: 'Installation\nSupport', icon: 'Settings' },
      { label: 'Short Circuit\nFix', icon: 'ShieldAlert' },
      { label: 'Switchboard\nRepair', icon: 'Grid' },
      { label: 'Appliance\nConnect', icon: 'Tv' }
    ];

    const plumberInclusions = [
      { label: 'Leakage\nDetection', icon: 'Droplet' },
      { label: 'Pipe\nReplacement', icon: 'Wrench' },
      { label: 'Tap & Mixer\nFix', icon: 'Settings' },
      { label: 'Drainage\nClearing', icon: 'Trash2' },
      { label: 'Filter\nMounting', icon: 'Filter' }
    ];

    const carpenterInclusions = [
      { label: 'Furniture\nAssembly', icon: 'Hammer' },
      { label: 'Hinges &\nLocks Repair', icon: 'Lock' },
      { label: 'Wood\nCutting', icon: 'Scissors' },
      { label: 'Drilling &\nMounting', icon: 'LayoutGrid' },
      { label: 'Door &\nDrawer Align', icon: 'Columns' }
    ];

    const acInclusions = [
      { label: 'Filter\nCleaning', icon: 'Wind' },
      { label: 'Gas\nRefilling', icon: 'Thermometer' },
      { label: 'Cooling\nDiagnostics', icon: 'Activity' },
      { label: 'Water Leak\nFix', icon: 'Droplets' },
      { label: 'Condenser\nWash', icon: 'Sparkles' }
    ];

    if (subcategoryId.includes('cleaning') || subcategoryId.includes('mopping') || subcategoryId.includes('wipe')) {
      return cleaningInclusions;
    } else if (subcategoryId.includes('baby') || subcategoryId.includes('child')) {
      return babyCareInclusions;
    } else if (subcategoryId.includes('adult') || subcategoryId.includes('elder')) {
      return elderCareInclusions;
    } else if (subcategoryId.includes('electrician')) {
      return electricianInclusions;
    } else if (subcategoryId.includes('plumber')) {
      return plumberInclusions;
    } else if (subcategoryId.includes('carpenter')) {
      return carpenterInclusions;
    } else if (subcategoryId.includes('ac-cooling') || subcategoryId.includes('appliance')) {
      return acInclusions;
    } else {
      return generalInclusions;
    }
  };

  // Exclusions depending on the subservice type
  const getExclusions = () => {
    if (metadata && 'exclusions' in metadata && metadata.exclusions && metadata.exclusions.length > 0) {
      return metadata.exclusions;
    }
    const cleaningExclusions = [
      { label: 'Deep stain removal' },
      { label: 'Heavy furniture moving' },
      { label: 'Ceiling scaling & repair' },
      { label: 'Outer window pane wash' },
      { label: 'Construction waste removal' }
    ];

    const babyCareExclusions = [
      { label: 'Cooking family meals' },
      { label: 'Heavy household cleaning' },
      { label: 'School homework tutoring' },
      { label: 'Administering medical injections' },
      { label: 'Overnight newborn watch' }
    ];

    const elderCareExclusions = [
      { label: 'Intravenous (IV) medication' },
      { label: 'Heavy gardening & yardwork' },
      { label: 'Specialist physical therapy' },
      { label: 'Personal vehicle transport' },
      { label: 'CA / Asset management BPO' }
    ];

    const generalExclusions = [
      { label: 'Specialized appliance repair' },
      { label: 'High-value grocery shopping' },
      { label: 'Heavy construction labor' },
      { label: 'Professional pet grooming' },
      { label: 'Chemical industrial cleaning' }
    ];

    const electricianExclusions = [
      { label: 'Utility meter replacement' },
      { label: 'Major heavy cable trenching' },
      { label: 'Rewiring entire building' },
      { label: 'Government line repair' },
      { label: 'Chandelier high mounting' }
    ];

    const plumberExclusions = [
      { label: 'Main municipal line fix' },
      { label: 'Borewell drilling/digging' },
      { label: 'Excavator heavy machinery' },
      { label: 'Water tank construction' },
      { label: 'Water quality chemical testing' }
    ];

    const carpenterExclusions = [
      { label: 'Lumber logs sourcing' },
      { label: 'Polishing entire furniture set' },
      { label: 'Major structural wood beams' },
      { label: 'Tree felling/cutting' },
      { label: 'High-end design wood carving' }
    ];

    const acExclusions = [
      { label: 'AC unit scrap disposal' },
      { label: 'Masonry/concrete drilling' },
      { label: 'Compressor copper coil rewinding' },
      { label: 'Stabilizer internal motherboard fix' },
      { label: 'Multi-split VRV complex piping' }
    ];

    if (subcategoryId.includes('cleaning') || subcategoryId.includes('mopping') || subcategoryId.includes('wipe')) {
      return cleaningExclusions;
    } else if (subcategoryId.includes('baby') || subcategoryId.includes('child')) {
      return babyCareExclusions;
    } else if (subcategoryId.includes('adult') || subcategoryId.includes('elder')) {
      return elderCareExclusions;
    } else if (subcategoryId.includes('electrician')) {
      return electricianExclusions;
    } else if (subcategoryId.includes('plumber')) {
      return plumberExclusions;
    } else if (subcategoryId.includes('carpenter')) {
      return carpenterExclusions;
    } else if (subcategoryId.includes('ac-cooling') || subcategoryId.includes('appliance')) {
      return acExclusions;
    } else {
      return generalExclusions;
    }
  };

  const inclusions = getInclusions();
  const exclusions = getExclusions();
  const isCleaningService = subcategoryId.includes('cleaning') || subcategoryId.includes('mopping') || subcategoryId.includes('wipe');

  const handleBookNow = () => {
    if (subcat) {
      setSelectedSubcategory(subcat);
    }
    navigation.navigate('Booking', {
      workerId: 'broadcast',
      formRequirements: {
        subServicePreference: selectedOption || subcat?.name || 'General'
      }
    });
  };

  const isInCart = cart.some((x) => x.id === subcategoryId);

  const handleCartAction = () => {
    if (subcat) {
      if (isInCart) {
        navigation.navigate('Cart');
      } else {
        addToCart(subcat);
        Alert.alert('Success', 'Service added to cart successfully!');
      }
    }
  };

  const responsiveGridColumns = isTablet ? 5 : 5;
  const itemWidth = (screenWidth - spacing.lg * 2 - (responsiveGridColumns - 1) * spacing.xs) / responsiveGridColumns;

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      {/* Transparent Overlay Back Button */}
      <View style={styles.backButtonContainer} className="z-50">
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          className="p-2.5 bg-white/95 rounded-full shadow-md active:scale-90 border border-slate-100/50"
        >
          <LucideIcon name="ArrowLeft" size={20} color="#1e293b" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} className="flex-1" contentContainerStyle={{ paddingBottom: 110 }}>
        {/* Cover Photo Carousel Banner */}
        <View style={styles.imageBannerContainer}>
          <Image
            source={subcatImage}
            style={styles.bannerImage}
            contentFit="contain"
          />
        </View>

        {/* Main Service Header Detail */}
        <View className="bg-white rounded-t-[32px] px-6 pt-6 pb-4 -mt-6 border-b border-slate-50">
          <Text className="text-slate-800 font-extrabold text-3xl leading-9">
            {displayName}
          </Text>

          <View className="flex-row items-center mt-3 space-x-3 flex-wrap">
            <View className="flex-row items-center bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-100/40">
              <LucideIcon name="Star" size={13} color="#F59E0B" fill="#F59E0B" className="mr-1" />
              <Text className="text-slate-800 font-bold text-sm">{metadata.rating}</Text>
            </View>
            <Text className="text-slate-500 font-semibold text-sm">({metadata.reviews} Reviews)</Text>
            <View className="flex-row items-center space-x-1 ml-1">
              <LucideIcon name="Clock" size={14} color="#64748b" />
              <Text className="text-slate-600 font-extrabold text-sm">{metadata.duration}</Text>
            </View>
          </View>

          {/* Trust Badges */}
          <View className="flex-row items-center flex-wrap gap-2 mt-5">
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

        {/* What's Not Included List View */}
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

        {/* Why Choose Section */}
        <View className="mt-8 px-6">
          <Text className="text-slate-800 font-bold text-lg mb-4">Why Choose Needs2U?</Text>
          <View className="space-y-6">
            <View className="flex-row items-center">
              <View className="w-7.5 items-center justify-center">
                <LucideIcon name="Users" size={18} color="#083281" />
              </View>
              <Text className="ml-3 text-slate-700 font-bold text-sm">Trained & Verified Professionals</Text>
            </View>
            <View className="flex-row items-center">
              <View className="w-7.5 items-center justify-center">
                <LucideIcon name="Sparkles" size={18} color="#083281" />
              </View>
              <Text className="ml-3 text-slate-700 font-bold text-sm">Safe & Eco-Friendly Cleaning Products</Text>
            </View>
            <View className="flex-row items-center">
              <View className="w-7.5 items-center justify-center">
                <LucideIcon name="ShieldCheck" size={18} color="#083281" />
              </View>
              <Text className="ml-3 text-slate-700 font-bold text-sm">100% Satisfaction Guarantee</Text>
            </View>
            <View className="flex-row items-center">
              <View className="w-7.5 items-center justify-center">
                <LucideIcon name="Clock" size={18} color="#083281" />
              </View>
              <Text className="ml-3 text-slate-700 font-bold text-sm">On-time Arrival & Prompt Servicing</Text>
            </View>
          </View>
        </View>

        {/* Before / After Customer Gallery (Conditioned for cleaning services) */}
        {isCleaningService && (
          <View className="mt-8 px-6">
            <Text className="text-slate-800 font-bold text-lg mb-4">Customer Photos</Text>
            <View className="flex-row space-x-3.5 justify-between">
              {/* Before Card */}
              <View style={{ width: '48%' }} className="relative aspect-square rounded-2xl overflow-hidden shadow-sm">
                <Image
                  source={{ uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA5jHeV0RhW3qDzu2EILMrz89DOTIfB4xqlOh4db0uIS4dU0jUPR8UfZFAwScMsFdl8C_6KnvUtPJu0rp73Qr7cR3pkKsXUCbVm7FmD0nflRS_cFwIfaQhwJ4bM8EqkoTM8fV9lvTMcpa-p2D3fh1sxnCsaKc3ehxS71c3Dtwbl8xozIZrThPcCx3XWd-hA4wmWC2xdqxRXWzs8rdE0Dgs76QIGAq_ihDmWXJqGckfrezQYLptSlaY' }}
                  style={{ width: '100%', height: '100%' }}
                  contentFit="cover"
                />
                <View className="absolute top-2.5 left-2.5 bg-black/60 px-2.5 py-0.5 rounded-full">
                  <Text className="text-white text-[9px] font-bold uppercase tracking-wider">Before</Text>
                </View>
              </View>

              {/* After Card */}
              <View style={{ width: '48%' }} className="relative aspect-square rounded-2xl overflow-hidden shadow-sm">
                <Image
                  source={{ uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAA0SrWg-z6iRUWvs3ccz8vBFAapCKK7xMzL7rJ2NdWASHvLyVRsTXsK028cbAFNTlHojPPUSbLNGYxeNtzLLyc9PNvZRUrV4A0fPWavJm-VzFkatPksR3kpoEYrW55HA30qqqEj9IAtnzG7fQuPkuFSZqw9MWOaKbzr34H3NJz4jlVz0snLEQBVLeUf7YMWk_mp2nOJNyafCaTV1LDnafccAwmn1jla7RwEJG56i1WvWFvoe5fAe0' }}
                  style={{ width: '100%', height: '100%' }}
                  contentFit="cover"
                />
                <View className="absolute top-2.5 left-2.5 bg-[#083281]/90 px-2.5 py-0.5 rounded-full">
                  <Text className="text-white text-[9px] font-bold uppercase tracking-wider">After</Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Trust & Safety Segment */}
        <View className="mt-8 px-6">
          <Text className="text-slate-800 font-bold text-lg mb-4">Trust & Safety</Text>
          <View className="space-y-5 px-0.5">
            <View className="flex-row items-center">
              <View style={{ marginRight: 18 }}>
                <LucideIcon name="ShieldCheck" size={18} color="#083281" />
              </View>
              <Text className="text-slate-700 font-bold text-sm flex-1">Background Verified Workers</Text>
            </View>
            <View className="flex-row items-center">
              <View style={{ marginRight: 18 }}>
                <LucideIcon name="ShieldAlert" size={18} color="#083281" />
              </View>
              <Text className="text-slate-700 font-bold text-sm flex-1">Damage Protection Assured</Text>
            </View>
            <View className="flex-row items-center">
              <View style={{ marginRight: 18 }}>
                <LucideIcon name="Lock" size={18} color="#083281" />
              </View>
              <Text className="text-slate-700 font-bold text-sm flex-1">Secure & encrypted Payments</Text>
            </View>
            <View className="flex-row items-center">
              <View style={{ marginRight: 18 }}>
                <LucideIcon name="ThumbsUp" size={18} color="#083281" />
              </View>
              <Text className="text-slate-700 font-bold text-sm flex-1">Satisfaction Guarantee</Text>
            </View>
          </View>
        </View>

        {/* Top Reviews Segment */}
        <View className="mt-8 px-6 mb-12">
          <View className="flex-row items-center justify-between mb-3.5">
            <Text className="text-slate-800 font-bold text-lg">Top Reviews</Text>
            <TouchableOpacity>
              <Text className="text-[#083281] font-bold text-sm">View all</Text>
            </TouchableOpacity>
          </View>

          {/* Customer Testimonial Card */}
          <View className="bg-white border border-slate-100 p-4.5 rounded-2xl shadow-sm shadow-slate-100/10">
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-row items-center">
                <Image
                  source={{ uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuArbHfx5dQojeS4CBxXNcTdGBQ4UCCnpiiZu25nRGvLSq5GvIdinOwvlgWCzzAlDL8ibKyEKnQK9N4iz2iVT9fwqlp21-s9EF__Oba6_HKgtUNrexGaqDZ16mAt5pycaFOszut_bzZ8w9lhFV5yPv8KNNenREA-qEYXk1Fg6V88OlHVCRBwMfmbZvysKxA53vyM6tO0oa8UCYTsp6A14d_zLnrQncmVTu77FAvnTyCYpD1thLkp47Q' }}
                  style={{ width: 40, height: 40, borderRadius: 20 }}
                  contentFit="cover"
                />
                <View className="ml-3">
                  <Text className="text-slate-800 font-bold text-sm">Priya Sharma</Text>
                  <View className="flex-row items-center mt-1 space-x-1">
                    <View className="flex-row">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <LucideIcon key={s} name="Star" size={10} color="#F59E0B" fill="#F59E0B" />
                      ))}
                    </View>
                    <Text className="text-slate-400 font-bold text-[10px]">2 days ago</Text>
                  </View>
                </View>
              </View>
              <View className="w-6 h-6 bg-emerald-50 rounded-full items-center justify-center border border-emerald-100/20">
                <LucideIcon name="Check" size={12} color="#047857" />
              </View>
            </View>
            <Text className="text-slate-600 font-bold text-sm leading-relaxed">
              Excellent service! My home feels brand new. The team was professional, extremely thorough, and paid attention to every corner. Highly recommend for festive cleaning!
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Fixed Sticky Footer Navigation Booking Bar */}
      <View style={styles.bookingFooter} className="border-t border-slate-100 bg-white">
        <View style={styles.footerContent}>
          <View className="flex-row items-baseline">
            <Text className="text-2xl font-bold text-slate-800">₹{currentPrice}</Text>
            <Text className="text-sm font-semibold text-slate-400 line-through ml-2">₹{originalPrice}</Text>
          </View>

          <View className="flex-row items-center flex-1 ml-3" style={{ gap: 8 }}>
            {/* Add to Cart / Go to Cart */}
            <TouchableOpacity
              onPress={handleCartAction}
              className={`flex-1 flex-row items-center justify-center py-3 rounded-xl border active:scale-95 ${
                isInCart 
                  ? 'bg-emerald-50 border-emerald-200' 
                  : 'bg-white border-slate-200'
              }`}
            >
              <LucideIcon 
                name={isInCart ? "Check" : "ShoppingCart"} 
                size={15} 
                color={isInCart ? "#059669" : "#083281"} 
                className="mr-1.5" 
              />
              <Text 
                numberOfLines={1}
                className={`font-bold text-[13px] ${
                  isInCart ? 'text-emerald-700' : 'text-[#083281]'
                }`}
              >
                {isInCart ? 'Go to Cart' : 'Add to Cart'}
              </Text>
            </TouchableOpacity>

            {/* Book Now */}
            <TouchableOpacity
              onPress={handleBookNow}
              className="flex-1 flex-row items-center justify-center bg-[#083281] py-3 rounded-xl active:scale-95 shadow-md shadow-blue-900/10"
            >
              <Text numberOfLines={1} className="text-white font-bold text-[13px] mr-1">Book Now</Text>
              <LucideIcon name="ArrowRight" size={14} color="#ffffff" />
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
    paddingTop: 16,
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
