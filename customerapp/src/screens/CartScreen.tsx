import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Pressable,
  LayoutAnimation,
  Modal,
  ActivityIndicator,
  TextInput,
  Alert,
  DeviceEventEmitter
} from 'react-native';
// expo-image instead of RN's plain Image — real disk/memory caching and
// lazy/progressive loading, which matters here since each cart item card
// (and the slot-selection step below) renders its own image in a list.
import { Image } from 'expo-image';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { SERVICE_IMAGES } from '../constants/mockData';
import { useResponsive } from '../lib/useResponsive';
import { resolveThumbnailUrl } from '../api/client';
import { isCouponUsable, newCheckoutId } from '../lib/coupons';
import { useAllSubServiceRows, resolveEffectivePricing, resolveFeeAmount, normalizeSubServiceName, resolveDiscountedUnitPrice, maxRewardCoins } from '../lib/subServiceCatalog';
import { findTimePricingRule, applyTimePricing, TimePricingRule } from '../lib/timePricing';

// "Peak Hours +20%" / "Night -₹50"
const describeTimeRule = (rule: TimePricingRule) =>
  `${rule.name} ${rule.adjustValue >= 0 ? '+' : '-'}${rule.adjustType === 'flat' ? `₹${Math.abs(rule.adjustValue)}` : `${Math.abs(rule.adjustValue)}%`}`;
import { BackButton } from '../components/BackButton';
import { TaxesAndFees, taxAndFeeLines } from '../components/TaxesAndFees';
import { useWalletOffers } from '../lib/useWalletOffers';
import { pickWalletOffer, walletDiscountFor, walletOfferLabel } from '../lib/walletOffers';
import { resolveAdvanceAmount } from '../lib/advancePayment';
import { paymentChargeFor, paymentChargeIsFlat, paymentChargeBadge, paymentChargeLabel } from '../lib/paymentCharges';




// Generates time slots from 7:00 AM to 8:00 PM with 30-min intervals
const MORNING_SLOTS = [
  '7:00 AM', '7:30 AM', '8:00 AM', '8:30 AM', '9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM'
];
const AFTERNOON_SLOTS = [
  '12:00 PM', '12:30 PM', '1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM', '3:00 PM', '3:30 PM'
];
const EVENING_SLOTS = [
  '4:00 PM', '4:30 PM', '5:00 PM', '5:30 PM', '6:00 PM', '6:30 PM', '7:00 PM', '7:30 PM', '8:00 PM'
];
const ALL_SLOTS = [...MORNING_SLOTS, ...AFTERNOON_SLOTS, ...EVENING_SLOTS];

