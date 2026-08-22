import React, { useState, useEffect, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, StyleSheet, Alert, Modal, Image, Platform, useWindowDimensions, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '../api/client';
import { SERVICE_IMAGES, SUB_SERVICES_METADATA } from '../constants/mockData';
import { Image as ExpoImage } from 'expo-image';
import { getCartItemImage } from './CartScreen';

let WebViewComponent: any = null;
if (Platform.OS !== 'web') {
  try {
    WebViewComponent = require('react-native-webview').WebView;
  } catch (err) {
    console.warn('react-native-webview loading failed:', err);
  }
} else {
  try {
    WebViewComponent = require('../shims/WebView.web').WebView;
  } catch (err) {}
}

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

// Returns true if the slot time has already passed today
const isSlotInPast = (slotStr: string, isTodaySelected: boolean): boolean => {
  if (!isTodaySelected) return false;
  try {
    const now = new Date();
    const match = slotStr.match(/^(\d+):(\d+)\s*(AM|PM)$/i);
    if (!match) return false;
    let hour = parseInt(match[1], 10);
    const minute = parseInt(match[2], 10);
    const ampm = match[3].toUpperCase();
    if (ampm === 'PM' && hour !== 12) hour += 12;
    else if (ampm === 'AM' && hour === 12) hour = 0;
    if (now.getHours() > hour) return true;
    if (now.getHours() === hour && now.getMinutes() >= minute) return true;
    return false;
  } catch { return false; }
};

const BOOKING_TIME_SLOTS = [
  '7:00 AM', '7:30 AM', '8:00 AM', '8:30 AM', '9:00 AM', '9:30 AM',
  '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', '12:00 PM', '12:30 PM',
  '1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM', '3:00 PM', '3:30 PM',
  '4:00 PM', '4:30 PM', '5:00 PM', '5:30 PM', '6:00 PM', '6:30 PM',
  '7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM'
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
  hours = hours ? hours : 12; // the hour '₹0' should be '₹12'
  return `${hours}:00 ${ampm}`;
};

export const BookingScreen: React.FC<RootStackScreenProps<'Booking'>> = ({ route, navigation }) => {
  const params = (route.params || {}) as any;
  const scrollViewRef = useRef<ScrollView>(null);
  const { workerId, formRequirements } = params;
  const { selectedWorker, addBooking, deductWalletFunds, walletBalance, location, userCoordinates, selectedSubcategory, categories, cart, clearServiceCart, serviceCart, updateServiceCartQuantity, user } = useStore();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && width >= 768;

  const worker = workerId === 'broadcast' ? null : selectedWorker;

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
    return '';
  });
  const [address, setAddress] = useState(location || 'Madhapur, Hyderabad, Telangana');
  const initialDuration = formRequirements?.durationValue 
    ? `${formRequirements.durationValue} ${t(formRequirements.durationType || 'days') || formRequirements.durationType}`
    : '8 Hours';
  const [duration, setDuration] = useState(initialDuration);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Wallet' | 'Cash'>('UPI');

  // Booking flow modals
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [isSubmittingBooking, setIsSubmittingBooking] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [showWebViewPayment, setShowWebViewPayment] = useState(false);
  const [webViewUrl, setWebViewUrl] = useState('');
  const [showSlotError, setShowSlotError] = useState(false);
  const [showSlotErrorModal, setShowSlotErrorModal] = useState(false);
  const [placedBookingId, setPlacedBookingId] = useState<string>('');
  const [isLocating, setIsLocating] = useState(false);

  const handleSelectTime = (selectedTime: string) => {
    setTime(selectedTime);
    setShowSlotError(false);
  };

  const [priorityFee, setPriorityFee] = useState<number>(0);
  const [customFee, setCustomFee] = useState<string>('');
  const [isCustomFeeFocus, setIsCustomFeeFocus] = useState(false);

  const [quantity, setQuantity] = useState(1);
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  // Modal Dialog states
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [isTimePickerOpen, setIsTimePickerOpen] = useState(false);
  const [isPriceDetailsOpen, setIsPriceDetailsOpen] = useState(false);
  const [currentMonthDate, setCurrentMonthDate] = useState(new Date());

  useEffect(() => {
    const loadFullAddress = async () => {
      try {
        const fullAddr = await AsyncStorage.getItem('selected_full_address');
        if (fullAddr) {
          setAddress(fullAddr);
        } else {
          const savedStr = await AsyncStorage.getItem('saved_addresses');
          if (savedStr) {
            const saved = JSON.parse(savedStr);
            const def = saved.find((a: any) => a.isDefault) || saved[0];
            if (def) {
              setAddress(def.subtitle);
            }
          }
        }
      } catch (e) {
        console.log('Error loading full address: ', e);
      }
    };
    loadFullAddress();
  }, []);

  const handleGetCurrentLocation = () => {
    setIsLocating(true);
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const { latitude, longitude } = pos.coords;
          try {
            const res = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`
            );
            const data = await res.json();
            const addr = data?.display_name || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
            setAddress(addr);
          } catch {
            setAddress(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
          }
          setIsLocating(false);
        },
        () => {
          setIsLocating(false);
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    } else {
      setIsLocating(false);
    }
  };

  if (!worker && workerId !== 'broadcast') {
    return (
      <SafeAreaView className="flex-1 bg-slate-50 justify-center items-center">
        <Text className="text-slate-500 font-bold">{t('worker_profile_not_found')}</Text>
      </SafeAreaView>
    );
  }

  const durationFactor = formRequirements?.durationValue || 1;
  const workersFactor = formRequirements?.numWorkers || 1;
  
  const baseWorkerRate = (worker && worker.pricePerDay) ? worker.pricePerDay : (params.price || selectedSubcategory?.price || 500);
  let discountVal = 0;
  if (selectedSubcategory?.discount) {
    if (selectedSubcategory.discountType === 'flat') {
      discountVal = selectedSubcategory.discount;
    } else {
      discountVal = (baseWorkerRate * selectedSubcategory.discount) / 100;
    }
  }
  const effectiveWorkerRate = Math.max(0, baseWorkerRate - discountVal);
  
  const subcategory = worker?.subcategories?.[0] || selectedSubcategory;
  const isSkilled = subcategory?.categoryId === 'skilled-professionals';
  
  const baseAmount = baseWorkerRate * quantity;
  const gstAmount = Math.round(baseAmount * 0.18);
  const convenienceFeeAmount = Math.round(baseAmount * 0.10);
  const discountAmount = (appliedCoupon === 'N2U_1' && baseAmount >= 200) ? 22 : 0;
  
  const finalAmount = Math.max(0, baseAmount + gstAmount + convenienceFeeAmount + priorityFee - discountAmount);
  const totalAmount = finalAmount;
  const originalBaseAmount = baseAmount;
  const totalDiscount = discountAmount;

  const gstRate = 18;
  const convenienceRate = 10;
  const insuranceFeeVal = 0;
  const insuranceType = 'flat';
  const chargesType = 'Exclusive';
  const insuranceFeeAmount = 0;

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
    setIsDatePickerOpen(false);
  };

  const handleConfirmBooking = async () => {
    if (!time) {
      setShowSlotError(true);
      setShowSlotErrorModal(true);
      return;
    }
    // Show payment selection modal first
    setShowPaymentModal(true);
  };

  const handleProceedToPay = async () => {
    if (isSubmittingBooking) return;

    if (paymentMethod === 'Wallet' && walletBalance < finalAmount) {
      Alert.alert(
        t('insufficient_funds'),
        t('insufficient_funds_msg')
          .replace('{balance}', walletBalance.toString())
          .replace('{fee}', finalAmount.toString()),
        [{ text: t('ok') }]
      );
      return;
    }

    const optimisticId = 'bk-' + Date.now();
    const newBooking = {
      subcategoryId: selectedSubcategory?.id || worker?.subcategories?.[0]?.id || 'plumber',
      serviceId: selectedSubcategory?.id || worker?.subcategories?.[0]?.id || 'plumber',
      serviceName: selectedSubcategory?.name || 'Home Service',
      categoryId: selectedSubcategory?.categoryId || 'house-workers',
      categoryName: categories.find(c => c.id === (selectedSubcategory?.categoryId || 'house-workers'))?.title || 'House Workers',
      subcategoryName: selectedSubcategory?.name || 'Home Service',
      serviceType: selectedSubcategory?.name || 'Home Service',
      workerId: worker?.id || null,
      date: date,
      time: time,
      address: address,
      totalAmount: finalAmount,
      baseAmount: baseAmount,
      gstAmount: gstAmount,
      convenienceFee: convenienceFeeAmount,
      insuranceFee: insuranceFeeAmount,
      chargesType: chargesType,
      priorityFee: priorityFee,
      lat: userCoordinates?.latitude || 17.4400,
      lng: userCoordinates?.longitude || 78.3800,
      subServicePreference: formRequirements?.subServicePreference || null,
      paymentMethod: paymentMethod,
      duration: duration || '1 - 2 Hours',
    };

    if (paymentMethod === 'Cash' || paymentMethod === 'Wallet') {
      // 1. Instant zero-latency navigation
      setShowPaymentModal(false);
      clearServiceCart();
      navigation.navigate('LiveTracking', { 
        bookingId: optimisticId,
        initialBooking: {
          id: optimisticId,
          ...newBooking,
          status: 'Pending',
        }
      });

      // 2. Fire backend booking creation in background
      addBooking(newBooking).catch((err) => {
        console.error('Background booking creation failed:', err);
      });
      return;
    }

    // UPI / Online Payment Flow
    setIsSubmittingBooking(true);
    try {
      const createdBooking = await addBooking(newBooking);
      if (!createdBooking) {
        throw new Error('Unable to create booking on the server. Please try again.');
      }
      const bookingId = createdBooking.id || (createdBooking as any)._id || optimisticId;

      const activeKeyId = 'rzp_live_TO3EluKLEiEPVb';
      const amountInPaise = Math.round(finalAmount * 100);

      // 1. Create order on backend
      const orderRes = await apiClient.post('/razorpay/create-order', {
        amount: amountInPaise,
        currency: 'INR',
        receipt: bookingId
      });
      const order = orderRes.data;

      // Close modal before opening Razorpay
      setShowPaymentModal(false);
      setIsSubmittingBooking(false);

      // 2. Open checkout
      if (Platform.OS === 'web') {
        if (!(window as any).Razorpay) {
          await new Promise((resolve) => {
            const script = document.createElement('script');
            script.src = 'https://checkout.razorpay.com/v1/checkout.js';
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
          });
        }

        const options = {
          key: activeKeyId,
          amount: order.amount,
          currency: order.currency,
          name: 'Needs2U',
          description: 'Payment for Service',
          order_id: order.id,
          handler: async function (response: any) {
            try {
              await apiClient.post('/razorpay/verify-payment', {
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
                bookingId: bookingId,
              });
              clearServiceCart();
              navigation.navigate('LiveTracking', { 
                bookingId: bookingId,
                initialBooking: {
                  id: bookingId,
                  ...newBooking,
                  status: 'Pending',
                }
              });
            } catch (verifyErr: any) {
              Alert.alert('Payment Verification Failed', verifyErr.response?.data?.message || verifyErr.message);
            }
          },
          modal: {
            ondismiss: function() {
              Alert.alert('Payment Cancelled', 'You cancelled the booking payment.');
            }
          },
          prefill: {
            name: user?.name || 'Customer',
            email: user?.email || 'customer@example.com',
            contact: user?.phone || '9999999999',
          },
          theme: { color: '#083281' }
        };
        const rzp = new (window as any).Razorpay(options);
        rzp.open();
      } else {
        // WebView flow on native
        const htmlContent = `
          <!DOCTYPE html>
          <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
            <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
          </head>
          <body>
            <script>
              var options = {
                key: '${activeKeyId}',
                amount: ${order.amount},
                currency: '${order.currency}',
                name: 'Needs2U',
                description: 'Payment for Service',
                order_id: '${order.id}',
                handler: function(response) {
                  window.ReactNativeWebView.postMessage(JSON.stringify({
                    event: 'payment.success',
                    paymentId: response.razorpay_payment_id,
                    orderId: response.razorpay_order_id,
                    signature: response.razorpay_signature
                  }));
                },
                modal: {
                  ondismiss: function() {
                    window.ReactNativeWebView.postMessage(JSON.stringify({
                      event: 'payment.cancelled'
                    }));
                  }
                },
                prefill: {
                  name: '${user?.name || 'Customer'}',
                  email: '${user?.email || 'customer@example.com'}',
                  contact: '${user?.phone || '9999999999'}'
                },
                theme: { color: '#083281' }
              };
              var rzp = new Razorpay(options);
              rzp.on('payment.failed', function(resp) {
                window.ReactNativeWebView.postMessage(JSON.stringify({
                  event: 'payment.failed',
                  error: resp.error.description
                }));
              });
              rzp.open();
            </script>
          </body>
          </html>
        `;
        setPlacedBookingId(bookingId);
        setWebViewUrl(htmlContent);
        setShowWebViewPayment(true);
      }
    } catch (err: any) {
      setIsSubmittingBooking(false);
      setShowPaymentModal(false);
      console.error('Error creating booking:', err);
      const errMsg = err.response?.data?.message || err.message || 'Unknown error';
      setBookingError(errMsg);
    }
  };

  if (showSuccessModal) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#ffffff', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
        <StatusBar style="dark" />
        
        {/* Green Circle with White Tick */}
        <View style={{
          width: 80,
          height: 80,
          borderRadius: 40,
          backgroundColor: '#10B981',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 24,
        }}>
          <LucideIcon name="Check" size={44} color="#ffffff" />
        </View>

        <Text style={{ fontSize: 22, fontWeight: '700', color: '#0f172a', marginBottom: 12, textAlign: 'center' }}>
          {t('payment_successful') || 'Payment Successful!'}
        </Text>

        <Text style={{ fontSize: 14, color: '#64748b', textAlign: 'center', lineHeight: 20 }}>
          {t('booking_being_confirmed') || 'Your booking is being confirmed...'}
        </Text>
      </SafeAreaView>
    );
  }

  if (bookingError) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#ffffff', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
        <StatusBar style="dark" />
        
        {/* Red Circle with X Cross */}
        <View style={{
          width: 80,
          height: 80,
          borderRadius: 40,
          backgroundColor: '#EF4444',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 24,
        }}>
          <LucideIcon name="X" size={32} color="#ffffff" />
        </View>

        <Text style={{ fontSize: 20, fontWeight: '800', color: '#0f172a', marginBottom: 10, textAlign: 'center' }}>
          Booking Failed
        </Text>

        <Text style={{ fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 18, marginBottom: 24, maxWidth: 360 }}>
          {bookingError}
        </Text>

        <TouchableOpacity
          onPress={async () => {
            const isAuthErr = bookingError.toLowerCase().includes('token') || 
                              bookingError.toLowerCase().includes('denied') || 
                              bookingError.toLowerCase().includes('auth') ||
                              bookingError.toLowerCase().includes('unauthorized');
            if (isAuthErr) {
              try {
                const { useStore } = require('../store/useStore');
                await useStore.getState().logout();
              } catch (e) {
                console.error('Manual logout from error screen failed:', e);
              }
            }
            setBookingError(null);
          }}
          activeOpacity={0.8}
          style={{
            backgroundColor: '#083281',
            paddingVertical: 12,
            paddingHorizontal: 24,
            borderRadius: 12,
            alignItems: 'center',
          }}
        >
          <Text style={{ color: '#ffffff', fontSize: 13, fontWeight: '700' }}>
            {bookingError.toLowerCase().includes('token') || 
             bookingError.toLowerCase().includes('denied') || 
             bookingError.toLowerCase().includes('auth') ||
             bookingError.toLowerCase().includes('unauthorized')
              ? 'Log Out & Log In Again'
              : 'Try Again'}
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="bg-white border-b border-slate-100/80">
        <View 
          style={{
            maxWidth: 1200,
            width: '100%',
            alignSelf: 'center',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: isDesktop ? 24 : 20,
            paddingVertical: 16,
          }}
        >
          <View className="flex-row items-center flex-1">
            <TouchableOpacity 
              className="bg-slate-50 p-2.5 rounded-full mr-4 border border-slate-100 active:scale-95"
              onPress={() => {
                if (navigation.canGoBack()) {
                  navigation.goBack();
                } else {
                  navigation.navigate('Main', { screen: 'HomeTab' } as any);
                }
              }}
            >
              <LucideIcon name="ArrowLeft" size={18} color="#1e293b" />
            </TouchableOpacity>
            <Text className="text-slate-800 font-semibold text-lg">{t('booking_details')}</Text>
          </View>

          <TouchableOpacity 
            onPress={() => navigation.navigate('Cart')}
            className="p-2.5 bg-slate-50 border border-slate-100 rounded-full relative active:scale-95 ml-2"
          >
            <LucideIcon name="ShoppingCart" size={18} color="#334155" />
            {cart.length > 0 && (
              <View 
                style={{ backgroundColor: '#083281' }}
                className="absolute -top-1 -right-1 w-5 h-5 rounded-full items-center justify-center border-2 border-white"
              >
                <Text className="text-white text-[9px] font-bold">{cart.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {isDesktop ? (
        <ScrollView ref={scrollViewRef} showsVerticalScrollIndicator={false} className="flex-1 pt-6 pb-12">
          <View style={{ maxWidth: 1200, width: '100%', alignSelf: 'center', paddingHorizontal: 24 }}>
            <View style={styles.desktopGrid}>
              
              {/* Left Column: Form Section */}
              <View style={styles.desktopLeftCol}>
                
                {/* 1. SELECT DATE */}
                <View style={styles.webFormCard}>
                  <View className="flex-row items-center mb-3">
                    <LucideIcon name="Calendar" size={16} color="#083281" className="mr-2" />
                    <Text className="text-slate-800 text-sm font-semibold uppercase tracking-wider">{t('select_date') || 'Select Date'}</Text>
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row py-1">
                    {getNext7Days().map((item) => {
                      const isSelected = date.replace(/,/g, '').trim() === item.formattedDate.replace(/,/g, '').trim();
                      return (
                        <TouchableOpacity
                          key={item.formattedDate}
                          onPress={() => setDate(`${item.dayNum} ${item.month}, ${new Date().getFullYear()}`)}
                          style={{
                            width: 76,
                            height: 96,
                            backgroundColor: isSelected ? '#083281' : '#f8fafc',
                            borderColor: isSelected ? '#083281' : '#e2e8f0',
                            borderWidth: 1
                          }}
                          className="rounded-2xl items-center justify-center mr-3 active:scale-95 shadow-sm shadow-blue-50/10"
                          activeOpacity={0.7}
                        >
                          <Text style={{ color: isSelected ? '#ffffff' : '#94a3b8' }} className="text-[10px] font-bold uppercase">
                            {item.month}
                          </Text>
                          <Text className={`text-2xl font-semibold my-0.5 ${isSelected ? 'text-white' : 'text-slate-800'}`}>
                            {item.dayNum}
                          </Text>
                          <Text className={`text-[10px] font-bold ${isSelected ? 'text-white' : 'text-slate-500'}`}>
                            {item.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                {/* 2. SELECT TIME SLOT */}
                <View style={[styles.webFormCard, showSlotError ? { borderColor: '#ef4444', borderWidth: 1.5 } : null]}>
                  <View className="flex-row items-center mb-4">
                    <LucideIcon name="Clock" size={16} color={showSlotError ? "#ef4444" : "#083281"} className="mr-2" />
                    <Text className={`text-sm font-semibold uppercase tracking-wider ${showSlotError ? 'text-red-500 font-bold' : 'text-slate-800'}`}>{t('select_time_slot') || 'Select Time Slot'}</Text>
                    {showSlotError && <Text className="text-red-500 text-xs font-bold ml-auto">* Required Field</Text>}
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {BOOKING_TIME_SLOTS.map((slot) => {
                      const isSelected = time.replace(/^0/, '').trim() === slot.replace(/^0/, '').trim();
                      const isPast = isSlotInPast(slot, date === getInitialDateStr());
                      return (
                        <TouchableOpacity
                          key={slot}
                          disabled={isPast}
                          onPress={() => { if (!isPast) handleSelectTime(slot); }}
                          style={{
                            width: '23%',
                            paddingVertical: 11,
                            backgroundColor: isPast ? '#f1f5f9' : (isSelected ? '#083281' : '#ffffff'),
                            borderColor: isPast ? '#e2e8f0' : (isSelected ? '#083281' : '#e2e8f0'),
                            borderWidth: 1.5,
                            borderRadius: 14,
                            alignItems: 'center',
                            justifyContent: 'center',
                            opacity: isPast ? 0.5 : 1,
                          }}
                          activeOpacity={0.7}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '700', color: isPast ? '#cbd5e1' : (isSelected ? '#ffffff' : '#334155') }}>
                            {slot}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* 3. ADDRESS */}
                <View style={styles.webFormCard}>
                  <View className="flex-row items-center mb-3">
                    <LucideIcon name="MapPin" size={16} color="#083281" className="mr-2" />
                    <Text className="text-slate-800 text-sm font-bold uppercase tracking-wider">{t('address')}</Text>
                  </View>
                  <View className="bg-slate-50/50 border border-slate-200/80 rounded-2xl px-4 py-3 flex-row items-start">
                    <TextInput 
                      value={address} 
                      onChangeText={setAddress} 
                      multiline
                      numberOfLines={2}
                      className="flex-1 text-slate-700 font-bold text-sm p-0 leading-5"
                    />
                  </View>
                  {/* Use current location chip */}
                  <TouchableOpacity
                    onPress={handleGetCurrentLocation}
                    disabled={isLocating}
                    activeOpacity={0.75}
                    style={{
                      flexDirection: 'row', alignItems: 'center',
                      alignSelf: 'flex-start',
                      marginTop: 10,
                      paddingHorizontal: 12, paddingVertical: 7,
                      backgroundColor: isLocating ? '#f1f5f9' : '#EEF2FF',
                      borderRadius: 20,
                      borderWidth: 1,
                      borderColor: isLocating ? '#e2e8f0' : '#c7d2fe',
                      gap: 5,
                    }}
                  >
                    <LucideIcon name={isLocating ? 'Loader' : 'LocateFixed'} size={13} color={isLocating ? '#94a3b8' : '#4f46e5'} />
                    <Text style={{ fontSize: 12, fontWeight: '700', color: isLocating ? '#94a3b8' : '#4f46e5' }}>
                      {isLocating ? 'Detecting...' : 'Use current location'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* 4. PRIORITY TIP */}
                <View style={styles.webFormCard}>
                  <View className="flex-row items-center mb-2">
                    <LucideIcon name="Heart" size={16} color="#083281" className="mr-2" />
                    <Text className="text-slate-800 text-sm font-bold uppercase tracking-wider">{t('priority_fee') || 'Priority Tip'}</Text>
                  </View>
                  <Text className="text-slate-500 text-xs mb-4 font-medium">Add a tip to get faster responses from workers.</Text>
                  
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
                        className={`px-6 py-3 rounded-2xl border items-center justify-center active:scale-95 ${
                          priorityFee === fee && !isCustomFeeFocus 
                            ? 'bg-amber-500/10 border-amber-500/40' 
                            : 'bg-slate-50 border-slate-200/70'
                        }`}
                      >
                        <Text className={`font-black text-sm ${priorityFee === fee && !isCustomFeeFocus ? 'text-amber-800' : 'text-slate-700'}`}>
                          {fee === 0 ? 'No tip' : `+₹${fee}`}
                        </Text>
                      </TouchableOpacity>
                    ))}
                    <View className={`flex-row items-center bg-slate-50 border rounded-2xl px-4 h-12 ${isCustomFeeFocus ? 'border-amber-500/40 bg-amber-500/5' : 'border-slate-200/70'}`}>
                      <Text className={`font-black mr-1 text-sm ${isCustomFeeFocus ? 'text-amber-800' : 'text-slate-400'}`}>₹</Text>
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
                        className={`font-black text-sm w-20 p-0 h-full ${isCustomFeeFocus ? 'text-amber-800' : 'text-slate-700'}`}
                      />
                    </View>
                  </View>
                </View>

              </View>

              {/* Right Column: Checkout Details Card */}
              <View style={styles.desktopRightCol}>
              <View style={styles.webSummaryCard}>

                  {/* Header */}
                  <View style={{ backgroundColor: '#083281', borderRadius: 18, padding: 16, marginBottom: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <View>
                      <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 10, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase' }}>Booking Summary</Text>
                      <Text style={{ color: '#ffffff', fontSize: 18, fontWeight: '800', marginTop: 2 }}>
                        {worker ? (worker.profession || 'Service') : (selectedSubcategory?.name || 'General Service')}
                      </Text>
                    </View>
                    <View style={{ backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, padding: 10 }}>
                      <LucideIcon name="ClipboardList" size={22} color="#ffffff" />
                    </View>
                  </View>

                  {/* Worker Info Row */}
                  {worker && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8fafc', borderRadius: 16, padding: 12, marginBottom: 16, borderWidth: 1, borderColor: '#e2e8f0' }}>
                      {worker.avatar && worker.avatar.startsWith('http') ? (
                        <Image source={{ uri: worker.avatar }} style={{ width: 44, height: 44, borderRadius: 12, marginRight: 12, backgroundColor: '#e2e8f0' }} />
                      ) : (
                        <View style={{ width: 44, height: 44, borderRadius: 12, marginRight: 12, backgroundColor: '#eff6ff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#bfdbfe' }}>
                          <Text style={{ fontSize: 20 }}>{worker.avatar || '👨‍🔧'}</Text>
                        </View>
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#1e293b' }}>{worker.name}</Text>
                        <Text style={{ fontSize: 11, fontWeight: '600', color: '#64748b', marginTop: 2 }}>{t(worker.subcategories?.[0]?.id) || worker.subcategories?.[0]?.name}</Text>
                      </View>
                      <View style={{ backgroundColor: '#dcfce7', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#16a34a' }}>✓ Verified</Text>
                      </View>
                    </View>
                  )}

                  {/* Details Section */}
                  <View style={{ backgroundColor: '#f8fafc', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 16, overflow: 'hidden' }}>

                    {/* Schedule Row */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}>
                      <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: '#eff6ff', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                        <LucideIcon name="Calendar" size={16} color="#083281" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.8 }}>Scheduled For</Text>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#1e293b', marginTop: 2 }}>{date} • {time}</Text>
                      </View>
                    </View>


                    {/* Sub-services — image + stepper per item */}
                    {(() => {
                      // Prefer live serviceCart from store; fall back to params snapshot
                      const cartItems: any[] = serviceCart.length > 0
                        ? serviceCart
                        : (formRequirements?.serviceCartItems || []);

                      if (!cartItems || cartItems.length === 0) return null;

                      return (
                        <View style={{ padding: 14 }}>
                          <Text style={{ fontSize: 10, fontWeight: '800', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10 }}>
                            Selected Services
                          </Text>
                          {cartItems.map((item: any, idx: number) => {
                            const liveItem = serviceCart.find((x: any) => x.id === item.id) || item;
                            const qty = liveItem.quantity || item.quantity || 1;
                            const imgSource = getCartItemImage(liveItem);
                            const accentColors = ['#083281', '#16a34a', '#d97706', '#db2777', '#7c3aed', '#0284c7'];
                            const bgColors = ['#eff6ff', '#f0fdf4', '#fef9ec', '#fdf2f8', '#f5f3ff', '#f0f9ff'];
                            const accent = accentColors[idx % accentColors.length];
                            const bg = bgColors[idx % bgColors.length];

                            return (
                              <View
                                key={item.id || idx}
                                style={{
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  backgroundColor: '#ffffff',
                                  borderRadius: 14,
                                  borderWidth: 1,
                                  borderColor: '#f1f5f9',
                                  padding: 10,
                                  marginBottom: idx < cartItems.length - 1 ? 10 : 0,
                                  shadowColor: '#0f172a',
                                  shadowOffset: { width: 0, height: 1 },
                                  shadowOpacity: 0.04,
                                  shadowRadius: 4,
                                  elevation: 1,
                                }}
                              >
                                {/* Text + price (left) */}
                                <View style={{ flex: 1, marginRight: 10 }}>
                                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#1e293b', lineHeight: 17 }} numberOfLines={2}>{String(typeof item.name === 'string' ? item.name : (typeof item.name === 'object' && item.name !== null ? (item.name.name || item.name.title || item.id || 'Service') : (item.title || item.id || 'Service')))}</Text>
                                  {item.price > 0 && (
                                    <Text style={{ fontSize: 11, fontWeight: '600', color: accent, marginTop: 2 }}>₹{typeof item.price === 'number' ? item.price : parseFloat(String(item.price).replace(/[^\d.]/g, '')) || 0}</Text>
                                  )}
                                </View>

                                {/* Qty stepper */}
                                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8fafc', borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0', overflow: 'hidden', marginRight: 10 }}>
                                  <TouchableOpacity
                                    onPress={() => {
                                      if (qty <= 1) return;
                                      updateServiceCartQuantity(item.id, qty - 1);
                                    }}
                                    style={{ width: 30, height: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: qty <= 1 ? '#f1f5f9' : '#ffffff' }}
                                    activeOpacity={0.7}
                                  >
                                    <LucideIcon name="Minus" size={12} color={qty <= 1 ? '#cbd5e1' : '#083281'} />
                                  </TouchableOpacity>
                                  <View style={{ paddingHorizontal: 10, height: 30, alignItems: 'center', justifyContent: 'center', borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#e2e8f0' }}>
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#083281' }}>{qty}</Text>
                                  </View>
                                  <TouchableOpacity
                                    onPress={() => updateServiceCartQuantity(item.id, qty + 1)}
                                    style={{ width: 30, height: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff' }}
                                    activeOpacity={0.7}
                                  >
                                    <LucideIcon name="Plus" size={12} color="#083281" />
                                  </TouchableOpacity>
                                </View>

                                {/* Image thumbnail — RIGHT side */}
                                <View style={{ width: 52, height: 52, borderRadius: 12, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                                  {imgSource ? (
                                    <ExpoImage
                                      source={imgSource}
                                      style={{ width: '100%', height: '100%' }}
                                      contentFit="cover"
                                    />
                                  ) : (
                                    <LucideIcon name="Wrench" size={22} color={accent} />
                                  )}
                                </View>
                              </View>
                            );
                          })}
                        </View>
                      );
                    })()}
                  </View>


                  {/* Price Breakdown */}
                  <View style={{ backgroundColor: '#f8fafc', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', padding: 14, marginBottom: 16 }}>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: '#64748b', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>Price Breakdown</Text>
                    
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: '#64748b' }}>Service Charge</Text>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#1e293b' }}>₹{baseAmount + totalDiscount}</Text>
                    </View>

                    {totalDiscount > 0 && (
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: '#16a34a' }}>Discount</Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#16a34a' }}>-₹{totalDiscount}</Text>
                      </View>
                    )}
                    {gstAmount > 0 && (
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: '#64748b' }}>GST ({gstRate}%)</Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#1e293b' }}>₹{gstAmount.toFixed(2)}</Text>
                      </View>
                    )}
                    {convenienceFeeAmount > 0 && (
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: '#64748b' }}>Convenience Fee</Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#1e293b' }}>₹{convenienceFeeAmount.toFixed(2)}</Text>
                      </View>
                    )}
                    {insuranceFeeAmount > 0 && (
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: '#64748b' }}>Insurance Fee</Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#1e293b' }}>₹{insuranceFeeAmount.toFixed(2)}</Text>
                      </View>
                    )}
                    {priorityFee > 0 && (
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: '#d97706' }}>Priority Tip</Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#d97706' }}>+₹{priorityFee}</Text>
                      </View>
                    )}

                    <View style={{ height: 1, backgroundColor: '#e2e8f0', marginVertical: 10 }} />

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                      <Text style={{ fontSize: 14, fontWeight: '800', color: '#0f172a' }}>Total Payable</Text>
                      <Text style={{ fontSize: 22, fontWeight: '900', color: '#083281' }}>₹{finalAmount}</Text>
                    </View>
                  </View>

                  {/* Confirm Button */}
                  <TouchableOpacity
                    style={{ backgroundColor: '#083281', borderRadius: 18, paddingVertical: 16, alignItems: 'center', shadowColor: '#083281', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8 }}
                    onPress={handleConfirmBooking}
                    activeOpacity={0.9}
                  >
                    <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '800', letterSpacing: 0.3 }}>{t('confirm_booking') || 'Confirm Booking'}</Text>
                  </TouchableOpacity>

                </View>
              </View>

            </View>
          </View>
        </ScrollView>
      ) : (
        <>
          <ScrollView ref={scrollViewRef} showsVerticalScrollIndicator={false} className="flex-1 px-5 pt-4" contentContainerStyle={{ paddingBottom: 160 }}>
            
            {/* Booking Form Card */}
            <View className="bg-white rounded-[28px] p-5 border border-slate-100 shadow-sm mb-6" style={{ gap: 20 }}>
              
              {/* Service header card */}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#f8fafc', borderRadius: 20, padding: 12, borderWidth: 1, borderColor: '#f1f5f9' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, marginRight: 8 }}>
                  <ExpoImage
                    source={
                      params.formRequirements?.image
                      || selectedSubcategory?.image
                      || (selectedSubcategory?.imageKey && SERVICE_IMAGES[selectedSubcategory.imageKey])
                      || SERVICE_IMAGES[selectedSubcategory?.id || '']
                      || require('../../assets/n2pics/help.png')
                    }
                    style={{ width: 64, height: 64, borderRadius: 16 }}
                    contentFit="cover"
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: '800', color: '#0f172a' }}>
                      {selectedSubcategory?.name || 'General Service'}
                    </Text>
                    <Text style={{ fontSize: 12, color: '#94a3b8', fontWeight: '500', marginTop: 2 }}>
                      {selectedSubcategory?.name || 'General Service'}
                    </Text>
                  </View>
                </View>

                {/* Stepper counter */}
                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4 }}>
                  <TouchableOpacity
                    onPress={() => {
                      if (quantity > 1) setQuantity(prev => prev - 1);
                    }}
                    style={{ padding: 4 }}
                  >
                    <LucideIcon name="Minus" size={12} color="#64748b" />
                  </TouchableOpacity>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#1e293b', marginHorizontal: 8 }}>
                    {quantity}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setQuantity(prev => prev + 1)}
                    style={{ padding: 4 }}
                  >
                    <LucideIcon name="Plus" size={12} color="#64748b" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Number of Workers details */}
              {formRequirements?.numWorkers !== undefined && (
                <View className="border-t border-slate-100 pt-4 flex-row items-center justify-between">
                  <View className="flex-1">
                    <Text className="text-slate-400 text-xxs font-bold uppercase tracking-wider">{t('workers_required') || 'Workers Required'}</Text>
                    <Text className="text-slate-800 text-base font-semibold mt-1">{formRequirements.numWorkers} {t('workers') || 'Workers'}</Text>
                  </View>
                  <View className="bg-slate-50 p-2.5 rounded-full border border-slate-100">
                    <LucideIcon name="Users" size={18} color="#083281" />
                  </View>
                </View>
              )}

              {/* Selected Sub-Services details */}
              {formRequirements?.subServicePreference !== undefined && formRequirements?.subServicePreference !== '' && (
                <View className="border-t border-slate-100 pt-4 flex-row items-center justify-between">
                  <View className="flex-1">
                    <Text className="text-slate-400 text-xxs font-bold uppercase tracking-wider">{t('selected_subservices') || 'Selected Sub-Services'}</Text>
                    <Text className="text-slate-800 text-sm font-semibold mt-1 text-slate-700">{formRequirements.subServicePreference}</Text>
                  </View>
                  <View className="bg-slate-50 p-2.5 rounded-full border border-slate-100 self-start mt-1">
                    <LucideIcon name="CheckSquare" size={18} color="#083281" />
                  </View>
                </View>
              )}

              {/* Select Date Section */}
              <View className="border-t border-slate-100 pt-4">
                <Text className="text-slate-400 text-xxs font-semibold uppercase tracking-wider mb-3">{t('select_date') || 'Select Date'}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row py-1">
                  {getNext7Days().map((item) => {
                    const isSelected = date.replace(/,/g, '').trim() === item.formattedDate.replace(/,/g, '').trim();
                    return (
                      <TouchableOpacity
                        key={item.formattedDate}
                        onPress={() => setDate(`${item.dayNum} ${item.month}, ${new Date().getFullYear()}`)}
                        style={{
                          width: 70,
                          height: 92,
                          backgroundColor: isSelected ? '#083281' : '#f8fafc',
                          borderColor: isSelected ? '#083281' : '#e2e8f0',
                          borderWidth: 1
                        }}
                        className="rounded-2xl items-center justify-center mr-3 active:scale-95 shadow-sm shadow-blue-50/10"
                        activeOpacity={0.7}
                      >
                        <Text style={{ color: isSelected ? '#ffffff' : '#94a3b8' }} className="text-[10px] font-bold uppercase">
                          {item.month}
                        </Text>
                        <Text className={`text-2xl font-semibold my-0.5 ${isSelected ? 'text-white' : 'text-slate-800'}`}>
                          {item.dayNum}
                        </Text>
                        <Text className={`text-[10px] font-bold ${isSelected ? 'text-white' : 'text-slate-500'}`}>
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Select Time Slot Section */}
              <View 
                className="border-t border-slate-100 pt-4"
                style={showSlotError ? { borderColor: '#ef4444', borderWidth: 1.5, borderRadius: 18, padding: 12, marginTop: 8 } : null}
              >
                <View className="flex-row justify-between items-center mb-3">
                  <Text className={`text-xxs font-semibold uppercase tracking-wider ${showSlotError ? 'text-red-500 font-bold' : 'text-slate-400'}`}>
                    {t('select_time_slot') || 'Select Time Slot'}
                  </Text>
                  {showSlotError && <Text className="text-red-500 text-[10px] font-bold">* Required Field</Text>}
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {BOOKING_TIME_SLOTS.map((slot) => {
                    const isSelected = time.replace(/^0/, '').trim() === slot.replace(/^0/, '').trim();
                    const isPast = isSlotInPast(slot, date === getInitialDateStr());
                    return (
                      <TouchableOpacity
                        key={slot}
                        disabled={isPast}
                        onPress={() => { if (!isPast) handleSelectTime(slot); }}
                        style={{
                          width: '23%',
                          paddingVertical: 10,
                          backgroundColor: isPast ? '#f1f5f9' : (isSelected ? '#083281' : '#ffffff'),
                          borderColor: isPast ? '#e2e8f0' : (isSelected ? '#083281' : '#e2e8f0'),
                          borderWidth: 1.5,
                          borderRadius: 14,
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: isPast ? 0.5 : 1,
                        }}
                        activeOpacity={0.7}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '600', color: isPast ? '#cbd5e1' : (isSelected ? '#ffffff' : '#334155') }}>
                          {slot}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Address input */}
              <View className="border-t border-slate-100 pt-4">
                <Text className="text-slate-400 text-xxs font-bold uppercase tracking-wider mb-2">{t('address')}</Text>
                <View className="bg-slate-50/50 border border-slate-200/80 rounded-2xl px-4 py-3.5 flex-row items-start">
                  <LucideIcon name="MapPin" size={16} color="#083281" className="mr-3 mt-0.5" />
                  <TextInput 
                    value={address} 
                    onChangeText={setAddress} 
                    multiline
                    numberOfLines={2}
                    className="flex-1 text-slate-700 font-bold text-sm p-0 leading-5"
                  />
                </View>
                {/* Use current location chip */}
                <TouchableOpacity
                  onPress={handleGetCurrentLocation}
                  disabled={isLocating}
                  activeOpacity={0.75}
                  style={{
                    flexDirection: 'row', alignItems: 'center',
                    alignSelf: 'flex-start',
                    marginTop: 8,
                    paddingHorizontal: 12, paddingVertical: 7,
                    backgroundColor: isLocating ? '#f1f5f9' : '#EEF2FF',
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: isLocating ? '#e2e8f0' : '#c7d2fe',
                    gap: 5,
                  }}
                >
                  <LucideIcon name={isLocating ? 'Loader' : 'LocateFixed'} size={13} color={isLocating ? '#94a3b8' : '#4f46e5'} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: isLocating ? '#94a3b8' : '#4f46e5' }}>
                    {isLocating ? 'Detecting...' : 'Use current location'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Priority Fee / Tip */}
              <View className="border-t border-slate-100 pt-4">
                <View className="flex-row items-center mb-2">
                  <Text className="text-slate-400 text-xxs font-bold uppercase tracking-wider">{t('priority_fee') || 'Priority Tip'}</Text>
                </View>
                <Text className="text-slate-500 text-xs mb-3 font-medium">Add a tip to get faster responses from workers.</Text>
                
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
                      className={`px-6 py-3.5 rounded-2xl border items-center justify-center active:scale-95 ${
                        priorityFee === fee && !isCustomFeeFocus 
                          ? 'bg-amber-500/10 border-amber-500/40' 
                          : 'bg-slate-50 border-slate-200/70'
                      }`}
                    >
                      <Text className={`font-semibold text-sm ${priorityFee === fee && !isCustomFeeFocus ? 'text-amber-800' : 'text-slate-700'}`}>
                        {fee === 0 ? 'No tip' : `+₹${fee}`}
                      </Text>
                    </TouchableOpacity>
                  ))}
                  <View className={`flex-row items-center bg-slate-50 border rounded-2xl px-4 h-12 ${isCustomFeeFocus ? 'border-amber-500/40 bg-amber-500/5' : 'border-slate-200/70'}`}>
                    <Text className={`font-semibold mr-1 text-sm ${isCustomFeeFocus ? 'text-amber-800' : 'text-slate-400'}`}>₹</Text>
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
                      className={`font-semibold text-sm w-20 p-0 h-full ${isCustomFeeFocus ? 'text-amber-800' : 'text-slate-700'}`}
                    />
                  </View>
                </View>
              </View>

              {/* Price Details */}
              <View className="border-t border-slate-100 pt-4">
                <Text style={{ fontSize: 13, fontWeight: '800', color: '#1e293b', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 12 }}>
                  Price Details
                </Text>
                
                <View style={{ gap: 8, marginBottom: 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 13, color: '#64748b', fontWeight: '500' }}>base_rate</Text>
                    <Text style={{ fontSize: 13, color: '#1e293b', fontWeight: '700' }}>₹{baseAmount}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 13, color: '#64748b', fontWeight: '500' }}>service_duration</Text>
                    <Text style={{ fontSize: 13, color: '#1e293b', fontWeight: '700' }}>1 Days</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 13, color: '#64748b', fontWeight: '500' }}>GST (18%)</Text>
                    <Text style={{ fontSize: 13, color: '#1e293b', fontWeight: '700' }}>₹{gstAmount.toFixed(2)}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 13, color: '#64748b', fontWeight: '500' }}>Convenience Fee (10%)</Text>
                    <Text style={{ fontSize: 13, color: '#1e293b', fontWeight: '700' }}>₹{convenienceFeeAmount.toFixed(2)}</Text>
                  </View>
                  {priorityFee > 0 && (
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: 13, color: '#64748b', fontWeight: '500' }}>Priority Tip</Text>
                      <Text style={{ fontSize: 13, color: '#1e293b', fontWeight: '700' }}>₹{priorityFee}</Text>
                    </View>
                  )}
                  {appliedCoupon && (
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: 13, color: '#16a34a', fontWeight: '600' }}>Coupon Discount</Text>
                      <Text style={{ fontSize: 13, color: '#16a34a', fontWeight: '700' }}>-₹{discountAmount}</Text>
                    </View>
                  )}
                </View>

                <View style={{ height: 1, backgroundColor: '#f1f5f9', marginVertical: 8 }} />
                
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: '#0f172a' }}>total</Text>
                  <Text style={{ fontSize: 20, fontWeight: '900', color: '#083281' }}>₹{finalAmount}</Text>
                </View>
              </View>

              {/* Coupon Code Input */}
              <View className="border-t border-slate-100 pt-4">
                <Text style={{ fontSize: 13, fontWeight: '800', color: '#1e293b', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 12 }}>
                  Coupon Code
                </Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    placeholder="Enter coupon code"
                    placeholderTextColor="#94a3b8"
                    value={couponCode}
                    onChangeText={(txt) => {
                      setCouponCode(txt);
                      setCouponError(null);
                    }}
                    autoCapitalize="characters"
                    style={{
                      flex: 1,
                      backgroundColor: '#f8fafc',
                      borderWidth: 1,
                      borderColor: '#e2e8f0',
                      borderRadius: 12,
                      paddingHorizontal: 16,
                      height: 48,
                      fontSize: 14,
                      fontWeight: '600',
                      color: '#1e293b'
                    }}
                  />
                  <TouchableOpacity
                    onPress={() => {
                      if (couponCode.toUpperCase() === 'N2U_1') {
                        if (baseAmount >= 200) {
                          setAppliedCoupon('N2U_1');
                          setCouponError(null);
                          Alert.alert('Success', 'Coupon Applied! You got ₹22 discount.');
                        } else {
                          setCouponError(`Coupon not available for this. Book ₹${200 - baseAmount} more to apply.`);
                          setAppliedCoupon(null);
                        }
                      } else if (couponCode.trim() === '') {
                        setCouponError('Please enter a coupon code');
                      } else {
                        setCouponError('Invalid coupon code');
                      }
                    }}
                    style={{
                      backgroundColor: '#083281',
                      borderRadius: 12,
                      paddingHorizontal: 20,
                      justifyContent: 'center',
                      alignItems: 'center',
                      height: 48
                    }}
                  >
                    <Text style={{ color: '#ffffff', fontSize: 13, fontWeight: '700' }}>Apply</Text>
                  </TouchableOpacity>
                </View>
                {couponError && (
                  <Text style={{ color: '#ef4444', fontSize: 11, fontWeight: '600', marginTop: 4, marginLeft: 4 }}>
                    {couponError}
                  </Text>
                )}
                {appliedCoupon && (
                  <Text style={{ color: '#16a34a', fontSize: 11, fontWeight: '700', marginTop: 4, marginLeft: 4 }}>
                    ✓ Coupon Applied: {appliedCoupon} (₹22 off)
                  </Text>
                )}
              </View>

              {/* Available Coupons Card */}
              <View className="border-t border-slate-100 pt-4">
                <Text style={{ fontSize: 13, fontWeight: '800', color: '#1e293b', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 12 }}>
                  Available Coupons
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setCouponCode('N2U_1');
                    if (baseAmount >= 200) {
                      setAppliedCoupon('N2U_1');
                      setCouponError(null);
                      Alert.alert('Success', 'Coupon Applied! You got ₹22 discount.');
                    } else {
                      setCouponError(`Coupon not available for this. Book ₹${200 - baseAmount} more to apply.`);
                      setAppliedCoupon(null);
                    }
                  }}
                  activeOpacity={0.9}
                  style={{
                    backgroundColor: '#0f172a',
                    borderRadius: 16,
                    padding: 16,
                    borderWidth: 1,
                    borderColor: '#1e293b'
                  }}
                >
                  <Text style={{ color: '#ffffff', fontSize: 10, fontWeight: '900', letterSpacing: 0.5 }}>
                    ₹22 CASHBACK
                  </Text>
                  <Text style={{ color: '#94a3b8', fontSize: 13, fontWeight: '700', marginTop: 4 }}>
                    On orders above ₹200
                  </Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, borderTopWidth: 1, borderTopColor: '#1e293b', paddingTop: 10 }}>
                    <View style={{ backgroundColor: '#1e293b', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 }}>
                      <Text style={{ color: '#ffffff', fontSize: 10, fontWeight: '800' }}>N2U_1</Text>
                    </View>
                    <Text style={{ color: '#38bdf8', fontSize: 10, fontWeight: '800' }}>TAP TO APPLY</Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>

          <View
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              backgroundColor: '#ffffff',
              borderTopWidth: 1,
              borderTopColor: '#e2e8f0',
              paddingHorizontal: 20,
              paddingTop: 14,
              paddingBottom: 80,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: -3 },
              shadowOpacity: 0.08,
              shadowRadius: 12,
              elevation: 16,
            }}
          >
            <TouchableOpacity
              style={{
                backgroundColor: '#083281',
                borderRadius: 18,
                paddingVertical: 17,
                alignItems: 'center',
                justifyContent: 'center',
                width: '100%',
                shadowColor: '#083281',
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.35,
                shadowRadius: 12,
                elevation: 10,
              }}
              onPress={handleConfirmBooking}
              activeOpacity={0.88}
            >
              <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '800', letterSpacing: 0.4 }}>{t('confirm_booking') || 'Confirm Booking'}</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* Slot Error Required Modal */}
      <Modal
        visible={showSlotErrorModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSlotErrorModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { borderColor: '#fca5a5', borderWidth: 1, padding: 24 }]}>
            <View className="items-center mb-4">
              <View className="w-12 h-12 bg-red-50 rounded-full items-center justify-center mb-3">
                <LucideIcon name="AlertCircle" size={24} color="#dc2626" />
              </View>
              <Text className="text-slate-800 font-extrabold text-lg text-center">
                Slot Selection Required
              </Text>
              <Text className="text-slate-500 font-semibold text-xs text-center mt-2 leading-relaxed">
                Please select a time slot for your booking. It is a required field.
              </Text>
            </View>
            <TouchableOpacity
              className="bg-red-600 py-3.5 rounded-2xl items-center shadow-md active:scale-[0.98] w-full"
              onPress={() => {
                setShowSlotErrorModal(false);
                setTimeout(() => {
                  if (scrollViewRef.current) {
                    scrollViewRef.current.scrollTo({ y: isDesktop ? 220 : 420, animated: true });
                  }
                }, 150);
              }}
            >
              <Text className="text-white font-extrabold text-sm">Select Slot Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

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
                {currentMonthDate.toLocaleString('default', { month: 'long' })} {currentMonthDate.getFullYear()}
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

      {/* Price Details Modal */}
      <Modal
        visible={isPriceDetailsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsPriceDetailsOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalSectionTitle}>{t('price_details') || 'Price Breakdown'}</Text>
            
            <View style={styles.priceBreakdownCard}>
              <View style={styles.priceRow}>
                <Text style={styles.priceLabel}>{t('base_rate') || 'Worker Base Rate'}</Text>
                <View className="flex-row items-center">
                  <Text style={styles.priceValue}>₹{effectiveWorkerRate} / {t('day') || 'day'}</Text>
                </View>
              </View>
              
              <View style={styles.priceRow}>
                <Text style={styles.priceLabel}>{t('workers_count') || 'Number of Helpers'}</Text>
                <Text style={styles.priceValue}>{workersFactor} {workersFactor === 1 ? 'Helper' : 'Helpers'}</Text>
              </View>
              
              {!isSkilled && (
                <View style={styles.priceRow}>
                  <Text style={styles.priceLabel}>{t('service_duration') || 'Duration'}</Text>
                  <Text style={styles.priceValue}>{durationFactor} {t(formRequirements?.durationType || 'days') || formRequirements?.durationType || 'days'}</Text>
                </View>
              )}

              {totalDiscount > 0 && (
                <View style={styles.priceRow}>
                  <Text style={[styles.priceLabel, { color: '#059669' }]}>Discount ({selectedSubcategory?.discountType === 'flat' ? `₹${selectedSubcategory?.discount} OFF` : `${selectedSubcategory?.discount}% OFF`})</Text>
                  <Text style={[styles.priceValue, { color: '#059669' }]}>- ₹{totalDiscount}</Text>
                </View>
              )}
              
              {gstAmount > 0 && (
                <View style={styles.priceRow}>
                  <Text style={styles.priceLabel}>GST ({gstRate}%)</Text>
                  <Text style={styles.priceValue}>₹{gstAmount.toFixed(2)}</Text>
                </View>
              )}
              
              <View style={styles.priceDivider} />
              <View style={styles.priceRow}>
                <Text style={[styles.priceLabel, { fontSize: 14, color: '#083281' }]}>{t('total') || 'Total Amount'}</Text>
                <Text style={[styles.priceValue, { fontSize: 14, color: '#083281' }]}>₹{totalAmount.toFixed(2)}</Text>
              </View>
            </View>

            <TouchableOpacity 
              style={styles.closeModalBtn}
              onPress={() => setIsPriceDetailsOpen(false)}
            >
              <Text style={styles.closeModalBtnText}>{t('close') || 'Close'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {/* Payment Method Modal */}
      <Modal
        visible={showPaymentModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPaymentModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingBottom: 24 }]}>
            <Text style={[styles.modalSectionTitle, { marginBottom: 4 }]}>Confirm Payment</Text>
            <Text style={{ fontSize: 13, color: '#64748b', textAlign: 'center', marginBottom: 20 }}>
              Total: <Text style={{ fontWeight: '800', color: '#083281' }}>₹{totalAmount.toFixed(2)}</Text>
            </Text>

            {/* Payment Options */}
            {(['UPI', 'Wallet', 'Cash'] as const).map((method) => (
              <TouchableOpacity
                key={method}
                onPress={() => setPaymentMethod(method)}
                activeOpacity={0.7}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  width: '100%',
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                  marginBottom: 10,
                  borderRadius: 16,
                  borderWidth: 2,
                  borderColor: paymentMethod === method ? '#083281' : '#e2e8f0',
                  backgroundColor: paymentMethod === method ? '#eff6ff' : '#f8fafc',
                }}
              >
                <LucideIcon
                  name={method === 'Wallet' ? 'Wallet' : method === 'Cash' ? 'DollarSign' : 'QrCode'}
                  size={20}
                  color={paymentMethod === method ? '#083281' : '#94a3b8'}
                />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: paymentMethod === method ? '#083281' : '#334155' }}>
                    {method === 'Wallet' ? `Wallet (₹${walletBalance})` : method}
                  </Text>
                  <Text style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                    {method === 'UPI' ? 'Pay via UPI / Card' : method === 'Wallet' ? 'Use your wallet balance' : 'Pay cash on service'}
                  </Text>
                </View>
                {paymentMethod === method && (
                  <LucideIcon name="CheckCircle" size={18} color="#083281" />
                )}
              </TouchableOpacity>
            ))}

            {/* Proceed button */}
            <TouchableOpacity
              onPress={handleProceedToPay}
              disabled={isSubmittingBooking}
              activeOpacity={0.85}
              style={{
                width: '100%',
                paddingVertical: 16,
                borderRadius: 18,
                backgroundColor: isSubmittingBooking ? '#3b82f6' : '#083281',
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: 6,
              }}
            >
              {isSubmittingBooking ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '700' }}>Pay ₹{totalAmount.toFixed(2)}</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => !isSubmittingBooking && setShowPaymentModal(false)}
              disabled={isSubmittingBooking}
              style={{ marginTop: 12, alignItems: 'center' }}
            >
              <Text style={{ fontSize: 13, color: '#94a3b8', fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* WebView payment checkout modal */}
      {showWebViewPayment && (
        <Modal visible={showWebViewPayment} animationType="slide">
          <SafeAreaView style={{ flex: 1, backgroundColor: '#ffffff' }}>
            <View style={{ height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: '#1e293b' }}>Payment Checkout</Text>
              <TouchableOpacity onPress={() => setShowWebViewPayment(false)} style={{ padding: 6 }}>
                <LucideIcon name="X" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>
            {WebViewComponent && (
              <WebViewComponent
                source={{ html: webViewUrl }}
                style={{ flex: 1 }}
                onMessage={async (event: any) => {
                  try {
                    const data = JSON.parse(event.nativeEvent.data);
                    console.log('[WebView Event]', data);
                    if (data.event === 'payment.success') {
                      setShowWebViewPayment(false);
                      // Verify signature on backend
                      try {
                        await apiClient.post('/razorpay/verify-payment', {
                          razorpay_payment_id: data.paymentId,
                          razorpay_order_id: data.orderId,
                          razorpay_signature: data.signature,
                          bookingId: placedBookingId,
                        });
                        await useStore.getState().checkAuth();
                        clearServiceCart();
                        setShowWebViewPayment(false);
                        navigation.navigate('LiveTracking', { bookingId: placedBookingId });
                      } catch (err: any) {
                        Alert.alert('Verification Failed', err.response?.data?.message || err.message);
                      }
                    } else if (data.event === 'payment.failed' || data.event === 'payment.cancelled') {
                      setShowWebViewPayment(false);
                      Alert.alert('Payment Status', data.error || 'Payment failed or cancelled.');
                    }
                  } catch (err) {
                    console.warn('Error parsing WebView message:', err);
                  }
                }}
              />
            )}
          </SafeAreaView>
        </Modal>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  // Desktop/web two-column layout: form cards on the left, checkout summary
  // pinned to a fixed-width right column — only rendered when isDesktop.
  desktopGrid: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 24,
  },
  desktopLeftCol: {
    flex: 1,
    minWidth: 0,
    gap: 20,
  },
  desktopRightCol: {
    width: 400,
  },
  webFormCard: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    padding: 24,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 1,
  },
  webSummaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    padding: 20,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 1,
  },
  bottomBar: {
    paddingBottom: 32,
  },
  confirmBtn: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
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
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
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
