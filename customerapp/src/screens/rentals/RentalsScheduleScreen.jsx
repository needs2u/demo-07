import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Alert, KeyboardAvoidingView, Platform, ActivityIndicator, DeviceEventEmitter } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { getPropertyImage } from './utils/imageUtils';
import apiClient from '../../api/client';
import { useTranslation } from '../../constants/translations';
import { resolveFeeAmount } from '../../lib/subServiceCatalog';
import { BackButton } from '../../components/BackButton';
import { TaxesAndFees, taxAndFeeLines } from '../../components/TaxesAndFees';
import { useWalletOffers } from '../../lib/useWalletOffers';
import { pickWalletOffer, walletDiscountFor, walletOfferLabel } from '../../lib/walletOffers';

// 27 slots = 9:00 AM to 10:00 PM in 30-min intervals
const TIME_SLOTS = Array.from({ length: 27 }, (_, i) => {
  const totalMinutes = 9 * 60 + i * 30; // Start at 9:00 AM (540 min), step by 30
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  const period = hour >= 12 ? "PM" : "AM";
  const h12 = hour % 12 || 12; // Convert 24h to 12h format
  const label = `${h12}:${String(minute).padStart(2, "0")} ${period}`;
  return { id: `${hour}:${String(minute).padStart(2, "0")}`, hour, minute, label };
});

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Helper to generate monthly grid days
const generateCalendarGrid = (viewDate) => {
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  
  const firstDay = new Date(year, month, 1);
  const startDayOfWeek = firstDay.getDay(); // 0: Sun, 1: Mon, etc.
  
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const grid = [];
  
  // Previous month padding
  for (let i = 0; i < startDayOfWeek; i++) {
    grid.push(null);
  }
  
  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    grid.push(new Date(year, month, d));
  }
  
  return grid;
};

