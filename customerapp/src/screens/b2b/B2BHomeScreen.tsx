import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TextInput, StyleSheet, TouchableOpacity, Modal, KeyboardAvoidingView, Platform, Alert, Linking } from 'react-native';
// expo-image instead of RN's plain Image — real disk/memory caching and
// lazy/progressive loading, which actually matters here: the category grid
// renders 12+ icon images at once and the business-photos list can hold
// several full-resolution camera photos, neither of which RN's Image
// caches or defers loading for.
import { Image } from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { VoiceSearchButton } from '../../components/VoiceSearchButton';
import { pickImages } from '../../lib/imagePicker';
import * as DocumentPicker from 'expo-document-picker';
import * as Location from 'expo-location';
import { colors, globalStyles } from './b2bStyles';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import apiClient, { uploadImage } from '../../api/client';
import { ActivityIndicator } from 'react-native';
import { useBottomTabBarClearance } from '../../lib/tabBarShared';
import useResponsive from '../../lib/useResponsive';
import { formatGeocodedAddress, parseGoogleMapsCoordinates } from '../../utils/addressManager';
import B2BBusinessCard from '../../components/b2b/B2BBusinessCard';

const mapIonIconToLucide = (name: string): string => {
  if (!name) return 'Grid';
  const n = name.toLowerCase();
  if (n.includes('flask')) return 'FlaskConical';
  if (n.includes('chip') || n.includes('hardware')) return 'Cpu';
  if (n.includes('shirt')) return 'Shirt';
  if (n.includes('leaf') || n.includes('sprout')) return 'Leaf';
  if (n.includes('construct') || n.includes('hammer') || n.includes('wrench')) return 'Hammer';
  if (n.includes('bed')) return 'Bed';
  if (n.includes('sunny') || n.includes('sun')) return 'Sun';
  if (n.includes('medkit') || n.includes('briefcase')) return 'Briefcase';
  if (n.includes('diamond') || n.includes('gem')) return 'Gem';
  if (n.includes('cube') || n.includes('box') || n.includes('package')) return 'Package';
  if (n.includes('restaurant') || n.includes('utensils') || n.includes('food')) return 'Utensils';
  if (n.includes('code') || n.includes('software')) return 'Code';
  if (n.includes('fitness') || n.includes('activity')) return 'Activity';
  if (n.includes('headset') || n.includes('phone') || n.includes('call')) return 'Headphones';
  if (n.includes('bus') || n.includes('car') || n.includes('truck')) return 'Truck';
  if (n.includes('scale')) return 'Scale';
  if (n.includes('school') || n.includes('graduation')) return 'GraduationCap';
  if (n.includes('briefcase')) return 'Briefcase';
  if (n.includes('arrow-forward')) return 'ArrowRight';
  if (n.includes('arrow-back')) return 'ArrowLeft';
  if (n.includes('bell') || n.includes('notification')) return 'Bell';
  if (n.includes('search')) return 'Search';
  if (n.includes('mic')) return 'Mic';
  if (n.includes('camera')) return 'Camera';
  if (n.includes('close')) return 'X';
  if (n.includes('trash')) return 'Trash2';
  if (n.includes('document')) return 'FileText';
  return 'Grid';
};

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

const B2B_IMAGES: Record<string, any> = {
  'b2b-pharmaceuticals': require('../../../assets/withnobg/pharma.png'),
  'b2b-electronics': require('../../../assets/withnobg/ele.png'),
  'b2b-textiles': require('../../../assets/withnobg/textile.png'),
  'b2b-agriculture': require('../../../assets/picsn/b2b_agriculture.png'),
  'b2b-machinery': require('../../../assets/picsn/b2b_machinery.png'),
  'b2b-furniture': require('../../../assets/picsn/b2b_furniture.png'),
  'b2b-solar-renewable': require('../../../assets/picsn/b2b_solar_renewable.png'),
  'b2b-medical-equipment': require('../../../assets/picsn/b2b_medical_equipment.png'),
  'b2b-jewellery': require('../../../assets/picsn/b2b_jewellery.png'),
  'b2b-toys': require('../../../assets/picsn/b2b_toys.png'),
  'b2b-packaging': require('../../../assets/withnobg/packunpack.png'),
  'b2b-food-processing': require('../../../assets/picsn/b2b_food_processing.png'),
  'b2b-software-ai': require('../../../assets/withnobg/mobilerepair.png'),
  'b2b-healthcare': require('../../../assets/picsn/b2b_healthcare.png'),
  'b2b-medical-coding-bpo': require('../../../assets/picsn/b2b_medical_coding_bpo.png'),
  'b2b-logistics-freight': require('../../../assets/n2pics/delivery.png'),
  'b2b-legal-ca': require('../../../assets/picsn/b2b_legal_ca.png'),
  'b2b-education-training': require('../../../assets/picsn/b2b_education_training.png'),
};

