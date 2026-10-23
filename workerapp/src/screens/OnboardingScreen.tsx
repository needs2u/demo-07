import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Alert,
  Modal,
  KeyboardAvoidingView
} from 'react-native';
// expo-image instead of RN's plain Image — real disk/memory caching and
// lazy/progressive loading, which matters here since the document review
// steps render a thumbnail per uploaded document in a list.
import { Image } from 'expo-image';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as Location from 'expo-location';
import { downscaleImage } from '../lib/imageUtils';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../lib/useResponsive';

// Web Image Picker Helper
const pickImageWeb = (callback: (uri: string) => void) => {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e: any) => {
      const file = e.target.files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          if (event.target?.result) {
            callback(event.target.result as string);
          }
        };
        reader.readAsDataURL(file);
      }
    };
    input.click();
  }
};

// All three mobile helpers below pass quality: 1 to the picker itself —
// anything less makes expo-image-picker decode the full-resolution photo
// unsampled just to compress it (see imageUtils.ts), which crashed the app
// on lower-RAM devices right after a capture. downscaleImage() does the
// resize instead, exactly once, at a safe target size.
// Mobile Device Image Picker Helper
const pickImageMobile = async (callback: (uri: string) => void) => {
  try {
    // No permission needed: this opens the system photo picker (Android
    // Photo Picker / iOS PHPicker). READ_MEDIA_* are blocked in app.json.
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 1,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      callback(await downscaleImage(result.assets[0].uri));
    }
  } catch (error) {
    console.log("Error picking image:", error);
    alert("Error picking image from device");
  }
};

// Mobile Device Camera Capture Helper — front camera + square crop, for the
// profile/passport photo step specifically.
const capturePhotoMobile = async (callback: (uri: string) => void) => {
  try {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();

    if (!permissionResult.granted) {
      alert("Permission to access camera is required to take a selfie!");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      cameraType: ImagePicker.CameraType.front,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      callback(await downscaleImage(result.assets[0].uri));
    }
  } catch (error) {
    console.log("Error capturing photo:", error);
    alert("Error capturing photo from camera");
  }
};

// Rear camera + a document-shaped aspect ratio — for scanning ID/vehicle
// documents (Aadhaar, PAN, license, RC, vehicle photo), as opposed to the
// front-camera selfie helper above. The document upload step used to only
// offer picking an existing gallery photo for these, with no way to
// actually scan the document live with the camera.
const captureDocumentPhotoMobile = async (callback: (uri: string) => void) => {
  try {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();

    if (!permissionResult.granted) {
      alert("Camera access is required to scan this document.");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      cameraType: ImagePicker.CameraType.back,
      allowsEditing: true,
      aspect: [16, 10],
      quality: 1,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      callback(await downscaleImage(result.assets[0].uri));
    }
  } catch (error) {
    console.log("Error scanning document:", error);
    alert("Could not open the camera to scan this document.");
  }
};

// Documents (Aadhaar/PAN/license/RC) previously could only be uploaded as
// photos, even for workers who already had a scanned PDF of the document —
// they had to photograph a printout or their screen instead of just
// attaching the file they had.
const pickPdfMobile = async (callback: (uri: string) => void) => {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: 'application/pdf',
      copyToCacheDirectory: true,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      callback(result.assets[0].uri);
    }
  } catch (error) {
    console.log("Error picking PDF:", error);
    alert("Error selecting PDF file");
  }
};

const pickPdfWeb = (callback: (uri: string) => void) => {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/pdf';
    input.onchange = (e: any) => {
      const file = e.target.files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          if (event.target?.result) {
            callback(event.target.result as string);
          }
        };
        reader.readAsDataURL(file);
      }
    };
    input.click();
  }
};

import { Card, Button, Input, ProgressBar } from '../components/UI';
import { CategorySvgIcon, getCategoryIconType } from '../components/CategorySvgIcon';
import { getCategories, getSubcategories, resolveImageUrl, checkWorkerExists, sendPartnerPhoneOtp, verifyPartnerPhoneOtp } from '../lib/api';
import { OtpBoxInput } from '../components/OtpBoxInput';
interface ServiceCategory {
  id: string;
  name: string;
  icon: string;
  subcategories: string[];
  services: { id: string; name: string; duration: string; price: number; subcategory: string }[];
}

const WORKER_CATEGORIES: ServiceCategory[] = [
  { 
    id: '1', name: 'Plumber', icon: 'wrench', subcategories: ['Pipe Repair', 'Installation'], 
    services: [
      { id: 'p1', name: 'Fix Leaking Pipe', duration: '1 hr', price: 300, subcategory: 'Pipe Repair' },
      { id: 'p2', name: 'Tap Installation', duration: '30 mins', price: 150, subcategory: 'Installation' }
    ]
  },
  { 
    id: '2', name: 'Electrician', icon: 'zap', subcategories: ['Wiring', 'Appliance Repair'], 
    services: [
      { id: 'e1', name: 'House Wiring', duration: '2 hrs', price: 800, subcategory: 'Wiring' }
    ]
  },
  { 
    id: '3', name: 'AC Repair', icon: 'snowflake', subcategories: ['Servicing'], 
    services: [
      { id: 'ac1', name: 'General AC Service', duration: '1.5 hrs', price: 499, subcategory: 'Servicing' }
    ]
  },
  { id: '4', name: 'Carpenter', icon: 'hammer', subcategories: [], services: [] },
  { id: '5', name: 'Cleaning', icon: 'brush', subcategories: [], services: [] }
];

// "Apartment & Community" duplicates several House Workers / Skilled Professionals
// services under apartment-specific names (e.g. "Maid Service" -> "Maid Services").
// When a worker selects one of these source services, auto-select its apartment
// equivalent too, so they don't have to separately re-pick a service they already offer.
const APARTMENT_CATEGORY_ID = 'apartment-community';
const APARTMENT_SERVICE_SYNC_MAP: { sourceCategoryId: string; sourceName: string; targetName: string }[] = [
  { sourceCategoryId: 'house-workers', sourceName: 'General Service', targetName: 'Maid Services' },
  { sourceCategoryId: 'house-workers', sourceName: 'Maid Service', targetName: 'Maid Services' },
  { sourceCategoryId: 'house-workers', sourceName: 'Sweeping & Mopping', targetName: 'Housekeeping Staff' },
  { sourceCategoryId: 'house-workers', sourceName: 'Dusting & Wiping', targetName: 'Housekeeping Staff' },
  { sourceCategoryId: 'house-workers', sourceName: 'Laundry', targetName: 'Laundry Pickup & Delivery' },
  { sourceCategoryId: 'house-workers', sourceName: 'Car Surface Cleaning', targetName: 'Car Wash Services' },
  // Apartment & Community used to offer one combined "Babysitter & Elder Care"
  // service (id apt-care), but the block below now filters that out in favor
  // of two separate apt-babysitter/apt-adult-care entries — keep these target
  // names in sync with the `name:` fields on those two pushes. The house-workers
  // childcare subcategory itself is admin-editable and has been renamed from
  // "Babysitter" to "Baby Care" server-side — list both so the sync still fires
  // whichever name the backend is currently returning.
  { sourceCategoryId: 'house-workers', sourceName: 'Babysitter', targetName: 'Babysitter' },
  { sourceCategoryId: 'house-workers', sourceName: 'Baby Care', targetName: 'Babysitter' },
  { sourceCategoryId: 'house-workers', sourceName: 'Adult Care', targetName: 'Adult Care' },
  { sourceCategoryId: 'skilled-professionals', sourceName: 'Plumbing Services', targetName: 'Plumbing Services' },
  { sourceCategoryId: 'skilled-professionals', sourceName: 'Electrician Services', targetName: 'Electrician Services' },
  { sourceCategoryId: 'skilled-professionals', sourceName: 'AC & Cooling Services', targetName: 'AC Repair' },
];

const getSyncedApartmentNames = (categoryId: string, subName: string): string[] =>
  APARTMENT_SERVICE_SYNC_MAP
    .filter(p => p.sourceCategoryId === categoryId && p.sourceName === subName)
    .map(p => p.targetName);

const isApartmentNameStillSourced = (targetName: string, remainingSubs: string[]): boolean =>
  APARTMENT_SERVICE_SYNC_MAP.some(p => p.targetName === targetName && remainingSubs.includes(p.sourceName));
import {
  CheckCircleIcon,
  UploadCloudIcon,
  MapPinIcon,
  CameraIcon,
  AwardIcon,
  ShieldIcon,
  CheckIcon,
  FileTextIcon,
  CalendarIcon,
  AlertTriangleIcon,
  ArrowLeftIcon,
  ChevronDownIcon
} from '../components/CustomIcons';