export default function ScheduleVisitScreen({ navigation, route }) {
  const { id } = route.params || {};
  const { properties, subcategories, bookings, addBooking, walletBalance, user } = useStore(
    useShallow((state) => ({
      properties: state.properties,
      subcategories: state.subcategories,
      bookings: state.bookings,
      addBooking: state.addBooking,
      walletBalance: state.walletBalance,
      user: state.user
    }))
  );
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  // Was `properties.find(...) || properties[0]` — a stale/unmatched id (or
  // an empty properties array on cold start) silently fell through to
  // whatever the FIRST property in the store happened to be, letting a user
  // pay to schedule a visit against a completely different listing with no
  // indication anything was wrong. Same not-found guard
  // RentalsPropertyDetailScreen already has for this exact situation — the
  // actual early return is below, after every hook in this component has
  // been called unconditionally (Rules of Hooks: this can't return early
  // before them, since `property` becoming non-null on a later render must
  // not change how many hooks this component calls).
  const property = properties.find((p) => p.id === id || p._id === id) || null;

  const [selectedDate, setSelectedDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow;
  });
  const [selectedTimeSlot, setSelectedTimeSlot] = useState(TIME_SLOTS[4]); // Defaults to 11:00 AM
  const [visitors, setVisitors] = useState(1);
  // Previously defaulted to a fabricated 'Rahul Sharma' / '9876543210' —
  // anyone who didn't notice and edit these before confirming submitted a
  // visit request under a fake name with an unreachable number, leaving the
  // property owner unable to actually contact the real visitor. Prefill
  // with the logged-in user's own details instead, same as the "use my
  // details" pattern elsewhere in Rentals.
  const [name, setName] = useState(user?.name || '');
  const [mobile, setMobile] = useState(user?.phone || '');
  
  // Calendar UI states
  const [showCalendar, setShowCalendar] = useState(false);
  const [viewDate, setViewDate] = useState(() => new Date());

  const incrementVisitors = () => setVisitors(prev => prev + 1);
  const decrementVisitors = () => setVisitors(prev => (prev > 1 ? prev - 1 : 1));

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('UPI');
  const walletOffers = useWalletOffers();

  if (!property) {
    return (
      <View style={{ flex: 1 }} className="bg-bg items-center justify-center p-5">
        <Text className="text-base font-bold text-text-primary mb-4">{t('rentalsdetail_unavailable')}</Text>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          className="px-5 py-2.5 bg-primary rounded-xl"
        >
          <Text className="text-white font-bold">{t('rentalsdetail_go_back')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const subcategory = subcategories.find(s => s.name === property.type && s.categoryId === 'rentals') || {};

  // Free visits calculation
  const pastVisits = bookings.filter(b =>
    b.subcategoryId &&
    (typeof b.subcategoryId === 'string' ? b.subcategoryId : b.subcategoryId.id) === subcategory.id &&
    b.status !== 'Cancelled'
  ).length;

  const freeVisitsAllowed = subcategory.freeVisitsPerUser || 0;
  const isFree = pastVisits < freeVisitsAllowed;

  // Matches exactly how the backend independently recomputes this for
  // property visits (see the propertyId + subcategoryId branch in
  // bookings.ts) — that recalculation is authoritative regardless of what's
  // sent here, so this is purely to make the pre-payment estimate the user
  // sees match what they'll actually be charged.
  const baseAmount = isFree ? 0 : (subcategory.price || 0);
  // GST on (base + convenience + platform fee), not on the raw base alone —
  // must match the backend's identical fix exactly, since that's the
  // authoritative recalculation for property visits and this is just its
  // pre-payment estimate.
  const convenienceFee = isFree ? 0 : resolveFeeAmount(subcategory.convenienceRate, subcategory.convenienceType, baseAmount);
  const platformFee = isFree ? 0 : resolveFeeAmount(subcategory.platformFee, subcategory.platformFeeType, baseAmount);
  const gstAmount = isFree ? 0 : resolveFeeAmount(subcategory.gstRate, subcategory.gstType, baseAmount + convenienceFee + platformFee);
  const visitBill = baseAmount + gstAmount + convenienceFee + platformFee;
  // The offer admin set for paying by wallet (Settings > Wallet). The server
  // works the same discount out again for a property visit, so this is what
  // will actually be charged.
  const walletOffer = pickWalletOffer(walletOffers, { categoryId: subcategory.categoryId, subcategoryId: subcategory.id || subcategory._id }, visitBill);
  const walletOfferSaving = walletDiscountFor(walletOffer, visitBill);
  const walletDiscount = selectedPaymentMethod === 'Wallet' ? walletOfferSaving : 0;
  const totalAmount = Math.round((visitBill - walletDiscount) * 100) / 100;

  const buildVisitBookingData = (paymentMethod, razorpayProof) => {
    const dayVal = selectedDate.getDate();
    const monthName = MONTHS[selectedDate.getMonth()];
    return {
      propertyId: property.id,
      propertyOwnerId: property.ownerId,
      subcategoryId: subcategory.id,
      date: `${dayVal} ${monthName} ${selectedDate.getFullYear()}`,
      time: selectedTimeSlot.label,
      address: property.location,
      baseAmount,
      gstAmount,
      convenienceFee,
      platformFee,
      totalAmount,
      paymentMethod,
      subServicePreference: `${visitors} visitors - Name: ${name}, Mobile: ${mobile}`,
      razorpayOrderId: razorpayProof?.orderId,
      razorpayPaymentId: razorpayProof?.paymentId,
      razorpaySignature: razorpayProof?.signature,
    };
  };

  // A paid visit booking unlocks the owner's contact details server-side
  // (see redactOwnerContact in properties.ts) — the property object
  // already held in the store was fetched before this booking existed,
  // so it's still redacted. Re-fetch this one property fresh to get the
  // now-unlocked name/phone to show right away instead of making the
  // customer go dig for it separately.
  const showVisitScheduledAlert = async () => {
    const dayVal = selectedDate.getDate();
    const monthName = MONTHS[selectedDate.getMonth()];
    const weekdayName = DAYS[selectedDate.getDay()];

    let ownerName = property.owner?.name;
    let ownerPhone = property.ownerPhone || property.owner?.phone;
    try {
      const res = await apiClient.get(`/properties/${property.id}`);
      ownerName = res.data?.ownerName || res.data?.owner?.name || ownerName;
      ownerPhone = res.data?.ownerPhone || res.data?.owner?.phone || ownerPhone;
    } catch (fetchErr) {
      console.warn('Could not refresh owner contact details after booking:', fetchErr.message);
    }

    const ownerContactLine = ownerPhone
      ? t('rentalsschedule_owner_contact_line').replace('{name}', ownerName || t('rentalschatroom_owner_fallback')).replace('{phone}', ownerPhone)
      : '';

    Alert.alert(
      t('rentalsschedule_visit_scheduled_title'),
      t('rentalsschedule_visit_scheduled_body')
        .replace('{property}', property.title)
        .replace('{day}', dayVal)
        .replace('{month}', monthName)
        .replace('{weekday}', weekdayName)
        .replace('{time}', selectedTimeSlot.label) + ownerContactLine,
      [
        // Submitting an interest form lands the message in the property's
        // chat (see RentalsApplyScreen) — not offered for agent-posted
        // listings, since chat is disabled for those (no real owner
        // account on the other end to receive it).
        ...(property.postedByAgent ? [] : [{
          text: t('rentalsschedule_submit_interest_form'),
          onPress: () => navigation.navigate('RentalsApply', { id: property.id }),
        }]),
        {
          text: t('rentalsschedule_go_to_bookings'),
          onPress: () => navigation.navigate('Bookings'),
        }
      ]
    );
  };

  const createVisitBooking = async (paymentMethod, razorpayProof) => {
    try {
      await addBooking(buildVisitBookingData(paymentMethod, razorpayProof));
      await showVisitScheduledAlert();
    } catch (err) {
      const isNetworkError = !err?.response;
      Alert.alert(
        t('error'),
        isNetworkError
          ? t('rentalsschedule_network_error')
          : (err?.response?.data?.message || t('rentalsschedule_booking_failed'))
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmVisit = async () => {
    if (isSubmitting) return;

    if (!name.trim() || !mobile.trim()) {
      Alert.alert(t('error'), t('rentalsschedule_fill_name_mobile'));
      return;
    }

    // Nothing to actually charge for a free visit — skip payment method
    // entirely and just book it.
    if (totalAmount <= 0) {
      setIsSubmitting(true);
      await createVisitBooking('Wallet');
      return;
    }

    if (selectedPaymentMethod === 'Wallet') {
      if (walletBalance < totalAmount) {
        Alert.alert(t('rentalsschedule_insufficient_balance_title'), t('rentalsschedule_insufficient_balance_body'));
        return;
      }
      setIsSubmitting(true);
      await createVisitBooking('Wallet');
      return;
    }

    // UPI — the booking is only ever created AFTER the online checkout reports a real
    // success, so cancelling or failing the payment never books anything.
    // The signed proof (order id / payment id / signature) is forwarded to
    // the booking create call, which independently re-verifies it
    // server-side and marks the booking Paid right there — no separate
    // patch-by-id step, and no window where an unpaid booking exists.
    setIsSubmitting(true);
    const orderId = `order_${Date.now()}`;
    const cleanup = () => {
      successSub.remove();
      failSub.remove();
      cancelSub.remove();
    };
    const successSub = DeviceEventEmitter.addListener(`PAYMENT_SUCCESS_${orderId}`, async (proof) => {
      cleanup();
      await createVisitBooking('UPI', proof);
    });
    const failSub = DeviceEventEmitter.addListener(`PAYMENT_FAILED_${orderId}`, () => {
      cleanup();
      setIsSubmitting(false);
    });
    const cancelSub = DeviceEventEmitter.addListener(`PAYMENT_CANCELLED_${orderId}`, () => {
      cleanup();
      setIsSubmitting(false);
    });

    navigation.navigate('PaymentCheckout', {
      amount: Math.round(totalAmount * 100),
      bookingId: orderId,
    });
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      {/* Header */}
      <View className="flex-row items-center px-5 py-3 border-b border-gray-100">
        <BackButton onPress={() => navigation.goBack()} style={{ marginRight: 12 }} />
        <Text className="text-lg font-bold text-text-primary">{t('rentalsamenities_schedule_visit')}</Text>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} className="px-5 pt-4">
        {/* Property Summary Card */}
        <View className="bg-gray-50 rounded-2xl p-3 flex-row mb-6 border border-gray-100">
          <Image
            source={{ uri: getPropertyImage(property) }}
            style={{ width: 80, height: 80, borderRadius: 12 }}
            contentFit="cover"
          />
          <View className="flex-1 ml-3.5 justify-center">
            <Text className="text-sm font-bold text-text-primary" numberOfLines={1}>
              {property.title}
            </Text>
            <View className="flex-row items-center mt-1">
              <Ionicons name="location-outline" size={12} color="#6B7280" />
              <Text className="text-xs text-text-secondary ml-1" numberOfLines={1}>
                {property.location}
              </Text>
            </View>
            <Text className="text-sm font-bold text-primary mt-1.5">
              ₹{Number(property.price || 0).toLocaleString()}
              <Text className="text-[10px] font-normal text-text-secondary">{t('rentalsapply_per_month')}</Text>
            </Text>
          </View>
        </View>

        {/* Select Date Section */}
        <Text className="text-sm font-bold text-text-primary mb-3">{t('rentalsschedule_select_date')}</Text>
        <TouchableOpacity
          onPress={() => setShowCalendar(!showCalendar)}
          className="flex-row items-center justify-between bg-gray-50 border border-gray-100 rounded-2xl px-4 py-3.5 mb-4"
          activeOpacity={0.7}
        >
          <View className="flex-row items-center">
            <Ionicons name="calendar-outline" size={20} color="#083281" />
            <Text className="text-base text-text-primary font-semibold ml-3">
              {selectedDate.toDateString() === new Date().toDateString()
                ? `${t('rentalsschedule_today')}, `
                : selectedDate.toDateString() === new Date(Date.now() + 86400000).toDateString()
                ? `${t('rentalsschedule_tomorrow')}, `
                : ""}
              {selectedDate.getDate()} {MONTHS[selectedDate.getMonth()]} {selectedDate.getFullYear()}
            </Text>
          </View>
          <Ionicons name={showCalendar ? "chevron-up" : "chevron-down"} size={20} color="#6B7280" />
        </TouchableOpacity>

        {showCalendar && (
          <View className="bg-white border border-gray-100 rounded-2xl p-4 mb-6 shadow-sm">
            {/* Calendar Month Selector */}
            <View className="flex-row items-center justify-between mb-4">
              <TouchableOpacity
                onPress={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))}
                className="p-2 rounded-full bg-gray-50"
              >
                <Ionicons name="chevron-back" size={16} color="#111827" />
              </TouchableOpacity>
              <Text className="text-base font-bold text-text-primary">
                {MONTHS[viewDate.getMonth()]} {viewDate.getFullYear()}
              </Text>
              <TouchableOpacity
                onPress={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))}
                className="p-2 rounded-full bg-gray-50"
              >
                <Ionicons name="chevron-forward" size={16} color="#111827" />
              </TouchableOpacity>
            </View>

            {/* Weekdays Header */}
            <View className="flex-row justify-between mb-2">
              {['rentalsschedule_weekday_su', 'rentalsschedule_weekday_mo', 'rentalsschedule_weekday_tu', 'rentalsschedule_weekday_we', 'rentalsschedule_weekday_th', 'rentalsschedule_weekday_fr', 'rentalsschedule_weekday_sa'].map((dayKey, idx) => (
                <View key={idx} className="w-[14%] items-center">
                  <Text className="text-xs font-bold text-text-secondary">{t(dayKey)}</Text>
                </View>
              ))}
            </View>

            {/* Days Grid */}
            <View className="flex-row flex-wrap">
              {generateCalendarGrid(viewDate).map((date, idx) => {
                if (!date) {
                  return <View key={`empty-${idx}`} className="w-[14%] h-10" />;
                }
                const isSelected = date.toDateString() === selectedDate.toDateString();
                const isPast = date < new Date(new Date().setHours(0,0,0,0));
                
                return (
                  <TouchableOpacity
                    key={`day-${idx}`}
                    disabled={isPast}
                    onPress={() => {
                      setSelectedDate(date);
                      setShowCalendar(false);
                    }}
                    className={`w-[14%] h-10 items-center justify-center rounded-full ${
                      isSelected
                        ? 'bg-primary'
                        : isPast
                        ? 'opacity-25'
                        : 'active:bg-gray-50'
                    }`}
                  >
                    <Text className={`text-sm font-semibold ${
                      isSelected
                        ? 'text-white'
                        : isPast
                        ? 'text-text-secondary'
                        : 'text-text-primary'
                    }`}>
                      {date.getDate()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* Select Time Section */}
        <Text className="text-sm font-bold text-text-primary mb-3">{t('rentalsschedule_select_time')}</Text>
        <View
          className="bg-white border border-gray-100 rounded-2xl p-3 mb-6"
          style={{ height: 180 }}
        >
          <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={true}>
            <View className="flex-row flex-wrap justify-between">
              {TIME_SLOTS.map((slot) => {
                const active = selectedTimeSlot.id === slot.id;
                return (
                  <TouchableOpacity
                    key={slot.id}
                    onPress={() => setSelectedTimeSlot(slot)}
                    activeOpacity={0.7}
                    style={{ width: '31%', marginHorizontal: '1%' }}
                    className={`py-3 rounded-xl mb-3 border items-center justify-center ${active
                        ? 'bg-primary border-primary'
                        : 'bg-white border-gray-100'
                      }`}
                  >
                    <Text className={`text-[10px] font-bold ${active ? 'text-white' : 'text-text-primary'}`}>
                      {slot.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {/* Visitors Counter */}
        <View className="flex-row items-center justify-between mb-6 bg-gray-50 rounded-2xl p-4 border border-gray-100/50">
          <View>
            <Text className="text-sm font-bold text-text-primary">{t('rentalsschedule_number_of_visitors')}</Text>
            <Text className="text-xs text-text-secondary mt-0.5">{t('rentalsschedule_including_yourself')}</Text>
          </View>
          <View className="flex-row items-center">
            <TouchableOpacity
              onPress={decrementVisitors}
              className="w-10 h-10 rounded-xl bg-white border border-gray-200 items-center justify-center"
            >
              <Ionicons name="remove" size={18} color="#111827" />
            </TouchableOpacity>
            <Text className="text-base font-bold text-text-primary mx-4">{visitors}</Text>
            <TouchableOpacity
              onPress={incrementVisitors}
              className="w-10 h-10 rounded-xl bg-white border border-gray-200 items-center justify-center"
            >
              <Ionicons name="add" size={18} color="#111827" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Your Details */}
        <Text className="text-sm font-bold text-text-primary mb-3">{t('rentalsschedule_your_details')}</Text>
        <View className="mb-8">
          <View className="mb-4">
            <Text className="text-xs text-text-secondary mb-2 font-semibold">{t('rentalsschedule_full_name')}</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t('rentalsschedule_enter_name')}
              placeholderTextColor="#9CA3AF"
              className="bg-gray-50 rounded-xl px-4 py-3 text-sm text-text-primary border border-gray-100"
            />
          </View>
          <View className="mb-4">
            <Text className="text-xs text-text-secondary mb-2 font-semibold">{t('rentalsschedule_mobile_number')}</Text>
            <TextInput
              value={mobile}
              onChangeText={setMobile}
              placeholder={t('rentalsschedule_enter_mobile')}
              placeholderTextColor="#9CA3AF"
              keyboardType="phone-pad"
              className="bg-gray-50 rounded-xl px-4 py-3 text-sm text-text-primary border border-gray-100"
            />
          </View>
        </View>

        {/* Payment Summary */}
        <Text className="text-sm font-bold text-text-primary mb-3">{t('rentalsschedule_visit_charges')}</Text>
        <View className="mb-6 bg-gray-50 p-4 rounded-2xl border border-gray-100">
          <View className="flex-row justify-between mb-2">
            <Text className="text-sm text-text-secondary">{t('rentalsschedule_base_price')}</Text>
            <Text className="text-sm font-medium text-text-primary">₹{baseAmount.toFixed(2)}</Text>
          </View>
          {/* GST and fees as one line, with a link under it that lists
              each of them. */}
          <TaxesAndFees
            lines={taxAndFeeLines({ gst: gstAmount, convenience: convenienceFee, platform: platformFee })}
            style={{ marginBottom: 10 }}
            labelStyle={{ fontSize: 14, fontWeight: '400', color: '#6B7280' }}
            valueStyle={{ fontSize: 14, fontWeight: '500', color: '#111827' }}
          />
          {walletDiscount > 0 && (
            <View className="flex-row justify-between mb-3">
              <Text className="text-sm text-[#2CA01C]">Wallet Offer ({walletOfferLabel(walletOffer)})</Text>
              <Text className="text-sm font-medium text-[#2CA01C]">-₹{walletDiscount.toFixed(2)}</Text>
            </View>
          )}
          <View className="flex-row justify-between pt-3 border-t border-gray-200">
            <Text className="text-sm font-bold text-text-primary">{t('rentalsschedule_total_amount')}</Text>
            <Text className="text-sm font-bold text-primary">₹{totalAmount.toFixed(2)}</Text>
          </View>
          {isFree && (
            <View className="mt-3 bg-[#eaf5e8] rounded-lg p-2 items-center">
              <Text className="text-xs font-bold text-[#2CA01C]">
                {t('rentalsschedule_free_visits_remaining').replace('{count}', freeVisitsAllowed - pastVisits)}
              </Text>
            </View>
          )}
        </View>

        {/* Payment Method — only matters when there's actually something to pay */}
        {totalAmount > 0 && (
          <>
            <Text className="text-sm font-bold text-text-primary mb-3">{t('rentalsschedule_payment_method')}</Text>
            <View className="mb-8">
              <TouchableOpacity
                onPress={() => setSelectedPaymentMethod('Wallet')}
                activeOpacity={0.7}
                className={`flex-row items-center justify-between rounded-2xl px-4 py-3.5 mb-3 border ${
                  selectedPaymentMethod === 'Wallet' ? 'border-primary bg-blue-50/40' : 'border-gray-100 bg-gray-50'
                }`}
              >
                <View className="flex-row items-center">
                  <Ionicons name="wallet-outline" size={20} color="#083281" />
                  <View className="ml-3">
                    <View className="flex-row items-center">
                      <Text className="text-sm font-semibold text-text-primary">{t('tab_wallet')}</Text>
                      {walletOffer && (
                        <View className="bg-emerald-100 px-1.5 py-0.5 rounded ml-2">
                          <Text className="text-emerald-800 font-bold text-[10px]">{walletOfferLabel(walletOffer)}</Text>
                        </View>
                      )}
                    </View>
                    <Text className={`text-xs font-bold ${walletBalance < totalAmount ? 'text-red-500' : 'text-[#2CA01C]'}`}>
                      {t('rentalsschedule_balance').replace('{amount}', walletBalance.toFixed(2))}
                    </Text>
                    {walletOfferSaving > 0 && (
                      <Text className="text-xs font-bold text-emerald-700">Save ₹{walletOfferSaving.toFixed(2)} on this visit</Text>
                    )}
                  </View>
                </View>
                <View className={`w-5 h-5 rounded-full border-2 items-center justify-center ${selectedPaymentMethod === 'Wallet' ? 'border-primary' : 'border-gray-300'}`}>
                  {selectedPaymentMethod === 'Wallet' && <View className="w-2.5 h-2.5 rounded-full bg-primary" />}
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setSelectedPaymentMethod('UPI')}
                activeOpacity={0.7}
                className={`flex-row items-center justify-between rounded-2xl px-4 py-3.5 border ${
                  selectedPaymentMethod === 'UPI' ? 'border-primary bg-blue-50/40' : 'border-gray-100 bg-gray-50'
                }`}
              >
                <View className="flex-row items-center">
                  <Ionicons name="qr-code-outline" size={20} color="#083281" />
                  <Text className="text-sm font-semibold text-text-primary ml-3">{t('rentalsschedule_upi_online_pay')}</Text>
                </View>
                <View className={`w-5 h-5 rounded-full border-2 items-center justify-center ${selectedPaymentMethod === 'UPI' ? 'border-primary' : 'border-gray-300'}`}>
                  {selectedPaymentMethod === 'UPI' && <View className="w-2.5 h-2.5 rounded-full bg-primary" />}
                </View>
              </TouchableOpacity>
            </View>
          </>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>
      </KeyboardAvoidingView>

      {/* Confirm Button */}
      <View
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0, paddingBottom: 20 + Math.max(insets.bottom, 20) }}
        className="bg-white px-5 pt-3 border-t border-gray-100"
      >
        <TouchableOpacity
          onPress={handleConfirmVisit}
          activeOpacity={0.8}
          className="bg-primary py-4 rounded-xl items-center justify-center"
          style={{
            borderRadius: 12,
            opacity: ((selectedPaymentMethod === 'Wallet' && walletBalance < totalAmount) || isSubmitting) ? 0.6 : 1,
          }}
          disabled={(selectedPaymentMethod === 'Wallet' && walletBalance < totalAmount) || isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text className="text-white font-bold text-base">
              {totalAmount > 0 ? t('rentalsschedule_confirm_visit_pay').replace('{amount}', totalAmount.toFixed(2)) : t('rentalsschedule_confirm_visit')}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

