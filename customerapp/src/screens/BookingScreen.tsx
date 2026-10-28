import React, { useState, useEffect, useRef } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet, Alert, Modal, ActivityIndicator, DeviceEventEmitter, Linking } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { getDeviceLocation } from '../lib/deviceLocation';
import { loadAddressesFromStorage, AddressItem, formatGeocodedAddress } from '../utils/addressManager';
import { SERVICE_IMAGES } from '../constants/mockData';
import { resolveImageUrl, resolveThumbnailUrl } from '../api/client';
import { isCouponUsable, newCheckoutId } from '../lib/coupons';
import { useSubServiceOptions, resolveEffectivePricing, normalizeSubServiceName, maxRewardCoins } from '../lib/subServiceCatalog';
import useResponsive from '../lib/useResponsive';
import ErrorBoundary from '../components/ErrorBoundary';
import { BackButton } from '../components/BackButton';
import { findTimePricingRule, applyTimePricing, TimePricingRule } from '../lib/timePricing';
import { TaxesAndFees } from '../components/TaxesAndFees';
import { useWalletOffers } from '../lib/useWalletOffers';
import { pickWalletOffer, walletDiscountFor, walletOfferLabel, walletOfferTerms } from '../lib/walletOffers';
import { resolveAdvanceAmount } from '../lib/advancePayment';
import { paymentChargeFor, paymentChargeBadge, paymentChargeLabel } from '../lib/paymentCharges';
import { track } from '../lib/analytics';

const MONTH_NAMES_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const TIME_SLOTS = [
  '08:00 AM',
  '09:00 AM',
  '10:00 AM',
  '11:00 AM',
  '12:00 PM',
  '01:00 PM',
  '02:00 PM',
  '03:00 PM',
  '04:00 PM',
  '05:00 PM',
  '06:00 PM',
  '07:00 PM',
  '08:00 PM'
];

const BOOKING_TIME_SLOTS = [
  '7:00 AM', '7:30 AM', '8:00 AM', '8:30 AM', '9:00 AM', '9:30 AM',
  '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', '12:00 PM', '12:30 PM',
  '1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM', '3:00 PM', '3:30 PM',
  '4:00 PM', '4:30 PM', '5:00 PM', '5:30 PM', '6:00 PM', '6:30 PM',
  '7:00 PM', '7:30 PM', '8:00 PM'
];