export default function B2BHomeScreen({ navigation }: any) {
  // This screen is a Tab.Screen, so the redesigned flush bottom bar sits
  // over its content — had a hardcoded paddingBottom: 40, well short of
  // the bar's real height + gesture-area inset.
  const tabBarClearance = useBottomTabBarClearance();
  // Category grid was a fixed 3-column layout with no useResponsive/isTablet
  // handling anywhere in this file — same 3 columns on a large tablet as
  // on a phone, icons look tiny inside oversized cards.
  const { isTablet, gridColumns } = useResponsive();
  const categoryColumns = isTablet ? gridColumns : 3;
  const categoryItemWidthPercent = 100 / categoryColumns - 2;
  const { subcategories, loadSubcategories, location, user } = useStore(
    useShallow((state) => ({
      subcategories: state.subcategories,
      loadSubcategories: state.loadSubcategories,
      location: state.location,
      user: state.user,
    }))
  );
  // Agent accounts post businesses on the platform's behalf and may not
  // have a dedicated contact email per listing — same relaxation Property
  // listings already give agent-posted rentals for owner contact details
  // (see backend/src/routes/properties.ts's isAgent). Backend enforces the
  // same rule server-side; this only controls the UI's required-field
  // treatment.
  const isAgent = user?.role === 'agent';
  const [showAddBusiness, setShowAddBusiness] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [brochure, setBrochure] = useState<string | null>(null);
  const [brochureName, setBrochureName] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);
  const [businesses, setBusinesses] = useState<any[]>([]);
  const [loadError, setLoadError] = useState(false);

  // Text inputs states
  const [bizName, setBizName] = useState('');
  const [selectedDropdownCategory, setSelectedDropdownCategory] = useState('');
  const [customCategoryText, setCustomCategoryText] = useState('');
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [bizLocation, setBizLocation] = useState(location || '');
  const [bizLocationLink, setBizLocationLink] = useState('');
  const [bizLat, setBizLat] = useState<number | null>(null);
  const [bizLng, setBizLng] = useState<number | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [bizEmail, setBizEmail] = useState('');
  const [bizPhone, setBizPhone] = useState('');
  const [bizAltPhone, setBizAltPhone] = useState('');
  const [bizDescription, setBizDescription] = useState('');

  // Same normalization EditB2BBusinessScreen already applies — without
  // this, a phone entered here could contain spaces/parens/+ signs that
  // later break the WhatsApp deep link on B2BProfileScreen/MyB2BQuotesScreen
  // (both do `phone.replace(/\+/g, '')` and pass the rest through as-is),
  // and a business edited afterward would silently end up in a different
  // stored shape than one only ever created here.
  const handleBizPhoneChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    if (cleaned.length <= 10) {
      setBizPhone(cleaned);
    }
  };

  const handleBizAltPhoneChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    if (cleaned.length <= 10) {
      setBizAltPhone(cleaned);
    }
  };

  const handlePasteLocationLink = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (text && text.trim()) {
        const link = text.trim();
        setBizLocationLink(link);
        const coords = parseGoogleMapsCoordinates(link);
        if (coords) {
          setBizLat(coords.lat);
          setBizLng(coords.lng);
        }
      } else {
        Alert.alert('Clipboard Empty', 'No link found in clipboard to paste.');
      }
    } catch (e) {
      console.warn('Failed to paste from clipboard:', e);
    }
  };

  const handleUseCurrentLocation = async () => {
    try {
      setIsLocating(true);
      const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        if (!canAskAgain) {
          Alert.alert(
            'Location Access Needed',
            "Location access is turned off for this app. Please enable it in your phone's Settings to use this feature.",
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
            ]
          );
        } else {
          Alert.alert('Permission Denied', 'Allow location access to detect your business address.');
        }
        return;
      }

      let loc = await Location.getLastKnownPositionAsync({ maxAge: 60000 });
      if (!loc) loc = await Location.getLastKnownPositionAsync({});
      if (!loc) loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const geocode = await Location.reverseGeocodeAsync({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      });

      if (geocode && geocode.length > 0) {
        const fullAddress = formatGeocodedAddress(geocode[0]);
        if (fullAddress.trim().length > 0) {
          setBizLocation(fullAddress);
          setBizLat(loc.coords.latitude);
          setBizLng(loc.coords.longitude);
        } else {
          Alert.alert('Location Unavailable', 'Could not determine your address. Please enter it manually.');
        }
      } else {
        Alert.alert('Location Unavailable', 'Could not determine your address. Please enter it manually.');
      }
    } catch (e) {
      console.log('B2B GPS locate error:', e);
      Alert.alert('Location Unavailable', 'Could not determine your address. Please enter it manually.');
    } finally {
      setIsLocating(false);
    }
  };

  const fetchBusinesses = async () => {
    try {
      const res = await apiClient.get('/b2b');
      if (res.data && Array.isArray(res.data)) {
        setBusinesses(res.data);
        setLoadError(false);
      }
    } catch (error) {
      console.warn('Failed to fetch businesses on B2B home:', error);
      // Was silently swallowed — a failed load looked identical to "no
      // businesses posted yet", with no indication anything went wrong.
      setLoadError(true);
    }
  };

  useEffect(() => {
    loadSubcategories('b2b');
    fetchBusinesses();
  }, []);

  // Previously only fetched once on mount, so admin-side edits (new/renamed
  // B2B categories, new businesses) never showed up until the app was
  // force-closed and reopened — same fix already applied to HomeScreen.
  //
  // 'focus' also fires when returning from the native camera (Take Photo
  // inside the Add Business modal backgrounds the app to launch the OS
  // camera, then re-focuses this screen on return) — refetching and
  // re-rendering the whole business list at that exact moment, right as
  // Android resumes the app from a heavy native camera intent, is
  // unnecessary and was a likely contributor to the app becoming unstable
  // at that moment. Skip it while the user is actively in that modal.
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      if (showAddBusiness) return;
      loadSubcategories('b2b');
      fetchBusinesses();
    });
    return unsubscribe;
  }, [navigation, showAddBusiness]);

  const b2bSubcategories = subcategories.filter(s => s.categoryId === 'b2b');
  const activeB2bSubcats = b2bSubcategories.length > 0 ? b2bSubcategories : fallbackB2bSubcategories;

  // Dynamically compute B2B categories list to include custom user categories
  const getDynamicCategories = () => {
    const list = [...activeB2bSubcats];
    
    businesses.forEach((biz) => {
      if (!biz.category) return;
      
      const exists = list.some(s => 
        s.name.toLowerCase().trim() === biz.category.toLowerCase().trim() ||
        s.id.toLowerCase().trim() === biz.category.toLowerCase().trim().replace(/[^a-z0-9]/g, '-')
      );
      
      if (!exists) {
        const id = 'b2b-custom-' + biz.category.toLowerCase().trim().replace(/[^a-z0-9]/g, '-');
        list.push({
          id,
          name: biz.category,
          icon: 'briefcase',
          categoryId: 'b2b'
        } as any);
      }
    });
    
    return list;
  };

  const dynamicCategories = getDynamicCategories();
  const mainCategories = dynamicCategories.slice(0, 12);
  const pillCategories = dynamicCategories.slice(12);
  // Same list the icon grid above already uses (admin-managed categories +
  // any custom ones already posted under), just alphabetized for the
  // dropdown specifically — the grid's own order (admin-managed first,
  // then custom ones appended as discovered) stays as-is.
  const sortedDropdownCategories = [...dynamicCategories].sort((a, b) => a.name.localeCompare(b.name));




  // A gallery multi-select had no cap at all — several full-resolution
  // photos could pile up in memory simultaneously before any of them were
  // uploaded, compounding the OOM crash risk this app has seen on lower-
  // RAM devices after a camera/gallery operation.
  const MAX_PHOTOS = 5;
  const handlePickImages = async () => {
    const uris = await pickImages({ multiple: true, quality: 0.8 });
    if (uris.length > 0) {
      setImages(prev => {
        const remaining = MAX_PHOTOS - prev.length;
        if (remaining <= 0) {
          Alert.alert('Photo Limit Reached', `You can add up to ${MAX_PHOTOS} photos.`);
          return prev;
        }
        if (uris.length > remaining) {
          Alert.alert('Photo Limit Reached', `Only ${remaining} more photo${remaining === 1 ? '' : 's'} could be added (max ${MAX_PHOTOS}).`);
        }
        return [...prev, ...uris.slice(0, remaining)];
      });
    }
  };

  const removeImage = (indexToRemove: number) => {
    setImages(prev => prev.filter((_, index) => index !== indexToRemove));
  };

  const pickBrochure = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setBrochure(result.assets[0].uri);
        setBrochureName(result.assets[0].name);
      }
    } catch (error) {
      console.error('Error picking document:', error);
      alert('Failed to pick document.');
    }
  };

  const handleClose = () => {
    setShowAddBusiness(false);
    setImages([]);
    setBrochure(null);
    setBrochureName('');
    setBizName('');
    setSelectedDropdownCategory('');
    setCustomCategoryText('');
    setShowCategoryDropdown(false);
    setBizLocation(location || '');
    setBizLocationLink('');
    setBizLat(null);
    setBizLng(null);
    setBizEmail('');
    setBizPhone('');
    setBizAltPhone('');
    setBizDescription('');
  };

  const handleSubmit = async () => {
    const categoryToSend = selectedDropdownCategory === 'Other' ? customCategoryText.trim() : selectedDropdownCategory;

    if (!bizName.trim() || !categoryToSend || !bizLocation.trim()) {
      alert('Please fill out all required fields marked with *');
      return;
    }
    // Was only checked for non-empty — "asdf" passed straight through as a
    // business's contact email, with no way to actually reach them (this
    // address is also what the admin verification email goes to, and what
    // buyers see as a contact channel). Only enforced when an email was
    // actually given — an agent-posted listing may legitimately have none.
    if (bizEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bizEmail.trim())) {
      alert('Please enter a valid business email address.');
      return;
    }
    if (bizAltPhone.trim() && bizAltPhone.trim().length !== 10) {
      alert('Please enter a valid 10-digit alternative phone number.');
      return;
    }

    setIsUploading(true);
    // Split into two try/catches — previously a genuine image-upload
    // failure and a real backend-validation failure both showed the exact
    // same generic "Failed to list business", giving no way to tell which
    // step actually failed or why.
    let uploadedImages: string[] = [];
    let uploadedBrochure: string | null = null;
    try {
      uploadedImages = await Promise.all(images.map(uri => uploadImage(uri)));
      uploadedBrochure = brochure ? await uploadImage(brochure) : null;
    } catch (error: any) {
      console.error('Error uploading B2B images:', error);
      alert(`Failed to upload one or more images: ${error?.message || 'unknown error'}. Please check your connection and try again.`);
      setIsUploading(false);
      return;
    }

    try {
      await apiClient.post('/b2b', {
        name: bizName,
        category: categoryToSend,
        location: bizLocation,
        locationLink: bizLocationLink.trim() || null,
        lat: bizLat,
        lng: bizLng,
        email: bizEmail,
        phone: bizPhone,
        altPhone: bizAltPhone || null,
        description: bizDescription,
        images: uploadedImages,
        brochure: uploadedBrochure
      });
      alert('Business listed successfully! It is now visible to buyers.');
      handleClose();
      // Re-fetch businesses to update categories dynamically on B2B home page
      fetchBusinesses();
    } catch (error: any) {
      console.error('Error listing business:', error);
      const serverMessage = error?.response?.data?.message;
      alert(serverMessage ? `Failed to list business: ${serverMessage}` : 'Failed to list business. Please check your connection and try again.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <SafeAreaView style={globalStyles.container}>
      {/* Top App Header */}
      <View style={styles.topHeader}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <TouchableOpacity onPress={() => navigation.navigate('HomeTab')} style={styles.backBtn}>
            <LucideIcon name="ArrowLeft" size={24} color={colors.textMain} />
          </TouchableOpacity>
          <View style={styles.logoIcon}>
            <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 20 }}>N</Text>
          </View>
          <Text style={{ fontSize: 22, fontWeight: 'bold', color: colors.textMain }}>Needs2u B2B</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 15, alignItems: 'center' }}>
          <TouchableOpacity onPress={() => navigation.navigate('B2BDashboard')}>
            <LucideIcon name="Briefcase" size={24} color={colors.textMain} />
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: tabBarClearance }}>

        {/* Search Bar - IndiaMART/JustDial style */}
        <View style={styles.searchSection}>
          <TouchableOpacity 
            style={styles.searchBox}
            activeOpacity={0.9}
            onPress={() => navigation.navigate('B2BSearch')}
          >
            <View style={{ marginLeft: 14, marginRight: 8 }}>
              <LucideIcon name="Search" size={20} color={colors.textMuted} />
            </View>
            <Text style={{ flex: 1, fontSize: 15, color: colors.textMuted }}>
              Search products, businesses...
            </Text>
            <VoiceSearchButton
              onResult={(text) => navigation.navigate('B2BSearch', { query: text })}
              size={18}
              style={{ marginRight: 10 }}
              placeholderHint="Say a business or product..."
              sampleSuggestions={['Textiles', 'Machinery', 'Electronics', 'Packaging', 'Furniture']}
            />
          </TouchableOpacity>
        </View>



        {loadError && (
          <TouchableOpacity style={styles.errorBanner} onPress={fetchBusinesses}>
            <LucideIcon name="AlertTriangle" size={18} color={colors.danger} />
            <Text style={styles.errorBannerText}>Couldn't load businesses. Tap to retry.</Text>
          </TouchableOpacity>
        )}

        {/* Prominent "Add Business" Banner */}
        <View style={styles.bannerContainer}>
          <View style={styles.addBusinessBanner}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.bannerTitle}>List Your Business for FREE</Text>
              <Text style={styles.bannerSubtitle}>Connect with thousands of buyers instantly and grow your sales.</Text>
              <TouchableOpacity 
                style={styles.bannerBtn} 
                onPress={() => setShowAddBusiness(true)}
              >
                <Text style={styles.bannerBtnText}>Add Business Now</Text>
                <LucideIcon name="ArrowRight" size={16} color={colors.primary} />
              </TouchableOpacity>
            </View>
            <View style={{ position: 'absolute', right: -10, bottom: -10 } as any}>
              <LucideIcon name="Briefcase" size={60} color="rgba(255,255,255,0.2)" />
            </View>
          </View>
        </View>

        {/* Categories Section */}
        <View style={styles.titleSection}>
          <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#0f172a' }}>Browse Categories</Text>
          <TouchableOpacity onPress={() => navigation.navigate('B2BSearch')}>
            <Text style={{ color: colors.primary, fontWeight: '600' }}>View All</Text>
          </TouchableOpacity>
        </View>

        {/* Main Categories Grid */}
        <View style={styles.gridContainer}>
          {mainCategories.map((cat, i) => {
            const imageAsset = B2B_IMAGES[cat.id] || B2B_IMAGES[cat.id.replace(/-/g, '_')];
            return (
              <TouchableOpacity
                key={i}
                style={[styles.gridItem, { width: `${categoryItemWidthPercent}%` }]}
                onPress={() => navigation.navigate('B2BSearch', { category: cat.name })}
              >
                <View style={[styles.iconCircle, { overflow: 'hidden', backgroundColor: '#f8fafc', alignItems: 'center', justifyContent: 'center' }]}>
                  {imageAsset ? (
                    <Image
                      source={imageAsset}
                      style={{ width: '85%', height: '85%' }}
                      contentFit="contain"
                    />
                  ) : (
                    <LucideIcon name={mapIonIconToLucide(cat.icon)} size={28} color={colors.primary} />
                  )}
                </View>
                <Text style={styles.gridText} numberOfLines={2}>{cat.name}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Services & Pill Categories */}
        <View style={styles.titleSection}>
          <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#0f172a' }}>More Services</Text>
        </View>
        <View style={styles.pillContainer}>
          {pillCategories.map((cat, i) => {
            const imageAsset = B2B_IMAGES[cat.id] || B2B_IMAGES[cat.id.replace(/-/g, '_')];
            return (
              <TouchableOpacity 
                key={i} 
                style={styles.pillItem}
                onPress={() => navigation.navigate('B2BSearch', { category: cat.name })}
              >
                {imageAsset ? (
                  <Image
                    source={imageAsset}
                    style={{ width: 22, height: 22, borderRadius: 11, marginRight: 6 }}
                    contentFit="contain"
                  />
                ) : (
                  <LucideIcon name={mapIonIconToLucide(cat.icon)} size={16} color={colors.warning} />
                )}
                <Text style={styles.pillText}>{cat.name}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

      </ScrollView>
      </KeyboardAvoidingView>

      {/* Add Business Modal */}
      <Modal visible={showAddBusiness} animationType="slide" transparent={true}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 }}>
              <View>
                <Text style={globalStyles.heading2}>List Your Business</Text>
                <Text style={globalStyles.textMuted}>Reach millions of B2B buyers today.</Text>
              </View>
              <TouchableOpacity onPress={handleClose}>
                <LucideIcon name="X" size={32} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            
            <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 10 }}>
              <Text style={styles.label}>Business / Company Name <Text style={{color:"red"}}>*</Text></Text>
              <TextInput 
                style={styles.input} 
                placeholder="e.g. Apex Manufacturing Solutions" 
                value={bizName}
                onChangeText={setBizName}
              />
              
              <Text style={styles.label}>Primary Industry / Category <Text style={{color:"red"}}>*</Text></Text>
              <TouchableOpacity 
                style={[styles.input, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
                onPress={() => setShowCategoryDropdown(!showCategoryDropdown)}
              >
                <Text style={{ color: selectedDropdownCategory ? colors.textMain : colors.textLight }}>
                  {selectedDropdownCategory || 'Select a Category'}
                </Text>
                <LucideIcon name={showCategoryDropdown ? 'ChevronUp' : 'ChevronDown'} size={20} color={colors.textMuted} />
              </TouchableOpacity>

              {showCategoryDropdown && (
                <View style={styles.dropdownContainer}>
                  <ScrollView nestedScrollEnabled={true} style={{ maxHeight: 200 }}>
                    {/* Was activeB2bSubcats — the static/admin-managed list
                        only, so a custom category someone typed via "Other"
                        never showed up here for the next person to pick, even
                        though it already appeared elsewhere on this same
                        screen (the icon grid) via dynamicCategories, which
                        scans existing businesses for custom category names. */}
                    {sortedDropdownCategories.map((cat, idx) => (
                      <TouchableOpacity 
                        key={idx}
                        style={styles.dropdownOption}
                        onPress={() => {
                          setSelectedDropdownCategory(cat.name);
                          setShowCategoryDropdown(false);
                        }}
                      >
                        <Text style={styles.dropdownOptionText}>{cat.name}</Text>
                      </TouchableOpacity>
                    ))}
                    <TouchableOpacity 
                      style={[styles.dropdownOption, { borderBottomWidth: 0 }]}
                      onPress={() => {
                        setSelectedDropdownCategory('Other');
                        setShowCategoryDropdown(false);
                      }}
                    >
                      <Text style={[styles.dropdownOptionText, { color: colors.primary, fontWeight: 'bold' }]}>Other (Custom Category)</Text>
                    </TouchableOpacity>
                  </ScrollView>
                </View>
              )}

              {selectedDropdownCategory === 'Other' && (
                <View style={{ marginTop: 5 }}>
                  <Text style={styles.label}>Enter Custom Category Name <Text style={{color:"red"}}>*</Text></Text>
                  <TextInput 
                    style={styles.input} 
                    placeholder="e.g. Space Tech, AI Consulting" 
                    value={customCategoryText}
                    onChangeText={setCustomCategoryText}
                  />
                </View>
              )}
              
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={styles.label}>Business Location <Text style={{color:"red"}}>*</Text></Text>
                <TouchableOpacity
                  onPress={handleUseCurrentLocation}
                  disabled={isLocating}
                  activeOpacity={0.7}
                  style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primaryLight, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16 }}
                >
                  {isLocating ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <LucideIcon name="Navigation" size={13} color={colors.primary} />
                  )}
                  <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700', marginLeft: 5 }}>
                    {isLocating ? 'Locating...' : 'Use Current Location'}
                  </Text>
                </TouchableOpacity>
              </View>
              <TextInput
                style={styles.input}
                placeholder="e.g. Mumbai, MH"
                value={bizLocation}
                // Editing the text after using "Use Current Location" would
                // otherwise leave the old GPS lat/lng attached to a now-
                // different address.
                onChangeText={(v) => { setBizLocation(v); setBizLat(null); setBizLng(null); }}
              />

              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={styles.label}>Google Maps Link (Optional)</Text>
                <TouchableOpacity
                  onPress={handlePasteLocationLink}
                  activeOpacity={0.7}
                  style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primaryLight, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16 }}
                >
                  <LucideIcon name="Clipboard" size={13} color={colors.primary} />
                  <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700', marginLeft: 5 }}>
                    Paste Link
                  </Text>
                </TouchableOpacity>
              </View>
              <TextInput
                style={styles.input}
                placeholder="Paste Google Maps URL"
                value={bizLocationLink}
                onChangeText={(v) => {
                  setBizLocationLink(v);
                  const coords = parseGoogleMapsCoordinates(v);
                  if (coords) {
                    setBizLat(coords.lat);
                    setBizLng(coords.lng);
                  }
                }}
              />

              <Text style={styles.label}>Business Email (Optional)</Text>
              <TextInput 
                style={styles.input} 
                placeholder="contact@company.com" 
                keyboardType="email-address" 
                value={bizEmail}
                onChangeText={setBizEmail}
              />

              <Text style={styles.label}>Mobile Number</Text>
              <TextInput
                style={styles.input}
                placeholder="9876543210"
                keyboardType="number-pad"
                maxLength={10}
                value={bizPhone}
                onChangeText={handleBizPhoneChange}
              />

              <Text style={styles.label}>Alternative Number (Optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="9876543210"
                keyboardType="number-pad"
                maxLength={10}
                value={bizAltPhone}
                onChangeText={handleBizAltPhoneChange}
              />
              
              <Text style={styles.label}>Brief Description</Text>
              <TextInput 
                style={[styles.input, { height: 100 }]} 
                placeholder="What products or services do you offer?" 
                multiline 
                textAlignVertical="top" 
                value={bizDescription}
                onChangeText={setBizDescription}
              />

              <Text style={styles.label}>Business Photos</Text>
              <View style={styles.photosContainer}>
                {images.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imagesScroll}>
                    {images.map((uri, index) => (
                      <View key={index} style={styles.imageWrapper}>
                        <Image source={{ uri }} style={styles.uploadedImage} />
                        <TouchableOpacity style={styles.deleteImgBtn} onPress={() => removeImage(index)}>
                          <LucideIcon name="X" size={16} color="#fff" />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </ScrollView>
                )}
                <TouchableOpacity style={styles.uploadBtn} onPress={handlePickImages}>
                  <LucideIcon name="Camera" size={32} color={colors.primary} />
                  <Text style={styles.uploadBtnText}>Upload Images</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.label}>Business Brochure (PDF / Image)</Text>
              <View style={styles.photosContainer}>
                {brochure ? (
                  <View style={styles.brochurePreviewContainer}>
                    <LucideIcon name="FileText" size={36} color={colors.primary} />
                    <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
                      <Text style={styles.brochureNameText} numberOfLines={1}>
                        {brochureName || 'brochure.pdf'}
                      </Text>
                    </View>
                    <TouchableOpacity style={styles.deleteBrochureBtn} onPress={() => { setBrochure(null); setBrochureName(''); }}>
                      <LucideIcon name="Trash2" size={20} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity style={styles.uploadBtn} onPress={pickBrochure}>
                    <LucideIcon name="Paperclip" size={32} color={colors.primary} />
                    <Text style={styles.uploadBtnText}>Upload Brochure</Text>
                  </TouchableOpacity>
                )}
              </View>

              {isUploading ? (
                <View style={[globalStyles.btnPrimary, { marginVertical: 30, flexDirection: 'row', gap: 10 }]}>
                  <ActivityIndicator color="#fff" />
                  <Text style={globalStyles.btnPrimaryText}>Uploading...</Text>
                </View>
              ) : (
                <TouchableOpacity style={[globalStyles.btnPrimary, { marginVertical: 30 }]} onPress={handleSubmit}>
                  <Text style={globalStyles.btnPrimaryText}>Submit Details</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    marginRight: 5,
    padding: 5,
  },
  logoIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchSection: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    backgroundColor: '#fff',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 28,
    height: 54,
    borderWidth: 2,
    borderColor: 'rgba(8, 50, 129, 0.3)',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 5,
  },
  searchInput: {
    flex: 1,
    paddingHorizontal: 12,
    fontSize: 15,
    color: colors.textMain,
  },
  micBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  bannerContainer: {
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorBannerText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  addBusinessBanner: {
    backgroundColor: colors.primary,
    borderRadius: 20,
    padding: 24,
    position: 'relative',
    overflow: 'hidden',
  },
  bannerTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  bannerSubtitle: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 20,
  },
  bannerBtn: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  bannerBtnText: {
    color: colors.primary,
    fontWeight: 'bold',
    fontSize: 14,
  },
  titleSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 25,
    marginBottom: 15,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 15,
    justifyContent: 'space-between',
  },
  gridItem: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  gridText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMain,
    textAlign: 'center',
  },
  pillContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 20,
  },
  pillItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 8,
  },
  pillText: {
    fontSize: 13,
    color: colors.textMain,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    maxHeight: '90%',
  },
  label: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.textMain,
    marginTop: 15,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
    fontSize: 15,
    color: colors.textMain,
    backgroundColor: colors.background,
  },
  photosContainer: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    marginTop: 5,
  },
  imagesScroll: {
    flexGrow: 0,
  },
  imageWrapper: {
    position: 'relative',
    marginRight: 10,
  },
  uploadedImage: {
    width: 80,
    height: 80,
    borderRadius: 12,
  },
  deleteImgBtn: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadBtn: {
    width: 90,
    height: 80,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
  },
  uploadBtnText: {
    fontSize: 10,
    color: colors.primary,
    fontWeight: 'bold',
    marginTop: 4,
  },
  brochurePreviewContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    backgroundColor: colors.background,
  },
  brochureNameText: {
    fontSize: 14,
    color: colors.textMain,
    fontWeight: '600',
  },
  deleteBrochureBtn: {
    padding: 8,
  },
  dropdownContainer: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    marginTop: -5,
    marginBottom: 15,
    paddingHorizontal: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  dropdownOption: {
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  dropdownOptionText: {
    fontSize: 14,
    color: colors.textMain,
  },
  homeFiltersBar: {
    marginTop: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  homeAreaSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    height: 40,
  },
  homeAreaInput: {
    flex: 1,
    height: '100%',
    marginLeft: 6,
    fontSize: 13,
    color: colors.textMain,
  },
  homeFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    gap: 4,
  },
  homeFilterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  homeFilterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMain,
  },
  homeFilterChipTextActive: {
    color: '#FFFFFF',
  },
  homeEmptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 35,

    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  homeEmptyTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.textMain,
    marginTop: 10,
  },
  homeEmptyText: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 4,
  },
  dropdownPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 4,
    maxWidth: '48%',
  },
  dropdownPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dropdownPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMain,
    maxWidth: 90,
  },
  dropdownPillTextActive: {
    color: '#FFFFFF',
  },
  dropdownMenuBox: {
    marginTop: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  menuItemText: {
    fontSize: 13,
    color: colors.textMain,
    fontWeight: '500',
  },
  menuItemTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
});


