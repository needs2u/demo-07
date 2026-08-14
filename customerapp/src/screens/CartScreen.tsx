import React, { useState, useRef, useEffect } from 'react';
import { 
  View, 
  Text, 
  ScrollView, 
  TouchableOpacity, 
  Image, 
  StyleSheet, 
  Animated, 
  Pressable, 
  LayoutAnimation, 
  Platform, 
  UIManager, 
  Modal,
  ActivityIndicator,
  TextInput,
  Switch,
  Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '../store/useStore';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { SERVICE_IMAGES } from '../constants/mockData';
import { useResponsive } from '../lib/useResponsive';

const COUPON_GRADIENTS = [
  ['#10B981', '#059669'],
  ['#3B82F6', '#2563EB'],
  ['#F59E0B', '#D97706'],
  ['#EC4899', '#DB2777'],
  ['#8B5CF6', '#6D28D9']
];


const SUB_SERVICES_METADATA: Record<string, {
  price: string;
  image: any;
  duration: string;
}> = {
  electrician: { price: '₹299', duration: '1.5 - 2 Hours', image: require('../../assets/n2pics/electrian.png') },
  plumber: { price: '₹349', duration: '1 - 2 Hours', image: require('../../assets/n2pics/plumber.png') },
  carpenter: { price: '₹399', duration: '2 - 3 Hours', image: require('../../assets/n2pics/carpenter.png') },
  'ac-cooling': { price: '₹399', duration: '1 - 2 Hours', image: require('../../assets/n2pics/ac.png') },
  'appliance-repair': { price: '₹249', duration: '1 - 2 Hours', image: require('../../assets/n2pics/homeappliances.png') },
  painting: { price: '₹499', duration: '3 - 4 Hours', image: require('../../assets/n2pics/painter.png') },
  'welding-fabrication': { price: '₹349', duration: '2 - 3 Hours', image: require('../../assets/n2pics/welding.png') },
  'cctv-security': { price: '₹599', duration: '2 - 4 Hours', image: require('../../assets/n2pics/cc.png') },
  'internet-network': { price: '₹199', duration: '1 - 2 Hours', image: require('../../assets/n2pics/internetrepair.png') },
  'home-automation': { price: '₹799', duration: '2 - 3 Hours', image: require('../../assets/n2pics/homeappliances.png') },
  'mobile-computer': { price: '₹299', duration: '1 - 3 Hours', image: require('../../assets/n2pics/mobilerepair.png') },
  'mason-tile': { price: '₹699', duration: '4 - 8 Hours', image: require('../../assets/n2pics/construction.png') },
  'false-ceiling': { price: '₹999', duration: '6 - 12 Hours', image: require('../../assets/n2pics/flasecealing.png') },
  'glass-aluminium': { price: '₹499', duration: '3 - 5 Hours', image: require('../../assets/n2pics/glasswork.png') },

  'hourly-bookings': { price: '₹149', duration: '1 Hour', image: require('../../assets/n2pics/householdhelper.png') },
  'babysitter': { price: '₹499', duration: 'Per Shift', image: require('../../assets/withnobg/babycare.png') },
  'adult-care': { price: '₹599', duration: 'Per Shift', image: require('../../assets/withnobg/adultcare.png') },
  'bathroom-cleaning': { price: '₹299', duration: '1.5 - 2 Hours', image: require('../../assets/n2pics/bathcleaning.png') },
  'fridge-cleaning': { price: '₹199', duration: '1 Hour', image: require('../../assets/n2pics/fridgeclean.png') },
  'packing-unpacking': { price: '₹499', duration: '2 - 4 Hours', image: require('../../assets/n2pics/packunpack.png') },
  utensils: { price: '₹149', duration: '1 Hour', image: require('../../assets/n2pics/utensilscleaning.png') },
  'kitchen-prep': { price: '₹199', duration: '1.5 Hours', image: require('../../assets/n2pics/cook.png') },
  'dusting-wiping': { price: '₹179', duration: '1 - 2 Hours', image: require('../../assets/n2pics/dustingwipping.png') },
  'sweeping-mopping': { price: '₹149', duration: '1 Hour', image: require('../../assets/n2pics/mopping.png') },
  'pre-party-clean': { price: '₹349', duration: '2 Hours', image: require('../../assets/n2pics/pre-partyclean.png') },
  'wardrobe-cleaning': { price: '₹249', duration: '1.5 - 2.5 Hours', image: require('../../assets/n2pics/wardore.png') },
  'after-party-clean': { price: '₹399', duration: '2 Hours', image: require('../../assets/n2pics/afterpartyclean.png') },
  'ironing-folding': { price: '₹99', duration: '1 Hour', image: require('../../assets/n2pics/ironing.png') },
  'window-cleaning': { price: '₹199', duration: '1.5 Hours', image: require('../../assets/n2pics/windowclean.png') },
  laundry: { price: '₹149', duration: '1 - 2 Hours', image: require('../../assets/n2pics/laundary.png') },
  'kitchen-cleaning': { price: '₹399', duration: '2 - 3 Hours', image: require('../../assets/n2pics/kitclean.png') },
  'balcony-cleaning': { price: '₹149', duration: '1 Hour', image: require('../../assets/n2pics/balconyclean.png') },
  'fan-cleaning': { price: '₹129', duration: '1 Hour', image: require('../../assets/n2pics/fanclean.png') },
  'cabinet-cleaning': { price: '₹299', duration: '2 Hours', image: require('../../assets/n2pics/kitcabnitclean.png') },
  'plant-care': { price: '₹149', duration: '1 - 2 Hours', image: require('../../assets/n2pics/plantcare.png') },
  'car-cleaning': { price: '₹199', duration: '1 Hour', image: require('../../assets/n2pics/carwash.png') },

  coolie: { price: '₹500', duration: 'Per Day / Hour', image: require('../../assets/n2pics/loadunload.png') },
  'construction-labor': { price: '₹600', duration: 'Per Day', image: require('../../assets/n2pics/constructionhelper.png') },
  'loading-unloading': { price: '₹400', duration: 'Per Shifting', image: require('../../assets/n2pics/loadunload.png') },
  'warehouse-worker': { price: '₹550', duration: 'Per Shift', image: require('../../assets/n2pics/warehousehelper.png') },
  'factory-helper': { price: '₹500', duration: 'Per Shift', image: require('../../assets/n2pics/workers.png') },
  'farm-worker': { price: '₹450', duration: 'Per Day', image: require('../../assets/n2pics/farmhelper.png') },
  'event-setup': { price: '₹600', duration: 'Per Event', image: require('../../assets/n2pics/eventhelper.png') },
  'roadside-helper': { price: '₹300', duration: 'Per Task', image: require('../../assets/n2pics/scooty.png') },
  'packers-helper': { price: '₹500', duration: 'Per Job', image: require('../../assets/n2pics/loadunload.png') },

  'delivery-bike': { price: '₹49', duration: 'Within 30 mins', image: require('../../assets/n2pics/bike.png') },
  'delivery-auto': { price: '₹199', duration: 'Within 45 mins', image: require('../../assets/n2pics/auto.png') },
  'delivery-trolley': { price: '₹799', duration: 'Within 1 hour', image: require('../../assets/n2pics/8ft.png') },

  'apt-maid': { price: '₹299', duration: 'Daily Shift', image: require('../../assets/n2pics/householdhelper.png') },
  'apt-housekeeping': { price: '₹349', duration: 'Daily Shift', image: require('../../assets/n2pics/mopping.png') },
  'apt-security': { price: '₹599', duration: '12 Hours Shift', image: require('../../assets/picsn/apt_security.png') },
  'apt-plumbing': { price: '₹249', duration: 'Within 2 Hours', image: require('../../assets/n2pics/plumber.png') },
  'apt-electrician': { price: '₹249', duration: 'Within 2 Hours', image: require('../../assets/n2pics/electrian.png') },
  'apt-ac': { price: '₹399', duration: 'Within 2 Hours', image: require('../../assets/n2pics/ac.png') },
  'apt-pest-control': { price: '₹499', duration: '2 - 3 Hours', image: require('../../assets/picsn/apt_pest_control.png') },
  'apt-laundry': { price: '₹199', duration: '24 Hours Delivery', image: require('../../assets/n2pics/laundary.png') },
  'apt-car-wash': { price: '₹149', duration: '1 Hour', image: require('../../assets/n2pics/carwash.png') },
  'apt-care': { price: '₹499', duration: 'Per Shift', image: require('../../assets/picsn/apt_care.png') },
  'apt-lift': { price: '₹999', duration: 'Monthly Maintenance', image: require('../../assets/picsn/apt_lift.png') }
};

// Generates time slots from 7:00 AM to 10:00 PM with 30-min intervals
const MORNING_SLOTS = [
  '7:00 AM', '7:30 AM', '8:00 AM', '8:30 AM', '9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM'
];
const AFTERNOON_SLOTS = [
  '12:00 PM', '12:30 PM', '1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM', '3:00 PM', '3:30 PM'
];
const EVENING_SLOTS = [
  '4:00 PM', '4:30 PM', '5:00 PM', '5:30 PM', '6:00 PM', '6:30 PM', '7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM', '9:30 PM', '10:00 PM'
];
const ALL_SLOTS = [...MORNING_SLOTS, ...AFTERNOON_SLOTS, ...EVENING_SLOTS];

// Calendar utility to generate next 7 days details
const getNext7Days = () => {
  const dates = [];
  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    
    let label = '';
    if (i === 0) label = 'Today';
    else if (i === 1) label = 'Tomorrow';
    else label = `${daysOfWeek[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]}`;
    
    dates.push({
      id: `${d.getDate()}-${d.getMonth()}-${d.getFullYear()}`,
      dayNum: d.getDate(),
      dayName: daysOfWeek[d.getDay()],
      month: months[d.getMonth()],
      label: label,
      formattedDate: `${d.getDate()} ${months[d.getMonth()]}, ${d.getFullYear()}`,
      dayLabel: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : daysOfWeek[d.getDay()],
    });
  }
  return dates;
};

