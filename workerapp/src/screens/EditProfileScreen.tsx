import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
  RefreshControl,
  ToastAndroid,
  Alert,
  Modal,
  KeyboardAvoidingView
} from 'react-native';
// expo-image instead of RN's plain Image — real disk/memory caching,
// consistent with the rest of the app's image usage.
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { downscaleImage } from '../lib/imageUtils';
import { COLORS } from '../theme/colors';
import { Card, Input, Button, SheetTop } from '../components/UI';
import { 
  UserIcon, 
  CameraIcon, 
  WrenchIcon, 
  ZapIcon, 
  SnowflakeIcon, 
  HammerIcon, 
  BrushIcon,
  CheckIcon} from '../components/CustomIcons';
import { ChevronLeftIcon } from '../components/CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { updateWorkerProfile, uploadImage, getCategories, getSubcategories, resolveImageUrl, sendWorkerPhoneChangeOtp, confirmWorkerPhoneChange } from '../lib/api';
import { OtpBoxInput } from '../components/OtpBoxInput';
import { useTranslation } from '../constants/translations';
import { useDynamicTexts } from '../lib/useDynamicTranslation';
import { useResponsive } from '../lib/useResponsive';

// Was rerouting several ids that are actually real, backend-seeded
// subcategories (apt-babysitter/apt-adult-care/apt-car-wash/
// apt-housekeeping/apt-maid/maid/pest_control_house/pest_control_skilled/
// pest_control_daily/lift_maintenance) onto wrong or entirely nonexistent
// ids ('utensils', 'construction_labor', 'security_guard', 'adult_care',
// 'sweeping_mopping', 'car_cleaning' — none of these exist). Prisma's
// subcategories `set` throws if any id doesn't exist, and since this same
// call also saves name/email/dob/gender/languages/address in one request,
// a worker picking one of the mis-mapped categories lost their entire
// profile save, not just the subcategory — same bug already found and
// fixed in App.tsx's registration path; this is that same fix carried over
// to the edit-profile path, which still had the broken mapping. Only the
// ids below genuinely still need remapping.
const SUBCAT_MAPPING: Record<string, string> = {
  'apt-pest-control': 'pest_control_house',
  'apt-electrician': 'electrician',
  'apt-plumbing': 'plumber',
  'apt-ac': 'ac-cooling',
  'apt-laundry': 'laundry',
  'apt-lift': 'lift_maintenance'
};

const mapDatabaseIdsToUiIds = (ids: string[]): string[] => {
  const result = new Set<string>(ids);
  if (ids.includes('babysitter')) result.add('apt-babysitter');
  if (ids.includes('adult_care')) result.add('apt-adult-care');
  if (ids.includes('car_cleaning')) result.add('apt-car-wash');
  if (ids.includes('pest_control_house')) result.add('apt-pest-control');
  if (ids.includes('sweeping_mopping')) result.add('apt-housekeeping');
  if (ids.includes('electrician')) result.add('apt-electrician');
  if (ids.includes('plumber')) result.add('apt-plumbing');
  if (ids.includes('ac-cooling')) result.add('apt-ac');
  if (ids.includes('laundry')) result.add('apt-laundry');
  if (ids.includes('security_guard')) result.add('apt-security');
  if (ids.includes('lift_maintenance')) result.add('apt-lift');
  if (ids.includes('utensils')) {
    result.add('maid');
    result.add('apt-maid');
  }
  return Array.from(result);
};

const mapUiIdsToDatabaseIds = (ids: string[]): string[] => {
  const result = new Set<string>();
  ids.forEach(id => {
    let mapped = id;
    while (SUBCAT_MAPPING[mapped]) {
      mapped = SUBCAT_MAPPING[mapped];
    }
    result.add(mapped);
  });
  return Array.from(result);
};

interface EditProfileScreenProps {
  onBack: () => void;
}

