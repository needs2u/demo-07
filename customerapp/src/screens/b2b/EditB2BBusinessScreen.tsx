import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, Alert, StyleSheet, KeyboardAvoidingView, Platform, Linking } from 'react-native';
// expo-image instead of RN's plain Image — real caching/lazy loading for
// this screen's uploaded business-photos list, same reasoning as
// B2BHomeScreen.
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { useNavigation } from '@react-navigation/native';
import { pickImages } from '../../lib/imagePicker';
import * as DocumentPicker from 'expo-document-picker';
import { B2BProfileFields, B2BProfileExtra, profileExtraFrom, profileExtraPayload, OfferChooser, offersFrom } from './B2BProfileFields';
import { B2BItemDrafts, B2BItemDraft, saveItemDrafts } from './B2BItemDrafts';
import { b2bApi, B2BOffers } from './b2bApi';
import * as Location from 'expo-location';
import { getDeviceLocation } from '../../lib/deviceLocation';
import { uploadImage, resolveImageUrl } from '../../api/client';
import { globalStyles, colors } from './b2bStyles';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useResponsive } from '../../lib/useResponsive';
import { formatGeocodedAddress } from '../../utils/addressManager';
import { BackButton } from '../../components/BackButton';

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

export default function EditB2BBusinessScreen({ route }: any) {
  const business = route.params?.business;
  const isEditing = !!business?.id;
  const navigation = useNavigation<any>();
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const { subcategories } = useStore(
    useShallow((state) => ({ subcategories: state.subcategories, user: state.user }))
  );
  // Same relaxation as the "Add Business" form — see B2BHomeScreen.tsx.
  
  const b2bSubcategories = subcategories.filter(s => s.categoryId === 'b2b');
  // Fetched fresh each time the form opens, so a category admin added a
  // moment ago is offered here. The copy loaded at app start (above) only
  // fills in until this arrives, or if it fails.
  // It includes the categories owners typed in ("custom"), so one someone
  // else already added is offered too. (The whole list of listings used to
  // be downloaded just to find those.)
  const [freshCategories, setFreshCategories] = useState<{ id: string; name: string; icon: string; custom?: boolean; subCategories?: { name: string }[] }[]>([]);
  useEffect(() => {
    b2bApi.categories()
      .then((rows) => setFreshCategories(rows.map((c) => ({ id: c.id, name: c.name, icon: c.icon, custom: c.custom, subCategories: c.subCategories }))))
      .catch(() => {});
  }, []);
  const activeB2bSubcats = freshCategories.length > 0
    ? freshCategories.filter((c) => !c.custom)
    : b2bSubcategories.length > 0 ? b2bSubcategories : fallbackB2bSubcategories;
  const dropdownCategories = React.useMemo(
    () => [...(freshCategories.length > 0 ? freshCategories : activeB2bSubcats)].sort((a, b) => a.name.localeCompare(b.name)),
    [freshCategories, activeB2bSubcats],
  );

  const isPredefined = activeB2bSubcats.some(s => s.name.toLowerCase().trim() === (business?.category || '').toLowerCase().trim());
  // What the business offers: asked first; the rest of the form follows it.
  const [offers, setOffers] = useState<B2BOffers | null>(() => offersFrom(business));
  
  const [name, setName] = useState(business?.name || '');
  const [selectedDropdownCategory, setSelectedDropdownCategory] = useState(isPredefined ? business?.category : (business?.category ? 'Other' : ''));
  const [customCategoryText, setCustomCategoryText] = useState(isPredefined ? '' : (business?.category || ''));
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [location, setLocation] = useState(business?.location || '');
  const [lat, setLat] = useState<number | null>(business?.lat ?? null);
  const [lng, setLng] = useState<number | null>(business?.lng ?? null);
  const [isLocating, setIsLocating] = useState(false);
  const [email, setEmail] = useState(business?.email || '');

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
      let loc = await getDeviceLocation();
      const geocode = await Location.reverseGeocodeAsync({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
      if (geocode && geocode.length > 0) {
        const fullAddress = formatGeocodedAddress(geocode[0]);
        if (fullAddress.trim().length > 0) {
          setLocation(fullAddress);
          setLat(loc.coords.latitude);
          setLng(loc.coords.longitude);
        } else {
          Alert.alert('Location Unavailable', 'Could not determine your address. Please enter it manually.');
        }
      } else {
        Alert.alert('Location Unavailable', 'Could not determine your address. Please enter it manually.');
      }
    } catch (e) {
      console.log('B2B edit GPS locate error:', e);
      Alert.alert('Location Unavailable', 'Could not determine your address. Please enter it manually.');
    } finally {
      setIsLocating(false);
    }
  };
  
  // Format incoming phone number to maximum 10 digits
  const formatPhone = (val: string) => {
    if (!val) return '';
    return val.replace(/[^0-9]/g, '').slice(-10);
  };
  const [phone, setPhone] = useState(formatPhone(business?.phone || ''));
  const [altPhone, setAltPhone] = useState(formatPhone(business?.altPhone || ''));
  const [description, setDescription] = useState(business?.description || '');
  const [extra, setExtra] = useState<B2BProfileExtra>(() => profileExtraFrom(business));

  // While a new category name is typed under "Other": existing categories,
  // sub-categories and owner-typed ones that look like it ("Car decor" when
  // "Car decors" exists), so the same thing is not added twice.
  const typedSuggestions = React.useMemo(() => {
    const typed = customCategoryText.trim().toLowerCase();
    if (selectedDropdownCategory !== 'Other' || typed.length < 3) return [];
    const stem = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/(ies)\b/g, 'y').replace(/(es|s)\b/g, '').trim();
    const t = stem(typed);
    const out: { label: string; category: string; subCategory?: string }[] = [];
    for (const c of dropdownCategories as any[]) {
      const n = stem(c.name);
      if (n && (n.includes(t) || t.includes(n))) out.push({ label: c.name, category: c.name });
      for (const sub of c.subCategories || []) {
        const sn = stem(sub.name);
        if (sn && (sn.includes(t) || t.includes(sn))) out.push({ label: `${c.name} › ${sub.name}`, category: c.name, subCategory: sub.name });
      }
    }
    return out.filter((o) => o.label.toLowerCase() !== typed).slice(0, 5);
  }, [customCategoryText, selectedDropdownCategory, dropdownCategories]);
  const [itemDrafts, setItemDrafts] = useState<B2BItemDraft[]>([]);
  
  // Image & Brochure states
  const [images, setImages] = useState<string[]>(business?.images || []);
  const [brochure, setBrochure] = useState<string | null>(business?.brochure || null);
  const [brochureName, setBrochureName] = useState<string>(business?.brochure ? business.brochure.split('/').pop() || 'brochure.pdf' : '');
  
  const [loading, setLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const handlePhoneChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    if (cleaned.length <= 10) {
      setPhone(cleaned);
    }
  };

  const handleAltPhoneChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    if (cleaned.length <= 10) {
      setAltPhone(cleaned);
    }
  };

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
    }
  };

  const handleUpdate = async () => {
    const categoryToSend = selectedDropdownCategory === 'Other' ? customCategoryText.trim() : selectedDropdownCategory;

    // Each problem is named, instead of one "fill all required fields" for
    // everything. Spaces alone no longer count as filled in.
    const problem =
      !offers ? 'Please choose what you offer: products, services or both.'
      : !name.trim() ? 'Please enter the business name.'
      : !categoryToSend ? 'Please choose a category.'
      : !location.trim() ? 'Please enter the location.'
      : email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? 'Please enter a valid email address.'
      // A number is optional, but a partly typed one cannot be called.
      : phone && phone.length !== 10 ? 'Mobile number must be 10 digits.'
      : altPhone && altPhone.length !== 10 ? 'Alternative number must be 10 digits.'
      : extra.whatsapp && extra.whatsapp.replace(/[^0-9]/g, '').length < 10 ? 'WhatsApp number must be at least 10 digits.'
      // Opening hours only mean something as a pair.
      : !!extra.openingTime !== !!extra.closingTime ? 'Please set both the opening and the closing time, or neither.'
      : null;
    if (problem) {
      Alert.alert('Check the form', problem);
      return;
    }
    
    setLoading(true);
    setIsUploading(true);
    try {
      // Upload new local images if any, keep existing remote URLs
      const uploadedImages = await Promise.all(
        images.map(async (uri) => {
          if (uri.startsWith('http://') || uri.startsWith('https://')) {
            return uri;
          }
          return await uploadImage(uri);
        })
      );

      // Upload new brochure if any, keep existing remote URL
      let uploadedBrochure = brochure;
      if (brochure && !brochure.startsWith('http://') && !brochure.startsWith('https://')) {
        uploadedBrochure = await uploadImage(brochure);
      }

      const profileFields = await profileExtraPayload(extra, offers as B2BOffers);

      if (isEditing) {
        const saved = await b2bApi.updateBusiness(business.id, {
          ...profileFields,
          name: name.trim(),
          category: categoryToSend,
          location: location.trim(),
          lat,
          lng,
          email: email.trim(),
          phone,
          altPhone: altPhone || null,
          description: description.trim(),
          images: uploadedImages,
          brochure: uploadedBrochure
        });
        
        // When admin requires it, a new name or category sends the listing
        // back for approval; the owner is told rather than left wondering
        // why it disappeared.
        Alert.alert('Success', saved?.sentBackForApproval ? 'Your changes are saved. Because the name or category changed, your business will be live again once our team has checked it.' : 'Business updated successfully', [
          { text: 'OK', onPress: () => navigation.goBack() }
        ]);
      } else {
        const created = await b2bApi.createBusiness({
          ...profileFields,
          name: name.trim(),
          category: categoryToSend,
          location: location.trim(),
          lat,
          lng,
          email: email.trim(),
          phone,
          altPhone: altPhone || null,
          description: description.trim(),
          images: uploadedImages,
          brochure: uploadedBrochure
        });
        
        // The products and services entered on this form belong to the
        // business that was just created.
        // Only the kinds it offers (a draft of the other kind may be left
        // from before the choice was changed).
        const drafts = itemDrafts.filter((d) => offers === 'both' || (offers === 'products' ? d.type === 'product' : d.type === 'service'));
        const notSaved = drafts.length > 0 && created?.id
          ? await saveItemDrafts(created.id, drafts)
          : [];
        const submitted = 'Your business has been submitted successfully! It will be live once verified by our team.';
        Alert.alert(
          'Success',
          notSaved.length > 0
            ? `${submitted}\n\nThese could not be saved and can be added again from your dashboard: ${notSaved.join(', ')}.`
            : submitted,
          [{ text: 'OK', onPress: () => navigation.goBack() }]
        );
      }
    } catch (error: any) {
      console.error('Update failed', error);
      Alert.alert('Error', error.response?.data?.message || (isEditing ? 'Failed to update business details.' : 'Failed to post business.'));
    } finally {
      setLoading(false);
      setIsUploading(false);
    }
  };

  return (
    <SafeAreaView style={globalStyles.container}>
      <View style={[{ flexDirection: 'row', alignItems: 'center', padding: 20 }, centerOnTablet]}>
        <BackButton onPress={() => navigation.goBack()} style={{ marginRight: 15 }} />
        <Text style={globalStyles.heading}>{isEditing ? 'Edit Business' : 'Post New Business'}</Text>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <View style={[globalStyles.card, centerOnTablet]}>
          <Text style={globalStyles.heading2}>What do you offer? <Text style={{ color: 'red' }}>*</Text></Text>
          <Text style={[globalStyles.textMuted, { marginTop: 4, marginBottom: 12 }]}>We'll ask the details that fit your business.</Text>
          <OfferChooser value={offers} onChange={setOffers} />

          {!offers ? (
            <Text style={{ color: colors.textMuted, fontSize: 13, textAlign: 'center', marginTop: 18, marginBottom: 6 }}>Choose one to continue.</Text>
          ) : (
          <>
          <Text style={[globalStyles.heading2, { marginTop: 24 }]}>Business Details</Text>

          <Text style={[globalStyles.textMuted, { marginTop: 15, marginBottom: 5 }]}>Business Name <Text style={{color:"red"}}>*</Text></Text>
          <TextInput
            style={globalStyles.input}
            placeholder="e.g. Acme Corp"
            value={name}
            onChangeText={setName}
          />

          <Text style={[globalStyles.textMuted, { marginTop: 15, marginBottom: 5 }]}>Category <Text style={{color:"red"}}>*</Text></Text>
          <TouchableOpacity 
            style={[globalStyles.input, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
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
                {dropdownCategories.map((cat, idx) => (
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
              <Text style={[globalStyles.textMuted, { marginTop: 10, marginBottom: 5 }]}>Enter Custom Category Name <Text style={{color:"red"}}>*</Text></Text>
              <TextInput 
                style={globalStyles.input} 
                placeholder="e.g. Space Tech, AI Consulting" 
                value={customCategoryText}
                onChangeText={setCustomCategoryText}
              />
              {typedSuggestions.length > 0 ? (
                <View style={{ marginTop: 8 }}>
                  <Text style={{ color: colors.textMuted, fontSize: 12, marginBottom: 6 }}>Did you mean one of these? Choosing one helps buyers find you.</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {typedSuggestions.map((s) => (
                      <TouchableOpacity
                        key={s.label}
                        activeOpacity={0.85}
                        onPress={() => {
                          setSelectedDropdownCategory(s.category);
                          setCustomCategoryText('');
                          if (s.subCategory) setExtra((e) => ({ ...e, subCategory: s.subCategory as string }));
                        }}
                        style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primaryLight, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 }}
                      >
                        <LucideIcon name="CornerDownRight" size={13} color={colors.primary} />
                        <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12.5, marginLeft: 5 }}>{s.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          )}

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 15 }}>
            <Text style={[globalStyles.textMuted, { marginBottom: 5 }]}>Location <Text style={{color:"red"}}>*</Text></Text>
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
          {/* Two lines tall: a full address (especially one filled in by "Use
              Current Location") does not fit on one and used to scroll out
              of sight sideways. */}
          <TextInput
            style={[globalStyles.input, { minHeight: 64, textAlignVertical: 'top' }]}
            placeholder="e.g. Shop 12, MG Road, Kukatpally, Hyderabad"
            value={location}
            onChangeText={(v) => { setLocation(v); setLat(null); setLng(null); }}
            multiline
            numberOfLines={2}
          />

          <Text style={[globalStyles.textMuted, { marginTop: 15, marginBottom: 5 }]}>Email</Text>
          <TextInput
            style={globalStyles.input}
            placeholder="e.g. hello@acme.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
          />

          <Text style={[globalStyles.textMuted, { marginTop: 15, marginBottom: 5 }]}>Mobile Number</Text>
          <TextInput
            style={globalStyles.input}
            placeholder="e.g. 9876543210"
            value={phone}
            onChangeText={handlePhoneChange}
            keyboardType="number-pad"
            maxLength={10}
          />

          <Text style={[globalStyles.textMuted, { marginTop: 15, marginBottom: 5 }]}>Alternative Number</Text>
          <TextInput
            style={globalStyles.input}
            placeholder="e.g. 9876543210"
            value={altPhone}
            onChangeText={handleAltPhoneChange}
            keyboardType="number-pad"
            maxLength={10}
          />

          <Text style={[globalStyles.textMuted, { marginTop: 15, marginBottom: 5 }]}>Description</Text>
          <TextInput
            style={[globalStyles.input, { height: 100, textAlignVertical: 'top' }]}
            placeholder="Tell us about your business..."
            multiline
            value={description}
            onChangeText={setDescription}
          />

          {/* Marketplace profile: logo, cover, type, hours, tags, highlights */}
          <B2BProfileFields
            categoryName={selectedDropdownCategory === 'Other' ? customCategoryText.trim() : selectedDropdownCategory}
            offers={offers}
            value={extra}
            onChange={setExtra}
          />

          {/* Products and services: entered here for a new business; an
              existing one manages them on its own screen. */}
          {isEditing ? (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => navigation.navigate('B2BManageItems')}
              style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14, marginTop: 20, backgroundColor: '#fff' }}
            >
              <LucideIcon name="Package" size={20} color="#1D4ED8" />
              <Text style={{ flex: 1, marginLeft: 12, color: colors.textMain, fontWeight: '700', fontSize: 14 }}>{offers === 'products' ? 'Manage products' : offers === 'services' ? 'Manage services' : 'Manage products & services'}</Text>
              <LucideIcon name="ChevronRight" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ) : (
            <B2BItemDrafts value={itemDrafts} onChange={setItemDrafts} offers={offers} />
          )}

          {/* Business Photos */}
          <Text style={styles.label}>Business Photos</Text>
          <View style={styles.photosContainer}>
            {images.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imagesScroll}>
                {images.map((uri, index) => (
                  <View key={index} style={styles.imageWrapper}>
                    <Image source={{ uri: resolveImageUrl(uri) || uri }} style={styles.uploadedImage} />
                    <TouchableOpacity style={styles.deleteImgBtn} onPress={() => removeImage(index)}>
                      <LucideIcon name="X" size={12} color="#fff" />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            )}
            <TouchableOpacity style={styles.uploadBtn} onPress={handlePickImages}>
              <LucideIcon name="Camera" size={24} color={colors.primary} />
              <Text style={styles.uploadBtnText}>Upload Images</Text>
            </TouchableOpacity>
          </View>

          {/* Business Brochure */}
          <Text style={styles.label}>Business Brochure (PDF / Image)</Text>
          <View style={styles.photosContainer}>
            {brochure ? (
              <View style={styles.brochurePreviewContainer}>
                <LucideIcon name="FileText" size={28} color={colors.primary} />
                <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
                  <Text style={styles.brochureNameText} numberOfLines={1}>
                    {brochureName || 'brochure.pdf'}
                  </Text>
                </View>
                <TouchableOpacity style={styles.deleteBrochureBtn} onPress={() => { setBrochure(null); setBrochureName(''); }}>
                  <LucideIcon name="Trash2" size={18} color={colors.danger} />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.uploadBtn} onPress={pickBrochure}>
                <LucideIcon name="Paperclip" size={24} color={colors.primary} />
                <Text style={styles.uploadBtnText}>Upload Brochure</Text>
              </TouchableOpacity>
            )}
          </View>

          </>
          )}

          <TouchableOpacity
            style={[globalStyles.btnPrimary, { marginTop: 25, opacity: offers ? 1 : 0.5 }]}
            onPress={handleUpdate}
            disabled={loading || isUploading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={globalStyles.btnPrimaryText}>{isEditing ? 'Save Changes' : 'Post Business Now'}</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 14,
    color: colors.textMuted,
    marginTop: 15,
    marginBottom: 5,
    fontWeight: 'bold',
  },
  photosContainer: {
    marginVertical: 5,
    backgroundColor: '#fafafa',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    padding: 10,
    marginBottom: 15,
  },
  imagesScroll: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  imageWrapper: {
    position: 'relative',
    marginRight: 10,
    marginTop: 5,
  },
  uploadedImage: {
    width: 70,
    height: 70,
    borderRadius: 8,
  },
  deleteImgBtn: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: colors.danger,
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 1.41,
    elevation: 2,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderStyle: 'dashed',
    borderRadius: 12,
    marginTop: 5,
    gap: 8,
    backgroundColor: '#fff',
  },
  uploadBtnText: {
    color: colors.primary,
    fontWeight: 'bold',
    fontSize: 14,
  },
  brochurePreviewContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    padding: 10,
    marginVertical: 5,
  },
  brochureNameText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: colors.textMain,
  },
  deleteBrochureBtn: {
    padding: 5,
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
});