// Premium Animated Card Component
interface CardProps {
  item: any;
  onRemove: () => void;
  onUpdateQty: (qty: number) => void;
}

const CartItemCard: React.FC<CardProps> = ({ item, onRemove, onUpdateQty }) => {
  const fallbackImage = (item.imageKey && SERVICE_IMAGES[item.imageKey])
    || SERVICE_IMAGES[item.id]
    || SERVICE_IMAGES[item.id.replace(/-/g, '_')]
    || require('../../assets/n2pics/help.png');

  const metadata = SUB_SERVICES_METADATA[item.id] || {
    price: '₹299',
    duration: '1 - 2 Hours',
    image: fallbackImage
  };

  return (
    <View
      style={{
        shadowColor: '#64748B',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.04,
        shadowRadius: 12,
        elevation: 2,
      }}
      className="bg-white rounded-[20px] border border-slate-100/90 p-3.5 mb-3.5 flex-row"
    >
      {/* Left side: Image, Name, and Price */}
      <View className="flex-1 justify-between pr-2">
        <View className="flex-row items-center">
          {/* Rounded Service Image (72-90px) */}
          <View 
            style={{ width: 68, height: 68, borderRadius: 16, borderWidth: 1.5, borderColor: '#e2b37a', overflow: 'hidden' }}
            className="bg-slate-50 items-center justify-center shadow-inner"
          >
            <Image 
              source={metadata.image}
              style={{ width: 66, height: 66, borderRadius: 15 }}
              resizeMode="cover"
            />
          </View>

          {/* Details Layout */}
          <View className="flex-1 ml-4.5 justify-center">
            <Text className="text-slate-800 font-extrabold text-[14.5px] leading-5">
              {item.name}
            </Text>
          </View>
        </View>

        {/* Price on left side (no starting at text) */}
        <View className="mt-4 pl-1">
          <Text className="text-amber-700 font-bold text-[22px]">
            ₹{item.price || 299}
          </Text>
        </View>
      </View>

      {/* Right side: Delete icon, Quantity selector underneath it, Book Now button */}
      <View className="items-end justify-between pl-2" style={{ minWidth: 120 }}>
        {/* Red Trash Delete Button */}
        <TouchableOpacity 
          onPress={onRemove}
          className="bg-rose-50 border border-rose-100 p-2 rounded-xl active:scale-95 shadow-sm"
        >
          <LucideIcon name="Trash2" size={14} color="#F43F5E" />
        </TouchableOpacity>

        {/* Quantity selector (placed below delete button) */}
        <View className="flex-row items-center bg-slate-50 border border-slate-200/60 rounded-[14px] p-0.5 shadow-sm my-2">
          <TouchableOpacity
            onPress={() => onUpdateQty((item.quantity || 1) - 1)}
            className="bg-white p-1.5 rounded-lg border border-slate-150 shadow-sm active:scale-90"
          >
            <LucideIcon name="Minus" size={10} color="#64748B" />
          </TouchableOpacity>
          
          <Text className="text-slate-800 font-extrabold text-xs text-center mx-2.5 min-w-[14px]">
            {item.quantity || 1}
          </Text>
          
          <TouchableOpacity
            onPress={() => onUpdateQty((item.quantity || 1) + 1)}
            className="bg-white p-1.5 rounded-lg border border-slate-150 shadow-sm active:scale-90"
          >
            <LucideIcon name="Plus" size={10} color="#64748B" />
          </TouchableOpacity>
        </View>

      </View>
    </View>
  );
};