export const EditProfileScreen: React.FC<EditProfileScreenProps> = ({ onBack }) => {
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const { worker, setWorker, refreshWorker } = useWorkerStore(
    useShallow((state) => ({
      worker: state.worker,
      setWorker: state.setWorker,
      refreshWorker: state.refreshWorker,
    }))
  );
  const { t } = useTranslation();

  // States for basic info
  const [name, setName] = useState('');
  const stylePhone = useState(''); // not used but kept in case
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [tempAvatar, setTempAvatar] = useState<string | null>(null);
  // Onboarding collects these but, until now, nothing after onboarding let a
  // worker view or correct a mistyped DOB/gender/language/preferred area.
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');
  const [languages, setLanguages] = useState<string[]>([]);
  const [prefArea, setPrefArea] = useState('');

  // A new mobile number is changed only with the code sent to it by SMS (it
  // is the number the partner signs in with); the rest of the profile is
  // saved once it is verified.
  const digitsOf = (value: string | null | undefined) => String(value || '').replace(/\D/g, '').slice(-10);
  const [phoneOtpVisible, setPhoneOtpVisible] = useState(false);
  const [phoneOtp, setPhoneOtp] = useState('');
  const [phoneOtpError, setPhoneOtpError] = useState('');
  const [isVerifyingPhone, setIsVerifyingPhone] = useState(false);
  const [phoneOtpResendIn, setPhoneOtpResendIn] = useState(0);

  // States for experience & bio
  const [experienceYears, setExperienceYears] = useState('');
  const [about, setAbout] = useState('');
  const [skillsText, setSkillsText] = useState('');
  
  // States for database categories & subcategories
  const [categories, setCategories] = useState<any[]>([]);
  const [subcategories, setSubcategories] = useState<any[]>([]);
  const [selectedSubIds, setSelectedSubIds] = useState<string[]>([]);
  const [selectedCatTab, setSelectedCatTab] = useState<string>('');
  
  const [loading, setLoading] = useState(false);
  const [fetchingServices, setFetchingServices] = useState(true);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshWorker();
    setRefreshing(false);
  }, [refreshWorker]);

  // Category titles and subcategory names/descriptions come straight from
  // the admin-managed catalog — translate them on demand (see
  // useDynamicTranslation.ts) since they have no static translation key.
  const translatedCatTitles = useDynamicTexts(categories.map((c) => c.title));
  const translatedSubNames = useDynamicTexts(subcategories.map((s) => s.name));
  const translatedSubDescs = useDynamicTexts(subcategories.map((s) => s.description));
  const catTitleMap: Record<string, string> = {};
  categories.forEach((c, i) => { catTitleMap[c.id || c._id] = translatedCatTitles[i]; });
  const subNameMap: Record<string, string> = {};
  const subDescMap: Record<string, string> = {};
  subcategories.forEach((s, i) => {
    const id = s.id || s._id;
    subNameMap[id] = translatedSubNames[i];
    subDescMap[id] = translatedSubDescs[i];
  });

  // Load Categories and Subcategories from Backend
  useEffect(() => {
    const fetchServicesCatalog = async () => {
      try {
        const cats = await getCategories();
        const subs = await getSubcategories();
        // Matches OnboardingScreen.tsx Step 2's exact exclusion — B2B, Rentals,
        // and Apartment & Community are temporarily hidden from registration,
        // so this editable services section shouldn't let a worker add them
        // here either.
        const filteredCats = (cats || []).filter((cat: any) => cat.id !== 'b2b' && !cat.id.startsWith('b2b-') && cat.id !== 'rentals' && cat.id !== 'apartment-community');
        setCategories(filteredCats);
        
        const subList = subs || [];
        if (!subList.some((s: any) => s.id === 'pest_control_house' || s._id === 'pest_control_house')) {
          subList.push({
            id: 'pest_control_house',
            _id: 'pest_control_house',
            categoryId: 'house-workers',
            name: 'Pest Control',
            description: 'Professional termite, bedbug, and general pest control services.',
            price: 999
          });
        }
        if (!subList.some((s: any) => s.id === 'pest_control_skilled' || s._id === 'pest_control_skilled')) {
          subList.push({
            id: 'pest_control_skilled',
            _id: 'pest_control_skilled',
            categoryId: 'skilled-professionals',
            name: 'Pest Control',
            description: 'Advanced commercial and residential chemical pest treatment.',
            price: 1499
          });
        }
        if (!subList.some((s: any) => s.id === 'pest_control_daily' || s._id === 'pest_control_daily')) {
          subList.push({
            id: 'pest_control_daily',
            _id: 'pest_control_daily',
            categoryId: 'daily-workers',
            name: 'Pest Control',
            description: 'Professional general pest control and pest spraying helper.',
            price: 799
          });
        }
        if (!subList.some((s: any) => s.id === 'lift_maintenance' || s._id === 'lift_maintenance')) {
          subList.push({
            id: 'lift_maintenance',
            _id: 'lift_maintenance',
            categoryId: 'skilled-professionals',
            name: 'Lift Maintenance',
            description: 'Elevator diagnostics, routine servicing, and safety checks.',
            price: 2499
          });
        }
        
        let processedSubs = subList.map((item: any) => {
          let copy = { ...item, id: item.id || item._id };
          if (copy.id === 'apt-car-wash') {
            copy.name = 'Car Cleaning';
          } else if (copy.id === 'apt-housekeeping') {
            copy.name = 'Sweeping & Mopping';
          }
          return copy;
        }).filter((s: any) => s.id !== 'apt-care');

        if (!processedSubs.some((s: any) => s.id === 'apt-babysitter')) {
          processedSubs.push({
            id: 'apt-babysitter',
            _id: 'apt-babysitter',
            categoryId: 'apartment-community',
            name: 'Babysitter',
            description: 'Professional babysitting and childcare assistance in community.',
            price: 999
          });
        }
        if (!processedSubs.some((s: any) => s.id === 'apt-adult-care')) {
          processedSubs.push({
            id: 'apt-adult-care',
            _id: 'apt-adult-care',
            categoryId: 'apartment-community',
            name: 'Adult Care',
            description: 'Dedicated senior citizen care and adult companion support.',
            price: 1199
          });
        }
        if (!processedSubs.some((s: any) => s.id === 'maid')) {
          processedSubs.push({
            id: 'maid',
            _id: 'maid',
            categoryId: 'house-workers',
            name: 'Maid Service',
            description: 'Regular daily cleaning, sweeping, mopping, and utensils cleaning.',
            price: 499
          });
        }

        // The backend can independently return more than one live row for the
        // same subcategory name within a category (e.g. a migration that added
        // a new id for a subcategory that already existed under a different
        // id, or one of the fallback pushes above duplicating a real row) —
        // collapse those before they show up as duplicate list entries.
        const seenSubKeys = new Set<string>();
        processedSubs = processedSubs.filter((s: any) => {
          const key = `${s.categoryId}_${s.name}`;
          if (seenSubKeys.has(key)) return false;
          seenSubKeys.add(key);
          return true;
        });

        setSubcategories(processedSubs);

        if (filteredCats.length > 0) {
          setSelectedCatTab(filteredCats[0].id || filteredCats[0]._id);
        }
      } catch (err) {
        console.error("Error fetching services catalog:", err);
      } finally {
        setFetchingServices(false);
      }
    };
    fetchServicesCatalog();
  }, []);

  // Sync state with active worker info
  useEffect(() => {
    if (worker) {
      setName(worker.name || '');
      setEmail(worker.email || '');
      setPhone(worker.phone || '');
      setAddress(worker.address || '');
      setTempAvatar(worker.avatar || null);
      setDob(worker.dob || '');
      setGender(worker.gender || '');
      setLanguages(Array.isArray(worker.languages) ? worker.languages : []);
      setPrefArea(worker.prefArea || '');

      setExperienceYears(worker.experienceYears !== undefined ? String(worker.experienceYears) : '3');
      setAbout(worker.about || 'Professional helper.');
      setSkillsText(worker.skills ? worker.skills.join(', ') : '');

      if (worker.subcategories) {
        const backendIds = worker.subcategories.map((s: any) => s.id || s._id);
        setSelectedSubIds(mapDatabaseIdsToUiIds(backendIds));
      }
    }
  }, [worker]);

  const handlePickAvatar = async () => {
    if (Platform.OS === 'web') {
      if (typeof document !== 'undefined') {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = (e: any) => {
          const file = e.target.files?.[0];
          if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
              if (event.target?.result) {
                setTempAvatar(event.target.result as string);
              }
            };
            reader.readAsDataURL(file);
          }
        };
        input.click();
      }
    } else {
      const pickFromGallery = async () => {
        try {
          // No permission needed: this opens the system photo picker (Android
          // Photo Picker / iOS PHPicker). READ_MEDIA_* are blocked in app.json.
          // quality: 1 — anything less makes expo-image-picker itself
          // decode the full-resolution photo unsampled just to compress it
          // (see imageUtils.ts), which crashed the app on lower-RAM devices
          // right after picking/taking a profile photo. downscaleImage()
          // below does the resize instead, exactly once, at a safe size.
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            quality: 1,
          });
          if (!result.canceled && result.assets && result.assets.length > 0) {
            setTempAvatar(await downscaleImage(result.assets[0].uri));
          }
        } catch (error) {
          console.log("Error picking image:", error);
        }
      };

      const captureFromCamera = async () => {
        try {
          const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
          if (!permissionResult.granted) {
            alert('Camera access is required to take a photo.');
            return;
          }
          const result = await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            cameraType: ImagePicker.CameraType.front,
            allowsEditing: true,
            quality: 1,
          });
          if (!result.canceled && result.assets && result.assets.length > 0) {
            setTempAvatar(await downscaleImage(result.assets[0].uri));
          }
        } catch (error) {
          console.log("Error capturing photo:", error);
        }
      };

      Alert.alert(
        'Upload Photo',
        'Take a new photo or choose one from your gallery',
        [
          { text: 'Take Photo', onPress: captureFromCamera },
          { text: 'Choose from Gallery', onPress: pickFromGallery },
          { text: 'Cancel', style: 'cancel' },
        ],
        { cancelable: true }
      );
    }
  };

  const handleSave = async () => {
    if (!worker?._id) return;
    if (!name.trim()) {
      alert(t('editprofile_name_empty'));
      return;
    }
    if (!phone.trim()) {
      alert(t('editprofile_phone_empty'));
      return;
    }
    if (digitsOf(phone) !== digitsOf(worker.phone)) {
      setLoading(true);
      await sendPhoneCode();
      setLoading(false);
      return;
    }
    await saveProfile();
  };

  // "Resend code" countdown while the dialog is open.
  useEffect(() => {
    if (!phoneOtpVisible || phoneOtpResendIn <= 0) return;
    const timer = setTimeout(() => setPhoneOtpResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [phoneOtpVisible, phoneOtpResendIn]);

  const sendPhoneCode = async () => {
    if (!worker?._id) return;
    try {
      await sendWorkerPhoneChangeOtp(worker._id, phone.trim());
      setPhoneOtp('');
      setPhoneOtpError('');
      setPhoneOtpResendIn(30);
      setPhoneOtpVisible(true);
    } catch (err: any) {
      const message = err?.response?.data?.message || 'Could not send the code. Please check your connection and try again.';
      if (phoneOtpVisible) {
        setPhoneOtpError(message);
      } else {
        Alert.alert('Could Not Send Code', message);
      }
    }
  };

  const verifyPhoneCode = async () => {
    if (!worker?._id) return;
    if (phoneOtp.length !== 6) {
      setPhoneOtpError('Enter the 6-digit code.');
      return;
    }
    setIsVerifyingPhone(true);
    setPhoneOtpError('');
    try {
      const updated = await confirmWorkerPhoneChange(worker._id, phone.trim(), phoneOtp);
      setWorker({ ...worker, phone: updated?.phone || phone.trim() });
      setPhoneOtpVisible(false);
      await saveProfile();
    } catch (err: any) {
      setPhoneOtpError(err?.response?.data?.message || 'Could not check the code. Please try again.');
    } finally {
      setIsVerifyingPhone(false);
    }
  };

  const saveProfile = async () => {
    if (!worker?._id) return;
    setLoading(true);
    try {
      let avatarUrl = worker.avatar || '👨‍🔧';
      if (tempAvatar && tempAvatar !== worker.avatar) {
        avatarUrl = await uploadImage(tempAvatar);
      }

      const skillsArray = skillsText
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);

      const updatedWorker = await updateWorkerProfile(worker._id, {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        address: address.trim(),
        avatar: avatarUrl,
        subcategories: mapUiIdsToDatabaseIds(selectedSubIds),
        experienceYears: parseInt(experienceYears) || 3,
        about: about.trim(),
        skills: skillsArray,
        dob: dob.trim(),
        gender,
        languages,
        prefArea: prefArea.trim()
      });

      // Maintain internal ID mapping for Zustand state updates
      const finalWorker = {
        ...updatedWorker,
        _id: updatedWorker.id || updatedWorker._id
      };

      setWorker(finalWorker);
      if (Platform.OS === 'android') {
        ToastAndroid.show(`${t('editprofile_update_success')} ✅`, ToastAndroid.SHORT);
      } else {
        alert(`${t('editprofile_update_success')} ✅`);
      }
      onBack();
    } catch (err: any) {
      const errorMsg = err?.response?.data?.message || err?.message || t('editprofile_update_failed');
      if (Platform.OS === 'android') {
        ToastAndroid.show(`${t('editprofile_error_prefix')} ${errorMsg} ❌`, ToastAndroid.LONG);
      } else {
        alert(`${t('editprofile_error_prefix')} ${errorMsg} ❌`);
      }
    } finally {
      setLoading(false);
    }
  };

  const getSubcatIcon = (iconName: string, isSelected: boolean) => {
    const color = isSelected ? COLORS.primaryDark : COLORS.textSecondary;
    switch (iconName?.toLowerCase()) {
      case 'wrench': case 'droplet': return <WrenchIcon color={color} size={20} />;
      case 'zap': return <ZapIcon color={color} size={20} />;
      case 'snowflake': case 'wind': return <SnowflakeIcon color={color} size={20} />;
      case 'hammer': return <HammerIcon color={color} size={20} />;
      case 'brush': case 'sparkles': return <BrushIcon color={color} size={20} />;
      default: return <UserIcon color={color} size={20} />;
    }
  };

  const toggleLanguage = (lang: string) => {
    if (languages.includes(lang)) {
      setLanguages(languages.filter(l => l !== lang));
    } else {
      setLanguages([...languages, lang]);
    }
  };

  const toggleSubcategory = (subId: string) => {
    if (selectedSubIds.includes(subId)) {
      setSelectedSubIds(selectedSubIds.filter(id => id !== subId));
    } else {
      setSelectedSubIds([...selectedSubIds, subId]);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, centerOnTablet]}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <ChevronLeftIcon color="#FFFFFF" size={24} strokeWidth={2.5} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('editprofile_title')}</Text>
        <View style={{ width: 40 }} />
      </View>
      <SheetTop />

      <ScrollView
        style={[styles.scroll, centerOnTablet]}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
      >
        
        {/* Avatar Upload */}
        <View style={styles.avatarContainer}>
          <TouchableOpacity style={styles.avatarCircle} onPress={handlePickAvatar}>
            {tempAvatar && tempAvatar.length > 5 ? (
              <Image source={{ uri: resolveImageUrl(tempAvatar) }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarEmoji}>{tempAvatar || '👨‍🔧'}</Text>
              </View>
            )}
            <View style={styles.cameraIconCircle}>
              <CameraIcon color="#fff" size={14} />
            </View>
          </TouchableOpacity>
          <Text style={styles.avatarHelpText}>{t('editprofile_tap_change_photo')}</Text>
        </View>

        <Text style={styles.sectionHeading}>{t('editprofile_basic_info')}</Text>
        <Card style={styles.formCard}>
          <Input
            label={t('editprofile_full_name')}
            placeholder={t('editprofile_full_name_placeholder')}
            value={name}
            onChangeText={setName}
          />
          <Input
            label={t('editprofile_email')}
            placeholder={t('editprofile_email_placeholder')}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
          />
          <Input
            label={t('editprofile_phone')}
            placeholder={t('editprofile_phone_placeholder')}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />
          <Input
            label={t('editprofile_address')}
            placeholder={t('editprofile_address_placeholder')}
            value={address}
            onChangeText={setAddress}
            multiline
            numberOfLines={2}
          />
          <Input
            label="Date of Birth"
            placeholder="DD/MM/YYYY"
            value={dob}
            onChangeText={setDob}
          />
          <Text style={styles.fieldLabel}>Gender</Text>
          <View style={styles.genderRow}>
            {['Male', 'Female'].map(g => (
              <TouchableOpacity
                key={g}
                style={[styles.genderBtn, gender === g ? styles.genderBtnActive : null]}
                onPress={() => setGender(g)}
              >
                <Text style={[styles.genderBtnText, gender === g ? styles.genderBtnTextActive : null]}>{g}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Languages Known</Text>
          <View style={styles.languageRow}>
            {['Bengali', 'English', 'Hindi', 'Kannada', 'Malayalam', 'Marathi', 'Tamil', 'Telugu'].map(lang => {
              const isSelected = languages.includes(lang);
              return (
                <TouchableOpacity
                  key={lang}
                  style={[styles.langPill, isSelected ? styles.langPillActive : null]}
                  onPress={() => toggleLanguage(lang)}
                >
                  <Text style={[styles.langPillText, isSelected ? styles.langPillTextActive : null]}>{lang}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Input
            label="Preferred Work Location Area"
            placeholder="e.g. Sector 4, Whitefield"
            value={prefArea}
            onChangeText={setPrefArea}
            wrapperStyle={{ marginTop: 14 }}
          />
        </Card>

        <Text style={styles.sectionHeading}>{t('editprofile_bio_section')}</Text>
        <Card style={styles.formCard}>
          <Input
            label={t('editprofile_experience_years')}
            placeholder={t('editprofile_experience_placeholder')}
            value={experienceYears}
            onChangeText={setExperienceYears}
            keyboardType="number-pad"
          />
          <Input
            label={t('editprofile_about')}
            placeholder={t('editprofile_about_placeholder')}
            value={about}
            onChangeText={setAbout}
            multiline
            numberOfLines={3}
          />
          <Input
            label={t('editprofile_skills')}
            placeholder={t('editprofile_skills_placeholder')}
            value={skillsText}
            onChangeText={setSkillsText}
          />
        </Card>

        <Text style={styles.sectionHeading}>{t('editprofile_services_section')}</Text>

        {fetchingServices ? (
          <ActivityIndicator color={COLORS.primary} size="small" style={{ marginVertical: 20 }} />
        ) : categories.length === 0 ? (
          <Text style={styles.noServicesText}>{t('editprofile_no_categories')}</Text>
        ) : (
          <View>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false} 
              style={styles.tabsContainer}
              contentContainerStyle={styles.tabsContentContainer}
            >
              {categories.map((cat) => {
                const catId = cat.id || cat._id;
                const isSelected = selectedCatTab === catId;
                return (
                  <TouchableOpacity
                    key={catId}
                    style={[styles.tabButton, isSelected ? styles.tabButtonActive : null]}
                    onPress={() => setSelectedCatTab(catId)}
                  >
                    <Text style={[styles.tabButtonText, isSelected ? styles.tabButtonTextActive : null]}>
                      {catTitleMap[catId] || cat.title}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Display subcategories of selected category */}
            {(() => {
              const activeCat = categories.find(cat => (cat.id || cat._id) === selectedCatTab);
              if (!activeCat) return null;
              
              const categorySubcats = subcategories.filter(sub => sub.categoryId === activeCat.id || sub.categoryId === activeCat._id);
              if (categorySubcats.length === 0) {
                return <Text style={styles.noServicesText}>{t('editprofile_no_subcategories')}</Text>;
              }

              return (
                <View style={{ marginTop: 8 }}>
                  <Card style={styles.formCard}>
                    {categorySubcats.map((sub) => {
                      const subId = sub.id || sub._id;
                      const isSelected = selectedSubIds.includes(subId);
                      return (
                        <TouchableOpacity
                          key={subId}
                          style={[styles.checkboxRow, isSelected ? styles.checkboxRowActive : null]}
                          onPress={() => toggleSubcategory(subId)}
                        >
                          <View style={styles.checkboxLeft}>
                            <View style={styles.iconContainer}>
                              {getSubcatIcon(sub.icon || activeCat.icon, isSelected)}
                            </View>
                            <View style={{ flex: 1, paddingRight: 8 }}>
                              <Text style={[styles.categoryLabel, isSelected ? styles.categoryLabelActive : null]}>
                                {subNameMap[subId] || sub.name}
                              </Text>
                              <Text style={styles.subcategoryDesc} numberOfLines={1}>
                                {subDescMap[subId] || sub.description}
                              </Text>
                            </View>
                          </View>
                          <View style={[styles.checkbox, isSelected ? styles.checkboxActive : null]}>
                            {isSelected && <CheckIcon color="#fff" size={12} strokeWidth={3} />}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </Card>
                </View>
              );
            })()}
          </View>
        )}

        <Button
          title={loading ? t('editprofile_saving') : t('editprofile_save')}
          onPress={handleSave}
          variant="primary"
          size="lg"
          loading={loading}
          style={{ marginTop: 20, marginBottom: 40 }}
        />

      </ScrollView>

      {/* The SMS code for a new mobile number (same dialog as sign-up). */}
      <Modal
        visible={phoneOtpVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPhoneOtpVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.phoneOtpOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Card style={styles.phoneOtpCard}>
            <Text style={styles.phoneOtpTitle}>Verify your new mobile number</Text>
            <Text style={styles.phoneOtpSub}>Enter the 6-digit code sent by SMS to +91 {digitsOf(phone)}</Text>
            <OtpBoxInput
              length={6}
              value={phoneOtp}
              onChangeText={(value) => {
                setPhoneOtp(value);
                setPhoneOtpError('');
              }}
              editable={!isVerifyingPhone}
              autoFocus
            />
            {phoneOtpError ? <Text style={styles.phoneOtpError}>{phoneOtpError}</Text> : null}
            <Button
              title="Verify & Save"
              onPress={verifyPhoneCode}
              variant="primary"
              size="lg"
              loading={isVerifyingPhone}
              disabled={isVerifyingPhone}
              style={{ width: '100%', marginTop: 16 }}
            />
            <View style={styles.phoneOtpLinks}>
              <TouchableOpacity onPress={() => setPhoneOtpVisible(false)} disabled={isVerifyingPhone}>
                <Text style={styles.phoneOtpLink}>Change number</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={sendPhoneCode} disabled={phoneOtpResendIn > 0 || isVerifyingPhone}>
                <Text style={[styles.phoneOtpLink, phoneOtpResendIn > 0 ? styles.phoneOtpLinkDisabled : null]}>
                  {phoneOtpResendIn > 0 ? `Resend code in ${phoneOtpResendIn}s` : 'Resend code'}
                </Text>
              </TouchableOpacity>
            </View>
          </Card>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  phoneOtpOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  phoneOtpCard: {
    padding: 20,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
  },
  phoneOtpTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  phoneOtpSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 18,
  },
  phoneOtpError: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.danger,
    marginTop: 10,
    textAlign: 'center',
  },
  phoneOtpLinks: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  phoneOtpLink: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  phoneOtpLinkDisabled: {
    color: COLORS.textMuted,
  },
  container: {
    flex: 1,
    backgroundColor: '#F6F9FE',
  },
  header: {
    backgroundColor: '#0B2A6F',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF', flex: 1, marginLeft: 4,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  avatarContainer: {
    alignItems: 'center',
    marginVertical: 20,
  },
  avatarCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    borderWidth: 3,
    borderColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
  avatarImage: {
    width: 94,
    height: 94,
    borderRadius: 47,
  },
  avatarPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarEmoji: {
    fontSize: 44,
  },
  cameraIconCircle: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    backgroundColor: COLORS.primary,
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.surface,
  },
  avatarHelpText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 8,
    fontWeight: '600',
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 8,
    marginLeft: 4,
    marginTop: 10,
  },
  categoryTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primaryDark,
    marginBottom: 6,
    marginLeft: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  formCard: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 20,
  },
  checkboxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
    backgroundColor: '#FAFAFA',
  },
  checkboxRowActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  checkboxLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  categoryLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  categoryLabelActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  subcategoryDesc: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
  },
  checkboxActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },
  noServicesText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginVertical: 10,
  },
  tabsContainer: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  tabsContentContainer: {
    paddingHorizontal: 4,
    gap: 8,
  },
  tabButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabButtonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  tabButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  tabButtonTextActive: {
    color: '#FFFFFF',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  genderRow: {
    flexDirection: 'row',
  },
  genderBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: 'center',
    marginRight: 8,
    backgroundColor: '#FAFAFA',
  },
  genderBtnActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  genderBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  genderBtnTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  languageRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  langPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FAFAFA',
    marginRight: 6,
    marginBottom: 6,
  },
  langPillActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  langPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  langPillTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
});

export default EditProfileScreen;