const isTimeInPast = (slotStr: string) => {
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

// The picture for a cart item.
//
// It used to be whatever address was saved on the item when it was added to
// the cart, and a stock illustration whenever that was missing or was not a
// full web address. That happened often enough to notice: a service whose
// photo is in its gallery rather than its main image field, a sub-service
// with no photo of its own, an item added before the catalogue had finished
// loading, or a photo admin changed afterwards.
//
// Now the catalogue is asked first, each time the cart is shown: the
// sub-service's own photo, then the service's, and only then what was saved
// on the item. A stock illustration is the last resort.
const isRemote = (value: unknown): value is string =>
  typeof value === 'string' && (value.startsWith('http') || value.startsWith('/'));
const resolveCartImage = (item: any, service: any, subService: any) => {
  const candidates = [
    subService?.imageUrl,
    ...(Array.isArray(service?.images) ? service.images : []),
    service?.imageKey,
    item?.imageKey,
    ...(Array.isArray(item?.images) ? item.images : []),
  ];
  const remote = candidates.find(isRemote);
  if (remote) {
    const uri = resolveThumbnailUrl(remote, 300);
    if (uri) return { uri };
  }
  const local = [service?.imageKey, item?.imageKey, service?.id, item?.id]
    .filter((key) => typeof key === 'string' && key)
    .flatMap((key: string) => [key, key.replace(/-/g, '_')])
    .map((key) => SERVICE_IMAGES[key])
    .find(Boolean);
  return local || require('../../assets/n2pics/help.png');
};

// Premium Animated Card Component
interface CardProps {
  item: any;
  // The item's picture, worked out by the screen from the live catalogue.
  image: any;
  unitPrice: number;
  // The "was" price to strike through; null when there is nothing to show.
  originalPrice: number | null;
  onRemove: () => void;
  onUpdateQty: (qty: number) => void;
}

const CartItemCard: React.FC<CardProps> = ({ item, image, unitPrice, originalPrice, onRemove, onUpdateQty }) => {
  const fallbackImage = image;

  const quantity = item.quantity || 1;
  const percentOff = originalPrice ? Math.round(((originalPrice - unitPrice) / originalPrice) * 100) : 0;

  return (
    <View
      style={{
        shadowColor: '#64748B',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 2,
      }}
      className="bg-white rounded-2xl border border-slate-100 p-3 mb-3 flex-row"
    >
      <Image
        source={fallbackImage}
        style={{ width: 72, height: 72, borderRadius: 14, backgroundColor: '#F1F5F9' }}
        contentFit="cover"
        recyclingKey={item.id}
      />

      {/* Name on top, price and quantity on one line beneath it. The name
          wraps inside its own column (flex-1 + minWidth 0) so a long title
          can no longer run under the delete button or the stepper. */}
      <View style={{ flex: 1, minWidth: 0, marginLeft: 12, justifyContent: 'space-between' }}>
        <View className="flex-row items-start">
          <Text
            className="text-slate-800 font-bold text-[14px] leading-5"
            style={{ flex: 1, minWidth: 0, marginRight: 8 }}
            numberOfLines={2}
          >
            {item.name}
          </Text>
          <TouchableOpacity onPress={onRemove} hitSlop={10} className="p-1 active:scale-95">
            <LucideIcon name="Trash2" size={16} color="#F43F5E" />
          </TouchableOpacity>
        </View>

        <View className="flex-row items-end justify-between mt-2">
          <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
            <View className="flex-row items-baseline flex-wrap">
              <Text className="text-slate-900 font-extrabold text-[17px]">
                ₹{Number(unitPrice).toFixed(2)}
              </Text>
              {originalPrice ? (
                <Text className="text-slate-400 font-medium text-xs line-through ml-1.5">
                  ₹{Number(originalPrice).toFixed(2)}
                </Text>
              ) : null}
            </View>
            {percentOff > 0 ? (
              <Text className="text-[#2CA01C] font-bold text-[11px] mt-0.5">{percentOff}% off</Text>
            ) : null}
          </View>

          {/* Quantity stepper — plain, no tinted panel behind the number. */}
          <View className="flex-row items-center">
            <TouchableOpacity
              onPress={() => onUpdateQty(quantity - 1)}
              hitSlop={6}
              className="w-7 h-7 rounded-full border border-slate-300 items-center justify-center active:scale-90"
            >
              <LucideIcon name="Minus" size={13} color="#334155" />
            </TouchableOpacity>

            <Text className="text-slate-800 font-extrabold text-sm text-center" style={{ minWidth: 28 }}>
              {quantity}
            </Text>

            <TouchableOpacity
              onPress={() => onUpdateQty(quantity + 1)}
              hitSlop={6}
              className="w-7 h-7 rounded-full border border-[#083281] items-center justify-center active:scale-90"
            >
              <LucideIcon name="Plus" size={13} color="#083281" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
};

const getOriginalSubcategoryId = (itemId: string, loadedSubcategories: any[]) => {
  const dbIds = (loadedSubcategories || []).map(s => s.id || s._id).filter(Boolean);
  const sortedIds = [...dbIds].sort((a, b) => b.length - a.length);
  for (const id of sortedIds) {
    if (itemId === id || itemId.startsWith(id + '-')) {
      return id;
    }
  }
  return itemId;
};

// How long a service takes, in minutes, read from text such as "2 hr",
// "8 hours", "30 MINS", "1 hr 30 mins" or "1 - 2 Hours" (the longer end of a
// range). null when the text gives no time.
const parseDurationMinutes = (text: unknown): number | null => {
  if (typeof text !== 'string' || !text.trim()) return null;
  let minutes = 0;
  let found = false;
  const pattern = /(\d+(?:\.\d+)?)(?:\s*(?:-|to)\s*(\d+(?:\.\d+)?))?\s*(hours?|hrs?|h|minutes?|mins?|m)\b/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const amount = Number(match[2] ?? match[1]);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    minutes += /^h/i.test(match[3]) ? amount * 60 : amount;
    found = true;
  }
  return found ? Math.round(minutes) : null;
};

const formatDuration = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? 'hr' : 'hrs'}`);
  if (mins > 0) parts.push(`${mins} mins`);
  return parts.join(' ') || '0 mins';
};

// A slot when the service's length is not known anywhere: two hours, which
// is what every slot used to be.
const DEFAULT_SLOT_MINUTES = 120;

export const CartScreen: React.FC<any> = ({ navigation }) => {
  const { height: screenHeight, spacing, layout, isTablet, gridColumns } = useResponsive();
  const timeSlotColumns = isTablet ? gridColumns : 3;
  const timeSlotChipWidthPercent = (100 - (timeSlotColumns - 1) * 3.5) / timeSlotColumns;
  const insets = useSafeAreaInsets();
  const {
    cart,
    removeFromCart,
    updateCartQuantity,
    subcategories,
    addBooking,
    location,
    userCoordinates,
    rewardCoins,
    validateCoupon,
    walletBalance,
    deductWalletFunds,
    revertWalletDeduction,
    coupons,
    loadCoupons,
    paymentCharges,
    codEnabled,
    loadPlatformSettings,
    timePricingRules
  } = useStore(
    useShallow((state) => ({
      cart: state.cart,
      removeFromCart: state.removeFromCart,
      updateCartQuantity: state.updateCartQuantity,
      categories: state.categories,
      subcategories: state.subcategories,
      setSelectedCategory: state.setSelectedCategory,
      setSelectedSubcategory: state.setSelectedSubcategory,
      addBooking: state.addBooking,
      location: state.location,
      userCoordinates: state.userCoordinates,
      rewardCoins: state.rewardCoins,
      validateCoupon: state.validateCoupon,
      user: state.user,
      walletBalance: state.walletBalance,
      deductWalletFunds: state.deductWalletFunds,
      revertWalletDeduction: state.revertWalletDeduction,
      coupons: state.coupons,
      loadCoupons: state.loadCoupons,
      paymentCharges: state.paymentCharges,
      codEnabled: state.codEnabled,
      loadPlatformSettings: state.loadPlatformSettings,
      timePricingRules: state.timePricingRules,
    }))
  );

  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
  const [bottomSheetStep, setBottomSheetStep] = useState<'slots' | 'bill'>('slots');
  const [isPlaceOrderLoading, setIsPlaceOrderLoading] = useState(false);

  // Payment states
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  // The bill is one "Total Bill" row until it is tapped open.
  const [isBillOpen, setIsBillOpen] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'UPI' | 'Wallet' | 'COD'>('UPI');
  const walletOffers = useWalletOffers();
  const [isProcessingPayment] = useState(false);
  const [paymentStep] = useState<'init' | 'processing' | 'success'>('init');

  const [notes, setNotes] = useState('');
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
    loadPlatformSettings();
    if (coupons.length === 0) {
      loadCoupons();
    }
  }, []);

  const { rows: allSubServiceRows } = useAllSubServiceRows();

  // How long one cart item takes. An option's own time comes first ("Adult
  // Care - 8 Hrs" is 8 hours); failing that a time written in the option's
  // name; and only then the parent service's. The cart used to show the
  // parent's time for every option, because that is what was saved on the
  // cart row when the item was added.
  const getItemDuration = (item: any): { minutes: number | null; label: string } => {
    const resolvedSubcategoryId = getOriginalSubcategoryId(item.id, subcategories);
    const resolvedSubcat = subcategories.find((s: any) => (s.id || s._id) === resolvedSubcategoryId);
    const optionName = getItemSubServiceName(item, resolvedSubcat);
    const option = optionName
      ? allSubServiceRows.find((r) => r.subcategoryId === resolvedSubcategoryId && normalizeSubServiceName(r.name) === normalizeSubServiceName(optionName))
      : undefined;
    const own = parseDurationMinutes(option?.estimatedTime) ?? parseDurationMinutes(optionName);
    const minutes = own ?? parseDurationMinutes((resolvedSubcat as any)?.estimatedTime) ?? parseDurationMinutes(item.estimatedTime);
    const written = option?.estimatedTime || (own == null ? ((resolvedSubcat as any)?.estimatedTime || item.estimatedTime) : null);
    return { minutes, label: minutes != null ? formatDuration(minutes) : (written || '1 - 2 Hours') };
  };

  const totalItems = cart.reduce((acc, item) => acc + (item.quantity || 1), 0);

  // Every item in the cart has its own time slot. Two options of the same
  // service ("Adult Care - 2 Hrs" and "Adult Care - 8 Hrs") used to share
  // one, so choosing a slot for the first set it for the second as well.
  // At checkout, items of the same service that were given the SAME slot
  // are still put on one booking (one visit); a different slot makes a
  // separate booking (see executeFinalBooking).
  const getSlotKey = (item: any) => String(item.id);

  // Counted from the cart itself, so a slot left behind by an item that has
  // since been removed is not counted.
  const selectedCount = cart.filter((item) => !!selectedSlots[getSlotKey(item)]).length;
  const totalCount = cart.length;
  const allSlotsSelected = selectedCount === totalCount && totalCount > 0;
  const next7Days = getNext7Days();

  // HouseWorkerDetailsScreen names a cart item for a specific sub-service
  // pick as "<subcategory name> - <option>" — recovering the bare option
  // is what lets a specific sub-service's own GST/convenience/platform fee/
  // price override (set in admin) actually apply, instead of every item
  // silently being charged its parent subcategory's rate regardless of
  // which option was picked.
  const getItemSubServiceName = (item: any, resolvedSubcat: any): string | null => {
    if (!resolvedSubcat) return null;
    const prefix = `${resolvedSubcat.name} - `;
    return item.name?.startsWith(prefix) ? item.name.slice(prefix.length) : null;
  };

  // Resolves one cart item's actual base amount and fee amounts from real
  // admin-configured rates — previously the whole cart used a hardcoded 5%
  // GST and a flat ₹49 "platform fee" (split arbitrarily across items by
  // price share) regardless of what any subcategory or sub-service was
  // actually configured with in admin. This is the per-item source of truth
  // both the live bill below and the checkout handler's per-booking totals
  // are built from, so what's shown always matches what's charged.
  // The service and sub-service a cart item stands for, read from the live
  // catalogue (the same lookup the pricing below uses).
  const imageForItem = (item: any) => {
    const serviceId = getOriginalSubcategoryId(item.id, subcategories);
    const service = subcategories.find((s: any) => (s.id || s._id) === serviceId);
    const optionName = getItemSubServiceName(item, service);
    const subService = optionName
      ? allSubServiceRows.find((r) => r.subcategoryId === serviceId && normalizeSubServiceName(r.name) === normalizeSubServiceName(optionName))
      : undefined;
    return resolveCartImage(item, service, subService);
  };

  const resolveItemPricing = (item: any) => {
    const resolvedSubcategoryId = getOriginalSubcategoryId(item.id, subcategories);
    const resolvedSubcat = subcategories.find((s: any) => (s.id || s._id) === resolvedSubcategoryId);
    const optionName = getItemSubServiceName(item, resolvedSubcat);
    const matchedSubService = optionName
      ? allSubServiceRows.find((r) => r.subcategoryId === resolvedSubcategoryId && normalizeSubServiceName(r.name) === normalizeSubServiceName(optionName))
      : undefined;
    const pricing = resolveEffectivePricing(matchedSubService, resolvedSubcat);

    // The price is read live from the catalog, less the service's own
    // discount — the same unit price BookingScreen charges. It used to be
    // the undiscounted price saved on the cart row when the item was added,
    // so an admin price change (or any discount) made the cart disagree with
    // "Book Now" and could fail the server's price check. The saved price is
    // only a fallback for an item whose service can no longer be resolved.
    // Admin's time-based pricing: the period this item's chosen slot falls
    // in raises or lowers its rate; no slot yet, or a time no period
    // covers, is the normal price. Same rule the backend checks against.
    const categoryId = resolvedSubcat?.categoryId as string | undefined;
    const timeRule = resolvedSubcat
      ? findTimePricingRule(timePricingRules, selectedSlots[getSlotKey(item)]?.time, categoryId)
      : null;
    const unitPrice = resolvedSubcat
      ? applyTimePricing(resolveDiscountedUnitPrice(pricing, item.price || 299), timeRule)
      : (item.price || 299);
    const itemBase = unitPrice * (item.quantity || 1);
    // Strikethrough "was" price, same rule as the service cards: admin's
    // strikeout price when it is above what is charged, otherwise the
    // pre-discount price.
    const listPrice = resolvedSubcat ? (pricing?.price || item.price || 299) : unitPrice;
    const strikePrice = pricing?.strikeoutPrice && pricing.strikeoutPrice > unitPrice ? pricing.strikeoutPrice : listPrice;
    const originalPrice = strikePrice > unitPrice ? strikePrice : null;
    // GST is charged on (base + convenience + insurance + platform fee), not
    // on the raw base alone — matches BookingScreen.tsx's "Exclusive" branch
    // (the one reference implementation that already had this right) and
    // backend/src/routes/bookings.ts's identical fix. Must stay in lockstep
    // with the backend, or this screen's submitted total falls below the
    // server's price floor and the booking gets rejected.
    const convenience = resolveFeeAmount(pricing?.convenienceRate ?? 10, pricing?.convenienceType ?? 'percent', itemBase);
    const platform = resolveFeeAmount(pricing?.platformFee ?? 0, pricing?.platformFeeType ?? 'flat', itemBase);
    const insurance = resolveFeeAmount(pricing?.insuranceFee ?? 0, pricing?.insuranceType ?? 'flat', itemBase);
    const visitation = resolveFeeAmount(pricing?.visitationFee ?? 0, 'flat', itemBase);
    const gst = resolveFeeAmount(pricing?.gstRate ?? 18, pricing?.gstType ?? 'percent', itemBase + convenience + platform + insurance + visitation);
    const chargesType = pricing?.chargesType ?? 'Inclusive';

    return { resolvedSubcategoryId, resolvedSubcat, optionName, pricing, unitPrice, originalPrice, itemBase, gst, convenience, platform, insurance, visitation, chargesType, categoryId, timeRule };
  };

  const itemPricings = cart.map(resolveItemPricing);
  const totalAmount = itemPricings.reduce((sum, p) => sum + p.itemBase, 0);
  const gstAmount = Number(itemPricings.reduce((sum, p) => sum + p.gst, 0).toFixed(2));
  const convenienceFeeTotal = Number(itemPricings.reduce((sum, p) => sum + p.convenience, 0).toFixed(2));
  const platformFee = Number(itemPricings.reduce((sum, p) => sum + p.platform, 0).toFixed(2));
  const insuranceFeeTotal = Number(itemPricings.reduce((sum, p) => sum + p.insurance, 0).toFixed(2));
  const visitationFeeTotal = Number(itemPricings.reduce((sum, p) => sum + (p.visitation || 0), 0).toFixed(2));

  // Dynamic discount from applied coupon
  const discountAmount = appliedCoupon?.discountAmount || 0;

  // Dynamic coins usage
  const isCodSelected = selectedPaymentMethod === 'COD';
  // Admin's charge for the payment method chosen (Settings > Payments), on
  // the bill before coupons and offers: a flat one once for the whole
  // order, a % of each booking's own bill (see buildCheckoutBookings).
  const cartGross = totalAmount + gstAmount + platformFee + convenienceFeeTotal + insuranceFeeTotal + visitationFeeTotal;
  const activeMethodCharge = paymentChargeFor(paymentCharges, selectedPaymentMethod, cartGross);
  const totalBeforeCoins = Math.max(0, cartGross + activeMethodCharge - discountAmount);
  // Each service in the cart becomes its own booking, and the server applies
  // the 10% coin limit to every booking separately. Coins and the coupon are
  // split between them by price share, so the limit is taken from the
  // booking with the least room — otherwise that one would be refused at
  // checkout.
  const groupTotals = new Map<string, { base: number; gross: number }>();
  itemPricings.forEach((p) => {
    const group = groupTotals.get(p.resolvedSubcategoryId) || { base: 0, gross: 0 };
    group.base += p.itemBase;
    group.gross += p.itemBase + p.gst + p.convenience + p.platform + p.insurance + (p.visitation || 0);
    groupTotals.set(p.resolvedSubcategoryId, group);
  });
  const perBookingCoinRoom = Math.min(
    ...[...groupTotals.values()].filter((g) => g.base > 0 && totalAmount > 0).map((g) => {
      const share = g.base / totalAmount;
      return (g.gross - discountAmount * share) / 11 / share;
    })
  );
  const maxCoinsToUse = Math.max(0, Math.min(maxRewardCoins(rewardCoins, totalAmount, totalBeforeCoins), Math.floor(perBookingCoinRoom)));
  const coinsUsed = useCoins ? maxCoinsToUse : 0;
  // Wallet offers (admin: Settings > Wallet) are set per service or
  // category, and each service in the cart is its own booking, so the
  // saving is worked out booking by booking and added up.
  const walletOfferFor = (subcategoryId: string, bill: number) => {
    const subcat = subcategories.find((sc: any) => (sc.id || sc._id) === subcategoryId);
    return pickWalletOffer(walletOffers, { categoryId: subcat?.categoryId, subcategoryId }, bill);
  };
  const cartWalletOffers = [...groupTotals.entries()].map(([subcategoryId, g]) => {
    const share = totalAmount > 0 ? g.base / totalAmount : 0;
    const bill = Math.max(0, g.gross - discountAmount * share - coinsUsed * share);
    const offer = walletOfferFor(subcategoryId, bill);
    return { offer, saving: walletDiscountFor(offer, bill) };
  }).filter((entry) => entry.offer);
  const walletOfferSaving = Math.round(cartWalletOffers.reduce((sum, entry) => sum + entry.saving, 0) * 100) / 100;
  // One offer covering the cart is named ("5% off"); several different ones
  // are summed up as the amount saved.
  const distinctWalletOffers = [...new Set(cartWalletOffers.map((entry) => entry.offer!.id))];
  const walletOfferTag = cartWalletOffers.length === 0
    ? ''
    : distinctWalletOffers.length === 1
      ? walletOfferLabel(cartWalletOffers[0].offer)
      : `Save ₹${walletOfferSaving.toFixed(2)}`;
  const walletDiscount = selectedPaymentMethod === 'Wallet' ? walletOfferSaving : 0;
  const grandTotal = Math.max(0, Math.round((totalBeforeCoins - coinsUsed - walletDiscount) * 100) / 100);

  const handleApplyCoupon = async (codeToApply?: string) => {
    const code = codeToApply || couponCode;
    if (!code.trim()) return;
    setIsApplyingCoupon(true);
    setCouponError('');
    try {
      // A coupon limited to a category or service is checked against the
      // first item. The service id is the real one, not the cart's own item
      // key (e.g. "<service>-<option>"), which never matched a coupon's
      // service list.
      const first = itemPricings[0];
      const categoryId = first?.resolvedSubcat?.categoryId || cart[0]?.categoryId;
      const subcategoryId = first?.resolvedSubcategoryId || cart[0]?.id;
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

  // What a coupon gives depends on the order (a percentage, a minimum
  // order value), so an applied one is checked again whenever the items or
  // quantities change — it used to keep the amount from when it was tapped.
  const appliedCode: string | undefined = appliedCoupon?.code;
  useEffect(() => {
    if (appliedCode) handleApplyCoupon(appliedCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalAmount]);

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
    // Re-check here too, not just at the earlier "Continue" step transition —
    // a slot picked before backgrounding the app or leaving the sheet open
    // could have gone stale, or (in principle) cart state could change
    // between steps, so this is the actual point of no return and the last
    // chance to catch either.
    if (!allSlotsSelected) {
      Alert.alert('Select a Time Slot', 'Please select a time slot for every service before placing the order.');
      return;
    }
    // Only the slots of items still in the cart.
    const staleKey = cart.map((item) => getSlotKey(item)).find((key) => {
      const slot = selectedSlots[key];
      if (!slot || slot.date !== 'Today') return false;
      const startTime = slot.time.split(' - ')[0].trim();
      return isTimeInPast(startTime);
    });
    if (staleKey) {
      Alert.alert('Time Slot Expired', 'One of your selected time slots has passed. Please choose another slot.');
      setSelectedSlots((prev) => {
        const next = { ...prev };
        delete next[staleKey];
        return next;
      });
      return;
    }
    // Open the payment modal instead of directly booking
    setIsPaymentModalOpen(true);
  };

  // The booking(s) are only ever created AFTER the online checkout reports a real
  // success (see executeFinalBooking below) — cancelling or failing the
  // payment never books anything. The signed proof is forwarded to each
  // booking's create call, which independently re-verifies it server-side.
  // Used for a UPI payment of the whole cart, and for the advance of a Cash
  // on Delivery order.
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
    });
    const cancelSub = DeviceEventEmitter.addListener(`PAYMENT_CANCELLED_${orderId}`, () => {
      cleanup();
    });
    navigation.navigate('PaymentCheckout', {
      amount: Math.round(amount * 100),
      bookingId: orderId,
    });
  };

  const handleProceedPayment = async () => {
    setIsPaymentModalOpen(false);

    if (selectedPaymentMethod === 'COD') {
      // Services that need an advance: that part is paid online first.
      if (codAdvanceTotal > 0) {
        payOnlineThenBook(codAdvanceTotal, 'COD');
        return;
      }
      await executeFinalBooking('COD');
      return;
    }

    if (selectedPaymentMethod === 'Wallet') {
      const walletTxId = deductWalletFunds(grandTotal);
      if (!walletTxId) {
        Alert.alert(
          'Insufficient Funds',
          `Your wallet balance (₹${Number(walletBalance || 0).toFixed(2)}) is lower than the service fee (₹${Number(grandTotal || 0).toFixed(2)}). Please recharge your wallet or choose a different payment method.`,
          [{ text: 'OK' }]
        );
        return;
      }
      await executeFinalBooking(selectedPaymentMethod, undefined, walletTxId);
    } else if (selectedPaymentMethod === 'UPI') {
      payOnlineThenBook(grandTotal, 'UPI');
    }
  };

  // The bookings a checkout makes, each with its own amounts. Worked out the
  // same way for the bill (the advance a Cash on Delivery order pays now)
  // and when the order is placed, so the two never disagree.
  const buildCheckoutBookings = (method: 'UPI' | 'Wallet' | 'COD') => {
    // Cart items that resolve to the same subcategory (e.g. "Tap Repair",
    // "Flush Tank Repair", "Pipe Leakage Repair" all under Plumber) become
    // ONE combined booking/job for that visit instead of one job per pick
    // — a plumber accepting it sees and handles every requested task in a
    // single visit rather than the customer's picks being scattered
    // across unrelated jobs that different workers might pick up.
    //
    // That holds only for picks given the same time slot: the same service
    // booked for two different times is two visits, so two bookings.
    const groups = new Map<string, { resolvedSubcategoryId: string; items: typeof cart }>();
    for (const item of cart) {
      const resolvedSubcategoryId = getOriginalSubcategoryId(item.id, subcategories);
      const itemSlot = selectedSlots[getSlotKey(item)];
      const groupKey = `${resolvedSubcategoryId}|${itemSlot?.formattedDate || itemSlot?.date || ''}|${itemSlot?.time || ''}`;
      const group = groups.get(groupKey);
      if (group) group.items.push(item);
      else groups.set(groupKey, { resolvedSubcategoryId, items: [item] });
    }

    const checkoutBookings: { resolvedSubcategoryId: string; resolvedSubcat: any; items: typeof cart; advanceAmount: number; bookingData: any }[] = [];
    let isFirstGroup = true;
    for (const { resolvedSubcategoryId, items } of groups.values()) {
      const resolvedSubcat = subcategories.find((s: any) => (s.id || s._id) === resolvedSubcategoryId);

      // HouseWorkerDetailsScreen names a cart item for a specific
      // sub-service pick as "<subcategory name> - <option>" (e.g. "Plumber
      // - Tap Repair"). Recovering that bare option per item and joining
      // them is what lets the worker see every requested task on this one
      // combined booking (see subServicePreference below and the comma-
      // separated chip rendering in JobScreens.tsx).
      const subcatPrefix = resolvedSubcat ? `${resolvedSubcat.name} - ` : null;
      const specificOptions = items
        .map((item) => (subcatPrefix && item.name?.startsWith(subcatPrefix) ? item.name.slice(subcatPrefix.length) : null))
        .filter((opt): opt is string => !!opt);

      // Each group becomes its own Booking row, so it needs its own GST/
      // convenience/platform/insurance fee — resolved per item from real
      // admin-configured rates (subcategory, or its own sub-service
      // override when the item picked one) rather than the flat 5% GST +
      // ₹49 "platform fee" split by price-share this used to use
      // regardless of what any rate was actually configured to. Discount/
      // coins-used still split by price-share, same as before — those are
      // cart-wide amounts (a coupon, reward coins) with no per-item rate
      // of their own to resolve.
      let groupBase = 0;
      let groupGst = 0;
      let groupConvenienceFee = 0;
      let groupPlatformFee = 0;
      let groupInsuranceFee = 0;
      let groupVisitationFee = 0;
      let groupQuantity = 0;
      for (const item of items) {
        const p = resolveItemPricing(item);
        groupBase += p.itemBase;
        groupGst += p.gst;
        groupConvenienceFee += p.convenience;
        groupPlatformFee += p.platform;
        groupInsuranceFee += p.insurance;
        groupVisitationFee += (p.visitation || 0);
        groupQuantity += item.quantity || 1;
      }
      groupGst = Number(groupGst.toFixed(2));
      groupConvenienceFee = Number(groupConvenienceFee.toFixed(2));
      groupPlatformFee = Number(groupPlatformFee.toFixed(2));
      groupInsuranceFee = Number(groupInsuranceFee.toFixed(2));
      groupVisitationFee = Number(groupVisitationFee.toFixed(2));
      const groupShare = totalAmount > 0 ? groupBase / totalAmount : items.length / cart.length;
      const groupDiscount = Number((discountAmount * groupShare).toFixed(2));
      const groupCoinsUsed = Number(((useCoins ? coinsUsed : 0) * groupShare).toFixed(2));
      // This booking's part of the payment method's charge: a flat charge
      // goes on the first booking only, a % on each booking's own bill.
      const groupGross = groupBase + groupGst + groupConvenienceFee + groupPlatformFee + groupInsuranceFee + groupVisitationFee;
      const groupMethodCharge = (!paymentChargeIsFlat(paymentCharges, method) || isFirstGroup) ? paymentChargeFor(paymentCharges, method, groupGross) : 0;
      isFirstGroup = false;
      const groupBill = Math.max(0, groupGross + groupMethodCharge - groupDiscount - groupCoinsUsed);
      // This booking's own wallet offer, on this booking's own bill (not on
      // the wallet's own charge).
      const groupOfferBill = Math.max(0, groupBill - groupMethodCharge);
      const groupWalletDiscount = method === 'Wallet' ? walletDiscountFor(walletOfferFor(resolvedSubcategoryId, groupOfferBill), groupOfferBill) : 0;
      const groupTotal = Math.max(0, Math.round((groupBill - groupWalletDiscount) * 100) / 100);

      // Every item in the group was given this same slot (that is what
      // put them in one group), so the first item's is the booking's.
      const firstItem = items[0];
      const slot = selectedSlots[getSlotKey(firstItem)];
      // The visit lasts as long as everything on it. One item: its own
      // time, which is what its slot already shows. Several items at the
      // same slot: their times added up, from the same start.
      const groupDurations = items.map((item) => getItemDuration(item).minutes);
      const groupMinutes = groupDurations.every((m) => m != null) ? (groupDurations as number[]).reduce((sum, m) => sum + m, 0) : null;
      const slotStart = slot?.time ? slot.time.split(' - ')[0].trim() : '';
      const bookingTime = slot?.time && items.length > 1 && groupMinutes != null && slotStart
        ? getSlotRange(slotStart, groupMinutes)
        : slot?.time;
      const groupChargesType = resolveItemPricing(firstItem).chargesType;

      const bookingData = {
        subcategoryId: resolvedSubcategoryId,
        workerId: null, // Broadcast assignment
        date: slot?.formattedDate || slot?.date || 'Tomorrow',
        time: bookingTime || '9:00 AM - 11:00 AM',
        address: location || 'Current Location',
        notes: notes.trim() || undefined,
        lat: userCoordinates?.latitude,
        lng: userCoordinates?.longitude,
        duration: groupMinutes != null ? formatDuration(groupMinutes) : getItemDuration(firstItem).label,
        paymentMethod: method,
        totalAmount: groupTotal,
        finalAmount: groupTotal,
        baseAmount: groupBase,
        gstAmount: groupGst,
        convenienceFee: groupConvenienceFee,
        platformFee: groupPlatformFee,
        insuranceFee: groupInsuranceFee,
        visitationFee: groupVisitationFee,
        chargesType: groupChargesType,
        priorityFee: 0,
        codFee: method === 'COD' ? groupMethodCharge : 0,
        paymentFee: method === 'COD' ? 0 : groupMethodCharge,
        quantity: groupQuantity,
        couponCode: appliedCoupon?.code,
        discountAmount: groupDiscount,
        coinsUsed: groupCoinsUsed,
        walletDiscount: groupWalletDiscount,
        flatType: undefined,
        rooms: undefined,
        bathrooms: undefined,
        familyMembers: undefined,
        pets: undefined,
        durationType: undefined,
        durationValue: undefined,
        subServicePreference: specificOptions.length > 0 ? specificOptions.join(', ') : undefined,
        packages: undefined,
        weight: undefined,
        numWorkers: undefined,
      };

      // The advance the services on this booking need (admin: Catalog),
      // paid online now when the order is Cash on Delivery. Once per item,
      // as the server counts it, and never more than this booking's total.
      const groupAdvance = method === 'COD'
        ? Math.round(Math.min(items.reduce((sum, item) => sum + resolveAdvanceAmount(resolveItemPricing(item).pricing), 0), groupTotal) * 100) / 100
        : 0;
      checkoutBookings.push({ resolvedSubcategoryId, resolvedSubcat, items, advanceAmount: groupAdvance, bookingData });
    }
    return checkoutBookings;
  };

  const executeFinalBooking = async (method: 'UPI' | 'Wallet' | 'COD', razorpayProof?: { orderId?: string; paymentId?: string; signature?: string }, walletTxId?: string) => {
    setIsPlaceOrderLoading(true);
    // Was one big try/catch around the entire per-group loop — group 2
    // throwing meant the catch block's generic "Failed to place booking"
    // fired even when group 1 had already succeeded (and, for Wallet/UPI,
    // already been charged), with the cart never cleared and nothing
    // telling the user group 1 was actually booked. A retry from that state
    // could then double-book/double-charge the group that already
    // succeeded. Now each group is tried independently, and only what
    // actually failed stays in the cart.
    let firstBookingId: string | null = null;
    const checkoutId = newCheckoutId();
    const succeededItemIds: string[] = [];
    const failedGroupNames: string[] = [];
    try {
      // A flat payment charge is on the order's first booking, and the
      // server takes it once per checkout. When the booking carrying it is
      // not made, the next one carries it instead (the server would refuse
      // that one without it, and an online payment already covered it once).
      const flatCharge = paymentChargeIsFlat(paymentCharges, method);
      let carriedCharge = 0;
      for (const { resolvedSubcategoryId, resolvedSubcat, items, advanceAmount, bookingData } of buildCheckoutBookings(method)) {
        const firstItem = items[0];
        // A Cash on Delivery order paid online only for the bookings that
        // needed an advance; the others go without the payment.
        const proof = method !== 'COD' || advanceAmount > 0 ? razorpayProof : undefined;
        const data = carriedCharge > 0
          ? {
              ...bookingData,
              totalAmount: Math.round((bookingData.totalAmount + carriedCharge) * 100) / 100,
              finalAmount: Math.round((bookingData.finalAmount + carriedCharge) * 100) / 100,
              codFee: method === 'COD' ? Math.round((bookingData.codFee + carriedCharge) * 100) / 100 : 0,
              paymentFee: method === 'COD' ? 0 : Math.round((bookingData.paymentFee + carriedCharge) * 100) / 100,
            }
          : bookingData;
        const ownFlatCharge = flatCharge ? (data.codFee || 0) + (data.paymentFee || 0) : 0;
        let booked = false;
        try {
          const created = await addBooking({
            ...data,
            checkoutId,
            advanceAmount,
            razorpayOrderId: proof?.orderId,
            razorpayPaymentId: proof?.paymentId,
            razorpaySignature: proof?.signature,
          });
          if (created) {
            booked = true;
            if (!firstBookingId) firstBookingId = created.id;
            succeededItemIds.push(...items.map((it) => it.id));
          } else {
            failedGroupNames.push(resolvedSubcat?.name || firstItem.name || 'a service');
          }
        } catch (groupErr: any) {
          console.error('Error placing booking for group', resolvedSubcategoryId, groupErr?.response?.data || groupErr?.message || groupErr);
          failedGroupNames.push(resolvedSubcat?.name || firstItem.name || 'a service');
        }
        carriedCharge = booked ? 0 : ownFlatCharge;
      }

      // Only remove what actually got booked — a failed group's items stay
      // in the cart so the user can see exactly what didn't go through and
      // retry just that, instead of everything vanishing on a partial
      // failure (or nothing being clearable on a total one).
      for (const itemId of succeededItemIds) {
        await removeFromCart(itemId);
      }
      setIsBottomSheetOpen(false);

      if (failedGroupNames.length > 0) {
        if (succeededItemIds.length > 0) {
          Alert.alert(
            'Some Items Failed',
            `Booked successfully, but ${failedGroupNames.join(', ')} could not be booked and ${failedGroupNames.length > 1 ? "are" : "is"} still in your cart. Please try again for ${failedGroupNames.length > 1 ? 'those' : 'that'}.`
          );
        } else {
          // Nothing succeeded — the wallet balance shown locally was
          // already optimistically decremented when "Pay with Wallet" was
          // chosen, but the real deduction only happens server-side inside
          // each booking's own creation transaction, so nothing was
          // actually charged here. Undo the local-only change.
          if (walletTxId) revertWalletDeduction(grandTotal, walletTxId);
          Alert.alert('Error', 'Failed to place booking. Please try again.');
        }
      }

      if (firstBookingId) {
        navigation.navigate('LiveTracking', { bookingId: firstBookingId });
      } else if (succeededItemIds.length === 0 && failedGroupNames.length === 0) {
        // Nothing in the cart resolved to a bookable group at all (e.g. an
        // empty cart reached this somehow) — same fallback as before.
        navigation.navigate('Bookings');
      }
    } catch (err: any) {
      // Safety net for a genuinely unexpected failure in the setup code
      // above (building groups/pricing) rather than in an individual
      // booking call — those are already caught per-group above and never
      // reach here.
      console.error('Unexpected error placing checkout bookings:', err?.response?.data || err?.message || err);
      if (succeededItemIds.length === 0 && walletTxId) revertWalletDeduction(grandTotal, walletTxId);
      Alert.alert('Error', 'Failed to place booking. Please try again.');
    } finally {
      setIsPlaceOrderLoading(false);
    }
  };

  // "9:00 AM" and a length in minutes -> "9:00 AM - 5:00 PM". The slot ends
  // when the service does (it used to end two hours after it started,
  // whatever was booked).
  const getSlotRange = (timeStr: string, durationMinutes: number = DEFAULT_SLOT_MINUTES) => {
    const [timeVal, ampm] = timeStr.split(' ');
    const [hourStr, minStr] = timeVal.split(':');
    let hour = parseInt(hourStr);

    // Convert to 24 hour
    let hour24 = hour;
    if (ampm === 'PM' && hour !== 12) hour24 += 12;
    if (ampm === 'AM' && hour === 12) hour24 = 0;

    const startMinutes = hour24 * 60 + (parseInt(minStr) || 0);
    const endMinutes = startMinutes + Math.max(1, Math.round(durationMinutes));
    const endOfDay = endMinutes % (24 * 60);
    const endHour24 = Math.floor(endOfDay / 60);
    const endMin = endOfDay % 60;

    // Convert back to 12 hour
    const endAmpm = endHour24 >= 12 ? 'PM' : 'AM';
    let endHour = endHour24 % 12;
    if (endHour === 0) endHour = 12;

    // A long service started late runs past midnight.
    const nextDay = endMinutes >= 24 * 60 ? ' (next day)' : '';
    return `${timeStr} - ${endHour}:${String(endMin).padStart(2, '0')} ${endAmpm}${nextDay}`;
  };

  const selectSlotChip = (itemId: string, timeChip: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

    // Retrieve preselected calendar date (default to Today if not selected,
    // matching BookingScreen's default so past-time disabling actually applies).
    const dateObj = tempSelectedDate[itemId] || next7Days[0];
    const slotItem = cart.find((item) => getSlotKey(item) === itemId);
    const slotRange = getSlotRange(timeChip, (slotItem && getItemDuration(slotItem).minutes) || DEFAULT_SLOT_MINUTES);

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

  // Cash on Delivery: the advance the services in the cart need (admin:
  // Catalog), paid online now, booking by booking as the order will be
  // placed. Worked out here, after everything buildCheckoutBookings uses.
  const codCheckoutBookings = buildCheckoutBookings('COD');
  const codAdvanceTotal = Math.round(codCheckoutBookings.reduce((sum, b) => sum + b.advanceAmount, 0) * 100) / 100;
  const showCodAdvance = isCodSelected && codAdvanceTotal > 0;
  const codAfterService = Math.max(0, Math.round(codCheckoutBookings.reduce((sum, b) => sum + b.bookingData.totalAmount - b.advanceAmount, 0) * 100) / 100);

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      {/* Sticky Header bar */}
      <View className="bg-white px-5 py-4 flex-row items-center justify-between border-b border-slate-100/70 shadow-sm shadow-slate-100/10 z-20">
        <View className="flex-row items-center flex-1 mr-2">
          <BackButton onPress={() => navigation.goBack()} style={{ marginRight: 12 }} />
          <Text className="text-slate-800 font-extrabold text-lg flex-shrink" numberOfLines={1}>My Cart</Text>
        </View>

        {/* Add Services Button */}
        <TouchableOpacity
          onPress={() => navigation.navigate('Main', { screen: 'ServicesTab' })}
          className="bg-[#083281]/90 border border-[#083281]/30 px-3 py-1.5 rounded-full flex-row items-center active:scale-95 flex-shrink-0"
        >
          <LucideIcon name="PlusCircle" size={14} color="#ffffff" className="mr-1 flex-shrink-0" />
          <Text className="text-[#ffffff] font-bold text-xs flex-shrink-0" numberOfLines={1}>Add Services</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        className="flex-1"
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
      >
        {cart.length > 0 ? (
          <View className="mb-6">
            {cart.map((item, idx) => (
                <CartItemCard
                  key={item.id}
                  item={item}
                  image={imageForItem(item)}
                  unitPrice={itemPricings[idx].unitPrice}
                  originalPrice={itemPricings[idx].originalPrice}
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
            <Text className="text-slate-500 font-bold text-xs text-center mt-2 px-4 leading-5">
              Choose professional services from categories and add them to your cart.
            </Text>

            <TouchableOpacity
              onPress={() => navigation.navigate('Main', { screen: 'ServicesTab' })}
              className="mt-8 bg-[#083281] px-8 py-3.5 rounded-full active:scale-95 shadow-lg shadow-[#083281]/25"
            >
              <Text className="text-white text-xs font-bold">Browse Services</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Sticky Bottom Summary Section */}
      {cart.length > 0 && (
        <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-slate-100/80 px-6 pt-5 shadow-2xl shadow-slate-900/40 z-30" style={{ paddingBottom: 32 + Math.max(insets.bottom, 20) }}>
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
            <Text className="text-white font-extrabold text-[16px]">Continue</Text>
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

            <KeyboardAwareScrollView
              showsVerticalScrollIndicator={false}
              className="flex-1 px-6"
              contentContainerStyle={{ paddingBottom: 110 }}
              enableOnAndroid
              keyboardShouldPersistTaps="handled"
              extraScrollHeight={20}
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
                    const slotKey = getSlotKey(item);
                    const isExpanded = expandedServiceId === slotKey;
                    const slot = selectedSlots[slotKey];
                    const fallbackImage = imageForItem(item);

                    return (
                      <View
                        key={item.id}
                        className="bg-white rounded-3xl border border-slate-100 p-5 mb-4 shadow-sm shadow-slate-100/5 overflow-hidden"
                      >
                        <View className="flex-row items-center justify-between">
                          {/* Left: Image & Name */}
                          <View className="flex-row items-center flex-1 mr-4">
                            <View style={{ width: 50, height: 50, borderRadius: 12, overflow: 'hidden' }}>
                              <Image source={fallbackImage} className="w-full h-full" contentFit="cover" recyclingKey={item.id} />
                            </View>
                            <View className="ml-3.5 flex-1">
                              <Text className="text-slate-800 font-bold text-[15px]" numberOfLines={1}>
                                {item.name}
                              </Text>
                              <Text className="text-slate-400 font-semibold text-xxs mt-0.5">
                                Duration: {getItemDuration(item).label}
                              </Text>
                            </View>
                          </View>

                          {/* Right: Slot Selection trigger button */}
                          <TouchableOpacity
                            onPress={() => toggleAccordion(slotKey)}
                            className="bg-primary-50 border border-[#083281]/60 px-4 py-2.5 rounded-xl active:scale-95"
                          >
                            <Text className="text-[#083281] font-extrabold text-xs">
                              {slot ? 'Change Slot' : 'Select Slot'}
                            </Text>
                          </TouchableOpacity>
                        </View>

                        {/* Current Slot Status */}
                        <View className="flex-row items-center mt-4">
                          {slot ? (
                            <View className="flex-row items-center">
                              <View className="bg-[#eaf5e8] border border-[#2CA01C] p-1.5 rounded-full mr-2">
                                <LucideIcon name="Check" size={10} color="#2CA01C" />
                              </View>
                              <Text className="text-[#2CA01C] font-bold text-xs">
                                Selected: {slot.date}, {slot.time}
                              </Text>
                              {itemPricings[cart.indexOf(item)]?.timeRule ? (
                                <Text className="text-amber-600 font-bold text-[10px] ml-2">
                                  {describeTimeRule(itemPricings[cart.indexOf(item)].timeRule!)}
                                </Text>
                              ) : null}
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
                            <Text className="text-slate-500 font-bold text-[15px] tracking-wider mb-2.5">Choose Date</Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-5 py-1">
                              {next7Days.map((day) => {
                                const isDateActive = (tempSelectedDate[slotKey]?.id || next7Days[0].id) === day.id;
                                return (
                                  <TouchableOpacity
                                    key={day.id}
                                    onPress={() => {
                                      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                                      setTempSelectedDate(prev => ({
                                        ...prev,
                                        [slotKey]: day
                                      }));
                                    }}
                                    className={`mr-3 items-center justify-center p-3 rounded-2xl border ${
                                      isDateActive
                                        ? 'bg-[#083281] border-[#083281] shadow-md shadow-blue-200'
                                        : 'bg-[#F8FAFC] border-slate-200/50'
                                    }`}
                                    style={{ minWidth: 68 }}
                                  >
                                    <Text className={`text-[10px] font-bold ${isDateActive ? 'text-white' : 'text-slate-600'}`}>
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
                            <Text className="text-slate-600 text-s font-bold tracking-wider mb-3">Choose Time</Text>
                            {(() => {
                              const activeDate = tempSelectedDate[slotKey] || next7Days[0];
                              const isToday = activeDate.id === next7Days[0].id;
                              const allSlotsPastToday = isToday && ALL_SLOTS.every(isTimeInPast);
                              if (allSlotsPastToday) {
                                return (
                                  <View className="py-6 items-center justify-center bg-slate-50 rounded-2xl border border-slate-100">
                                    <LucideIcon name="Clock" size={22} color="#94a3b8" />
                                    <Text className="text-slate-500 font-bold text-sm mt-2">There is no slots for today</Text>
                                    <Text className="text-slate-400 text-[11px] mt-1 text-center px-6">Please pick a different date to see available time slots.</Text>
                                  </View>
                                );
                              }
                              return (
                                <View className="flex-row flex-wrap">
                                  {ALL_SLOTS.map((timeChip, index) => {
                                    const isChipSelected = slot?.time.startsWith(timeChip);
                                    const isLastInRow = index % timeSlotColumns === timeSlotColumns - 1;
                                    const isDisabled = isToday && isTimeInPast(timeChip);
                                    const chipRule = findTimePricingRule(timePricingRules, timeChip, itemPricings[cart.indexOf(item)]?.categoryId);
                                    return (
                                      <TouchableOpacity
                                        key={timeChip}
                                        disabled={isDisabled}
                                        onPress={() => selectSlotChip(slotKey, timeChip)}
                                        activeOpacity={0.7}
                                        style={[
                                          timeSlotStyles.chip,
                                          { width: `${timeSlotChipWidthPercent}%`, marginRight: isLastInRow ? 0 : '3.5%' },
                                          isDisabled
                                            ? timeSlotStyles.chipDisabled
                                            : isChipSelected
                                              ? timeSlotStyles.chipSelected
                                              : timeSlotStyles.chipDefault
                                        ]}
                                      >
                                        <Text style={[
                                          timeSlotStyles.chipText,
                                          isDisabled
                                            ? timeSlotStyles.chipTextDisabled
                                            : isChipSelected
                                              ? timeSlotStyles.chipTextSelected
                                              : timeSlotStyles.chipTextDefault
                                        ]}>
                                          {timeChip}
                                        </Text>
                                        {chipRule && !isDisabled ? (
                                          <Text
                                            numberOfLines={1}
                                            style={{ fontSize: 8, fontWeight: '700', marginTop: 1, color: isChipSelected ? '#DBEAFE' : chipRule.adjustValue > 0 ? '#D97706' : '#059669' }}
                                          >
                                            {describeTimeRule(chipRule)}
                                          </Text>
                                        ) : null}
                                      </TouchableOpacity>
                                    );
                                  })}
                                </View>
                              );
                            })()}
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
                            <Text className="text-[#2CA01C] font-semibold text-xxs mt-0.5">
                              Slot: {selectedSlots[getSlotKey(item)]?.date}, {selectedSlots[getSlotKey(item)]?.time}
                            </Text>
                          </View>
                          <Text className="text-slate-800 font-bold text-sm">₹{itemPricings[idx].itemBase.toFixed(2)}</Text>
                        </View>
                        {idx < cart.length - 1 && <View className="h-[1px] bg-slate-100/60" />}
                      </View>
                    ))}

                    {/* Section spacing and border */}
                    <View className="h-[1px] bg-slate-200/60 my-4" />

                    {/* Special Instructions */}
                    <View className="mb-4">
                      <Text className="text-slate-800 font-bold text-sm mb-2">Special Instructions</Text>
                      <View className="bg-[#F8FAFC] border border-slate-200 rounded-xl px-4 py-3">
                        <TextInput
                          value={notes}
                          onChangeText={setNotes}
                          placeholder="E.g. gate code, landmark, which floor..."
                          placeholderTextColor="#94A3B8"
                          multiline
                          numberOfLines={2}
                          maxLength={500}
                          className="text-slate-700 font-semibold text-sm p-0 leading-5"
                        />
                      </View>
                    </View>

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
                    {coupons.filter(isCouponUsable).length > 0 && !appliedCoupon && (
                      <View className="mb-6">
                        <View className="flex-row items-center justify-between mb-3">
                          <Text className="text-slate-800 font-bold text-sm">Available Coupons</Text>
                          <TouchableOpacity onPress={() => navigation.navigate('Coupons')} activeOpacity={0.7}>
                            <Text className="text-[#083281] font-bold text-xs">View All</Text>
                          </TouchableOpacity>
                        </View>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: 20 }}>
                          {coupons.filter(isCouponUsable).map((coupon, index) => {
                            const title = coupon.discountType === 'percentage' ? `Flat ${coupon.discountValue}% OFF` : `₹${coupon.discountValue} Cashback`;
                            const subtitle = coupon.minOrderValue ? `On orders above ₹${coupon.minOrderValue}` : 'Valid on selected services';

                            return (
                              <TouchableOpacity
                                key={coupon.id}
                                onPress={() => {
                                  handleApplyCoupon(coupon.code);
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

                    {/* Reward Coins Toggle */}
                    {rewardCoins > 0 && maxCoinsToUse > 0 && (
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

                    {/* One "Total Bill" row; tapping it opens the price details. */}
                    <TouchableOpacity
                      onPress={() => setIsBillOpen(!isBillOpen)}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={isBillOpen ? 'Hide price details' : 'Show price details'}
                      className="flex-row items-center justify-between"
                    >
                      <View>
                        <Text className="text-slate-800 font-extrabold text-[15px]">Total Bill</Text>
                        <Text className="text-slate-400 text-[10px] font-semibold mt-0.5">{isBillOpen ? 'Tap to hide price details' : 'Tap to view price details'}</Text>
                      </View>
                      <View className="flex-row items-center">
                        <Text className="text-[#083281] font-bold text-lg mr-1.5">₹{Number(grandTotal || 0).toFixed(2)}</Text>
                        <LucideIcon name={isBillOpen ? 'ChevronUp' : 'ChevronDown'} size={18} color="#083281" />
                      </View>
                    </TouchableOpacity>

                    {isBillOpen && (
                    <View className="mt-4">

                    <View className="flex-row justify-between items-center mb-2.5">
                      <Text className="text-slate-500 font-semibold text-xs">Item Total</Text>
                      <Text className="text-slate-700 font-bold text-xs">₹{Number(totalAmount || 0).toFixed(2)}</Text>
                    </View>

                    {/* GST and fees as one line, with a link under it that
                        lists each of them - same as BookingScreen's bill. */}
                    <TaxesAndFees
                      lines={taxAndFeeLines({
                        gst: Number(gstAmount || 0),
                        convenience: Number(convenienceFeeTotal || 0),
                        platform: Number(platformFee || 0),
                        insurance: Number(insuranceFeeTotal || 0),
                      })}
                      style={{ marginBottom: 8 }}
                    />

                    {visitationFeeTotal > 0 && (
                      <View className="flex-row justify-between items-center mb-2.5">
                        <Text className="text-slate-500 font-semibold text-xs">Visitation Charges</Text>
                        <Text className="text-slate-700 font-bold text-xs">₹{Number(visitationFeeTotal || 0).toFixed(2)}</Text>
                      </View>
                    )}

                    {discountAmount > 0 && (
                      <View className="flex-row justify-between items-center mb-2.5">
                        <Text className="text-[#2CA01C] font-semibold text-xs">Coupon Discount</Text>
                        <Text className="text-[#2CA01C] font-bold text-xs">-₹{Number(discountAmount || 0).toFixed(2)}</Text>
                      </View>
                    )}

                    {coinsUsed > 0 && (
                      <View className="flex-row justify-between items-center mb-2.5">
                        <Text className="text-amber-600 font-semibold text-xs">Coins Used</Text>
                        <Text className="text-amber-600 font-bold text-xs">-₹{Number(coinsUsed || 0).toFixed(2)}</Text>
                      </View>
                    )}

                    {walletDiscount > 0 && (
                      <View className="flex-row justify-between items-center mb-2.5">
                        <Text className="text-emerald-600 font-semibold text-xs">Wallet Offer</Text>
                        <Text className="text-emerald-600 font-bold text-xs">-₹{walletDiscount.toFixed(2)}</Text>
                      </View>
                    )}

                    {activeMethodCharge > 0 && (
                      <View className="flex-row justify-between items-center mb-2.5">
                        <Text className="text-slate-500 font-semibold text-xs">{paymentChargeLabel(selectedPaymentMethod)}</Text>
                        <Text className="text-amber-600 font-bold text-xs">+₹{Number(activeMethodCharge || 0).toFixed(2)}</Text>
                      </View>
                    )}

                    <View className="h-[1px] bg-slate-200/80 my-3.5" />

                    <View className="flex-row justify-between items-center">
                      <Text className="text-slate-800 font-extrabold text-[15px]">Grand Total</Text>
                      <Text className="text-[#083281] font-bold text-lg">
                        ₹{Number(grandTotal || 0).toFixed(2)}
                      </Text>
                    </View>

                    {showCodAdvance && (
                      <>
                        <View className="flex-row justify-between items-center mt-2.5">
                          <Text className="text-[#083281] font-semibold text-xs">Advance (pay online now)</Text>
                          <Text className="text-[#083281] font-bold text-xs">₹{codAdvanceTotal.toFixed(2)}</Text>
                        </View>
                        <View className="flex-row justify-between items-center mt-1.5">
                          <Text className="text-slate-500 font-semibold text-xs">Pay in cash after the service</Text>
                          <Text className="text-slate-600 font-bold text-xs">₹{codAfterService.toFixed(2)}</Text>
                        </View>
                      </>
                    )}
                    </View>
                    )}
                  </View>
                </View>
              )}
            </KeyboardAwareScrollView>

            {/* Bottom Sheet Action (Sticky at bottom of Modal) */}
            <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-slate-100/80 px-6 pt-4.5 shadow-xl" style={{ paddingBottom: 32 + Math.max(insets.bottom, 20) }}>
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
                  <Text className="text-white font-extrabold text-[16px]">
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
                  <Text className="text-white font-extrabold text-[16px]">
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
                      {!!walletOfferTag && (
                        <View className="bg-emerald-100 px-1.5 py-0.5 rounded ml-2">
                          <Text className="text-emerald-800 font-bold text-[9px]">{walletOfferTag}</Text>
                        </View>
                      )}
                    </View>
                    <Text className="text-slate-400 text-[10px] font-semibold mt-0.5">Available: ₹{Number(walletBalance || 0).toFixed(2)}</Text>
                    {walletOfferSaving > 0 && (
                      <Text className="text-emerald-700 text-[10px] font-bold mt-0.5">Save ₹{walletOfferSaving.toFixed(2)} on this order</Text>
                    )}
                  </View>
                </View>
                <View className={`w-5 h-5 rounded-full border-2 items-center justify-center ${selectedPaymentMethod === 'Wallet' ? 'border-[#083281]' : 'border-slate-350'}`}>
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
                <View className={`w-5 h-5 rounded-full border-2 items-center justify-center ${selectedPaymentMethod === 'UPI' ? 'border-[#083281]' : 'border-slate-350'}`}>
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
                        {codAdvanceTotal > 0
                          ? `Pay ₹${codAdvanceTotal.toFixed(2)} advance online now, the rest in cash after the service`
                          : 'Pay in cash when service is delivered'}
                      </Text>
                    </View>
                  </View>
                  <View className={`w-5 h-5 rounded-full border-2 items-center justify-center ${selectedPaymentMethod === 'COD' ? 'border-[#083281]' : 'border-slate-350'}`}>
                    {selectedPaymentMethod === 'COD' && <View className="w-2.5 h-2.5 rounded-full bg-[#083281]" />}
                  </View>
                </TouchableOpacity>
              )}
            </View>

            {/* Total Pay Info */}
            {showCodAdvance ? (
              <View className="w-full mb-6 bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                <View className="flex-row justify-between items-center">
                  <Text className="text-slate-500 font-bold text-xs">Advance to pay now:</Text>
                  <Text className="text-[#083281] font-extrabold text-lg">₹{codAdvanceTotal.toFixed(2)}</Text>
                </View>
                <View className="flex-row justify-between items-center mt-1">
                  <Text className="text-slate-400 font-semibold text-[11px]">In cash after the service:</Text>
                  <Text className="text-slate-600 font-bold text-xs">₹{codAfterService.toFixed(2)}</Text>
                </View>
              </View>
            ) : (
              <View className="flex-row justify-between items-center w-full mb-6 bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                <Text className="text-slate-500 font-bold text-xs">Total Amount:</Text>
                <Text className="text-[#083281] font-extrabold text-lg">₹{Number(grandTotal || 0).toFixed(2)}</Text>
              </View>
            )}

            {/* Action Buttons */}
            <View className="w-full gap-3">
              <TouchableOpacity
                style={{ backgroundColor: '#083281' }}
                className="py-4 rounded-2xl items-center justify-center"
                onPress={handleProceedPayment}
              >
                <Text className="text-white font-extrabold text-sm">
                  {/* The same label whichever payment method is selected. */}
                  Pay Now
                </Text>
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

// Plain StyleSheet (not NativeWind className) on purpose — the time-slot
// chip shape kept rendering as a stale pill even after the className was
// changed to rounded-2xl and the device/Metro cache was cleared, while the
// disabled/selected color logic in the same className string updated fine.
// Inline styles bypass NativeWind's class-resolution layer entirely, so
// there's no cache for this shape to get stuck on.
const timeSlotStyles = StyleSheet.create({
  chip: {
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  chipDefault: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
  },
  chipSelected: {
    backgroundColor: '#083281',
    borderColor: '#083281',
    shadowColor: '#083281',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  chipDisabled: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
    opacity: 0.4,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  chipTextDefault: {
    color: '#334155',
  },
  chipTextSelected: {
    color: '#FFFFFF',
  },
  chipTextDisabled: {
    color: '#94A3B8',
  },
});

export default CartScreen;