const MOCK_SUBCAT_IDS = [
  'babysitter', 'adult-care', 'laundry', 'hob-gas-stove', 'delivery-trolley', 'utensils',
  'kitchen-prep', 'dusting-wiping', 'sweeping-mopping', 'pre-party-clean', 'wardrobe-cleaning',
  'after-party-clean', 'ironing-folding', 'window-cleaning', 'coolie', 'construction-labor',
  'loading-unloading', 'warehouse-worker', 'factory-helper', 'farm-worker', 'event-setup',
  'roadside-helper', 'packers-helper', 'hourly-bookings', 'bathroom-cleaning', 'fridge-cleaning',
  'packing-unpacking', 'kitchen-cleaning', 'balcony-cleaning', 'fan-cleaning', 'cabinet-cleaning',
  'plant-care', 'car-cleaning', 'electrician', 'plumber', 'carpenter', 'ac-cooling',
  'appliance-repair', 'chimney-repair', 'painting', 'welding-fabrication', 'cctv-security',
  'internet-network', 'home-automation', 'mobile-computer', 'mason-tile', 'false-ceiling',
  'glass-aluminium', 'refrigerator', 'washing-machine', 'television', 'microwave-oven',
  'water-purifier', 'geyser', 'kitchen-chimney', 'dishwasher', 'ceiling-fan', 'air-cooler',
  'inverter-ups', 'vacuum-cleaner', 'mixer-grinder', 'induction-cooktop', 'coffee-machine',
  'generator', 'solar-system', 'delivery-bike', 'delivery-auto', 'apt-maid', 'apt-housekeeping',
  'apt-security', 'apt-plumbing', 'apt-electrician', 'apt-ac', 'apt-pest-control',
  'apt-laundry', 'apt-car-wash', 'apt-care', 'apt-lift', 'rental-house', 'rental-apartment',
  'rental-pg', 'rental-commercial', 'rental-warehouse', 'rental-coworking'
];

const getOriginalSubcategoryId = (itemId: string, loadedSubcategories: any[]) => {
  const dbIds = (loadedSubcategories || []).map(s => s.id || s._id).filter(Boolean);
  const allIds = Array.from(new Set([...dbIds, ...MOCK_SUBCAT_IDS]));
  const sortedIds = allIds.sort((a, b) => b.length - a.length);
  for (const id of sortedIds) {
    if (itemId === id || itemId.startsWith(id + '-')) {
      return id;
    }
  }
  return itemId;
};