interface OnboardingScreenProps {
  onComplete: (data?: any) => void;
  onBackToWelcome: () => void;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onComplete, onBackToWelcome }) => {
  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = 6; // Steps 1 to 6, Step 7 is the final Success screen!
  const { isTablet, gridColumns } = useResponsive();
  const catColumns = isTablet ? gridColumns : 2;
  const catCardWidthPercent = 100 / catColumns - 2;

  const [categoriesList, setCategoriesList] = useState<ServiceCategory[]>(WORKER_CATEGORIES);

  useEffect(() => {
    const loadDynamicCatalog = async () => {
      try {
        const [cats, subs] = await Promise.all([getCategories(), getSubcategories()]);
        if (cats && cats.length > 0 && subs && subs.length > 0) {
          const subList = subs || [];
          if (!subList.some((s: any) => s.id === 'pest_control_house' || s._id === 'pest_control_house')) {
            subList.push({
              id: 'pest_control_house',
              _id: 'pest_control_house',
              categoryId: 'house-workers',
              name: 'Pest Control',
              estimatedTime: '2 - 3 Hours',
              price: 999
            });
          }
          if (!subList.some((s: any) => s.id === 'pest_control_skilled' || s._id === 'pest_control_skilled')) {
            subList.push({
              id: 'pest_control_skilled',
              _id: 'pest_control_skilled',
              categoryId: 'skilled-professionals',
              name: 'Pest Control',
              estimatedTime: '2 - 4 Hours',
              price: 1499
            });
          }
          if (!subList.some((s: any) => s.id === 'pest_control_daily' || s._id === 'pest_control_daily')) {
            subList.push({
              id: 'pest_control_daily',
              _id: 'pest_control_daily',
              categoryId: 'daily-workers',
              name: 'Pest Control',
              estimatedTime: '2 - 3 Hours',
              price: 799
            });
          }
          if (!subList.some((s: any) => s.id === 'lift_maintenance' || s._id === 'lift_maintenance')) {
            subList.push({
              id: 'lift_maintenance',
              _id: 'lift_maintenance',
              categoryId: 'skilled-professionals',
              name: 'Lift Maintenance',
              estimatedTime: '2 - 4 Hours',
              price: 2499
            });
          }

          // Process subcategories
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
              estimatedTime: '2 - 4 Hours',
              price: 999
            });
          }
          if (!processedSubs.some((s: any) => s.id === 'apt-adult-care')) {
            processedSubs.push({
              id: 'apt-adult-care',
              _id: 'apt-adult-care',
              categoryId: 'apartment-community',
              name: 'Adult Care',
              estimatedTime: '2 - 4 Hours',
              price: 1199
            });
          }
          if (!processedSubs.some((s: any) => s.id === 'maid')) {
            processedSubs.push({
              id: 'maid',
              _id: 'maid',
              categoryId: 'house-workers',
              name: 'Maid Service',
              estimatedTime: '1 - 2 Hours',
              price: 499
            });
          }

          // The backend can independently return more than one live row for the
          // same subcategory name within a category (e.g. a migration that added
          // a new id for a subcategory that already existed under a different
          // id, or one of the fallback pushes above duplicating a real row) —
          // collapse those before they become duplicate list entries / keys.
          const seenSubKeys = new Set<string>();
          processedSubs = processedSubs.filter((s: any) => {
            const key = `${s.categoryId}_${s.name}`;
            if (seenSubKeys.has(key)) return false;
            seenSubKeys.add(key);
            return true;
          });

          const filteredCats = cats.filter((cat: any) =>
            cat.id !== 'b2b' && !cat.id.startsWith('b2b-')
            // Rentals and Apartment & Community temporarily hidden from Step 2
            // worker-category selection — uncomment to bring them back.
            && cat.id !== 'rentals' && cat.id !== 'apartment-community'
          );
          const mapped: ServiceCategory[] = filteredCats.map((cat: any) => {
            const catSubcats = processedSubs.filter((s: any) => s.categoryId === cat.id);
            return {
              id: cat.id,
              name: cat.title || cat.name,
              icon: (cat.icon || 'wrench').toLowerCase(),
              subcategories: catSubcats.map((s: any) => s.name),
              services: catSubcats.map((s: any) => ({
                id: s.id,
                name: s.name,
                duration: s.estimatedTime || '2 hrs',
                price: s.price || 500,
                subcategory: s.name
              }))
            };
          });
          setCategoriesList(mapped);
        }
      } catch (err) {
        console.warn("Failed to fetch dynamic onboarding categories, using fallback:", err);
      }
    };
    loadDynamicCatalog();
  }, []);

  // Form States
  // Step 1: Personal
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');
  const [profilePic, setProfilePic] = useState<string | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [isCheckingStep1, setIsCheckingStep1] = useState(false);
  // The mobile number is confirmed with an SMS code before leaving step 1
  // (the partner sign-up SMS). `verifiedPhone` is the number confirmed, so
  // changing it afterwards means confirming the new one; `phoneToken` is the
  // server's proof of it, sent along with registration.
  const [verifiedPhone, setVerifiedPhone] = useState('');
  const [phoneToken, setPhoneToken] = useState<string | null>(null);
  const [phoneOtpVisible, setPhoneOtpVisible] = useState(false);
  const [phoneOtp, setPhoneOtp] = useState('');
  const [phoneOtpError, setPhoneOtpError] = useState('');
  const [isVerifyingPhone, setIsVerifyingPhone] = useState(false);
  const [phoneOtpResendIn, setPhoneOtpResendIn] = useState(0);
  // "Enter App Sandbox Dashboard" had no loading/disabled state at all —
  // nothing stopped a worker from tapping it more than once while the
  // registration+upload flow was still running, firing a second concurrent
  // onComplete() (a second registerWorker() call, extra duplicate uploads,
  // overlapping "Registration failed!" alerts once the first one's phone-
  // already-exists check kicked in).
  const [isSubmittingApplication, setIsSubmittingApplication] = useState(false);
  const [selDay, setSelDay] = useState(() => {
    const today = new Date();
    return String(today.getDate()).padStart(2, '0');
  });
  const [selMonth, setSelMonth] = useState(() => {
    const today = new Date();
    return String(today.getMonth() + 1).padStart(2, '0');
  });
  const [selYear, setSelYear] = useState(() => {
    // Default to a reasonable birth year (today minus 25 years)
    return String(new Date().getFullYear() - 25);
  });

  // Step 2: Work
  const [selectedCatIds, setSelectedCatIds] = useState<string[]>([]);
  const [selectedSubs, setSelectedSubs] = useState<string[]>([]);
  const [experience, setExperience] = useState('');
  const [languages, setLanguages] = useState<string[]>([]);
  const [prefArea, setPrefArea] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  // Previously not collected at all — onboarding's submit handler in
  // App.tsx hardcoded every delivery worker's vehicle as "Motorcycle" /
  // "Honda Activa 6G" / "Up to 20 kg" regardless of what they actually
  // drive. Same 4 options + capacity mapping VehicleScreen.tsx already
  // uses post-onboarding, so a delivery worker's real vehicle is
  // registered from day one instead of a placeholder.
  const [vehicleType, setVehicleType] = useState('Motorcycle');
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);

  // Step 3: Address
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const [detectingLocation, setDetectingLocation] = useState(false);

  // Step 4: Bank
  const [accHolder, setAccHolder] = useState('');
  const [bankName, setBankName] = useState('');
  const [accNumber, setAccNumber] = useState('');
  const [ifsc, setIfsc] = useState('');

  // Step 5: Documents Uploads
  // Onboarding used to only collect document photos, never the actual
  // Aadhaar/PAN numbers — a worker had to separately open the KYC screen
  // after registration just to type in numbers they could have entered
  // right here, and admin saw document images with blank number fields
  // until then.
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [docs, setDocs] = useState<{
    [key: string]: { uploaded: boolean; progress: number; uri?: string; isPdf?: boolean };
  }>({
    aadhaarFront: { uploaded: false, progress: 0 },
    aadhaarBack: { uploaded: false, progress: 0 },
    panCard: { uploaded: false, progress: 0 },
    profilePhoto: { uploaded: false, progress: 0 },
    drivingLicense: { uploaded: false, progress: 0 },
    drivingLicenseBack: { uploaded: false, progress: 0 },
    vehicleRc: { uploaded: false, progress: 0 },
    vehicleRcBack: { uploaded: false, progress: 0 },
    vehiclePhoto: { uploaded: false, progress: 0 }
  });

  // Helper getters
  const activeCategories = categoriesList.filter(c => selectedCatIds.includes(c.id));

  // The dynamic catalog uses the real category id 'delivery-logistics', but
  // some legacy checks in this file only matched the static fallback id
  // 'cat_delivery_logistics' — matching all known variants here so
  // delivery-specific fields actually show up for real workers.
  const isDeliverySelected = selectedCatIds.some(id =>
    ['delivery-logistics', 'cat_delivery_logistics', 'delivery_logistics'].includes(id)
  );

  const documentFields: { label: string; key: keyof typeof docs; optional?: boolean }[] = [
    { label: 'Aadhaar Card Front', key: 'aadhaarFront' },
    { label: 'Aadhaar Card Back', key: 'aadhaarBack' },
    { label: 'PAN Card Front', key: 'panCard', optional: true },
    { label: 'Passport Profile Photo', key: 'profilePhoto' },
    ...(isDeliverySelected ? [
      { label: 'Driving License Front', key: 'drivingLicense' as const },
      { label: 'Driving License Back', key: 'drivingLicenseBack' as const },
      { label: 'Vehicle RC Front (Registration)', key: 'vehicleRc' as const },
      { label: 'Vehicle RC Back (Registration)', key: 'vehicleRcBack' as const },
      { label: 'Vehicle Photo', key: 'vehiclePhoto' as const }
    ] : [])
  ];

  const toggleSelectAllForCategory = (cat: ServiceCategory) => {
    const catSubs = cat.subcategories;
    const allSelected = catSubs.length > 0 && catSubs.every(sub => selectedSubs.includes(sub));
    if (allSelected) {
      let nextSubs = selectedSubs.filter(s => !catSubs.includes(s));
      // Drop any auto-synced apartment service that no longer has a source selected
      catSubs.forEach(sub => {
        getSyncedApartmentNames(cat.id, sub).forEach(targetName => {
          if (!isApartmentNameStillSourced(targetName, nextSubs)) {
            nextSubs = nextSubs.filter(s => s !== targetName);
          }
        });
      });
      setSelectedSubs(nextSubs);
    } else {
      const nextSubs = [...selectedSubs];
      let syncedApartmentTriggered = false;
      catSubs.forEach(sub => {
        if (!nextSubs.includes(sub)) nextSubs.push(sub);
        const syncedNames = getSyncedApartmentNames(cat.id, sub);
        syncedNames.forEach(targetName => {
          if (!nextSubs.includes(targetName)) nextSubs.push(targetName);
        });
        if (syncedNames.length > 0) syncedApartmentTriggered = true;
      });
      if (syncedApartmentTriggered && !selectedCatIds.includes(APARTMENT_CATEGORY_ID)) {
        setSelectedCatIds([...selectedCatIds, APARTMENT_CATEGORY_ID]);
      }
      setSelectedSubs(nextSubs);
    }
  };

  // Texts a code to the step-1 number and opens the dialog for it.
  // 'not-required': the server has no SMS set up, so the number counts as
  // confirmed. 'failed': an alert, or the open dialog, says why.
  const sendPhoneCode = async (): Promise<'sent' | 'not-required' | 'failed'> => {
    const phone = phoneNumber.trim();
    try {
      const { required } = await sendPartnerPhoneOtp(phone);
      if (!required) {
        setVerifiedPhone(phone);
        setPhoneToken(null);
        return 'not-required';
      }
      setPhoneOtp('');
      setPhoneOtpError('');
      setPhoneOtpResendIn(30);
      setPhoneOtpVisible(true);
      return 'sent';
    } catch (err: any) {
      const message = err?.response?.data?.message || 'Could not send the code. Please check your connection and try again.';
      if (phoneOtpVisible) {
        setPhoneOtpError(message);
      } else {
        Alert.alert('Could Not Send Code', message);
      }
      return 'failed';
    }
  };

  const verifyPhoneCode = async () => {
    if (phoneOtp.length !== 6) {
      setPhoneOtpError('Enter the 6-digit code.');
      return;
    }
    const phone = phoneNumber.trim();
    setIsVerifyingPhone(true);
    setPhoneOtpError('');
    try {
      const result = await verifyPartnerPhoneOtp(phone, phoneOtp);
      setVerifiedPhone(phone);
      setPhoneToken(result.phoneToken);
      setPhoneOtpVisible(false);
      setCurrentStep(2);
    } catch (err: any) {
      setPhoneOtpError(err?.response?.data?.message || 'Could not check the code. Please try again.');
    } finally {
      setIsVerifyingPhone(false);
    }
  };

  // "Resend code" countdown while the dialog is open.
  useEffect(() => {
    if (!phoneOtpVisible || phoneOtpResendIn <= 0) return;
    const timer = setTimeout(() => setPhoneOtpResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [phoneOtpVisible, phoneOtpResendIn]);

  const handleNextStep = async () => {
    if (currentStep === 1) {
      if (!fullName.trim() || !email.trim() || !phoneNumber.trim() || !dob || !gender) {
        alert('Please fill in all required fields.');
        return;
      }
      // Was only checked for non-empty — "abc" passed straight through to
      // registration with no format validation at all.
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        alert('Please enter a valid email address.');
        return;
      }
      if (!/^[6-9]\d{9}$/.test(phoneNumber.trim())) {
        alert('Please enter a valid 10-digit mobile number.');
        return;
      }
      // The photo circle is labelled "required" but nothing here ever
      // enforced it — a worker could skip it entirely and only get caught
      // later by Step 5's blanket documentFields check, well after they'd
      // already filled in everything else on this step.
      if (!profilePic) {
        alert('Please upload your profile photo to continue.');
        return;
      }
      // isAgeEligible/dobAge were already computed and shown ("You are not
      // eligible for work") but never actually blocked continuing — an
      // underage applicant could freely proceed and submit the full
      // application anyway.
      if (!isAgeEligible) {
        alert('You must be at least 18 years old to register as a partner.');
        return;
      }
      setIsCheckingStep1(true);
      try {
        const { emailExists, phoneExists } = await checkWorkerExists(email.trim(), phoneNumber.trim());
        if (emailExists || phoneExists) {
          Alert.alert(
            'Account Already Exists',
            `This ${emailExists ? 'email' : 'phone number'} already has an account. Please log in instead.`
          );
          return;
        }
      } catch (err) {
        // Non-blocking: if the check itself fails (network issue), let the
        // worker continue — final registration still enforces uniqueness
        // server-side as a safety net.
        console.log('Error checking existing worker:', err);
      } finally {
        setIsCheckingStep1(false);
      }

      // Not yet confirmed (or changed since): text the code and wait for it
      // in the dialog, which moves on to step 2 once it's right.
      if (phoneNumber.trim() !== verifiedPhone) {
        setIsCheckingStep1(true);
        const sent = await sendPhoneCode();
        setIsCheckingStep1(false);
        if (sent !== 'not-required') return;
      }
    }
    if (currentStep === 2) {
      if (selectedCatIds.length === 0) {
        alert('Please select at least one primary category.');
        return;
      }
      if (selectedSubs.length === 0) {
        alert('Please select at least one primary subcategory.');
        return;
      }
      if (!experience.trim() || !/^\d+$/.test(experience.trim())) {
        alert('Please enter a valid number of years of experience.');
        return;
      }
      if (languages.length === 0) {
        alert('Please select at least one language.');
        return;
      }
      if (!prefArea.trim()) {
        alert('Please enter your preferred work location area.');
        return;
      }
    }
    if (currentStep === 3) {
      if (!address.trim() || !city.trim() || !state.trim() || !pincode.trim()) {
        alert('Please fill in all address fields.');
        return;
      }
    }
    if (currentStep === 4) {
      if (!accHolder.trim() || !bankName.trim() || !accNumber.trim() || !ifsc.trim()) {
        alert('Please fill in all bank details.');
        return;
      }
    }
    if (currentStep === 5) {
      if (!/^\d{12}$/.test(aadhaarNumber.trim())) {
        alert('Please enter a valid 12-digit Aadhaar number.');
        return;
      }
      if (panNumber.trim() && !/^[A-Z]{5}\d{4}[A-Z]$/.test(panNumber.trim())) {
        alert('Please enter a valid 10-character PAN number (e.g. ABCDE1234F) or leave it blank.');
        return;
      }
      if (documentFields.some(d => !d.optional && !docs[d.key].uploaded)) {
        alert('Please upload all required documents.');
        return;
      }
      if (isDeliverySelected && !vehicleNumber.trim()) {
        alert('Please enter your vehicle registration number.');
        return;
      }
      if (isDeliverySelected && !vehicleType) {
        alert('Please select your vehicle type.');
        return;
      }
    }
    // The button that calls this handler is unmounted once currentStep
    // reaches 7 (see the `{currentStep < 7 && (...)}` guard around it
    // further down) — this function can never actually run with
    // currentStep >= 7, so there used to be an unreachable `else` branch
    // here that duplicated (and had drifted from) the real completion
    // trigger, the dedicated submit button on the step-7 Success screen.
    if (currentStep === 6) {
      Alert.alert(
        "Application Submitted",
        "After verification, you will receive an email about the verification result."
      );
    }
    setCurrentStep(currentStep + 1);
  };

  const handlePrevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    } else {
      onBackToWelcome();
    }
  };

  const applyUploadedUri = (key: keyof typeof docs, uri: string, midDelay: number, doneDelay: number, isPdf: boolean = false) => {
    setDocs(prev => ({
      ...prev,
      [key]: { uploaded: false, progress: 20, uri, isPdf }
    }));

    setTimeout(() => {
      setDocs(prev => ({
        ...prev,
        [key]: { uploaded: false, progress: 60, uri, isPdf }
      }));
    }, midDelay);

    setTimeout(() => {
      setDocs(prev => ({
        ...prev,
        [key]: { uploaded: true, progress: 100, uri, isPdf }
      }));
      if (key === 'profilePhoto') {
        setProfilePic(uri);
      }
    }, doneDelay);
  };

  const handleUploadDoc = (key: keyof typeof docs) => {
    if (key === 'profilePhoto') {
      // Profile photo must stay a real photo of the person — no PDF option.
      if (Platform.OS === 'web') {
        pickImageWeb((uri) => applyUploadedUri(key, uri, 200, 500));
        return;
      }
      Alert.alert(
        'Upload Photo',
        'Take a new photo or choose one from your gallery',
        [
          { text: 'Take Photo', onPress: () => capturePhotoMobile((uri) => applyUploadedUri(key, uri, 300, 800)) },
          { text: 'Choose from Gallery', onPress: () => pickImageMobile((uri) => applyUploadedUri(key, uri, 300, 800)) },
          { text: 'Cancel', style: 'cancel' },
        ],
        { cancelable: true }
      );
      return;
    }

    // Aadhaar/PAN/license/RC/vehicle photo — a document scan, plus the
    // option to attach an existing PDF scan instead of re-photographing it
    // (e.g. a worker who already has a scanned copy of their Aadhaar/PAN).
    if (Platform.OS === 'web') {
      Alert.alert(
        'Upload Document',
        'Choose an image or attach a PDF',
        [
          { text: 'Choose Image', onPress: () => pickImageWeb((uri) => applyUploadedUri(key, uri, 200, 500)) },
          { text: 'Attach PDF', onPress: () => pickPdfWeb((uri) => applyUploadedUri(key, uri, 200, 500, true)) },
          { text: 'Cancel', style: 'cancel' },
        ],
        { cancelable: true }
      );
      return;
    }
    // Android's native alert dialog only reliably renders 3 buttons — a
    // 4th (Scan/Gallery/PDF/Cancel all at once) gets silently dropped on
    // some devices, so "choose an existing file" is a second-level alert
    // instead of a 4th button on this one.
    Alert.alert(
      'Upload Document',
      'Scan with camera or choose an existing file',
      [
        { text: 'Scan with Camera', onPress: () => captureDocumentPhotoMobile((uri) => applyUploadedUri(key, uri, 300, 800)) },
        {
          text: 'Choose Existing File', onPress: () => Alert.alert(
            'Choose File Type',
            'Select a photo or attach a PDF',
            [
              { text: 'Photo from Gallery', onPress: () => pickImageMobile((uri) => applyUploadedUri(key, uri, 300, 800)) },
              { text: 'PDF Document', onPress: () => pickPdfMobile((uri) => applyUploadedUri(key, uri, 300, 800, true)) },
              { text: 'Cancel', style: 'cancel' },
            ],
            { cancelable: true }
          )
        },
        { text: 'Cancel', style: 'cancel' },
      ],
      { cancelable: true }
    );
  };

  const handleAutoDetectLocation = async () => {
    setDetectingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        alert('Permission to access location was denied');
        setDetectingLocation(false);
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      const [geocode] = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude
      });

      if (geocode) {
        setAddress(geocode.name || geocode.street || '');
        setCity(geocode.city || geocode.subregion || '');
        setState(geocode.region || '');
        setPincode(geocode.postalCode || '');
        setPrefArea(geocode.district || geocode.subregion || '');
      }
    } catch (error) {
      console.log('Error fetching location:', error);
      alert('Could not auto-detect location. Please enter manually.');
    } finally {
      setDetectingLocation(false);
    }
  };

  const days = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
  const months = [
    { val: '01', label: 'Jan' }, { val: '02', label: 'Feb' }, { val: '03', label: 'Mar' },
    { val: '04', label: 'Apr' }, { val: '05', label: 'May' }, { val: '06', label: 'Jun' },
    { val: '07', label: 'Jul' }, { val: '08', label: 'Aug' }, { val: '09', label: 'Sep' },
    { val: '10', label: 'Oct' }, { val: '11', label: 'Nov' }, { val: '12', label: 'Dec' }
  ];
  const years = Array.from({ length: 60 }, (_, i) => String(2012 - i));

  const calculateAge = (dobStr: string): number | null => {
    const [d, m, y] = dobStr.split('/').map(Number);
    if (!d || !m || !y) return null;
    const birthDate = new Date(y, m - 1, d);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const hasHadBirthdayThisYear =
      today.getMonth() > birthDate.getMonth() ||
      (today.getMonth() === birthDate.getMonth() && today.getDate() >= birthDate.getDate());
    if (!hasHadBirthdayThisYear) age--;
    return age;
  };
  const dobAge = dob ? calculateAge(dob) : null;
  const isAgeEligible = dobAge !== null && dobAge >= 18;

  const handleConfirmDate = () => {
    setDob(`${selDay}/${selMonth}/${selYear}`);
    setShowDatePicker(false);
  };


  return (
    <View style={{ flex: 1 }}>
      <View style={styles.container}>
      {/* Header with back button */}
      {currentStep < 7 && (
        <View style={styles.header}>
          <TouchableOpacity onPress={handlePrevStep} style={styles.backBtn} activeOpacity={0.7}>
            <ArrowLeftIcon size={18} color={COLORS.primaryDark} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Partner Onboarding</Text>
          <View style={{ width: 36 }} />
        </View>
      )}

      {/* Step Progress Bar */}
      {currentStep < 7 && (
        <View style={styles.progressContainer}>
          <ProgressBar 
            progress={currentStep / totalSteps} 
            stepsCount={totalSteps} 
            currentStep={currentStep} 
          />
        </View>
      )}

      <KeyboardAwareScrollView
        contentContainerStyle={styles.scrollContent}
        style={styles.scroll}
        enableOnAndroid
        keyboardShouldPersistTaps="handled"
        extraScrollHeight={20}
      >
        
        {/* ==========================================
            STEP 1: PERSONAL INFORMATION
            ========================================== */}
        {currentStep === 1 && (
          <View>
            <Text style={styles.stepTitle}>Personal Details</Text>
            <Text style={styles.stepDesc}>Tell us about yourself. This helps customers build trust.</Text>
            
            <Card style={styles.formCard}>
              {/* Profile pic upload placeholder */}
              <View style={styles.profileUploadWrapper}>
                <TouchableOpacity 
                  style={styles.profileCircle}
                  onPress={() => handleUploadDoc('profilePhoto')}
                >
                  {profilePic ? (
                    <Image source={{ uri: resolveImageUrl(profilePic) || profilePic }} style={{ width: 80, height: 80, borderRadius: 40 }} />
                  ) : (
                    <View style={{ alignItems: 'center' }}>
                      <CameraIcon color={COLORS.textMuted} size={24} />
                      <Text style={styles.profileUploadText}>Upload Photo</Text>
                    </View>
                  )}
                </TouchableOpacity>
                <Text style={styles.profileReqText}>High-resolution passport-style photo required</Text>
              </View>

              <Input label="Full Name (as in Aadhaar)" required placeholder="Enter full name" value={fullName} onChangeText={setFullName} />
              <Input
                label="Email Address"
                required
                placeholder="Enter email"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                error={email.trim().length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? 'Enter a valid email address' : undefined}
              />
              <Input label="Phone Number" required placeholder="Enter 10-digit mobile number" value={phoneNumber} onChangeText={setPhoneNumber} keyboardType="phone-pad" maxLength={10} />
              <View style={[styles.row, { alignItems: 'flex-start' }]}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.dropdownLabel}>Date of Birth<Text style={styles.requiredAsterisk}> *</Text></Text>
                  <TouchableOpacity
                    style={styles.dropdownTrigger}
                    onPress={() => setShowDatePicker(true)}
                  >
                    <Text style={dob ? styles.dropdownTriggerText : styles.dropdownTriggerPlaceholder}>
                      {dob || 'DD/MM/YYYY'}
                    </Text>
                    <CalendarIcon size={16} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                  {dob && (
                    <Text style={[styles.eligibilityText, isAgeEligible ? styles.eligibilityTextOk : styles.eligibilityTextBad]}>
                      {isAgeEligible ? 'You are eligible for work' : 'You are not eligible for work'}
                    </Text>
                  )}
                </View>
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={styles.dropdownLabel}>Gender<Text style={styles.requiredAsterisk}> *</Text></Text>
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
                </View>
              </View>

              {/* Scrollable Calendar Date Picker Overlay */}
              {showDatePicker && (
                <View style={styles.datePickerContainer}>
                  <Card style={styles.datePickerCard}>
                    <Text style={styles.datePickerTitle}>Select Date of Birth</Text>
                    
                    <View style={styles.datePickerGrid}>
                      {/* Day selector */}
                      <View style={styles.datePickerCol}>
                        <Text style={styles.datePickerColHeader}>Day</Text>
                        <ScrollView style={styles.datePickerScroll} nestedScrollEnabled={true}>
                          {days.map(d => (
                            <TouchableOpacity 
                              key={d} 
                              style={[styles.datePickerItem, selDay === d ? styles.datePickerItemActive : null]}
                              onPress={() => setSelDay(d)}
                            >
                              <Text style={[styles.datePickerItemText, selDay === d ? styles.datePickerItemTextActive : null]}>{d}</Text>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      </View>

                      {/* Month selector */}
                      <View style={styles.datePickerCol}>
                        <Text style={styles.datePickerColHeader}>Month</Text>
                        <ScrollView style={styles.datePickerScroll} nestedScrollEnabled={true}>
                          {months.map(m => (
                            <TouchableOpacity 
                              key={m.val} 
                              style={[styles.datePickerItem, selMonth === m.val ? styles.datePickerItemActive : null]}
                              onPress={() => setSelMonth(m.val)}
                            >
                              <Text style={[styles.datePickerItemText, selMonth === m.val ? styles.datePickerItemTextActive : null]}>{m.label}</Text>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      </View>

                      {/* Year selector */}
                      <View style={styles.datePickerCol}>
                        <Text style={styles.datePickerColHeader}>Year</Text>
                        <ScrollView style={styles.datePickerScroll} nestedScrollEnabled={true}>
                          {years.map(y => (
                            <TouchableOpacity 
                              key={y} 
                              style={[styles.datePickerItem, selYear === y ? styles.datePickerItemActive : null]}
                              onPress={() => setSelYear(y)}
                            >
                              <Text style={[styles.datePickerItemText, selYear === y ? styles.datePickerItemTextActive : null]}>{y}</Text>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      </View>
                    </View>

                    <View style={styles.datePickerActions}>
                      <TouchableOpacity style={styles.datePickerCancelBtn} onPress={() => setShowDatePicker(false)}>
                        <Text style={styles.datePickerCancelBtnText}>Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.datePickerConfirmBtn} onPress={handleConfirmDate}>
                        <Text style={styles.datePickerConfirmBtnText}>Confirm</Text>
                      </TouchableOpacity>
                    </View>
                  </Card>
                </View>
              )}
            </Card>
          </View>
        )}

        {/* ==========================================
            STEP 2: WORK INFORMATION
            ========================================== */}
        {currentStep === 2 && (
          <View>
            <Text style={styles.stepTitle}>Work Selection</Text>
            <Text style={styles.stepDesc}>Select your main service categories and work area.</Text>
            
            <Card style={styles.formCard}>
              <Text style={styles.fieldLabel}>Primary Categories (Select all that apply)<Text style={styles.requiredAsterisk}> *</Text></Text>
              <View style={styles.catGrid}>
                {categoriesList.map(cat => {
                  const isSelected = selectedCatIds.includes(cat.id);
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      style={[styles.catCard, { width: `${catCardWidthPercent}%` }, isSelected ? styles.catCardActive : null]}
                      activeOpacity={0.85}
                      onPress={() => {
                        if (isSelected) {
                          const newCats = selectedCatIds.filter(id => id !== cat.id);
                          setSelectedCatIds(newCats);
                          const allowedSubs = categoriesList.filter(c => newCats.includes(c.id)).flatMap(c => c.subcategories);
                          setSelectedSubs(selectedSubs.filter(sub => allowedSubs.includes(sub)));
                        } else {
                          setSelectedCatIds([...selectedCatIds, cat.id]);
                        }
                      }}
                    >
                      {isSelected && (
                        <View style={styles.catCheckBadge}>
                          <CheckIcon size={11} color={COLORS.textOnPrimary} strokeWidth={3} />
                        </View>
                      )}
                      <View style={[styles.catIconBadge, isSelected ? styles.catIconBadgeActive : null]}>
                        <CategorySvgIcon type={getCategoryIconType(cat.id)} color={isSelected ? COLORS.primaryDark : COLORS.textSecondary} size={40} />
                      </View>
                      <Text style={[styles.catName, isSelected ? styles.catNameActive : null]}>{cat.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {activeCategories.length > 0 && (
              <>
              <Text style={[styles.fieldLabel, { marginTop: 16 }]}>Primary Subcategories (Select all that apply)<Text style={styles.requiredAsterisk}> *</Text></Text>
              {activeCategories.map(cat => {
                const sortedSubs = [...cat.subcategories].sort((a, b) => a.localeCompare(b));
                const allSelected = sortedSubs.length > 0 && sortedSubs.every(sub => selectedSubs.includes(sub));
                return (
                  <View key={cat.id} style={{ marginBottom: 10 }}>
                    <View style={styles.subCategoryGroupRow}>
                      {activeCategories.length > 1 ? (
                        <Text style={styles.subCategoryGroupHeader}>{cat.name}</Text>
                      ) : (
                        <View />
                      )}
                      <TouchableOpacity
                        style={styles.selectAllBtn}
                        onPress={() => toggleSelectAllForCategory(cat)}
                      >
                        <Text style={styles.selectAllBtnText}>{allSelected ? 'Deselect All' : 'Select All'}</Text>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.subGrid}>
                      {sortedSubs.map(sub => {
                        const isSelected = selectedSubs.includes(sub);
                        return (
                          <TouchableOpacity
                            key={`${cat.id}_${sub}`}
                            style={[styles.subCard, isSelected ? styles.subCardActive : null]}
                            activeOpacity={0.8}
                            onPress={() => {
                              if (isSelected) {
                                let nextSubs = selectedSubs.filter(s => s !== sub);
                                // Drop any auto-synced apartment service that no longer has a source selected
                                getSyncedApartmentNames(cat.id, sub).forEach(targetName => {
                                  if (!isApartmentNameStillSourced(targetName, nextSubs)) {
                                    nextSubs = nextSubs.filter(s => s !== targetName);
                                  }
                                });
                                setSelectedSubs(nextSubs);
                              } else {
                                const syncedNames = getSyncedApartmentNames(cat.id, sub);
                                const nextSubs = [...selectedSubs, sub];
                                syncedNames.forEach(targetName => {
                                  if (!nextSubs.includes(targetName)) nextSubs.push(targetName);
                                });
                                if (syncedNames.length > 0 && !selectedCatIds.includes(APARTMENT_CATEGORY_ID)) {
                                  setSelectedCatIds([...selectedCatIds, APARTMENT_CATEGORY_ID]);
                                }
                                setSelectedSubs(nextSubs);
                              }
                            }}
                          >
                            {isSelected && <CheckIcon size={12} color={COLORS.primaryDark} strokeWidth={3} />}
                            <Text style={[styles.subText, isSelected ? styles.subTextActive : null, isSelected ? { marginLeft: 5 } : null]}>
                              {sub}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
              </>
              )}

              <View style={styles.row}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Input
                    label="Experience (Years)"
                    required
                    placeholder="e.g. 5"
                    value={experience}
                    onChangeText={(text) => setExperience(text.replace(/[^0-9]/g, ''))}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={styles.dropdownLabel}>Languages Known<Text style={styles.requiredAsterisk}> *</Text></Text>
                  <TouchableOpacity 
                    style={styles.dropdownTrigger} 
                    onPress={() => setLangDropdownOpen(!langDropdownOpen)}
                  >
                    <Text style={languages.length > 0 ? styles.dropdownTriggerText : styles.dropdownTriggerPlaceholder} numberOfLines={1}>
                      {languages.length > 0 ? languages.join(', ') : 'Select Languages'}
                    </Text>
                    <ChevronDownIcon size={16} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                </View>
              </View>

              {langDropdownOpen && (
                <Card style={styles.dropdownMenu}>
                  <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled={true}>
                    {['Bengali', 'English', 'Hindi', 'Kannada', 'Malayalam', 'Marathi', 'Tamil', 'Telugu'].map(lang => {
                      const isSelected = languages.includes(lang);
                      return (
                        <TouchableOpacity 
                          key={lang} 
                          style={styles.dropdownItem} 
                          onPress={() => {
                            if (isSelected) {
                              setLanguages(languages.filter(l => l !== lang));
                            } else {
                              setLanguages([...languages, lang]);
                            }
                          }}
                        >
                          <Text style={[styles.dropdownItemText, isSelected ? styles.dropdownItemTextActive : null]}>
                            {lang}
                          </Text>
                          {isSelected && <CheckIcon size={14} color={COLORS.primary} />}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </Card>
              )}

              <View style={{ position: 'relative', marginBottom: 15 }}>
                <Input label="Preferred Work Location Areas" required placeholder="e.g. Sector 4, Whitefield" value={prefArea} onChangeText={setPrefArea} wrapperStyle={{ paddingRight: 130 }} />
                <TouchableOpacity
                  style={[styles.inlineDetectBtn, { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }]}
                  onPress={handleAutoDetectLocation}
                >
                  <MapPinIcon size={14} color={COLORS.primaryDark} />
                  <Text style={[styles.inlineDetectBtnText, { marginLeft: 5 }]}>Auto Areas</Text>
                </TouchableOpacity>
              </View>

            </Card>
          </View>
        )}

        {/* ==========================================
            STEP 3: ADDRESS INFORMATION
            ========================================== */}
        {currentStep === 3 && (
          <View>
            <Text style={styles.stepTitle}>Address Details</Text>
            <Text style={styles.stepDesc}>Specify your permanent residential address for verified mapping.</Text>
            
            <Card style={styles.formCard}>
              <TouchableOpacity 
                style={styles.locationDetectBtn} 
                onPress={handleAutoDetectLocation}
                disabled={detectingLocation}
              >
                {detectingLocation ? (
                  <ActivityIndicator color={COLORS.primary} size="small" />
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                    <MapPinIcon size={16} color={COLORS.primaryDark} />
                    <Text style={[styles.locationDetectBtnText, { marginLeft: 6 }]}>Auto-Detect Current Location</Text>
                  </View>
                )}
              </TouchableOpacity>

              <Input label="House/Flat No, Building, Street" required placeholder="Enter street address" value={address} onChangeText={setAddress} />
              <Input label="City" required placeholder="Enter City" value={city} onChangeText={setCity} />

              <View style={styles.row}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Input label="State" required placeholder="Enter State" value={state} onChangeText={setState} />
                </View>
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Input label="Pincode" required placeholder="Enter Pincode" value={pincode} onChangeText={setPincode} keyboardType="number-pad" />
                </View>
              </View>
            </Card>
          </View>
        )}

        {/* ==========================================
            STEP 4: BANK DETAILS
            ========================================== */}
        {currentStep === 4 && (
          <View>
            <Text style={styles.stepTitle}>Bank Payout Details</Text>
            <Text style={styles.stepDesc}>Add your bank account details. Payouts are made directly into this account.</Text>
            
            <Card style={styles.formCard}>
              <Input label="Account Holder Name" required placeholder="Enter holder name" value={accHolder} onChangeText={setAccHolder} />
              <Input label="Bank Name" required placeholder="e.g. State Bank of India" value={bankName} onChangeText={setBankName} />
              <Input label="Account Number" required placeholder="Enter bank account number" value={accNumber} onChangeText={setAccNumber} keyboardType="number-pad" />
              <Input
                label="IFSC Code"
                required
                placeholder="e.g. SBIN0001234"
                value={ifsc}
                onChangeText={(text) => setIfsc(text.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                autoCapitalize="characters"
                maxLength={11}
              />
              
              <View style={styles.bankSecurityBanner}>
                <ShieldIcon color={COLORS.success} size={24} />
                <View style={{ width: 8 }} />
                <Text style={styles.bankSecurityText}>Your banking details are highly secured and will only be used for payouts.</Text>
              </View>
            </Card>
          </View>
        )}

        {/* ==========================================
            STEP 5: DOCUMENTS UPLOAD
            ========================================== */}
        {currentStep === 5 && (
          <View>
            <Text style={styles.stepTitle}>Upload Documents</Text>
            <Text style={styles.stepDesc}>Please upload clear photos of official documents. Payouts require successful verification.</Text>
            <Card style={styles.formCard}>
              {isDeliverySelected && (
                <>
                  <Text style={[styles.dropdownLabel, { marginBottom: 8 }]}>Vehicle Type<Text style={styles.requiredAsterisk}> *</Text></Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 16 }}>
                    {['Motorcycle', 'Scooty', 'Tata Ace (Open)', 'Pickup Truck (Open)'].map((type) => (
                      <TouchableOpacity
                        key={type}
                        style={[styles.vehicleTypePill, vehicleType === type ? styles.vehicleTypePillActive : null]}
                        onPress={() => setVehicleType(type)}
                      >
                        <Text style={[styles.vehicleTypePillText, vehicleType === type ? styles.vehicleTypePillTextActive : null]}>{type}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}
              {isDeliverySelected && (
                <Input
                  label="Vehicle Registration Number"
                  required
                  placeholder="e.g. KA-03-HA-1234"
                  value={vehicleNumber}
                  onChangeText={(text) => setVehicleNumber(text.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  autoCapitalize="characters"
                  style={{ marginBottom: 16 }}
                />
              )}
              <Input
                label="Aadhaar Number"
                required
                placeholder="0000 0000 0000"
                value={aadhaarNumber}
                onChangeText={(text) => setAadhaarNumber(text.replace(/[^0-9]/g, '').slice(0, 12))}
                keyboardType="number-pad"
                maxLength={12}
                style={{ marginBottom: 16 }}
              />
              <Input
                label="PAN Number"
                placeholder="ABCDE1234F"
                value={panNumber}
                onChangeText={(text) => setPanNumber(text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))}
                autoCapitalize="characters"
                maxLength={10}
                style={{ marginBottom: 16 }}
              />
              {documentFields.map((doc) => {
                const isUploaded = docs[doc.key].uploaded;
                const progress = docs[doc.key].progress;
                return (
                  <View key={doc.key} style={styles.uploadRow}>
                    <View style={styles.uploadInfo}>
                      <Text style={styles.uploadLabel}>{doc.label}{!doc.optional && <Text style={styles.requiredAsterisk}> *</Text>}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                        {isUploaded ? (
                          <>
                            <CheckCircleIcon size={14} color={COLORS.success} />
                            <Text style={[styles.uploadStatus, { color: COLORS.success, marginLeft: 4 }]}>
                              Uploaded & Scanned
                            </Text>
                          </>
                        ) : progress > 0 ? (
                          <Text style={[styles.uploadStatus, { color: COLORS.primary }]}>
                            Uploading {progress}%...
                          </Text>
                        ) : doc.optional ? (
                          <Text style={[styles.uploadStatus, { color: COLORS.textMuted, marginLeft: 4 }]}>
                            Optional
                          </Text>
                        ) : (
                          <>
                            <AlertTriangleIcon size={14} color={COLORS.danger} />
                            <Text style={[styles.uploadStatus, { color: COLORS.danger, marginLeft: 4 }]}>
                              Action Required
                            </Text>
                          </>
                        )}
                        {isUploaded && docs[doc.key].uri && (
                          docs[doc.key].isPdf ? (
                            <View style={[styles.miniDocThumbnail, styles.miniDocPdfBadge]}>
                              <FileTextIcon size={14} color={COLORS.primaryDark} />
                            </View>
                          ) : (
                            <Image
                              source={{ uri: docs[doc.key].uri }}
                              style={styles.miniDocThumbnail}
                              recyclingKey={String(doc.key)}
                            />
                          )
                        )}
                      </View>
                      {progress > 0 && progress < 100 && (
                        <View style={styles.miniProgressBarBg}>
                          <View style={[styles.miniProgressBarFill, { width: `${progress}%` }]} />
                        </View>
                      )}
                    </View>
                    <TouchableOpacity 
                      style={[styles.uploadBtn, isUploaded ? styles.uploadBtnActive : null]}
                      onPress={() => handleUploadDoc(doc.key)}
                      disabled={progress > 0 && progress < 100}
                    >
                      {isUploaded ? (
                        <Text style={styles.uploadBtnTextActive}>Replace</Text>
                      ) : (
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          {progress > 0 && progress < 100 ? (
                            <ActivityIndicator color={COLORS.primary} size="small" style={{ marginRight: 4 }} />
                          ) : (
                            <UploadCloudIcon color={COLORS.primary} size={16} />
                          )}
                          <Text style={styles.uploadBtnText}>
                            {progress > 0 && progress < 100 ? 'Uploading' : 'Upload'}
                          </Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  </View>
                );
              })}
            </Card>
          </View>
        )}

        {/* ==========================================
            STEP 6: REVIEW & SUBMIT APPLICATION
            ========================================== */}
        {currentStep === 6 && (
          <View>
            <Text style={styles.stepTitle}>Review & Submit</Text>
            <Text style={styles.stepDesc}>Check all details carefully. Once submitted, profile verification takes 4 hours.</Text>
            
            {/* Personal Card */}
            <Card style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <Text style={styles.summaryTitle}>Personal & Contact</Text>
                <TouchableOpacity onPress={() => setCurrentStep(1)}>
                  <Text style={styles.editBtn}>Edit</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.summaryBody}>
                <Text style={styles.summaryText}>Name: <Text style={styles.summaryVal}>{fullName}</Text></Text>
                <Text style={styles.summaryText}>Phone: <Text style={styles.summaryVal}>{phoneNumber}</Text></Text>
                <Text style={styles.summaryText}>Gender: <Text style={styles.summaryVal}>{gender}</Text></Text>
                <Text style={styles.summaryText}>Date of Birth: <Text style={styles.summaryVal}>{dob}</Text></Text>
                <Text style={styles.summaryText}>Email: <Text style={styles.summaryVal}>{email}</Text></Text>
              </View>
            </Card>

            {/* Address Card */}
            <Card style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <Text style={styles.summaryTitle}>Address</Text>
                <TouchableOpacity onPress={() => setCurrentStep(3)}>
                  <Text style={styles.editBtn}>Edit</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.summaryBody}>
                <Text style={styles.summaryText}>
                  <Text style={styles.summaryVal}>
                    {[address, city, state, pincode].filter(Boolean).join(', ') || 'Not Entered'}
                  </Text>
                </Text>
              </View>
            </Card>

            {/* Work & Services Card */}
            <Card style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <Text style={styles.summaryTitle}>Work Profile & Services</Text>
                <TouchableOpacity onPress={() => setCurrentStep(2)}>
                  <Text style={styles.editBtn}>Edit</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.summaryBody}>
                <Text style={styles.summaryText}>Categories: <Text style={styles.summaryVal}>{activeCategories.map(c => c.name).join(', ')}</Text></Text>
                <Text style={styles.summaryText}>Subcategories: <Text style={styles.summaryVal}>{selectedSubs.join(', ')}</Text></Text>
                <Text style={styles.summaryText}>Experience: <Text style={styles.summaryVal}>{experience}</Text></Text>
                <Text style={styles.summaryText}>Selected Services: <Text style={styles.summaryVal}>{selectedSubs.length} Selected</Text></Text>
                <Text style={styles.summaryText}>Preferred Area: <Text style={styles.summaryVal}>{prefArea}</Text></Text>
                {isDeliverySelected && (
                  <Text style={styles.summaryText}>Vehicle Number: <Text style={styles.summaryVal}>{vehicleNumber || 'Not Entered'}</Text></Text>
                )}
              </View>
            </Card>

            {/* Bank Card */}
            <Card style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <Text style={styles.summaryTitle}>Bank Payouts</Text>
                <TouchableOpacity onPress={() => setCurrentStep(4)}>
                  <Text style={styles.editBtn}>Edit</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.summaryBody}>
                <Text style={styles.summaryText}>Holder: <Text style={styles.summaryVal}>{accHolder}</Text></Text>
                <Text style={styles.summaryText}>Bank Name: <Text style={styles.summaryVal}>{bankName}</Text></Text>
                <Text style={styles.summaryText}>Account: <Text style={styles.summaryVal}>*******{accNumber.slice(-4)}</Text></Text>
                <Text style={styles.summaryText}>IFSC Code: <Text style={styles.summaryVal}>{ifsc}</Text></Text>
              </View>
            </Card>

            {/* Documents */}
            <Card style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <Text style={styles.summaryTitle}>Uploaded Credentials</Text>
                <TouchableOpacity onPress={() => setCurrentStep(5)}>
                  <Text style={styles.editBtn}>Edit</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.summaryBody}>
                {documentFields.map((doc) => {
                  const isUploaded = docs[doc.key].uploaded;
                  const uri = docs[doc.key].uri;
                  const isPdf = docs[doc.key].isPdf;
                  return (
                    <View key={doc.key} style={styles.reviewDocRow}>
                      {uri && !isPdf ? (
                        <Image source={{ uri }} style={styles.reviewDocThumbnail} recyclingKey={String(doc.key)} />
                      ) : uri && isPdf ? (
                        <View style={[styles.reviewDocThumbnail, styles.miniDocPdfBadge]}>
                          <FileTextIcon size={16} color={COLORS.primaryDark} />
                        </View>
                      ) : (
                        <View style={[styles.reviewDocThumbnail, styles.reviewDocThumbnailEmpty]}>
                          <FileTextIcon size={16} color={COLORS.textMuted} />
                        </View>
                      )}
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={styles.reviewDocLabel}>{doc.label}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                          {isUploaded ? (
                            <>
                              <CheckCircleIcon size={13} color={COLORS.primaryDark} />
                              <Text style={[styles.summaryValSuccess, { marginLeft: 4 }]}>Uploaded</Text>
                            </>
                          ) : doc.optional ? (
                            <Text style={[styles.summaryValPending, { color: COLORS.textMuted, marginLeft: 4 }]}>Optional</Text>
                          ) : (
                            <>
                              <AlertTriangleIcon size={13} color={COLORS.warning} />
                              <Text style={[styles.summaryValPending, { marginLeft: 4 }]}>Missing</Text>
                            </>
                          )}
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            </Card>

            <View style={styles.consentRow}>
              <Text style={styles.consentText}>
                By submitting, you agree to Needs2U's Partner Terms of Service and authorize documents background verification checks.
              </Text>
            </View>
          </View>
        )}

        {/* ==========================================
            STEP 8: SUCCESS / APPLICATION SUBMITTED
            ========================================== */}
        {currentStep === 7 && (
          <View style={styles.successScreen}>
            <View style={styles.successBadge}>
              <AwardIcon color={COLORS.success} size={40} />
            </View>
            
            <Text style={styles.successTitle}>Application Submitted!</Text>
            <Text style={styles.successSubtitle}>
              Congratulations! We have received your partner application. It is currently under process.
            </Text>

            {/* Vertical timeline status tracking */}
            <View style={styles.timelineContainer}>
              {[
                { title: 'Application Submitted', desc: `Received successfully on ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}`, done: true },
                { title: 'Documents Verification', desc: 'Verifying Aadhaar & PAN database records', active: true },
                { title: 'Partner Agreement', desc: 'Signing digital code of conduct', pending: true },
                { title: 'Profile Go-Live!', desc: 'Ready to receive nearby jobs', pending: true }
              ].map((t, idx) => (
                <View key={idx} style={styles.timelineRow}>
                  <View style={styles.timelineLeft}>
                    <View style={[
                      styles.timelineCircle,
                      t.done ? styles.timelineCircleDone : null,
                      t.active ? styles.timelineCircleActive : null,
                      t.pending ? styles.timelineCirclePending : null
                    ]}>
                      {t.done && <CheckIcon size={12} color="#fff" strokeWidth={3} />}
                      {t.active && <View style={styles.timelinePulse} />}
                    </View>
                    {idx < 3 && <View style={[styles.timelineLine, t.done ? styles.timelineLineDone : null]} />}
                  </View>
                  <View style={styles.timelineRight}>
                    <Text style={[
                      styles.timelineTitleText,
                      t.done ? styles.timelineTextDoneColor : null,
                      t.active ? styles.timelineTextActiveColor : null
                    ]}>{t.title}</Text>
                    <Text style={styles.timelineDescText}>{t.desc}</Text>
                  </View>
                </View>
              ))}
            </View>

            <Button
              title={isSubmittingApplication ? "Submitting..." : "Enter App Sandbox Dashboard"}
              onPress={async () => {
                if (isSubmittingApplication) return;
                setIsSubmittingApplication(true);
                try {
                  await onComplete({
                    fullName,
                    email,
                    phoneNumber,
                    phoneToken,
                    dob,
                    gender,
                    profilePic,
                    selectedCatIds,
                    selectedSubs,
                    experience,
                    languages,
                    prefArea,
                    vehicleNumber,
                    vehicleType,
                    address,
                    city,
                    state,
                    pincode,
                    aadhaarNumber,
                    panNumber,
                    bankInfo: {
                      accHolder,
                      bankName,
                      accNumber,
                      ifsc
                    },
                    docs
                  });
                } finally {
                  // Only reaches here if onComplete failed and stayed on this
                  // screen (success navigates to Dashboard, unmounting this
                  // screen first) — re-enable the button so the worker can
                  // retry instead of being stuck on "Submitting...".
                  setIsSubmittingApplication(false);
                }
              }}
              variant="primary"
              size="lg"
              loading={isSubmittingApplication}
              disabled={isSubmittingApplication}
              style={{ width: '100%', marginTop: 20 }}
            />
          </View>
        )}

        {/* Standard flow actions (Continue / Next) */}
        {currentStep < 7 && (
          <View style={styles.actionRow}>
            <Button
              title={isCheckingStep1 ? "Checking..." : currentStep === 6 ? "Submit Application" : "Save & Continue"}
              onPress={handleNextStep}
              variant="primary"
              size="lg"
              style={styles.continueBtn}
              loading={isCheckingStep1}
              disabled={isCheckingStep1}
            />
          </View>
        )}

      </KeyboardAwareScrollView>

      {/* Step 1: the SMS code for the mobile number (partner sign-up SMS). */}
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
            <Text style={styles.phoneOtpTitle}>Verify your mobile number</Text>
            <Text style={styles.phoneOtpSub}>Enter the 6-digit code sent by SMS to +91 {phoneNumber.trim()}</Text>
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
              title="Verify & Continue"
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
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    zIndex: 2,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primaryLight,
  },
  backBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: 0.2,
  },
  progressContainer: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  stepTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 10,
    letterSpacing: 0.1,
  },
  stepDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
    marginBottom: 16,
    lineHeight: 19,
  },
  formCard: {
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4,
  },
  
  // Step 1: Personal
  profileUploadWrapper: {
    alignItems: 'center',
    marginBottom: 20,
  },
  profileCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: COLORS.borderLight,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 8,
    borderStyle: 'dashed',
  },
  profileEmoji: {
    fontSize: 50,
  },
  profileUploadText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primaryDark,
    marginTop: 2,
  },
  profileReqText: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  dropdownLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  requiredAsterisk: {
    color: COLORS.danger,
    fontWeight: '700',
  },
  vehicleTypePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: COLORS.background,
    marginRight: 6,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  vehicleTypePillActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  vehicleTypePillText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  vehicleTypePillTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  eligibilityText: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4,
  },
  eligibilityTextOk: {
    color: COLORS.success,
  },
  eligibilityTextBad: {
    color: COLORS.danger,
  },
  genderRow: {
    flexDirection: 'row',
    height: 48,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#F8FAFC',
  },
  genderBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderBtnActive: {
    backgroundColor: COLORS.primary,
  },
  genderBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  genderBtnTextActive: {
    color: COLORS.textOnPrimary,
  },

  // Step 2: Work Selection
  fieldLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  catCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.borderLight,
    marginVertical: 5,
    position: 'relative',
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  catCardActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 3,
  },
  catCheckBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catIconBadge: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  catIconBadgeActive: {},
  catIcon: {
    fontSize: 26,
    marginBottom: 6,
  },
  catName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  catNameActive: {
    color: COLORS.primaryDark,
  },
  subGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  subCategoryGroupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  subCategoryGroupHeader: {
    alignSelf: 'flex-start',
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
    backgroundColor: COLORS.primaryLight,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden',
  },
  selectAllBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  selectAllBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  subCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: COLORS.borderLight,
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  subCardActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 1,
  },
  subText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  subTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },

  // Step 3: Services
  categoryBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  categoryBadgeDivider: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginHorizontal: 8,
  },
  subTitleText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  sectionHeading: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 10,
  },
  srvSelectRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1.5,
    borderColor: COLORS.borderLight,
    borderRadius: 12,
    marginVertical: 6,
    backgroundColor: '#F8FAFC',
  },
  srvSelectRowActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  srvLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: COLORS.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  checkboxActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  checkboxTick: {
    color: COLORS.textOnPrimary,
    fontSize: 12,
    fontWeight: '900',
  },
  srvDetails: {
    flex: 1,
  },
  srvName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  srvDur: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  srvRight: {
    alignItems: 'flex-end',
  },
  srvPrice: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  srvPayoutLabel: {
    fontSize: 9,
    color: COLORS.textMuted,
    marginTop: 1,
  },

  // Step 4: Bank
  bankSecurityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.accentLight,
    padding: 12,
    borderRadius: 12,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  bankSecurityText: {
    fontSize: 11,
    color: '#1E3A8A',
    fontWeight: '600',
    flex: 1,
  },

  // Step 5: Documents
  uploadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: COLORS.borderLight,
  },
  uploadInfo: {
    flex: 1,
    paddingRight: 10,
  },
  uploadLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  uploadStatus: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  uploadBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primary,
    backgroundColor: 'transparent',
  },
  uploadBtnActive: {
    borderColor: COLORS.border,
    backgroundColor: COLORS.borderLight,
  },
  uploadBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
    marginLeft: 4,
  },
  uploadBtnTextActive: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },

  // Step 7: Review & Submit
  summaryCard: {
    padding: 14,
    borderRadius: 14,
    marginVertical: 5,
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderColor: COLORS.borderLight,
    paddingBottom: 8,
    marginBottom: 8,
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  editBtn: {
    fontSize: 12,
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  summaryBody: {
    paddingVertical: 2,
  },
  summaryText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginVertical: 3,
  },
  summaryVal: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  summaryValSuccess: {
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  summaryValPending: {
    fontWeight: '700',
    color: COLORS.warning,
  },
  consentRow: {
    marginVertical: 14,
    paddingHorizontal: 4,
  },
  consentText: {
    fontSize: 11,
    color: COLORS.textMuted,
    lineHeight: 16,
    textAlign: 'center',
  },

  // Step 8: Application Submitted Timeline
  successScreen: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  successBadge: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  successEmoji: {
    fontSize: 36,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  successSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    paddingHorizontal: 16,
    lineHeight: 20,
    marginBottom: 20,
  },
  timelineContainer: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    marginBottom: 10,
  },
  timelineRow: {
    flexDirection: 'row',
    minHeight: 65,
  },
  timelineLeft: {
    alignItems: 'center',
    marginRight: 16,
  },
  timelineCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineCircleDone: {
    backgroundColor: COLORS.primary,
  },
  timelineCircleActive: {
    backgroundColor: COLORS.primaryLight,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  timelineCirclePending: {
    backgroundColor: COLORS.borderLight,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  timelineTick: {
    color: COLORS.textOnPrimary,
    fontSize: 12,
    fontWeight: 'bold',
  },
  timelinePulse: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    backgroundColor: COLORS.border,
    marginVertical: 4,
  },
  timelineLineDone: {
    backgroundColor: COLORS.primary,
  },
  timelineRight: {
    flex: 1,
    paddingBottom: 12,
  },
  timelineTitleText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  timelineTextDoneColor: {
    color: COLORS.textPrimary,
  },
  timelineTextActiveColor: {
    color: COLORS.primaryDark,
  },
  timelineDescText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },

  // Continuing buttons
  actionRow: {
    marginTop: 10,
  },
  continueBtn: {
    width: '100%',
  },
  // Custom Styles for Dropdown, Auto-detect Location and Progress bars
  locationDetectBtn: {
    backgroundColor: COLORS.primaryLight,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(16, 185, 129, 0.2)',
  },
  locationDetectBtnText: {
    color: COLORS.primaryDark,
    fontSize: 13,
    fontWeight: '700',
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
  },
  dropdownTriggerText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  dropdownTriggerPlaceholder: {
    color: COLORS.textMuted,
    fontSize: 14,
  },
  dropdownArrow: {
    color: COLORS.textMuted,
    fontSize: 10,
  },
  dropdownMenu: {
    marginTop: 6,
    backgroundColor: COLORS.surface,
    borderColor: COLORS.borderLight,
    borderWidth: 1,
    borderRadius: 12,
    padding: 6,
    maxHeight: 180,
    zIndex: 10,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  dropdownItemText: {
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  dropdownItemTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  dropdownItemCheck: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  inlineDetectBtn: {
    position: 'absolute',
    right: 6,
    top: 32,
    height: 50,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  inlineDetectBtnText: {
    color: COLORS.primaryDark,
    fontSize: 13,
    fontWeight: '700',
  },
  miniProgressBarBg: {
    height: 4,
    backgroundColor: COLORS.border,
    borderRadius: 2,
    width: 120,
    marginTop: 6,
  },
  miniProgressBarFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 2,
  },
  // Date Picker Styles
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
  datePickerContainer: {
    marginVertical: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    overflow: 'hidden',
  },
  datePickerCard: {
    padding: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
  },
  datePickerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: 10,
  },
  datePickerGrid: {
    flexDirection: 'row',
    height: 150,
  },
  datePickerCol: {
    flex: 1,
    alignItems: 'center',
    borderRightWidth: 1,
    borderColor: COLORS.borderLight,
  },
  datePickerColHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  datePickerScroll: {
    width: '100%',
  },
  datePickerItem: {
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  datePickerItemActive: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 6,
  },
  datePickerItemText: {
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  datePickerItemTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '800',
  },
  datePickerActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    borderTopWidth: 1,
    borderColor: COLORS.borderLight,
    paddingTop: 10,
  },
  datePickerCancelBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  datePickerCancelBtnText: {
    color: COLORS.textSecondary,
    fontWeight: '600',
    fontSize: 13,
  },
  datePickerConfirmBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  datePickerConfirmBtnText: {
    color: COLORS.textOnPrimary,
    fontWeight: '700',
    fontSize: 13,
  },
  miniDocThumbnail: {
    width: 30,
    height: 20,
    borderRadius: 3,
    marginLeft: 8,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  miniDocPdfBadge: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primaryLight,
  },
  reviewDocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4,
  },
  reviewDocThumbnail: {
    width: 48,
    height: 36,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  reviewDocThumbnailEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
  },
  reviewDocLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
});