const getInitialDateStr = () => {
  const d = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d.getDate()} ${months[d.getMonth()]}, ${d.getFullYear()}`;
};

const getInitialTimeStr = () => {
  const d = new Date();
  let hours = d.getHours() + 1; // Default to next hour
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12; // the hour '0' should be '12'
  return `${hours}:00 ${ampm}`;
};

const isTimeInPast = (slotStr?: string) => {
  if (!slotStr || typeof slotStr !== 'string') return false;
  const match = slotStr.match(/^(\d+):(\d+)\s*(AM|PM)$/i);
  if (!match) return false;
  
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const ampm = match[3].toUpperCase();
  
  if (ampm === 'PM' && hours < 12) {
    hours += 12;
  } else if (ampm === 'AM' && hours === 12) {
    hours = 0;
  }
  
  const now = new Date();
  const currentHours = now.getHours();
  const currentMinutes = now.getMinutes();
  
  if (hours < currentHours) {
    return true;
  } else if (hours === currentHours) {
    return minutes < currentMinutes;
  }
  return false;
};

// Was local to this screen; promoted to utils/addressManager.ts as
// formatGeocodedAddress so every screen that reverse-geocodes GPS
// coordinates (Home, Address, DeliveryFlow, RentalsPost) builds the same
// genuinely complete address instead of each having its own, different,
// incomplete version.
const buildFullAddressFromGeocode = formatGeocodedAddress;

export const BookingScreen: React.FC<RootStackScreenProps<'Booking'>> = ({ route, navigation }) => {
  // Had zero tablet handling — every row/card stretched full-bleed edge to
  // edge on a tablet with fixed-size thumbnails, leaving awkward empty
  // space. Cap and center the main content column on tablets instead.
  const { isTablet, layout } = useResponsive();
  const params = (route.params || {}) as any;
  const { workerId, formRequirements } = params;
  const { user, selectedWorker, addBooking, deductWalletFunds, revertWalletDeduction, walletBalance, rewardCoins, location, userCoordinates, setUserCoordinates, selectedSubcategory: storeSubcategory, subcategories, cart, coupons, loadCoupons, validateCoupon, paymentCharges, codEnabled, loadPlatformSettings, timePricingRules } = useStore(
    useShallow((state) => ({
      user: state.user,
      selectedWorker: state.selectedWorker,
      addBooking: state.addBooking,
      deductWalletFunds: state.deductWalletFunds,
      revertWalletDeduction: state.revertWalletDeduction,
      walletBalance: state.walletBalance,
      rewardCoins: state.rewardCoins,
      location: state.location,
      userCoordinates: state.userCoordinates,
      setUserCoordinates: state.setUserCoordinates,
      selectedSubcategory: state.selectedSubcategory,
      subcategories: state.subcategories || [],
      cart: state.cart,
      coupons: state.coupons,
      loadCoupons: state.loadCoupons,
      validateCoupon: state.validateCoupon,
      paymentCharges: state.paymentCharges,
      codEnabled: state.codEnabled,
      loadPlatformSettings: state.loadPlatformSettings,
      timePricingRules: state.timePricingRules,
    }))
  );
  const { t, tName } = useTranslation();
  const insets = useSafeAreaInsets();

  const selectedSubcategory = storeSubcategory || (params.subcategoryId ? (subcategories || []).find((s: any) => s.id === params.subcategoryId) : null);
  const worker = workerId === 'broadcast' ? null : selectedWorker;

  // Sub-service (e.g. "Gas Refilling" under "AC & Cooling Services") pricing
  // overrides — a specific sub-service's own GST/convenience/platform
  // fee/price previously had no effect on what was actually charged; every
  // booking used the parent subcategory's rate regardless of which option
  // was picked. subServicePreference is only ever a display name (no real
  // id is threaded through the selection flow), so the match here is by
  // name, same as ServiceFormScreen already keys its image lookup by name.
  const earlySubcategoryId = worker?.subcategories?.[0]?.id || selectedSubcategory?.id || params?.subcategoryId;
  const subServiceOptions = useSubServiceOptions(earlySubcategoryId);
  const matchedSubServiceRow = formRequirements?.subServicePreference && subServiceOptions?.rowsByName
    ? subServiceOptions.rowsByName[normalizeSubServiceName(formRequirements.subServicePreference)]
    : undefined;
  // Falls back to the raw subcategory untouched whenever no sub-service was
  // selected, or the selected one left a field blank (inherit parent) —
  // resolveEffectivePricing handles both the same way.
  const pricing = resolveEffectivePricing(matchedSubServiceRow, worker?.subcategories?.[0] || selectedSubcategory);

  const getNext7Days = () => {
    const days = [];
    const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const monthNamesShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      
      let label = weekdays[d.getDay()];
      if (i === 0) label = 'Today';
      else if (i === 1) label = 'Tomorrow';
      
      days.push({
        dayNum: d.getDate(),
        month: monthNamesShort[d.getMonth()],
        label,
        formattedDate: `${d.getDate()} ${monthNamesShort[d.getMonth()]} ${d.getFullYear()}`
      });
    }
    return days;
  };

  // Form Fields State
  const [date, setDate] = useState(() => {
    if (params.date === 'Tomorrow') {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${d.getDate()} ${months[d.getMonth()]}, ${d.getFullYear()}`;
    }
    return params.date || getInitialDateStr();
  });
  const [time, setTime] = useState(() => {
    const passed = params.time;
    if (passed) {
      if (passed.includes('-')) {
        const start = passed.split('-')[0].trim();
        const parts = start.split(':');
        if (parts[0].length === 1) {
          return `0${start}`;
        }
        return start;
      }
      return passed;
    }
    return getInitialTimeStr();
  });
  // `time` always has a value (an auto-computed "next hour" default, or a
  // passed-in param) even if the user never actually touched the slot
  // picker — this tracks whether it was a real, explicit choice, so
  // handleConfirmBooking can require one instead of silently proceeding on
  // the default. A slot passed in via params (e.g. re-editing an existing
  // booking) counts as already selected.
  const [hasSelectedTime, setHasSelectedTime] = useState(() => !!params.time);
  // The bill is one "Total Bill" row until it is tapped open.
  const [isBillOpen, setIsBillOpen] = useState(false);
  const [address, setAddress] = useState(location || '');
  const [notes, setNotes] = useState('');
  const [showAddressPicker, setShowAddressPicker] = useState(false);
  const [savedAddressesList, setSavedAddressesList] = useState<AddressItem[]>([]);
  const [isLocatingAddress, setIsLocatingAddress] = useState(false);
  const initialDuration = formRequirements?.durationValue 
    ? `${formRequirements.durationValue} ${t(formRequirements.durationType || 'days') || formRequirements.durationType}`
    : '8 Hours';
  const [] = useState(initialDuration);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Wallet' | 'COD'>('UPI');
  const walletOffers = useWalletOffers();

  const [priorityFee, setPriorityFee] = useState<number>(0);
  const [customFee, setCustomFee] = useState<string>('');
  const [isCustomFeeFocus, setIsCustomFeeFocus] = useState(false);
  const [serviceQuantity, setServiceQuantity] = useState(1);

  // Modal Dialog states
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [isTimePickerOpen, setIsTimePickerOpen] = useState(false);
  const [currentMonthDate, setCurrentMonthDate] = useState(new Date());

  // Payment states
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

  // Coupon State
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any | null>(null);
  const [couponError, setCouponError] = useState('');
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);

  // Reward Coins State
  const [useCoins, setUseCoins] = useState(false);

  // If the user selects today, ensure the selected time slot is not in the past.
  // If it is, auto-select the first available future slot.
  useEffect(() => {
    const isToday = date.replace(/,/g, '').trim() === getInitialDateStr().replace(/,/g, '').trim();
    if (isToday && isTimeInPast(time)) {
      const firstAvailable = BOOKING_TIME_SLOTS.find(slot => !isTimeInPast(slot));
      if (firstAvailable) {
        setTime(firstAvailable);
      }
    }
  }, [date]);

  // Shared by both the slot grid (show a "no slots today" message instead
  // of a grid of all-disabled chips) and handleConfirmBooking (block
  // proceeding rather than letting the auto-correct effect above leave a
  // stale past `time` in place when there's genuinely nothing left to
  // auto-correct to).
  const isSelectedDateToday = date.replace(/,/g, '').trim() === getInitialDateStr().replace(/,/g, '').trim();
  const allTodaySlotsPast = isSelectedDateToday && BOOKING_TIME_SLOTS.every(isTimeInPast);

  // App Analytics: the checkout page for a service was opened.
  useEffect(() => {
    const sub = worker?.subcategories?.[0] || selectedSubcategory;
    track('booking_started', sub?.name || 'Service', { subcategoryId: sub?.id || params.subcategoryId || null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadPlatformSettings();
    if (coupons.length === 0) {
      loadCoupons();
    }
  }, []);

  const handleApplyCoupon = async (codeToApply?: string) => {
    const code = codeToApply || couponCode;
    if (!code.trim()) return;
    setIsApplyingCoupon(true);
    setCouponError('');
    try {
      const categoryId = worker?.subcategories?.[0]?.categoryId || selectedSubcategory?.categoryId;
      const subcategoryId = worker?.subcategories?.[0]?.id || selectedSubcategory?.id;
      
      // The same base the bill below is built on (see baseAmount): the rate
      // after the service's own discount, times duration, workers and
      // quantity. This used to ignore the quantity and the discount, and
      // multiplied by 7 or 30 for weeks/months, so a percentage coupon and
      // the minimum-order check were worked out on a different amount from
      // the one charged.
      const rate = (worker && worker.pricePerDay) ? worker.pricePerDay : (pricing?.price || 500);
      const serviceDiscount = pricing?.discount
        ? (pricing.discountType === 'flat' ? pricing.discount : (rate * pricing.discount) / 100)
        : 0;
      const timedRate = applyTimePricing(Math.max(0, rate - serviceDiscount), findTimePricingRule(timePricingRules, time, categoryId));
      const orderBase = timedRate * (formRequirements?.durationValue || 1) * (formRequirements?.numWorkers || 1) * serviceQuantity;

      const res = await validateCoupon(code, orderBase, categoryId, subcategoryId);
      setAppliedCoupon({ ...res, code: code });
      setCouponCode(code);
    } catch (err: any) {
      setCouponError(err?.message || 'Invalid coupon');
      setAppliedCoupon(null);
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  // Changing the quantity changes what the coupon is worth, so an applied
  // coupon is checked again.
  const appliedCode: string | undefined = appliedCoupon?.code;
  useEffect(() => {
    if (appliedCode) handleApplyCoupon(appliedCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceQuantity]);

  const handleRemoveCoupon = () => {
    setCouponCode('');
    setAppliedCoupon(null);
    setCouponError('');
  };

  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'UPI' | 'Wallet' | 'COD'>('UPI');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentStep] = useState<'init' | 'processing' | 'success'>('init');

  // The booking's lat/lng (what the worker sees pinned on their map) must match
  // whichever address text ends up being shown here — otherwise the worker can
  // get a marker at the customer's last unrelated GPS fix while the text says
  // a completely different area (e.g. address reads "Kukatpally" but the pin
  // sits wherever userCoordinates was last set, such as a stale/default fix).
  // Tracks whether userCoordinates is actually known to correspond to the
  // CURRENT address text — was previously implicit (silently left stale on
  // any geocode failure/empty result, with nothing on screen showing it).
  // Starts false only once the user actually edits the field by hand; a
  // pre-filled/selected address is trusted until they touch it.
  const [addressCoordsUnresolved, setAddressCoordsUnresolved] = useState(false);

  const resolveCoordsForAddress = async (addr: string) => {
    try {
      const results = await Location.geocodeAsync(addr);
      if (results && results.length > 0) {
        setUserCoordinates({ latitude: results[0].latitude, longitude: results[0].longitude });
        setAddressCoordsUnresolved(false);
      }
      // Empty result — genuinely couldn't resolve it, leave the unresolved
      // flag as-is (already true from handleAddressChange) instead of
      // pretending the old coordinates still match this new text.
    } catch (e) {
      console.log('Error geocoding selected address in BookingScreen: ', e);
    }
  };

  const addressEditTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleAddressChange = (text: string) => {
    setAddress(text);
    if (addressEditTimeoutRef.current) clearTimeout(addressEditTimeoutRef.current);
    // Skip tiny/partial input — avoid geocoding on every keystroke of a short edit.
    if (!text || text.trim().length < 8) return;
    setAddressCoordsUnresolved(true);
    addressEditTimeoutRef.current = setTimeout(() => resolveCoordsForAddress(text), 800);
  };

  const handleSelectSavedAddress = (addr: AddressItem) => {
    setAddress(addr.subtitle);
    if (addr.lat != null && addr.lng != null) {
      setUserCoordinates({ latitude: addr.lat, longitude: addr.lng });
    } else {
      resolveCoordsForAddress(addr.subtitle);
    }
    setShowAddressPicker(false);
  };

  const handleUseCurrentLocationForBooking = async () => {
    if (isLocatingAddress) return;
    setIsLocatingAddress(true);
    try {
      const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        // Once denied, the OS never shows its permission dialog again —
        // requesting it just returns "denied" immediately. canAskAgain is
        // false in exactly that case, so send the user to Settings instead
        // of repeating an error this button could otherwise never recover
        // from.
        if (!canAskAgain) {
          Alert.alert(
            'Location Access Needed',
            'Location access is turned off for this app. Please enable it in your phone\'s Settings to use this feature.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
            ]
          );
        } else {
          Alert.alert('Permission Required', 'Location permission is needed to use your current location.');
        }
        return;
      }
      // A recent cached fix from the OS returns near-instantly; only fall
      // back to a brand new GPS fix (can take several seconds) when there's
      // no cache at all.
      let loc = await getDeviceLocation();
      setUserCoordinates({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
      const geocode = await Location.reverseGeocodeAsync({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
      if (geocode && geocode.length > 0) {
        const liveAddr = buildFullAddressFromGeocode(geocode[0]);
        if (liveAddr) setAddress(liveAddr);
      }
      setShowAddressPicker(false);
    } catch (e) {
      Alert.alert('Error', 'Could not fetch your current location. Please check your location settings.');
    } finally {
      setIsLocatingAddress(false);
    }
  };

  useEffect(() => {
    const loadFullAddress = async () => {
      try {
        const saved = await loadAddressesFromStorage();
        setSavedAddressesList(saved);
        const fullAddr = await AsyncStorage.getItem('selected_full_address');

        if (fullAddr && fullAddr.trim().length > 0) {
          setAddress(fullAddr);
          const match = saved.find(a => a.subtitle === fullAddr);
          if (match?.lat != null && match?.lng != null) {
            setUserCoordinates({ latitude: match.lat, longitude: match.lng });
          } else {
            await resolveCoordsForAddress(fullAddr);
          }
          return;
        }

        if (saved.length > 0) {
          const def = saved.find(a => a.isDefault) || saved[0];
          if (def && def.subtitle) {
            setAddress(def.subtitle);
            if (def.lat != null && def.lng != null) {
              setUserCoordinates({ latitude: def.lat, longitude: def.lng });
            } else {
              await resolveCoordsForAddress(def.subtitle);
            }
            return;
          }
        }

        // Live GPS Auto-fetch — only if permission was already granted.
        // This used to call requestForegroundPermissionsAsync() here, which
        // pops the native OS permission dialog unprompted on mount, before
        // the user has done anything. Deny that and the real "Use Current
        // Location" button breaks permanently, since the OS won't show its
        // dialog again — it just returns "denied" immediately from then on.
        // getForegroundPermissionsAsync() only checks status, never prompts.
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status === 'granted') {
          let loc = await getDeviceLocation();
          setUserCoordinates({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
          const geocode = await Location.reverseGeocodeAsync({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
          if (geocode && geocode.length > 0) {
            const liveAddr = buildFullAddressFromGeocode(geocode[0]);
            if (liveAddr) {
              setAddress(liveAddr);
              return;
            }
          }
        }
      } catch (e) {
        console.log('Error loading full address in BookingScreen: ', e);
      }
    };
    loadFullAddress();
  }, []);

  if (!worker && workerId !== 'broadcast') {
    return (
      <SafeAreaView className="flex-1 bg-white justify-center items-center">
        <Text className="text-slate-500 font-bold">{t('worker_profile_not_found')}</Text>
      </SafeAreaView>
    );
  }

  const durationFactor = formRequirements?.durationValue || 1;
  const workersFactor = formRequirements?.numWorkers || 1;
  
  // pricing.price/discount reflect the selected sub-service's own override
  // when it set one, otherwise the parent subcategory's — but only for the
  // "book any available worker" (broadcast) path. A directly-selected
  // worker's own pricePerDay still takes priority over both, unchanged from
  // before.
  const baseWorkerRate = (worker && worker.pricePerDay) ? worker.pricePerDay : (pricing?.price || 500);
  let discountAmount = 0;
  if (pricing?.discount) {
    if (pricing.discountType === 'flat') {
      discountAmount = pricing.discount;
    } else {
      discountAmount = (baseWorkerRate * pricing.discount) / 100;
    }
  }
  const effectiveWorkerRate = Math.max(0, baseWorkerRate - discountAmount);

  // Admin's time-based pricing (Settings > Time-Based Pricing): the period
  // the chosen time slot falls in raises or lowers the rate; a time no
  // period covers is charged the normal price. The backend checks the
  // booking against the same rule (backend/src/lib/timePricing.ts).
  const timePricingCategoryId = (worker?.subcategories?.[0] || selectedSubcategory)?.categoryId;
  const timePricingRule = findTimePricingRule(timePricingRules, time, timePricingCategoryId);
  const timedWorkerRate = applyTimePricing(effectiveWorkerRate, timePricingRule);
  const timePricingAdjustment = (timedWorkerRate - effectiveWorkerRate) * durationFactor * workersFactor * serviceQuantity;
  const describeTimeRule = (rule: TimePricingRule) =>
    rule.adjustType === 'flat'
      ? `${rule.adjustValue >= 0 ? '+' : '-'}₹${Math.abs(rule.adjustValue)}`
      : `${rule.adjustValue >= 0 ? '+' : '-'}${Math.abs(rule.adjustValue)}%`;

  const baseAmount = timedWorkerRate * durationFactor * workersFactor * serviceQuantity;
  const totalDiscount = discountAmount * durationFactor * workersFactor * serviceQuantity;

  const subcategory = worker?.subcategories?.[0] || selectedSubcategory;
  const isSkilled = subcategory?.categoryId === 'skilled-professionals' ||
                    (subcategory?.categoryId === 'apartment-community' &&
                     ['apt-electrician', 'apt-plumbing', 'apt-ac'].includes(subcategory?.id || ''));

  const gstRate = pricing?.gstRate ?? 18;
  const gstType = pricing?.gstType ?? 'percent';
  const convenienceRate = pricing?.convenienceRate ?? 10;
  const convenienceType = pricing?.convenienceType ?? 'percent';
  const insuranceFeeVal = pricing?.insuranceFee ?? 0;
  const insuranceType = pricing?.insuranceType ?? 'flat';
  const platformFeeVal = pricing?.platformFee ?? 0;
  const platformFeeType = pricing?.platformFeeType ?? 'flat';
  const visitationFeeVal = pricing?.visitationFee ?? 0;
  const chargesType = pricing?.chargesType ?? 'Inclusive';

  // rate/amount + type ("percent" of base, or a flat rupee amount) — same
  // convention and same resolveFeeAmount logic the backend independently
  // re-validates this against in bookings.ts, so the two never disagree on
  // what a given rate actually means.
  const resolveFee = (rate: number, type: string, base: number) => (type === 'flat' ? rate : base * (rate / 100));

  // Both branches computed convenience/insurance/platform identically off
  // baseAmount — chargesType only ever changed whether GST was charged on
  // top of those fees ('Exclusive', already correct) or on the raw base
  // alone ('Inclusive'/default, undercharging GST and eating the difference
  // out of the platform's own margin instead of collecting it from the
  // customer). Collapsed to one path using the correct formula everywhere,
  // since there was never a real reason for the two to differ.
  const convenienceFeeAmount = resolveFee(convenienceRate, convenienceType, baseAmount);
  const insuranceFeeAmount = resolveFee(insuranceFeeVal, insuranceType, baseAmount);
  const platformFeeAmount = resolveFee(platformFeeVal, platformFeeType, baseAmount);
  const visitationFeeAmount = Number(visitationFeeVal || 0);
  const subtotal = baseAmount + convenienceFeeAmount + insuranceFeeAmount + platformFeeAmount + visitationFeeAmount;
  const gstAmount = resolveFee(gstRate, gstType, subtotal);
  // Admin's charge for the payment method chosen (Settings > Payments), on
  // the bill before coupons and offers. Cash on Delivery's is its COD fee.
  const methodCharge = paymentChargeFor(paymentCharges, selectedPaymentMethod, subtotal + gstAmount + priorityFee);
  let finalAmount = subtotal + gstAmount + priorityFee + methodCharge;

  const couponDiscountAmount = appliedCoupon?.discountAmount || 0;
  // Deduct coins if toggled
  // Capped the same way as the cart. This used to deduct the whole coin
  // balance, which the server rejects above 10% of the booking total.
  const totalBeforeCoins = Math.max(0, finalAmount - couponDiscountAmount);
  const maxCoinsToUse = maxRewardCoins(rewardCoins, baseAmount, totalBeforeCoins);
  const coinsDiscount = useCoins ? maxCoinsToUse : 0;
  finalAmount = Math.max(0, totalBeforeCoins - coinsDiscount);

  // The offer admin set for paying this service by wallet (Settings >
  // Wallet). It is always shown next to Wallet in the payment list, and
  // comes off the bill once Wallet is the method chosen. The payment
  // method's own charge is not part of what it is worked out on.
  const walletOfferBill = Math.max(0, finalAmount - methodCharge);
  const walletOffer = pickWalletOffer(
    walletOffers,
    {
      categoryId: worker?.subcategories?.[0]?.categoryId || selectedSubcategory?.categoryId,
      subcategoryId: worker?.subcategories?.[0]?.id || selectedSubcategory?.id,
    },
    walletOfferBill,
  );
  const walletOfferSaving = walletDiscountFor(walletOffer, walletOfferBill);
  const walletDiscount = selectedPaymentMethod === 'Wallet' ? walletOfferSaving : 0;
  finalAmount = Math.max(0, Math.round((finalAmount - walletDiscount) * 100) / 100);

  // The advance admin set for this service (Catalog), once per booking. With
  // Cash on Delivery it is paid online now and the rest in cash after the
  // service; paying online or by wallet pays everything now, which covers
  // it. The backend refuses a Cash booking of this service without it.
  const serviceAdvance = resolveAdvanceAmount(pricing);
  const codAdvance = selectedPaymentMethod === 'COD' ? Math.min(serviceAdvance, finalAmount) : 0;
  const codAfterService = Math.max(0, Math.round((finalAmount - codAdvance) * 100) / 100);

  // Calendar Math Helpers
  const year = currentMonthDate.getFullYear();
  const month = currentMonthDate.getMonth();
  const firstDayIndex = new Date(year, month, 1).getDay(); // Offset day (e.g. 3 = Wednesday)
  const daysCount = new Date(year, month + 1, 0).getDate();
  const daysArray = Array.from({ length: daysCount }, (_, i) => i + 1);
  const offsetArray = Array.from({ length: firstDayIndex }, () => null);
  const gridCells = [...offsetArray, ...daysArray];

  const handlePrevMonth = () => {
    setCurrentMonthDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonthDate(new Date(year, month + 1, 1));
  };

  const isDaySelected = (day: number) => {
    const selected = new Date(date);
    if (isNaN(selected.getTime())) return false;
    return (
      selected.getDate() === day &&
      selected.getMonth() === month &&
      selected.getFullYear() === year
    );
  };

  const handleSelectDay = (day: number) => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    setDate(`${day} ${months[month]}, ${year}`);
    setHasSelectedTime(false);
    setIsDatePickerOpen(false);
  };

  const handleConfirmBooking = () => {
    if (allTodaySlotsPast) {
      Alert.alert('No Slots Available', 'There is no slots for today. Please choose a different date.');
      return;
    }
    if (!hasSelectedTime) {
      Alert.alert('Select a Time Slot', 'Please select a time slot to continue.');
      return;
    }
    // Re-check the SPECIFIC selected slot, not just "something was picked" —
    // hasSelectedTime only proves a tap happened at some point; the user can
    // dawdle on this screen past that slot's actual time before confirming.
    if (isSelectedDateToday && isTimeInPast(time)) {
      Alert.alert('Time Slot Expired', 'The time slot you selected has passed. Please choose another slot.');
      setHasSelectedTime(false);
      return;
    }
    // Open the payment modal instead of directly booking
    setIsPaymentModalOpen(true);
  };

  const buildNewBookingData = (method: 'UPI' | 'Wallet' | 'COD', razorpayProof?: { orderId?: string; paymentId?: string; signature?: string }) => {
    const resolvedSubcategoryId = worker?.subcategories?.[0]?.id || selectedSubcategory?.id;
    if (!resolvedSubcategoryId) return null;
    const finalAddress = address?.trim() || location || (user as any)?.address || 'Service Location';
    return {
      subcategoryId: resolvedSubcategoryId,
      workerId: worker?.id || null,
      date: date,
      time: time,
      address: finalAddress,
      notes: notes.trim() || undefined,
      totalAmount: finalAmount,
      couponCode: appliedCoupon?.code,
      discountAmount: appliedCoupon?.discountAmount,
      coinsUsed: coinsDiscount,
      walletDiscount: method === 'Wallet' ? walletDiscount : 0,
      baseAmount: baseAmount,
      gstAmount: gstAmount,
      convenienceFee: convenienceFeeAmount,
      insuranceFee: insuranceFeeAmount,
      platformFee: platformFeeAmount,
      visitationFee: visitationFeeAmount,
      chargesType: chargesType,
      priorityFee: priorityFee,
      codFee: method === 'COD' ? methodCharge : 0,
      paymentFee: method === 'COD' ? 0 : methodCharge,
      checkoutId: newCheckoutId(),
      quantity: serviceQuantity,
      lat: userCoordinates?.latitude,
      lng: userCoordinates?.longitude,
      subServicePreference: formRequirements?.subServicePreference || null,
      paymentMethod: method,
      // Cash on Delivery only: the part paid online now (razorpayProof is its payment).
      advanceAmount: method === 'COD' ? codAdvance : 0,
      razorpayOrderId: razorpayProof?.orderId,
      razorpayPaymentId: razorpayProof?.paymentId,
      razorpaySignature: razorpayProof?.signature,
    };
  };

  // The booking is only ever created AFTER the online checkout reports a real success,
  // so cancelling or failing the payment never books anything. The signed
  // proof is forwarded to the create call, which independently re-verifies
  // it server-side. Used for a UPI payment of the whole bill, and for the
  // advance of a Cash on Delivery booking.
  const payOnlineThenBook = (amount: number, method: 'UPI' | 'COD') => {
    const orderId = `order_${Date.now()}`;
    const cleanup = () => {
      successSub.remove();
      failSub.remove();
      cancelSub.remove();
    };
    const successSub = DeviceEventEmitter.addListener(`PAYMENT_SUCCESS_${orderId}`, async (proof: any) => {
      cleanup();
      await executeFinalBooking(method, proof);
    });
    const failSub = DeviceEventEmitter.addListener(`PAYMENT_FAILED_${orderId}`, () => {
      cleanup();
      setIsProcessingPayment(false);
    });
    const cancelSub = DeviceEventEmitter.addListener(`PAYMENT_CANCELLED_${orderId}`, () => {
      cleanup();
      setIsProcessingPayment(false);
    });

    setIsProcessingPayment(false);

    navigation.navigate('PaymentCheckout', {
      amount: Math.round(amount * 100),
      bookingId: orderId,
    });
  };

  const handleProceedPayment = async () => {
    if (isProcessingPayment) return;
    setIsProcessingPayment(true);
    setPaymentMethod(selectedPaymentMethod);

    if (selectedPaymentMethod === 'COD') {
      setIsPaymentModalOpen(false);
      // A service that needs an advance: that part is paid online first.
      if (codAdvance > 0) {
        payOnlineThenBook(codAdvance, 'COD');
        return;
      }
      await executeFinalBooking('COD');
      return;
    }

    if (selectedPaymentMethod === 'Wallet') {
      const walletTxId = deductWalletFunds(finalAmount);
      if (!walletTxId) {
        setIsProcessingPayment(false);
        Alert.alert(
          t('insufficient_funds'),
          t('insufficient_funds_msg')
            .replace('{balance}', Number(walletBalance || 0).toFixed(2))
            .replace('{fee}', Number(finalAmount || 0).toFixed(2)),
          [{ text: t('ok') }]
        );
        return;
      }
      setIsPaymentModalOpen(false);
      await executeFinalBooking('Wallet', undefined, walletTxId);
      return;
    }

    setIsPaymentModalOpen(false);

    // UPI — the whole bill, marked Paid by the server once it re-verifies it.
    payOnlineThenBook(finalAmount, 'UPI');
  };

  const executeFinalBooking = async (method: 'UPI' | 'Wallet' | 'COD', razorpayProof?: { orderId?: string; paymentId?: string; signature?: string }, walletTxId?: string) => {
    // UPI comes back here via goBack() from PaymentCheckoutScreen with the
    // loading modal already switched off (it was turned off before that
    // screen opened, at handleProceedPayment above), so without this the
    // screen looked completely idle for however long the addBooking() call
    // below took, then jumped to LiveTracking with no warning.
    setIsProcessingPayment(true);
    const newBooking = buildNewBookingData(method, razorpayProof);
    if (!newBooking) {
      setIsProcessingPayment(false);
      if (walletTxId) revertWalletDeduction(finalAmount, walletTxId);
      Alert.alert('Error', 'Could not determine the service for this booking. Please go back and select a service again.');
      return;
    }

    try {
      const createdBooking = await addBooking(newBooking);
      if (createdBooking) {
        navigation.navigate('LiveTracking', { bookingId: createdBooking.id });
      } else {
        // Server never actually created the booking, but the wallet balance
        // shown locally was already optimistically decremented when the
        // user chose "Pay with Wallet" — the real deduction only happens
        // server-side inside the booking-creation transaction, so nothing
        // was actually charged here. Undo the local-only change or the
        // shown balance stays wrong until the next full refresh.
        if (walletTxId) revertWalletDeduction(finalAmount, walletTxId);
        Alert.alert('Error', 'Failed to create booking. Please try again.');
      }
    } catch (err: any) {
      console.error('Booking creation error:', err);
      if (walletTxId) revertWalletDeduction(finalAmount, walletTxId);
      const serverMsg = err?.response?.data?.message || err?.message || 'Server error creating booking. Please try again.';
      Alert.alert('Booking Error', serverMsg);
    } finally {
      setIsProcessingPayment(false);
    }
  };

  return (
    <ErrorBoundary fallbackTitle="Booking Details Error" onReset={() => navigation.goBack()}>
      <SafeAreaView className="flex-1 bg-white" edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
      
      {/* Header */}
      <View className="bg-white px-5 py-4 border-b border-slate-100/80 flex-row items-center justify-between" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <View className="flex-row items-center flex-1">
          <BackButton onPress={() => navigation.goBack()} style={{ marginRight: 16 }} />
          <Text className="text-slate-800 font-extrabold text-lg">{t('booking_details') === 'booking_details' ? 'Booking Details' : t('booking_details')}</Text>
        </View>

        <TouchableOpacity
          onPress={() => navigation.navigate('Cart')}
          className="p-2.5 rounded-full relative active:scale-95 ml-2"
          style={{ backgroundColor: '#1D4ED8' }}
        >
          <LucideIcon name="ShoppingCart" size={18} color="#FFFFFF" />
          {cart.length > 0 && (
            <View className="absolute -top-1 -right-1 bg-[#083281] w-5 h-5 rounded-full items-center justify-center border-2 border-white">
              <Text className="text-white text-[9px] font-bold">{cart.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        className="flex-1 px-5 pt-4 pb-28"
        style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}
        keyboardShouldPersistTaps="handled"
      >

        {/* Booking Form Card */}
        <View className="bg-white rounded-[28px] overflow-hidden border border-slate-100 shadow-sm mb-6">
          
          {/* Service name with Image (Touches top, bottom, and left sides of the card header zone) */}
          {(() => {
            const subcatId = String(selectedSubcategory?.id || '');
            // The sub-service being booked shows its own photo, not its parent's.
            const rawImage = (matchedSubServiceRow?.imageUrl && resolveImageUrl(matchedSubServiceRow.imageUrl))
              || (typeof selectedSubcategory?.imageKey === 'string' && selectedSubcategory.imageKey)
              || (Array.isArray(selectedSubcategory?.images) && selectedSubcategory.images.length > 0 && selectedSubcategory.images[0])
              || '';
            const displayName = worker ? t(worker.profession || '') : (selectedSubcategory?.name || 'General Service');

            let serviceImg: any = null;
            if (typeof rawImage === 'string' && rawImage.startsWith('http')) {
              serviceImg = { uri: resolveThumbnailUrl(rawImage, 300) };
            } else if (typeof rawImage === 'string' && rawImage && SERVICE_IMAGES[rawImage]) {
              serviceImg = SERVICE_IMAGES[rawImage];
            } else if (subcatId && SERVICE_IMAGES[subcatId]) {
              serviceImg = SERVICE_IMAGES[subcatId];
            } else if (subcatId && SERVICE_IMAGES[subcatId.replace(/-/g, '_')]) {
              serviceImg = SERVICE_IMAGES[subcatId.replace(/-/g, '_')];
            }

            if (!serviceImg) {
              const nameLower = (displayName || selectedSubcategory?.name || '').toLowerCase();
              const idLower = subcatId.toLowerCase();
              
              if (nameLower.includes('electric') || idLower.includes('electric')) {
                serviceImg = SERVICE_IMAGES['electrician'];
              } else if (nameLower.includes('plumb') || idLower.includes('plumb')) {
                serviceImg = SERVICE_IMAGES['plumber'];
              } else if (nameLower.includes('carpent') || idLower.includes('carpent')) {
                serviceImg = SERVICE_IMAGES['carpenter'];
              } else if (nameLower.includes('cleaning') || idLower.includes('cleaning')) {
                serviceImg = SERVICE_IMAGES['sweeping_mopping'] || require('../../assets/withnobg/householdhelper.png');
              } else if (nameLower.includes('ac') || idLower.includes('ac') || nameLower.includes('cool') || idLower.includes('cool')) {
                serviceImg = SERVICE_IMAGES['ac_cooling'];
              } else if (nameLower.includes('appliance') || idLower.includes('appliance') || nameLower.includes('repair') || idLower.includes('repair')) {
                serviceImg = SERVICE_IMAGES['appliance_repair'];
              } else if (nameLower.includes('delivery') || idLower.includes('delivery') || nameLower.includes('logistic') || idLower.includes('logistic')) {
                serviceImg = SERVICE_IMAGES['delivery_bike'];
              }
            }

            if (!serviceImg) {
              serviceImg = require('../../assets/withnobg/householdhelper.png');
            }

            const serviceName = displayName;
            const subService = formRequirements?.subServicePreference;

            return (
              <View className="bg-white/50 flex-row border-b border-slate-100/70 min-h-[96px] overflow-hidden">
                {/* Service Image (Direct flex layout touching top, bottom, and left sides) */}
                <Image 
                  source={typeof serviceImg === 'string' ? { uri: serviceImg } : serviceImg} 
                  style={{ width: 100, height: 96, borderTopLeftRadius: 28 }}
                  contentFit="cover" 
                />

                {/* Service Details Row */}
                <View className="flex-1 pl-4 pr-4 py-3 flex-row items-center justify-between">
                  {/* Service Details Stack */}
                  <View className="flex-1 mr-2">
                    {/* Service Title */}
                    <Text className="text-slate-800 font-extrabold text-[16px] leading-5">
                      {serviceName}
                    </Text>

                    {/* Subservice preference text */}
                    {(subService && subService !== '') ? (
                      <Text className="text-slate-500 text-[13px] font-medium mt-1">
                        {subService}
                      </Text>
                    ) : null}
                  </View>

                  {/* Quantity Counter Control */}
                  <View className="flex-row items-center border border-slate-200/80 bg-white rounded-xl px-1.5 py-1.5 shadow-sm shadow-slate-100/5">
                    <TouchableOpacity 
                      onPress={() => setServiceQuantity(q => Math.max(1, q - 1))}
                      activeOpacity={0.7}
                      className="p-1 rounded-md active:scale-95"
                    >
                      <LucideIcon name="Minus" size={13} color={serviceQuantity > 1 ? "#ef4444" : "#cbd5e1"} />
                    </TouchableOpacity>
                    
                    <Text className="text-slate-800 font-black text-sm px-2 text-center min-w-[20px]">
                      {serviceQuantity}
                    </Text>
                    
                    <TouchableOpacity 
                      onPress={() => setServiceQuantity(q => q + 1)}
                      activeOpacity={0.7}
                      className="p-1 rounded-md active:scale-95"
                    >
                      <LucideIcon name="Plus" size={13} color="#083281" />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })()}

          {/* Form Content Zone with side padding */}
          <View className="px-5 pb-5 space-y-5 pt-1">
            
            {/* Worker Info (If selected) or General Request */}
            {worker && (
              <View className="flex-row items-center pt-2">
                {worker.avatar && worker.avatar.startsWith('http') ? (
                  <Image source={{ uri: worker.avatar }} className="w-14 h-14 rounded-[16px] mr-4 bg-slate-100 border border-slate-100" />
                ) : (
                  <View className="w-14 h-14 rounded-[16px] mr-4 bg-primary-50 border border-[#083281]/50 items-center justify-center">
                    <Text className="text-2xl">{worker.avatar || '👨‍🔧'}</Text>
                  </View>
                )}
                <View className="flex-1">
                  <Text className="text-slate-800 font-extrabold text-base">{worker.name}</Text>
                  <Text className="text-slate-400 font-bold text-xs mt-0.5">{tName(worker.subcategories?.[0]?.id, worker.subcategories?.[0]?.name) || worker.subcategories?.[0]?.name}</Text>
                  <View className="flex-row items-center mt-1.5">
                    <LucideIcon name="Star" size={12} color="#f59e0b" fill="#f59e0b" className="mr-1" />
                    <Text className="text-slate-600 font-bold text-xs">{Number(worker.rating || 0).toFixed(1)} • {worker.reviewsCount} {t('reviews')}</Text>
                  </View>
                </View>
              </View>
            )}

            {/* Number of Workers details */}
            {formRequirements?.numWorkers !== undefined && (
              <View className="border-t border-slate-100 pt-4 flex-row items-center justify-between">
                <View className="flex-1">
                  <Text className="text-slate-400 text-xxs font-bold  tracking-wider">{t('workers_required') || 'Helpers Required'}</Text>
                  <Text className="text-slate-800 text-base font-extrabold mt-1">{formRequirements.numWorkers} {t('workers') || 'Helpers'}</Text>
                </View>
                <View className="bg-white p-2.5 rounded-full border border-slate-100">
                  <LucideIcon name="Users" size={18} color="#083281" />
                </View>
              </View>
            )}

            {/* Select Date Section */}
            <View className="border-t border-slate-100 pt-4">
              <Text className="text-slate-600 text-s font-bold tracking-wider mb-3">{t('Choose Date') || 'Choose Date'}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row py-1">
                {getNext7Days().map((item) => {
                  const isSelected = date.replace(/,/g, '').trim() === item.formattedDate.replace(/,/g, '').trim();
                  return (
                    <TouchableOpacity
                      key={item.formattedDate}
                      onPress={() => { setDate(item.formattedDate); setHasSelectedTime(false); }}
                      style={{ width: 70, height: 92 }}
                      className={`rounded-2xl items-center justify-center mr-3 border active:scale-95 ${
                        isSelected 
                          ? 'bg-[#083281] border-[#083281] shadow-md shadow-blue-200' 
                          : 'bg-white border-slate-100/80'
                      }`}
                    >
                      <Text className={`text-[11px] font-bold ${isSelected ? 'text-blue-200' : 'text-slate-600'}`}>
                        {item.month}
                      </Text>
                      <Text className={`text-2xl font-bold my-0.5 ${isSelected ? 'text-white' : 'text-slate-800'}`}>
                        {item.dayNum}
                      </Text>
                      <Text className={`text-[11px] font-bold ${isSelected ? 'text-white' : 'text-slate-600'}`}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Select Time Slot Section */}
            <View className="border-t border-slate-100 pt-4">
              <Text className="text-slate-600 text-s font-bold tracking-wider mb-3">{t('Choose Time') || 'Select Time Slot'}</Text>
              {allTodaySlotsPast ? (
                <View className="py-6 items-center justify-center bg-slate-50 rounded-2xl border border-slate-100">
                  <LucideIcon name="Clock" size={22} color="#94a3b8" />
                  <Text className="text-slate-500 font-bold text-sm mt-2">There is no slots for today</Text>
                  <Text className="text-slate-400 text-[11px] mt-1 text-center px-6">Please pick a different date to see available time slots.</Text>
                </View>
              ) : (
                <View className="flex-row flex-wrap">
                  {BOOKING_TIME_SLOTS.map((slot, index) => {
                    const isSelected = hasSelectedTime && time.replace(/^0/, '').trim() === slot.replace(/^0/, '').trim();
                    const isLastInRow = index % 3 === 2;
                    const isDisabled = isSelectedDateToday && isTimeInPast(slot);
                    const slotRule = findTimePricingRule(timePricingRules, slot, timePricingCategoryId);

                    return (
                      <TouchableOpacity
                        key={slot}
                        disabled={isDisabled}
                        onPress={() => { setTime(slot); setHasSelectedTime(true); }}
                        style={{
                          width: '31%',
                          marginRight: isLastInRow ? 0 : '3.5%',
                          marginBottom: 10
                        }}
                        className={`py-3 rounded-2xl items-center justify-center border ${
                          isDisabled
                            ? 'bg-slate-100 border-slate-200 opacity-40'
                            : isSelected
                              ? 'bg-[#083281] border-[#083281] shadow-sm shadow-blue-200 active:scale-95'
                              : 'bg-white border-slate-150 active:scale-95'
                        }`}
                      >
                        <Text className={`text-xs font-bold ${
                          isDisabled
                            ? 'text-slate-400'
                            : isSelected ? 'text-white' : 'text-slate-700'
                        }`}>
                          {slot}
                        </Text>
                        {slotRule && !isDisabled ? (
                          <Text
                            numberOfLines={1}
                            className={`text-[8px] font-bold mt-0.5 ${
                              isSelected ? 'text-blue-100' : slotRule.adjustValue > 0 ? 'text-amber-600' : 'text-emerald-600'
                            }`}
                          >
                            {slotRule.name} {describeTimeRule(slotRule)}
                          </Text>
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Address input */}
            <View className="border-t border-slate-100 pt-4">
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-slate-600 text-s font-bold tracking-wide">{t('Address')}</Text>
                <TouchableOpacity
                  onPress={() => setShowAddressPicker(true)}
                  className="flex-row items-center bg-primary-50 px-3 py-1.5 rounded-full active:scale-95"
                >
                  <LucideIcon name="MapPin" size={12} color="#083281" className="mr-1.5" />
                  <Text className="text-[#083281] text-xs font-bold">Add Address</Text>
                </TouchableOpacity>
              </View>
              <View className="bg-transparent rounded-2xl px-4 py-3.5 flex-row items-start">
                <LucideIcon name="MapPin" size={16} color="#083281" className="mr-3 mt-0.5" />
                <TextInput
                  value={address}
                  onChangeText={handleAddressChange}
                  multiline
                  numberOfLines={2}
                  className="flex-1 text-slate-700 font-bold text-sm p-0 leading-5"
                />
              </View>
              {addressCoordsUnresolved && (
                <View className="flex-row items-center px-4 pb-1">
                  <LucideIcon name="AlertTriangle" size={12} color="#d97706" />
                  <Text className="text-amber-600 text-[11px] font-semibold ml-1.5 flex-1">
                    Couldn't pinpoint this address on the map. Use "Add Address" to confirm it via GPS or pin drop.
                  </Text>
                </View>
              )}
            </View>

            {/* Special Instructions */}
            <View className="border-t border-slate-100 pt-4">
              <Text className="text-slate-600 text-s font-bold tracking-wide mb-2">{t('Special Instructions') || 'Special Instructions'}</Text>
              <View className="bg-slate-50 rounded-2xl px-4 py-3.5 border border-slate-100">
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="E.g. gate code, landmark, which floor..."
                  placeholderTextColor="#94a3b8"
                  multiline
                  numberOfLines={2}
                  maxLength={500}
                  className="text-slate-700 font-semibold text-sm p-0 leading-5"
                />
              </View>
            </View>

            {/* Priority Fee / Tip */}
            <View className="border-t border-slate-100 pt-4">
              <View className="flex-row items-center mb-2">
                <Text className="text-slate-600 text-s font-bold tracking-wide">{t('Priority Fee') || 'Priority Tip'}</Text>
              </View>
              <Text className="text-slate-500 text-xs mb-3 font-medium">Add a tip to get faster responses from helpers.</Text>
              
              <View className="flex-row flex-wrap gap-2.5">
                {[0, 10, 20, 50].map((fee) => (
                  <TouchableOpacity
                    key={fee}
                    onPress={() => {
                      setPriorityFee(fee);
                      setCustomFee('');
                      setIsCustomFeeFocus(false);
                    }}
                    activeOpacity={0.7}
                    className={`px-6 py-3.5 rounded-2xl items-center justify-center active:scale-95 ${
                      priorityFee === fee && !isCustomFeeFocus 
                        ? 'border border-amber-500 bg-transparent' 
                        : 'bg-transparent'
                    }`}
                  >
                    <Text className={`font-bold text-sm ${priorityFee === fee && !isCustomFeeFocus ? 'text-amber-800' : 'text-slate-700'}`}>
                      {fee === 0 ? 'No tip' : `+₹${fee}`}
                    </Text>
                  </TouchableOpacity>
                ))}
                <View className={`flex-row items-center bg-transparent rounded-2xl px-4 h-12 ${isCustomFeeFocus ? 'border border-amber-500' : ''}`}>
                  <Text className={`font-bold mr-1 text-sm ${isCustomFeeFocus ? 'text-amber-800' : 'text-slate-400'}`}>₹</Text>
                  <TextInput
                    placeholder="Custom"
                    keyboardType="number-pad"
                    value={customFee}
                    onFocus={() => {
                      setIsCustomFeeFocus(true);
                    }}
                    onChangeText={(val) => {
                      setCustomFee(val);
                      const parsed = parseInt(val, 10);
                      if (!isNaN(parsed) && parsed >= 0) {
                        setPriorityFee(parsed);
                      } else {
                        setPriorityFee(0);
                      }
                    }}
                    className={`font-bold text-sm w-20 p-0 h-full ${isCustomFeeFocus ? 'text-amber-800' : 'text-slate-700'}`}
                  />
                </View>
              </View>
            </View>

            {/* The bill. Hidden until a time slot is picked; then one "Total
                Bill" row, which opens the price details when tapped. */}
            {hasSelectedTime && (
            <View className="border-t border-slate-100 pt-4">
              <TouchableOpacity
                onPress={() => setIsBillOpen(!isBillOpen)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={isBillOpen ? 'Hide price details' : 'Show price details'}
                className="flex-row items-center justify-between bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3.5"
              >
                <View>
                  <Text className="text-slate-800 font-extrabold text-sm">Total Bill</Text>
                  <Text className="text-slate-400 text-[10px] font-semibold mt-0.5">{isBillOpen ? 'Tap to hide price details' : 'Tap to view price details'}</Text>
                </View>
                <View className="flex-row items-center">
                  <Text className="text-[#083281] font-extrabold text-lg mr-1.5">₹{Number(finalAmount || 0).toFixed(2)}</Text>
                  <LucideIcon name={isBillOpen ? 'ChevronUp' : 'ChevronDown'} size={18} color="#083281" />
                </View>
              </TouchableOpacity>

              {isBillOpen && (
              <View style={[styles.priceBreakdownCard, { marginTop: 10 }]}>
                <View style={styles.priceRow}>
                  <Text style={styles.priceLabel}>{t('base_rate') || 'Item Total'}</Text>
                  <View className="flex-row items-center">
                    <Text style={styles.priceValue}>₹{Number(effectiveWorkerRate || 0).toFixed(2)}</Text>
                  </View>
                </View>
                
                {serviceQuantity > 1 && (
                  <View style={styles.priceRow}>
                    <Text style={styles.priceLabel}>{t('quantity') || 'Quantity'}</Text>
                    <Text style={styles.priceValue}>{serviceQuantity}x</Text>
                  </View>
                )}
                
                {/* Only when the customer actually chose a duration on the
                    service form. This row used to show for every non-skilled
                    booking, so one that never asked for a duration still said
                    "Duration: 1 days" from the default of 1. */}
                {!isSkilled && !!formRequirements?.durationValue && (
                  <View style={styles.priceRow}>
                    <Text style={styles.priceLabel}>{t('service_duration') || 'Duration'}</Text>
                    <Text style={styles.priceValue}>{durationFactor} {t(formRequirements?.durationType || 'days') || formRequirements?.durationType || 'days'}</Text>
                  </View>
                )}

                {totalDiscount > 0 && (
                  <View style={styles.priceRow}>
                    <Text style={[styles.priceLabel, { color: '#059669' }]}>Discount ({pricing?.discountType === 'flat' ? `₹${Number(pricing?.discount || 0).toFixed(2)} OFF` : `${pricing?.discount}% OFF`})</Text>
                    <Text style={[styles.priceValue, { color: '#059669' }]}>- ₹{Number(totalDiscount || 0).toFixed(2)}</Text>
                  </View>
                )}
                
                {timePricingRule && Math.abs(timePricingAdjustment) >= 0.01 && (
                  <View style={styles.priceRow}>
                    <Text style={[styles.priceLabel, { color: timePricingAdjustment > 0 ? '#B45309' : '#059669' }]}>
                      {timePricingRule.name} ({describeTimeRule(timePricingRule)})
                    </Text>
                    <Text style={[styles.priceValue, { color: timePricingAdjustment > 0 ? '#B45309' : '#059669' }]}>
                      {timePricingAdjustment > 0 ? '+' : '-'} ₹{Math.abs(timePricingAdjustment).toFixed(2)}
                    </Text>
                  </View>
                )}

                {/* GST and the fees admin configured for this service (Catalog >
                    service > GST / Convenience / Platform Fee / Insurance) as
                    one line, with a link under it that lists each of them. */}
                <TaxesAndFees
                  lines={[
                    { label: 'GST (Govt tax)', amount: gstAmount },
                    { label: 'Convenience Fee', amount: convenienceFeeAmount },
                    { label: `Platform Fee${platformFeeType === 'percent' ? ` (${platformFeeVal}%)` : ''}`, amount: platformFeeAmount },
                    { label: `Insurance Fee${insuranceType === 'percent' ? ` (${insuranceFeeVal}%)` : ''}`, amount: insuranceFeeAmount },
                  ]}
                  rowStyle={styles.priceRow}
                  labelStyle={styles.priceLabel}
                  valueStyle={styles.priceValue}
                />

                {visitationFeeAmount > 0 && (
                  <View style={styles.priceRow}>
                    <Text style={styles.priceLabel}>{t('visitation_charges') || 'Visitation Charges'}</Text>
                    <Text style={styles.priceValue}>+₹{visitationFeeAmount.toFixed(2)}</Text>
                  </View>
                )}

                {priorityFee > 0 && (
                  <View style={styles.priceRow}>
                    <Text style={styles.priceLabel}>{t('Priority Fee') || 'Priority Tip'}</Text>
                    <Text style={styles.priceValue}>+₹{Number(priorityFee || 0).toFixed(2)}</Text>
                  </View>
                )}

                {methodCharge > 0 && (
                  <View style={styles.priceRow}>
                    <Text style={styles.priceLabel}>{paymentChargeLabel(selectedPaymentMethod)}</Text>
                    <Text style={[styles.priceValue, { color: '#d97706' }]}>+₹{Number(methodCharge || 0).toFixed(2)}</Text>
                  </View>
                )}

                {appliedCoupon && appliedCoupon.discountAmount > 0 && (
                  <View style={styles.priceRow}>
                    <Text style={[styles.priceLabel, { color: '#2CA01C' }]}>Coupon Discount</Text>
                    <Text style={[styles.priceValue, { color: '#2CA01C' }]}>-₹{appliedCoupon.discountAmount.toFixed(2)}</Text>
                  </View>
                )}

                {coinsDiscount > 0 && (
                  <View style={styles.priceRow}>
                    <Text style={[styles.priceLabel, { color: '#d97706' }]}>Reward Coins Discount</Text>
                    <Text style={[styles.priceValue, { color: '#d97706' }]}>-₹{coinsDiscount.toFixed(2)}</Text>
                  </View>
                )}

                {walletDiscount > 0 && (
                  <View style={styles.priceRow}>
                    <Text style={[styles.priceLabel, { color: '#059669' }]}>Wallet Offer ({walletOfferLabel(walletOffer)})</Text>
                    <Text style={[styles.priceValue, { color: '#059669' }]}>-₹{walletDiscount.toFixed(2)}</Text>
                  </View>
                )}
                    
                <View style={styles.priceDivider} />

                <View style={[styles.priceRow, { marginTop: 4 }]}>
                  <Text style={[styles.priceLabel, { fontWeight: '900', color: '#1e293b' }]}>{t('total') || 'Total Amount'}</Text>
                  <Text style={[styles.priceValue, { fontWeight: '900', color: '#083281', fontSize: 18 }]}>₹{Number(finalAmount || 0).toFixed(2)}</Text>
                </View>

                {codAdvance > 0 && (
                  <>
                    <View style={styles.priceRow}>
                      <Text style={[styles.priceLabel, { color: '#083281' }]}>Advance (pay online now)</Text>
                      <Text style={[styles.priceValue, { color: '#083281' }]}>₹{codAdvance.toFixed(2)}</Text>
                    </View>
                    <View style={styles.priceRow}>
                      <Text style={styles.priceLabel}>Pay in cash after the service</Text>
                      <Text style={styles.priceValue}>₹{codAfterService.toFixed(2)}</Text>
                    </View>
                  </>
                )}
              </View>
              )}
            </View>
            )}

            {/* Coupon UI */}
            <View className="mt-4 border-t border-slate-100 pt-4">
              <View className="mb-4">
                {appliedCoupon ? (
                  <View className="bg-green-50 border border-green-200 rounded-xl p-3 flex-row justify-between items-center">
                    <View className="flex-row items-center">
                      <LucideIcon name="CheckCircle" size={16} color="#2CA01C" />
                      <View className="ml-2">
                        <Text className="text-green-800 font-bold text-sm uppercase">{appliedCoupon.code}</Text>
                        <Text className="text-green-600 font-medium text-xs">Coupon applied successfully</Text>
                      </View>
                    </View>
                    <TouchableOpacity onPress={handleRemoveCoupon} className="p-1">
                      <LucideIcon name="X" size={16} color="#DC2626" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View>
                    <View className="flex-row bg-[#F8FAFC] border border-slate-200 rounded-xl overflow-hidden h-[46px]">
                      <TextInput
                        value={couponCode}
                        onChangeText={setCouponCode}
                        placeholder="Enter coupon code"
                        placeholderTextColor="#94A3B8"
                        className="flex-1 px-4 text-slate-800 font-semibold text-sm"
                        autoCapitalize="characters"
                      />
                      <TouchableOpacity 
                        onPress={() => handleApplyCoupon()}
                        disabled={isApplyingCoupon || !couponCode.trim()}
                        className={`px-4 justify-center items-center ${!couponCode.trim() ? 'bg-slate-200' : 'bg-primary-50'}`}
                      >
                        {isApplyingCoupon ? (
                          <ActivityIndicator size="small" color="#083281" />
                        ) : (
                          <Text className={`font-extrabold text-sm ${!couponCode.trim() ? 'text-slate-400' : 'text-[#083281]'}`}>
                            Apply
                          </Text>
                        )}
                      </TouchableOpacity>
                    </View>
                    {couponError ? <Text className="text-red-500 text-xs mt-1 font-medium">{couponError}</Text> : null}
                  </View>
                )}
              </View>

              {/* Available Coupons Slider */}
              {Array.isArray(coupons) && coupons.filter(isCouponUsable).length > 0 && !appliedCoupon && (
                <View className="mb-6">
                  <View className="flex-row items-center justify-between mb-3">
                    <Text className="text-slate-800 font-bold text-sm">Available Coupons</Text>
                    <TouchableOpacity onPress={() => navigation.navigate('Coupons')} activeOpacity={0.7}>
                      <Text className="text-[#083281] font-bold text-xs">View All</Text>
                    </TouchableOpacity>
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: 20 }}>
                    {coupons.filter(isCouponUsable).map((coupon) => {
                      const title = coupon.discountType === 'percentage' ? `Flat ${coupon.discountValue}% OFF` : `₹${coupon.discountValue} Cashback`;
                      const subtitle = coupon.minOrderValue ? `On orders above ₹${coupon.minOrderValue}` : 'Valid on selected services';

                      return (
                        <TouchableOpacity
                          key={coupon.id || coupon._id || coupon.code}
                          onPress={() => {
                            if (coupon.code) handleApplyCoupon(coupon.code);
                          }}
                          activeOpacity={0.85}
                          style={{ width: 260, height: 125, marginRight: 14 }}
                        >
                          <View
                            style={{
                              width: '100%',
                              height: '100%',
                              borderRadius: 20,
                              overflow: 'hidden',
                              borderWidth: 1,
                              borderColor: '#A7F3D0',
                              shadowColor: '#059669',
                              shadowOffset: { width: 0, height: 4 },
                              shadowOpacity: 0.12,
                              shadowRadius: 8,
                              elevation: 3,
                              backgroundColor: '#E6F9EE',
                            }}
                          >
                            {/* Coupon Background Image */}
                            <Image
                              source={require('../../assets/coupon_bg.png')}
                              style={StyleSheet.absoluteFill}
                              contentFit="cover"
                            />

                            {/* Content Area (Left 58% to leave room for 3D gift box & badge on the right) */}
                            <View style={{ width: '58%', height: '100%', paddingLeft: 14, paddingRight: 6, paddingTop: 38, paddingBottom: 10, justifyContent: 'space-between' }}>
                              <View>
                                <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#064E3B', letterSpacing: -0.2 }} numberOfLines={1}>
                                  {title}
                                </Text>
                                <Text style={{ fontSize: 9.5, fontWeight: '600', color: '#047857', marginTop: 2 }} numberOfLines={1}>
                                  {subtitle}
                                </Text>
                              </View>

                              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 6, borderTopWidth: 1, borderTopColor: 'rgba(5, 150, 105, 0.2)' }}>
                                <View style={{ backgroundColor: '#ffffff', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: '#A7F3D0' }}>
                                  <Text style={{ fontSize: 9, fontWeight: '900', color: '#065F46', letterSpacing: 0.8 }}>
                                    {coupon.code}
                                  </Text>
                                </View>
                                <View style={{ backgroundColor: '#059669', paddingHorizontal: 8, paddingVertical: 2.5, borderRadius: 6 }}>
                                  <Text style={{ fontSize: 8.5, fontWeight: '900', color: '#ffffff', letterSpacing: 0.5 }}>
                                    APPLY
                                  </Text>
                                </View>
                              </View>
                            </View>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Reward Coins Usage Toggle */}
              {rewardCoins > 0 && (
                <View className="mb-6 bg-amber-50 border border-amber-200 rounded-xl p-4 flex-row justify-between items-center">
                  <View className="flex-row items-center flex-1">
                    <View className="w-10 h-10 rounded-full bg-amber-100 items-center justify-center mr-3">
                      <LucideIcon name="Coins" size={20} color="#d97706" />
                    </View>
                    <View>
                      <Text className="text-slate-800 font-bold text-sm">Use Reward Coins</Text>
                      <Text className="text-amber-700 text-xs mt-0.5">Balance: {rewardCoins} coins (Max use: {maxCoinsToUse})</Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={() => setUseCoins(!useCoins)}
                    className={`w-12 h-6 rounded-full border p-0.5 ${useCoins ? 'bg-amber-500 border-amber-500' : 'bg-slate-200 border-slate-300'}`}
                    style={{ justifyContent: 'center' }}
                  >
                    <View className={`w-4 h-4 rounded-full bg-white shadow-sm ${useCoins ? 'self-end' : 'self-start'}`} />
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {/* Payment Method details */}
            <View className="border-t border-slate-100 pt-4 flex-row justify-between items-center">
              <View>
                <Text className="text-slate-400 text-xxs font-bold uppercase tracking-wider">{t('payment_method')}</Text>
                <View className="flex-row items-center mt-1.5">
                  <LucideIcon 
                    name={paymentMethod === 'Wallet' ? 'Wallet' : (paymentMethod === 'COD' ? 'Banknote' : 'QrCode')}
                    size={16} 
                    color={paymentMethod === 'COD' ? '#d97706' : '#083281'} 
                    className="mr-2" 
                  />
                  <Text className="text-slate-800 font-extrabold text-sm">
                    {paymentMethod === 'Wallet' 
                      ? `${t('Wallet')} (₹${Number(walletBalance || 0).toFixed(2)})` 
                      : (paymentMethod === 'COD' ? 'Cash on Delivery' : (t(paymentMethod) || paymentMethod))}
                    {paymentChargeBadge(paymentCharges, paymentMethod) ? ` (${paymentChargeBadge(paymentCharges, paymentMethod)})` : ''}
                  </Text>
                </View>
                {paymentMethod === 'COD' && codAdvance > 0 && (
                  <Text className="text-slate-500 text-[11px] font-semibold mt-1">₹{codAdvance.toFixed(2)} advance online, rest in cash</Text>
                )}
              </View>

              {/* Simulated Toggle Payment Method */}
              <TouchableOpacity 
                className="bg-primary-50/50 px-3.5 py-2 rounded-xl border border-[#083281]/50 active:scale-95"
                onPress={() => setIsPaymentModalOpen(true)}
              >
                <Text className="text-[#083281] text-xs font-bold">{t('change')}</Text>
              </TouchableOpacity>
            </View>

          </View>
        </View>
      </ScrollView>

      {/* Booking CTA Bottom Sticky */}
      <View
        className="absolute bottom-0 left-0 right-0 bg-white border-t border-slate-100 px-6 pt-4"
        style={[styles.bottomBar, { paddingBottom: 16 + Math.max(insets.bottom, 20) }]}
      >
        <TouchableOpacity 
          className="bg-[#083281] py-4 rounded-2xl items-center shadow-md shadow-indigo-100 active:bg-[#062a5c] active:scale-[0.98]"
          style={styles.confirmBtn}
          onPress={handleConfirmBooking}
        >
          <Text className="text-white font-extrabold text-base">{t('confirm_booking')}</Text>
        </TouchableOpacity>
      </View>

      {/* Date Picker Modal */}
      <Modal
        visible={isDatePickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsDatePickerOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Calendar Header */}
            <View style={styles.calendarHeader}>
              <TouchableOpacity onPress={handlePrevMonth}>
                <Text style={styles.navArrow}>←</Text>
              </TouchableOpacity>
              <Text style={styles.calendarTitle}>
                {MONTH_NAMES_LONG[currentMonthDate.getMonth()]} {currentMonthDate.getFullYear()}
              </Text>
              <TouchableOpacity onPress={handleNextMonth}>
                <Text style={styles.navArrow}>→</Text>
              </TouchableOpacity>
            </View>

            {/* Weekday headers */}
            <View style={styles.weekdaysRow}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, idx) => (
                <Text key={idx} style={styles.weekdayText}>{day}</Text>
              ))}
            </View>

            {/* Days grid */}
            <View style={styles.daysGrid}>
              {gridCells.map((day, idx) => {
                if (day === null) {
                  return <View key={idx} style={styles.dayCellEmpty} />;
                }
                const isSelected = isDaySelected(day);
                return (
                  <TouchableOpacity
                    key={idx}
                    onPress={() => handleSelectDay(day)}
                    style={[styles.dayCell, isSelected ? styles.dayCellSelected : null]}
                  >
                    <Text style={[styles.dayText, isSelected ? styles.dayTextSelected : null]}>
                       {day}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity 
              style={styles.closeModalBtn}
              onPress={() => setIsDatePickerOpen(false)}
            >
              <Text style={styles.closeModalBtnText}>{t('done') || 'Done'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Time Picker Modal */}
      <Modal
        visible={isTimePickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsTimePickerOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalSectionTitle}>{t('select_time') || 'Select Time Slot'}</Text>
            <ScrollView style={{ maxHeight: 250, width: '100%', marginVertical: 10 }} showsVerticalScrollIndicator={false}>
              {TIME_SLOTS.map((slot) => {
                const isSelected = time === slot;
                return (
                  <TouchableOpacity
                    key={slot}
                    onPress={() => {
                      setTime(slot);
                      setIsTimePickerOpen(false);
                    }}
                    style={[styles.timeSlotRow, isSelected ? styles.timeSlotRowActive : null]}
                  >
                    <Text style={[styles.timeSlotText, isSelected ? styles.timeSlotTextActive : null]}>
                      {slot}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity 
              style={styles.closeModalBtn}
              onPress={() => setIsTimePickerOpen(false)}
            >
              <Text style={styles.closeModalBtnText}>{t('cancel') || 'Cancel'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Address Picker Modal — saved addresses + current location */}
      <Modal
        visible={showAddressPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAddressPicker(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
          <View className="bg-white rounded-t-[28px] p-5" style={{ maxHeight: '75%' }}>
            <Text className="text-slate-800 font-extrabold text-lg mb-4">Select Address</Text>

            <TouchableOpacity
              onPress={handleUseCurrentLocationForBooking}
              disabled={isLocatingAddress}
              className="flex-row items-center py-3.5 border-b border-slate-100"
            >
              {isLocatingAddress ? (
                <ActivityIndicator size="small" color="#2CA01C" style={{ marginRight: 12 }} />
              ) : (
                <LucideIcon name="Navigation" size={18} color="#2CA01C" className="mr-3" />
              )}
              <Text className="text-[#2CA01C] font-bold text-sm">
                {isLocatingAddress ? 'Locating...' : 'Use Current Location'}
              </Text>
            </TouchableOpacity>

            <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
              {savedAddressesList.length === 0 ? (
                <Text className="text-slate-400 text-sm text-center py-6">No saved addresses yet.</Text>
              ) : (
                savedAddressesList.map((addr) => (
                  <TouchableOpacity
                    key={addr.id}
                    onPress={() => handleSelectSavedAddress(addr)}
                    className="flex-row items-center py-3.5 border-b border-slate-100"
                  >
                    <View className="w-9 h-9 rounded-full bg-primary-50 items-center justify-center mr-3">
                      <LucideIcon
                        name={addr.type === 'home' ? 'Home' : addr.type === 'work' ? 'Briefcase' : addr.type === 'friend' ? 'Users' : 'MapPin'}
                        size={16}
                        color="#083281"
                      />
                    </View>
                    <View className="flex-1 pr-2">
                      <Text className="text-slate-800 font-bold text-sm">{addr.title}</Text>
                      <Text className="text-slate-500 text-xs mt-0.5">{addr.subtitle}</Text>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>

            <TouchableOpacity
              onPress={() => {
                setShowAddressPicker(false);
                navigation.navigate('Address');
              }}
              className="flex-row items-center justify-center py-3.5 mt-3 bg-primary-50 rounded-xl active:scale-95"
            >
              <LucideIcon name="Plus" size={16} color="#083281" className="mr-2" />
              <Text className="text-[#083281] font-bold text-sm">Add New Address</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setShowAddressPicker(false)}
              className="py-3.5"
            >
              <Text className="text-slate-500 font-semibold text-sm text-center">Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Payment Selection Modal */}
      <Modal
        visible={isPaymentModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsPaymentModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxWidth: 350, padding: 24 }]}>
            <Text style={[styles.modalSectionTitle, { marginBottom: 4 }]}>{t('select_payment_method') || 'Payment Method'}</Text>
            <Text className="text-slate-400 text-xs text-center mb-6 font-medium">Choose how you want to pay for this booking</Text>

            {/* Payment Options */}
            <View className="w-full gap-3 mb-6">
              {/* Wallet Option: listed first, with the offer admin set for it */}
              <TouchableOpacity
                onPress={() => setSelectedPaymentMethod('Wallet')}
                className={`flex-row items-center justify-between p-4 rounded-2xl border ${
                  selectedPaymentMethod === 'Wallet' ? 'border-[#083281] bg-blue-50/10' : 'border-slate-200'
                }`}
              >
                <View className="flex-row items-center">
                  <View className="bg-emerald-50/50 p-2.5 rounded-xl mr-3">
                    <LucideIcon name="Wallet" size={20} color="#059669" />
                  </View>
                  <View>
                    <View className="flex-row items-center">
                      <Text className="text-slate-800 font-extrabold text-sm">Wallet Balance</Text>
                      {paymentChargeBadge(paymentCharges, 'Wallet') && (
                        <View className="bg-amber-100 px-1.5 py-0.5 rounded ml-2">
                          <Text className="text-amber-800 font-bold text-[9px]">{paymentChargeBadge(paymentCharges, 'Wallet')}</Text>
                        </View>
                      )}
                      {walletOffer && (
                        <View className="bg-emerald-100 px-1.5 py-0.5 rounded ml-2">
                          <Text className="text-emerald-800 font-bold text-[9px]">{walletOfferLabel(walletOffer)}</Text>
                        </View>
                      )}
                    </View>
                    <Text className="text-slate-400 text-[10px] font-semibold mt-0.5">Available: ₹{Number(walletBalance || 0).toFixed(2)}</Text>
                    {walletOffer && (
                      <Text className="text-emerald-700 text-[10px] font-bold mt-0.5">
                        {walletOfferSaving > 0
                          ? `Save ₹${walletOfferSaving.toFixed(2)} on this booking`
                          : `${walletOfferLabel(walletOffer)} ${walletOfferTerms(walletOffer)}`}
                      </Text>
                    )}
                  </View>
                </View>
                <View className={`w-5 h-5 rounded-full border-2 items-center justify-center ${selectedPaymentMethod === 'Wallet' ? 'border-[#083281]' : 'border-slate-300'}`}>
                  {selectedPaymentMethod === 'Wallet' && <View className="w-2.5 h-2.5 rounded-full bg-[#083281]" />}
                </View>
              </TouchableOpacity>

              {/* UPI Option */}
              <TouchableOpacity
                onPress={() => setSelectedPaymentMethod('UPI')}
                className={`flex-row items-center justify-between p-4 rounded-2xl border ${
                  selectedPaymentMethod === 'UPI' ? 'border-[#083281] bg-blue-50/10' : 'border-slate-200'
                }`}
              >
                <View className="flex-row items-center">
                  <View className="bg-blue-50/50 p-2.5 rounded-xl mr-3">
                    <LucideIcon name="QrCode" size={20} color="#083281" />
                  </View>
                  <View>
                    <View className="flex-row items-center">
                      <Text className="text-slate-800 font-extrabold text-sm">UPI / Online Pay</Text>
                      {paymentChargeBadge(paymentCharges, 'UPI') && (
                        <View className="bg-amber-100 px-1.5 py-0.5 rounded ml-2">
                          <Text className="text-amber-800 font-bold text-[9px]">{paymentChargeBadge(paymentCharges, 'UPI')}</Text>
                        </View>
                      )}
                    </View>
                    <Text className="text-slate-400 text-[10px] font-semibold mt-0.5">Google Pay, PhonePe, Cards</Text>
                  </View>
                </View>
                <View className={`w-5 h-5 rounded-full border-2 items-center justify-center ${selectedPaymentMethod === 'UPI' ? 'border-[#083281]' : 'border-slate-300'}`}>
                  {selectedPaymentMethod === 'UPI' && <View className="w-2.5 h-2.5 rounded-full bg-[#083281]" />}
                </View>
              </TouchableOpacity>

              {/* Cash on Delivery Option */}
              {codEnabled && (
                <TouchableOpacity
                  onPress={() => setSelectedPaymentMethod('COD')}
                  className={`flex-row items-center justify-between p-4 rounded-2xl border ${
                    selectedPaymentMethod === 'COD' ? 'border-[#083281] bg-blue-50/10' : 'border-slate-200'
                  }`}
                >
                  <View className="flex-row items-center flex-1 mr-3">
                    <View className="bg-amber-50/70 p-2.5 rounded-xl mr-3">
                      <LucideIcon name="Banknote" size={20} color="#d97706" />
                    </View>
                    <View className="flex-1">
                      <View className="flex-row items-center flex-wrap">
                        <Text className="text-slate-800 font-extrabold text-sm" style={{ flexShrink: 1 }}>Cash on Delivery</Text>
                        {paymentChargeBadge(paymentCharges, 'COD') && (
                          <View className="bg-amber-100 px-1.5 py-0.5 rounded ml-2">
                            <Text className="text-amber-800 font-bold text-[9px]">{paymentChargeBadge(paymentCharges, 'COD')}</Text>
                          </View>
                        )}
                      </View>
                      <Text className="text-slate-400 text-[10px] font-semibold mt-0.5">
                        {serviceAdvance > 0
                          ? `Pay ₹${serviceAdvance.toFixed(2)} advance online now, the rest in cash after the service`
                          : 'Pay in cash when service is delivered'}
                      </Text>
                    </View>
                  </View>
                  <View className={`w-5 h-5 rounded-full border-2 items-center justify-center ${selectedPaymentMethod === 'COD' ? 'border-[#083281]' : 'border-slate-300'}`}>
                    {selectedPaymentMethod === 'COD' && <View className="w-2.5 h-2.5 rounded-full bg-[#083281]" />}
                  </View>
                </TouchableOpacity>
              )}
            </View>

            {/* Total Pay Info */}
            {codAdvance > 0 ? (
              <View className="w-full mb-6 bg-white/50 p-4 rounded-2xl border border-slate-100">
                <View className="flex-row justify-between items-center">
                  <Text className="text-slate-500 font-bold text-xs">Advance to pay now:</Text>
                  <Text className="text-[#083281] font-extrabold text-lg">₹{codAdvance.toFixed(2)}</Text>
                </View>
                <View className="flex-row justify-between items-center mt-1">
                  <Text className="text-slate-400 font-semibold text-[11px]">In cash after the service:</Text>
                  <Text className="text-slate-600 font-bold text-xs">₹{codAfterService.toFixed(2)}</Text>
                </View>
              </View>
            ) : (
              <View className="flex-row justify-between items-center w-full mb-6 bg-white/50 p-4 rounded-2xl border border-slate-100">
                <Text className="text-slate-500 font-bold text-xs">Total Amount:</Text>
                <Text className="text-[#083281] font-extrabold text-lg">₹{Number(finalAmount || 0).toFixed(2)}</Text>
              </View>
            )}

            {/* Action Buttons */}
            <View className="w-full gap-3">
              <TouchableOpacity
                style={{ backgroundColor: '#083281', opacity: isProcessingPayment ? 0.6 : 1 }}
                className="py-4 rounded-2xl items-center justify-center"
                onPress={handleProceedPayment}
                disabled={isProcessingPayment}
              >
                {isProcessingPayment ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text className="text-white font-extrabold text-sm">
                    {/* The same label whichever payment method is selected. */}
                    {t('Pay Now') || 'Pay Now'}
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                className="py-4 rounded-2xl items-center justify-center bg-white"
                onPress={() => setIsPaymentModalOpen(false)}
                disabled={isProcessingPayment}
              >
                <Text className="text-slate-500 font-extrabold text-sm">{t('cancel') || 'Cancel'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* UPI Simulation Processing Modal */}
      <Modal
        visible={isProcessingPayment}
        transparent
        animationType="fade"
      >
        <View style={[styles.modalOverlay, { backgroundColor: 'rgba(15, 23, 42, 0.7)' }]}>
          <View style={[styles.modalContent, { maxWidth: 300, padding: 30, alignItems: 'center' }]}>
            {paymentStep === 'success' ? (
              <View className="items-center">
                <View className="bg-emerald-100 p-4 rounded-full mb-4">
                  <LucideIcon name="Check" size={40} color="#059669" />
                </View>
                <Text className="text-slate-800 font-extrabold text-base mb-1">Payment Successful!</Text>
                <Text className="text-slate-400 text-xs text-center">Your booking is being confirmed...</Text>
              </View>
            ) : (
              <View className="items-center">
                <View className="mb-4">
                  <ActivityIndicator size="large" color="#083281" />
                </View>
                <Text className="text-slate-800 font-extrabold text-base mb-1">
                  {paymentStep === 'init' ? 'Initializing UPI...' : 'Processing Payment...'}
                </Text>
                <Text className="text-slate-400 text-xs text-center">Please do not close the app</Text>
              </View>
            )}
          </View>
        </View>
      </Modal>


    </SafeAreaView>
  </ErrorBoundary>
);
};

const styles = StyleSheet.create({
  bottomBar: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 8,
  },
  confirmBtn: {
    backgroundColor: '#083281',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.4)', // sleek dark overlay
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 20,
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  modalSectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#1e293b',
    marginBottom: 16,
  },
  calendarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  navArrow: {
    fontSize: 20,
    fontWeight: '800',
    color: '#083281',
    padding: 4,
  },
  calendarTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1e293b',
  },
  weekdaysRow: {
    flexDirection: 'row',
    width: '100%',
    marginBottom: 8,
  },
  weekdayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: '#94a3b8',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '100%',
  },
  dayCell: {
    width: '14.28%', // 7 columns
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 9999,
  },
  dayCellEmpty: {
    width: '14.28%',
    aspectRatio: 1,
  },
  dayCellSelected: {
    backgroundColor: '#083281',
  },
  dayText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  dayTextSelected: {
    color: '#ffffff',
  },
  timeSlotRow: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 8,
    width: '100%',
    alignItems: 'center',
  },
  timeSlotRowActive: {
    borderColor: '#083281',
    backgroundColor: '#eff6ff',
  },
  timeSlotText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  timeSlotTextActive: {
    color: '#083281',
  },
  closeModalBtn: {
    marginTop: 16,
    paddingVertical: 12,
    width: '100%',
    alignItems: 'center',
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
  },
  closeModalBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#475569',
  },
  priceBreakdownCard: {
    width: '100%',
    padding: 16,
    backgroundColor: 'transparent',
    borderRadius: 16,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 4,
  },
  priceLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  priceValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  priceDivider: {
    height: 1,
    backgroundColor: '#e2e8f0',
    marginVertical: 8,
  }
});

export default BookingScreen;