export const CartScreen: React.FC<any> = ({ navigation }) => {
  const { width: screenWidth, height: screenHeight, spacing, layout, typography, isTablet } = useResponsive();
  const { 
    cart, 
    removeFromCart, 
    updateCartQuantity, 
    categories, 
    subcategories,
    setSelectedCategory, 
    setSelectedSubcategory,
    addBooking,
    clearCart,
    location,
    userCoordinates,
    rewardCoins,
    validateCoupon,
    user,
    walletBalance,
    deductWalletFunds,
    coupons,
    loadCoupons
  } = useStore();

  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
  const [bottomSheetStep, setBottomSheetStep] = useState<'slots' | 'bill'>('slots');
  const [isPlaceOrderLoading, setIsPlaceOrderLoading] = useState(false);

  // Payment states
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'UPI' | 'Wallet' | 'Cash'>('UPI');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentStep, setPaymentStep] = useState<'init' | 'processing' | 'success'>('init');
  
  const [selectedSlots, setSelectedSlots] = useState<Record<string, { date: string; time: string; formattedDate: string }>>({});
  const [tempSelectedDate, setTempSelectedDate] = useState<Record<string, any>>({});
  const [expandedServiceId, setExpandedServiceId] = useState<string | null>(null);

  // Coupon & Rewards State
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any | null>(null);
  const [couponError, setCouponError] = useState('');
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
  
  const [useCoins, setUseCoins] = useState(false);

  useEffect(() => {
    if (coupons.length === 0) {
      loadCoupons();
    }
  }, []);

  const totalItems = cart.reduce((acc, item) => acc + (item.quantity || 1), 0);
  const totalAmount = cart.reduce((acc, item) => {
    const priceNum = item.price || 299;
    return acc + priceNum * (item.quantity || 1);
  }, 0);

  const selectedCount = Object.keys(selectedSlots).length;
  const totalCount = cart.length;
  const allSlotsSelected = selectedCount === totalCount && totalCount > 0;
  const next7Days = getNext7Days();

  // GST Calculation (5%)
  const gstAmount = Math.round(totalAmount * 0.05);
  // Platform service fee
  const platformFee = 49;
  
  // Dynamic discount from applied coupon
  const discountAmount = appliedCoupon?.discountAmount || 0;
  
  // Dynamic coins usage
  const maxCoinsToUse = Math.min(rewardCoins || 0, Math.floor(totalAmount * 0.1)); // Example limit: 10% of total
  const coinsUsed = useCoins ? maxCoinsToUse : 0;
  
  const grandTotal = Math.max(0, totalAmount + platformFee + gstAmount - discountAmount - coinsUsed);

  const handleApplyCoupon = async (codeToApply?: string) => {
    const code = codeToApply || couponCode;
    if (!code.trim()) return;
    setIsApplyingCoupon(true);
    setCouponError('');
    try {
      // We pass the totalAmount and optionally the first categoryId/subcategoryId if required
      const categoryId = cart[0]?.categoryId;
      const subcategoryId = cart[0]?.id;
      const res = await validateCoupon(code, totalAmount, categoryId, subcategoryId);
      setAppliedCoupon({ ...res, code: code });
      setCouponCode(code);
    } catch (err: any) {
      setCouponError(err.message || 'Invalid coupon');
      setAppliedCoupon(null);
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setCouponCode('');
    setAppliedCoupon(null);
    setCouponError('');
  };

  const handleContinueBooking = () => {
    if (!allSlotsSelected) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setBottomSheetStep('bill');
  };

  const handlePlaceOrder = () => {
    if (cart.length === 0) return;
    // Open the payment modal instead of directly booking
    setIsPaymentModalOpen(true);
  };

  const handleProceedPayment = async () => {
    setIsPaymentModalOpen(false);

    if (selectedPaymentMethod === 'Wallet') {
      const success = deductWalletFunds(grandTotal);
      if (!success) {
        Alert.alert(
          'Insufficient Funds',
          `Your wallet balance (₹${walletBalance}) is lower than the service fee (₹${grandTotal}). Please recharge your wallet or choose a different payment method.`,
          [{ text: 'OK' }]
        );
        return;
      }
      await executeFinalBooking(selectedPaymentMethod);
    } else if (selectedPaymentMethod === 'UPI') {
      const orderId = `order_${Date.now()}`;
      const subscription = import('react-native').then(({ DeviceEventEmitter }) => {
        const sub = DeviceEventEmitter.addListener(`PAYMENT_SUCCESS_${orderId}`, async (paymentId: string) => {
          await executeFinalBooking('UPI');
          sub.remove();
        });
      });
      navigation.navigate('RazorpayCheckout', {
        amount: grandTotal * 100,
        bookingId: orderId,
      });
    } else {
      await executeFinalBooking('Cash');
    }
  };

  const executeFinalBooking = async (method: 'UPI' | 'Wallet' | 'Cash') => {
    setIsPlaceOrderLoading(true);
    try {
      let firstBookingId: string | null = null;

      for (const item of cart) {
        const slot = selectedSlots[item.id];
        const resolvedSubcategoryId = getOriginalSubcategoryId(item.id, subcategories);
        
        const bookingData = {
          subcategoryId: resolvedSubcategoryId,
          workerId: null, // Broadcast assignment
          date: slot?.formattedDate || slot?.date || 'Tomorrow',
          time: slot?.time || '9:00 AM - 11:00 AM',
          address: location || 'Madhapur, Hyderabad, Telangana',
          duration: SUB_SERVICES_METADATA[resolvedSubcategoryId]?.duration || '1 - 2 Hours',
          paymentMethod: method,
          priorityFee: 0,
          customFee: 0,
          couponCode: appliedCoupon?.code,
          discountAmount: appliedCoupon?.discountAmount,
          coinsUsed: useCoins ? coinsUsed : 0,
          flatType: undefined,
          rooms: undefined,
          bathrooms: undefined,
          familyMembers: undefined,
          pets: undefined,
          durationType: undefined,
          durationValue: undefined,
          subServicePreference: undefined,
          packages: undefined,
          weight: undefined,
          numWorkers: undefined,
        };

        console.log("Placing booking payload:", JSON.stringify(bookingData, null, 2));
        const created = await addBooking(bookingData);
        if (created && !firstBookingId) {
          firstBookingId = created.id;
        }
      }

      clearCart();
      setIsBottomSheetOpen(false);

      if (firstBookingId) {
        navigation.navigate('LiveTracking', { bookingId: firstBookingId });
      } else {
        navigation.navigate('Bookings');
      }
    } catch (err: any) {
      console.error('Error placing checkout bookings:', err?.response?.data || err?.message || err);
      Alert.alert('Error', 'Failed to place booking. Please try again.');
    } finally {
      setIsPlaceOrderLoading(false);
    }
  };

  const getSlotRange = (timeStr: string) => {
    const [timeVal, ampm] = timeStr.split(' ');
    const [hourStr, minStr] = timeVal.split(':');
    let hour = parseInt(hourStr);
    
    // Convert to 24 hour
    let hour24 = hour;
    if (ampm === 'PM' && hour !== 12) hour24 += 12;
    if (ampm === 'AM' && hour === 12) hour24 = 0;
    
    // Add 2 hours for slot range
    let endHour24 = hour24 + 2;
    if (endHour24 >= 24) endHour24 -= 24;
    
    // Convert back to 12 hour
    let endAmpm = endHour24 >= 12 ? 'PM' : 'AM';
    let endHour = endHour24 % 12;
    if (endHour === 0) endHour = 12;
    
    return `${timeStr} - ${endHour}:${minStr} ${endAmpm}`;
  };

  const selectSlotChip = (itemId: string, timeChip: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    
    // Retrieve preselected calendar date (default to Tomorrow if not selected)
    const dateObj = tempSelectedDate[itemId] || next7Days[1];
    const slotRange = getSlotRange(timeChip);

    setSelectedSlots(prev => ({
      ...prev,
      [itemId]: { 
        date: dateObj.label, 
        time: slotRange,
        formattedDate: dateObj.formattedDate 
      }
    }));
    
    // Auto collapse accordion
    setExpandedServiceId(null);
  };

  const toggleAccordion = (itemId: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedServiceId(prev => (prev === itemId ? null : itemId));
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      
      {/* Sticky Header bar */}
      <View className="bg-white px-5 py-4 flex-row items-center justify-between border-b border-slate-100/70 shadow-sm shadow-slate-100/10 z-20">
        <View className="flex-row items-center flex-1 mr-2">
          <TouchableOpacity 
            className="bg-slate-50 border border-slate-100 p-2.5 rounded-full mr-3 active:scale-95 shadow-sm"
            onPress={() => navigation.goBack()}
          >
            <LucideIcon name="ArrowLeft" size={18} color="#334155" />
          </TouchableOpacity>
          <Text className="text-slate-800 font-extrabold text-lg flex-shrink" numberOfLines={1}>My Cart</Text>
        </View>
        
        {/* Add Services Button */}
        <TouchableOpacity 
          onPress={() => navigation.navigate('Main', { screen: 'ServicesTab' })}
          className="bg-primary-50 border border-[#083281]/30 px-3 py-1.5 rounded-full flex-row items-center active:scale-95 flex-shrink-0"
        >
          <LucideIcon name="PlusCircle" size={14} color="#083281" className="mr-1 flex-shrink-0" />
          <Text className="text-[#083281] font-bold text-xs flex-shrink-0" numberOfLines={1}>Add Services</Text>
        </TouchableOpacity>
      </View>

      <ScrollView 
        showsVerticalScrollIndicator={false} 
        className="flex-1"
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
      >
        {cart.length > 0 ? (
          <View className="mb-6">
            {cart.map((item) => (
                <CartItemCard
                  key={item.id}
                  item={item}
                  onRemove={() => removeFromCart(item.id)}
                  onUpdateQty={(qty) => updateCartQuantity(item.id, qty)}
                />
            ))}
          </View>
        ) : (
          <View className="py-20 items-center justify-center bg-white rounded-[32px] border border-slate-100 p-8 shadow-sm">
            <View className="bg-primary-50 p-6 rounded-full mb-5 border border-[#083281]/20 shadow-inner">
              <LucideIcon name="ShoppingCart" size={40} color="#083281" />
            </View>
            <Text className="text-slate-800 font-extrabold text-[19px] text-center">Your Cart is Empty</Text>
            <Text className="text-slate-400 font-bold text-xs text-center mt-2 px-4 leading-5">
              Choose professional services from categories and add them to your cart.
            </Text>
            
            <TouchableOpacity 
              onPress={() => navigation.navigate('Main', { screen: 'ServicesTab' })}
              className="mt-8 bg-[#083281] px-8 py-3.5 rounded-full active:scale-95 shadow-lg shadow-[#083281]/25"
            >
              <Text className="text-white text-xs font-bold uppercase tracking-wider">Browse Services</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Sticky Bottom Summary Section */}
      {cart.length > 0 && (
        <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-slate-100/80 px-6 pt-5 pb-8 shadow-2xl shadow-slate-900/40 z-30">
          <View className="flex-row justify-between items-center mb-4">
            <View>
              <Text className="text-slate-400 font-bold text-[10px] uppercase tracking-wider">Total Items</Text>
              <Text className="text-slate-800 font-bold text-[16px]">{totalItems} services</Text>
            </View>
          </View>

          {/* Gradient "Continue" Button */}
          <TouchableOpacity
            onPress={() => {
              setBottomSheetStep('slots');
              setIsBottomSheetOpen(true);
            }}
            style={{ 
              backgroundColor: '#083281',
              height: 56,
              borderRadius: 18,
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: '#083281',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.25,
              shadowRadius: 12,
              elevation: 4
            }}
            className="flex-row items-center active:scale-[0.98]"
          >
            {/* Overlay a simulated purple gradient side */}
            <View className="absolute inset-0 bg-purple-600 opacity-20 rounded-[18px]" style={{ right: '50%' }} />
            <Text className="text-white font-extrabold text-[16px] uppercase tracking-wider">Continue</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Rounded Bottom Sheet Modal */}
      <Modal
        visible={isBottomSheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!isPlaceOrderLoading) {
            setIsBottomSheetOpen(false);
          }
        }}
      >
        <View 
          style={{ 
            flex: 1, 
            justifyContent: isTablet ? 'center' : 'flex-end', 
            alignItems: isTablet ? 'center' : 'stretch',
            padding: isTablet ? spacing.xl : 0 
          }}
        >
          {/* Blurred Background Overlay */}
          <Pressable 
            onPress={() => {
              if (!isPlaceOrderLoading) {
                setIsBottomSheetOpen(false);
              }
            }}
            style={StyleSheet.absoluteFill}
            className="bg-slate-950/40"
          />

          {/* Bottom Sheet Container */}
          <View 
            style={{ 
              height: isTablet ? screenHeight * 0.65 : screenHeight * 0.75,
              width: isTablet ? layout.maxContentWidth : '100%',
              borderRadius: isTablet ? layout.borderRadius(30) : 0,
              borderTopLeftRadius: layout.borderRadius(30),
              borderTopRightRadius: layout.borderRadius(30),
              shadowColor: '#000',
              shadowOffset: { width: 0, height: -12 },
              shadowOpacity: 0.15,
              shadowRadius: 24,
              elevation: 20
            }}
            className="bg-[#F8FAFC] flex-col overflow-hidden"
          >
            {/* Draggable Handle */}
            <View className="w-10 h-1.5 bg-slate-300 rounded-full align-self-center mt-3.5 mb-5 mx-auto" />

            <ScrollView 
              showsVerticalScrollIndicator={false}
              className="flex-1 px-6"
              contentContainerStyle={{ paddingBottom: 110 }}
            >
              {/* Header with back navigation support for multi-step */}
              <View className="mb-5 flex-row items-center">
                {bottomSheetStep === 'bill' && (
                  <TouchableOpacity 
                    disabled={isPlaceOrderLoading}
                    onPress={() => {
                      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                      setBottomSheetStep('slots');
                    }}
                    className="bg-slate-200/60 p-2 rounded-full mr-3.5 active:scale-95"
                  >
                    <LucideIcon name="ArrowLeft" size={16} color="#475569" />
                  </TouchableOpacity>
                )}
                <View className="flex-1">
                  <Text className="text-slate-800 font-extrabold text-[21px] tracking-tight">
                    {bottomSheetStep === 'slots' ? 'Select Service Slots' : 'Confirm & Place Order'}
                  </Text>
                  <Text className="text-slate-400 font-medium text-xs mt-1">
                    {bottomSheetStep === 'slots' 
                      ? 'Choose a preferred time slot for each selected service.'
                      : 'Review your selected service summaries and final pricing breakdown.'}
                  </Text>
                </View>
              </View>

              {bottomSheetStep === 'slots' ? (
                /* STEP 1: Select Service Slots */
                <View>
                  {/* Service Cards for slot selections */}
                  {cart.map((item) => {
                    const isExpanded = expandedServiceId === item.id;
                    const slot = selectedSlots[item.id];
                    const fallbackImage = (item.imageKey && SERVICE_IMAGES[item.imageKey])
                      || SERVICE_IMAGES[item.id]
                      || SERVICE_IMAGES[item.id.replace(/-/g, '_')]
                      || require('../../assets/n2pics/help.png');

                    return (
                      <View 
                        key={item.id}
                        className="bg-white rounded-3xl border border-slate-100 p-5 mb-4 shadow-sm shadow-slate-100/5 overflow-hidden"
                      >
                        <View className="flex-row items-center justify-between">
                          {/* Left: Image & Name */}
                          <View className="flex-row items-center flex-1 mr-4">
                            <View style={{ width: 50, height: 50, borderRadius: 12, overflow: 'hidden' }}>
                              <Image source={fallbackImage} className="w-full h-full" resizeMode="cover" />
                            </View>
                            <View className="ml-3.5 flex-1">
                              <Text className="text-slate-800 font-bold text-[15px]" numberOfLines={1}>
                                {item.name}
                              </Text>
                              <Text className="text-slate-400 font-semibold text-xxs mt-0.5">
                                Duration: {SUB_SERVICES_METADATA[item.id]?.duration || '1 - 2 Hours'}
                              </Text>
                            </View>
                          </View>

                          {/* Right: Slot Selection trigger button */}
                          <TouchableOpacity
                            onPress={() => toggleAccordion(item.id)}
                            className="bg-primary-50 border -[#083281]/60 px-4 py-2.5 rounded-xl active:scale-95"
                          >
                            <Text className="-[#083281] font-extrabold text-xs">
                              {slot ? 'Change Slot' : 'Select Slot'}
                            </Text>
                          </TouchableOpacity>
                        </View>

                        {/* Current Slot Status */}
                        <View className="flex-row items-center mt-4">
                          {slot ? (
                            <View className="flex-row items-center">
                              <View className="bg-[#eaf5e8] border -[#2CA01C] p-1.5 rounded-full mr-2">
                                <LucideIcon name="Check" size={10} color="#2CA01C" />
                              </View>
                              <Text className="-[#2CA01C] font-bold text-xs">
                                Selected: {slot.date}, {slot.time}
                              </Text>
                            </View>
                          ) : (
                            <View className="flex-row items-center">
                              <View className="w-3.5 h-3.5 rounded-full border-2 border-slate-300 mr-2.5 items-center justify-center" />
                              <Text className="text-slate-400 font-bold text-xs">
                                Slot Not Selected
                              </Text>
                            </View>
                          )}
                        </View>

                        {/* Accordion Slots Group Options (Calendar + Time Slots) */}
                        {isExpanded && (
                          <View className="mt-5 border-t border-slate-100 pt-4">
                            {/* 1. Horizontal Scroll Calendar */}
                            <Text className="text-slate-400 font-bold text-[10px] uppercase tracking-wider mb-2.5">Select Date</Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-5 py-1">
                              {next7Days.map((day) => {
                                const isDateActive = (tempSelectedDate[item.id]?.id || next7Days[1].id) === day.id;
                                return (
                                  <TouchableOpacity
                                    key={day.id}
                                    onPress={() => {
                                      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                                      setTempSelectedDate(prev => ({
                                        ...prev,
                                        [item.id]: day
                                      }));
                                    }}
                                    className={`mr-3 items-center justify-center p-3 rounded-2xl border ${
                                      isDateActive 
                                        ? '-[#083281] -[#083281] shadow-md shadow-blue-200' 
                                        : 'bg-[#F8FAFC] border-slate-200/50'
                                    }`}
                                    style={{ minWidth: 68 }}
                                  >
                                    <Text className={`text-[10px] font-bold ${isDateActive ? '-[#083281]' : 'text-slate-600'}`}>
                                      {day.month}
                                    </Text>
                                    <Text className={`text-[20px] font-bold my-0.5 ${isDateActive ? 'text-white' : 'text-slate-700'}`}>
                                      {day.dayNum}
                                    </Text>
                                    <Text className={`text-[10px] font-extrabold ${isDateActive ? 'text-white' : 'text-slate-500'}`}>
                                      {day.dayLabel}
                                    </Text>
                                  </TouchableOpacity>
                                );
                              })}
                            </ScrollView>

                            {/* 2. Available Slots */}
                            <Text className="text-slate-400 font-bold text-[10px] uppercase tracking-wider mb-2.5">Select Time Slot</Text>
                            <View className="flex-row flex-wrap">
                              {ALL_SLOTS.map((timeChip) => {
                                const isChipSelected = slot?.time.startsWith(timeChip);
                                return (
                                  <TouchableOpacity
                                    key={timeChip}
                                    onPress={() => selectSlotChip(item.id, timeChip)}
                                    style={[
                                      styles.slotChip,
                                      isChipSelected && styles.slotChipSelected
                                    ]}
                                    className="active:scale-95"
                                  >
                                    <Text style={[
                                      styles.slotText,
                                      isChipSelected && styles.slotTextSelected
                                    ]}>
                                      {timeChip}
                                    </Text>
                                  </TouchableOpacity>
                                );
                              })}
                            </View>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              ) : (
                /* STEP 2: Display Bill of Cart & Place Order */
                <View>
                  {/* Single unified bill details container */}
                  <View className="bg-white rounded-3xl border border-slate-100/90 p-5 mb-6 shadow-sm shadow-slate-100/5">
                    {/* Header */}
                    <Text className="text-slate-800 font-extrabold text-base mb-3">Booking Summary</Text>
                    
                    {/* Cart Items List */}
                    {cart.map((item, idx) => (
                      <View key={item.id}>
                        <View className="flex-row justify-between items-center py-3">
                          <View className="flex-1 pr-2">
                            <Text className="text-slate-800 font-bold text-sm" numberOfLines={1}>
                              {item.name} {item.quantity && item.quantity > 1 ? `x ${item.quantity}` : ''}
                            </Text>
                            <Text className="-[#2CA01C] font-semibold text-xxs mt-0.5">
                              Slot: {selectedSlots[item.id]?.date}, {selectedSlots[item.id]?.time}
                            </Text>
                          </View>
                          <Text className="text-slate-800 font-bold text-sm">₹{(item.price || 299) * (item.quantity || 1)}</Text>
                        </View>
                        {idx < cart.length - 1 && <View className="h-[1px] bg-slate-100/60" />}
                      </View>
                    ))}

                    {/* Section spacing and border */}
                    <View className="h-[1px] bg-slate-200/60 my-4" />

                    {/* Coupon Input Section */}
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
                    {coupons.filter(c => c.isActive).length > 0 && !appliedCoupon && (
                      <View className="mb-6">
                        <Text className="text-slate-800 font-bold text-sm mb-3">Available Coupons</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: 20 }}>
                          {coupons.filter(c => c.isActive).map((coupon, index) => {
                            const gradient = COUPON_GRADIENTS[index % COUPON_GRADIENTS.length];
                            const title = coupon.discountType === 'percentage' ? `Flat ${coupon.discountValue}% OFF` : `₹${coupon.discountValue} Cashback`;
                            const subtitle = coupon.minOrderValue ? `On orders above ₹${coupon.minOrderValue}` : 'Valid on selected services';

                            return (
                              <TouchableOpacity
                                key={coupon.id}
                                onPress={() => {
                                  handleApplyCoupon(coupon.code);
                                }}
                                style={{ width: 200, height: 90, marginRight: 12 }}
                              >
                                <LinearGradient
                                  colors={gradient as any}
                                  start={{ x: 0, y: 0 }}
                                  end={{ x: 1, y: 1 }}
                                  style={{ borderRadius: 16, padding: 12, height: '100%', justifyContent: 'space-between' }}
                                >
                                  <View>
                                    <Text className="text-white font-bold text-sm">{title}</Text>
                                    <Text className="text-white/80 font-semibold text-[9px] mt-0.5" numberOfLines={1}>{subtitle}</Text>
                                  </View>

                                  <View className="flex-row items-center justify-between pt-2 border-t border-white/20">
                                    <View className="bg-white/20 px-2 py-0.5 rounded border border-white/10">
                                      <Text className="text-white font-bold text-[8px] tracking-wider">{coupon.code}</Text>
                                    </View>
                                    <Text className="text-white font-extrabold text-[10px]">TAP TO APPLY</Text>
                                  </View>
                                </LinearGradient>
                              </TouchableOpacity>
                            );
                          })}
                        </ScrollView>
                      </View>
                    )}

                    {/* Reward Coins Toggle */}
                    {rewardCoins > 0 && maxCoinsToUse > 0 && (
                      <View className="flex-row justify-between items-center bg-amber-50 border border-amber-100 p-3 rounded-xl mb-4">
                        <View className="flex-row items-center flex-1">
                          <LucideIcon name="Coins" size={20} color="#D97706" />
                          <View className="ml-3">
                            <Text className="text-amber-900 font-bold text-sm">Use Reward Coins</Text>
                            <Text className="text-amber-700 font-medium text-xs">
                              Balance: {rewardCoins} coins (Max use: {maxCoinsToUse})
                            </Text>
                          </View>
                        </View>
                        <Switch 
                          value={useCoins} 
                          onValueChange={setUseCoins}
                          trackColor={{ false: '#CBD5E1', true: '#FDE68A' }}
                          thumbColor={useCoins ? '#D97706' : '#F8FAFC'}
                        />
                      </View>
                    )}

                    <Text className="text-slate-800 font-extrabold text-[15px] mb-3">Bill Details</Text>
                    
                    <View className="flex-row justify-between items-center mb-2.5">
                      <Text className="text-slate-500 font-semibold text-xs">Item Total</Text>
                      <Text className="text-slate-700 font-bold text-xs">₹{totalAmount}</Text>
                    </View>
                    
                    <View className="flex-row justify-between items-center mb-2.5">
                      <Text className="text-slate-500 font-semibold text-xs">Platform Fee</Text>
                      <Text className="text-slate-700 font-bold text-xs">₹{platformFee}</Text>
                    </View>

                    <View className="flex-row justify-between items-center mb-2.5">
                      <Text className="text-slate-500 font-semibold text-xs">GST & Service Taxes (5%)</Text>
                      <Text className="text-slate-700 font-bold text-xs">₹{gstAmount}</Text>
                    </View>

                    {discountAmount > 0 && (
                      <View className="flex-row justify-between items-center mb-2.5">
                        <Text className="-[#2CA01C] font-semibold text-xs">Coupon Discount</Text>
                        <Text className="-[#2CA01C] font-bold text-xs">-₹{discountAmount}</Text>
                      </View>
                    )}

                    {coinsUsed > 0 && (
                      <View className="flex-row justify-between items-center mb-2.5">
                        <Text className="text-amber-600 font-semibold text-xs">Coins Used</Text>
                        <Text className="text-amber-600 font-bold text-xs">-₹{coinsUsed}</Text>
                      </View>
                    )}

                    <View className="h-[1px] bg-slate-200/80 my-3.5" />

                    <View className="flex-row justify-between items-center">
                      <Text className="text-slate-800 font-extrabold text-[15px]">Grand Total</Text>
                      <Text className="text-[#7C3AED] font-bold text-lg">
                        ₹{grandTotal}
                      </Text>
                    </View>
                  </View>
                </View>
              )}
            </ScrollView>

            {/* Bottom Sheet Action (Sticky at bottom of Modal) */}
            <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-slate-100/80 px-6 pt-4.5 pb-8 shadow-xl">
              {bottomSheetStep === 'slots' ? (
                /* Slots step bottom action button */
                <TouchableOpacity
                  onPress={handleContinueBooking}
                  disabled={!allSlotsSelected}
                  style={[
                    styles.gradientButton,
                    !allSlotsSelected && { backgroundColor: '#CBD5E1', shadowColor: '#CBD5E1' }
                  ]}
                  className="flex-row items-center active:scale-[0.98]"
                >
                  {allSlotsSelected && (
                    <View className="absolute inset-0 bg-purple-600 opacity-20 rounded-[18px]" style={{ right: '50%' }} />
                  )}
                  <Text className="text-white font-extrabold text-[16px] uppercase tracking-wider">
                    Continue →
                  </Text>
                </TouchableOpacity>
              ) : (
                /* Bill step bottom action button */
                <TouchableOpacity
                  onPress={handlePlaceOrder}
                  disabled={isPlaceOrderLoading}
                  style={[
                    styles.gradientButton,
                    isPlaceOrderLoading && { backgroundColor: '#CBD5E1', shadowColor: '#CBD5E1' }
                  ]}
                  className="flex-row items-center active:scale-[0.98]"
                >
                  {isPlaceOrderLoading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" className="mr-2" />
                  ) : (
                    <View className="absolute inset-0 bg-purple-600 opacity-20 rounded-[18px]" style={{ right: '50%' }} />
                  )}
                  <Text className="text-white font-extrabold text-[16px] uppercase tracking-wider">
                    {isPlaceOrderLoading ? 'Placing Order...' : 'Place Order'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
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
            <Text style={{ marginBottom: 4, textAlign: 'center', fontSize: 18, fontWeight: '900', color: '#1e293b' }}>Payment Method</Text>
            <Text className="text-slate-400 text-xs text-center mb-6 font-medium">Choose how you want to pay for this booking</Text>

            {/* Payment Options */}
            <View className="w-full gap-3 mb-6">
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
                    <Text className="text-slate-800 font-extrabold text-sm">UPI / Online Pay</Text>
                    <Text className="text-slate-400 text-[10px] font-semibold mt-0.5">Google Pay, PhonePe, Cards</Text>
                  </View>
                </View>
                <View className={`w-5 h-5 rounded-full border-2 items-center justify-center ${selectedPaymentMethod === 'UPI' ? 'border-[#083281]' : 'border-slate-350'}`}>
                  {selectedPaymentMethod === 'UPI' && <View className="w-2.5 h-2.5 rounded-full bg-[#083281]" />}
                </View>
              </TouchableOpacity>

              {/* Wallet Option */}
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
                    <Text className="text-slate-800 font-extrabold text-sm">Wallet Balance</Text>
                    <Text className="text-slate-400 text-[10px] font-semibold mt-0.5">Available: ₹{walletBalance}</Text>
                  </View>
                </View>
                <View className={`w-5 h-5 rounded-full border-2 items-center justify-center ${selectedPaymentMethod === 'Wallet' ? 'border-[#083281]' : 'border-slate-350'}`}>
                  {selectedPaymentMethod === 'Wallet' && <View className="w-2.5 h-2.5 rounded-full bg-[#083281]" />}
                </View>
              </TouchableOpacity>

              {/* Cash Option */}
              <TouchableOpacity
                onPress={() => setSelectedPaymentMethod('Cash')}
                className={`flex-row items-center justify-between p-4 rounded-2xl border ${
                  selectedPaymentMethod === 'Cash' ? 'border-[#083281] bg-blue-50/10' : 'border-slate-200'
                }`}
              >
                <View className="flex-row items-center">
                  <View className="bg-amber-50/50 p-2.5 rounded-xl mr-3">
                    <LucideIcon name="DollarSign" size={20} color="#D97706" />
                  </View>
                  <View>
                    <Text className="text-slate-800 font-extrabold text-sm">Cash on Delivery</Text>
                    <Text className="text-slate-400 text-[10px] font-semibold mt-0.5">Pay worker after service completes</Text>
                  </View>
                </View>
                <View className={`w-5 h-5 rounded-full border-2 items-center justify-center ${selectedPaymentMethod === 'Cash' ? 'border-[#083281]' : 'border-slate-350'}`}>
                  {selectedPaymentMethod === 'Cash' && <View className="w-2.5 h-2.5 rounded-full bg-[#083281]" />}
                </View>
              </TouchableOpacity>
            </View>

            {/* Total Pay Info */}
            <View className="flex-row justify-between items-center w-full mb-6 bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
              <Text className="text-slate-500 font-bold text-xs">Total Amount:</Text>
              <Text className="text-[#083281] font-extrabold text-lg">₹{grandTotal}</Text>
            </View>

            {/* Action Buttons */}
            <View className="w-full gap-3">
              <TouchableOpacity
                style={{ backgroundColor: '#083281' }}
                className="py-4 rounded-2xl items-center justify-center"
                onPress={handleProceedPayment}
              >
                <Text className="text-white font-extrabold text-sm">Pay & Book</Text>
              </TouchableOpacity>

              <TouchableOpacity
                className="py-4 rounded-2xl items-center justify-center bg-slate-50"
                onPress={() => setIsPaymentModalOpen(false)}
              >
                <Text className="text-slate-500 font-extrabold text-sm">Cancel</Text>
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
  );
};

const styles = StyleSheet.create({
  slotChip: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    marginRight: 10,
    marginBottom: 10,
  },
  slotChipSelected: {
    backgroundColor: '#083281',
    borderColor: '#083281',
    shadowColor: '#083281',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  slotText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '600',
  },
  slotTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  gradientButton: {
    backgroundColor: '#083281',
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#083281',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 20,
    width: '90%',
    maxHeight: '80%',
    alignItems: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
});

export default CartScreen;
