import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, TextInput, KeyboardAvoidingView, Platform, Linking } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { LucideIcon } from '../components/LucideIcon';
import { BackButton } from '../components/BackButton';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { useTabBarScrollHandler } from '../lib/useTabBarScrollHandler';
import ReanimatedAnimated from 'react-native-reanimated';
import * as Print from 'expo-print';
import { renderPrintDocument, PrintRow } from '../lib/printDocument';
import { bookingAdvance } from '../lib/advancePayment';
import { paymentChargeLabel } from '../lib/paymentCharges';
import * as Sharing from 'expo-sharing';
// SDK 57's main 'expo-file-system' export is the newer File/Directory/Paths
// class API — cacheDirectory/copyAsync only exist on this explicit legacy
// subpath now (the plain names throw at runtime from the main entry point).
import * as FileSystem from 'expo-file-system/legacy';
import CancelBookingModal from '../components/CancelBookingModal';
import { BookingDetailsModal, getBookingServiceImage } from '../components/BookingDetailsModal';
import apiClient from '../api/client';
import { useAllSubServiceRows } from '../lib/subServiceCatalog';
import { getPropertyImage } from './rentals/utils/imageUtils';
import useResponsive from '../lib/useResponsive';
import { track, trackClick } from '../lib/analytics';

export const BookingsScreen: React.FC<RootStackScreenProps<'Bookings'>> = ({ navigation }) => {
  // Had zero tablet handling — the list stretched full-bleed edge to edge
  // on a tablet. Cap and center the main content column on tablets instead.
  const { isTablet, layout } = useResponsive();
  const { bookings, loadBookings, cancelBooking, addBookingTip } = useStore(
    useShallow((state) => ({
      bookings: state.bookings,
      loadBookings: state.loadBookings,
      cancelBooking: state.cancelBooking,
      addBookingTip: state.addBookingTip,
    }))
  );
  // For each booking's photo: a sub-service booking shows its own.
  const { rows: subServices } = useAllSubServiceRows();
  const [activeTab, setActiveTab] = useState<'all' | 'ongoing' | 'completed' | 'cancelled'>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [tippingBookingId, setTippingBookingId] = useState<string | null>(null);
  const [customTip, setCustomTip] = useState<string>('');
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [bookingToCancel, setBookingToCancel] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [chattingBookingId, setChattingBookingId] = useState<string | null>(null);
  const [detailsBooking, setDetailsBooking] = useState<any | null>(null);
  const handleScroll = useTabBarScrollHandler();
  const { t } = useTranslation();

  // Chat unlocks only once this booking's visit is actually paid for (see
  // redactOwnerContact / startPropertyChat on the backend) — a booking
  // still Pending payment gets a clear rejection message instead of a
  // generic error.
  const handleChatWithOwner = async (property: any) => {
    if (chattingBookingId) return;
    setChattingBookingId(property.id || property._id);
    try {
      const { data: chat } = await apiClient.post('/chat/property/start', {
        propertyId: property.id || property._id,
      });
      const chatId = chat?.id || chat?._id;
      if (!chatId) throw new Error('Invalid chat response');
      navigation.navigate('RentalsChatRoom', {
        chatId,
        property,
        otherUser: { id: property.ownerId, name: property.ownerName, phone: property.ownerPhone },
      });
    } catch (error: any) {
      Alert.alert('Error', error?.response?.data?.message || 'Could not open chat. Please try again later.');
    } finally {
      setChattingBookingId(null);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadBookings();
    setRefreshing(false);
  };

  React.useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const openCancelModal = (bookingId: string) => {
    setBookingToCancel(bookingId);
    setCancelModalVisible(true);
  };

  const handleCancelConfirm = async (reason: string) => {
    if (!bookingToCancel) return;
    setIsCancelling(true);
    try {
      await cancelBooking(bookingToCancel, reason);
      track('booking_cancelled', 'booking_cancelled', { reason: String(reason || '').slice(0, 60) });
      setCancelModalVisible(false);
      setBookingToCancel(null);
      Alert.alert('Success', 'Booking cancelled successfully.');
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || 'Failed to cancel booking.');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleAddTip = async (bookingId: string, amount: number) => {
    try {
      await addBookingTip(bookingId, amount);
      Alert.alert('Success', `Added ₹${amount.toFixed(2)} tip to the booking!`);
      setTippingBookingId(null);
      setCustomTip('');
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || 'Failed to add tip.');
    }
  };

  const handleDownloadInvoice = async (booking: any) => {
    try {
      const customerAddress = typeof booking.address === 'object' ? `${booking.address.street || ''}, ${booking.address.city || ''}` : booking.address;
      const hasTracking = booking.workerStartLat && booking.lat;
      const tracking = hasTracking
        ? {
            mapUrl: `https://staticmap.openstreetmap.de/staticmap.php?center=${(booking.workerStartLat + booking.lat)/2},${(booking.workerStartLng + booking.lng)/2}&zoom=12&size=600x200&markers=${booking.workerStartLat},${booking.workerStartLng},lightblue-pushpin|${booking.lat},${booking.lng},red-pushpin`,
            start: {
              label: 'Partner Start Location',
              address: booking.workerStartAddress || 'Unknown Location',
              time: booking.startedAt ? new Date(booking.startedAt).toLocaleString() : 'Time N/A',
            },
            end: {
              label: 'Customer Location',
              address: customerAddress,
              time: booking.completedAt ? new Date(booking.completedAt).toLocaleString() : 'Time N/A',
            },
          }
        : null;

      // Every charge that makes up the total is listed, so the rows add up to
      // it. This used to show the whole total as "Service Cost (Includes
      // Taxes & Fees)" for Inclusive services and then list taxes again, and
      // its "Taxes and Fees" left out the platform fee.
      const rows: PrintRow[] = [
        {
          label: 'Service Cost (Base Price)',
          amount: `₹${Number(booking.baseAmount || booking.amount || 0).toFixed(2)}`,
        },
      ];
      ([
        ['GST (Govt tax)', booking.gstAmount, ''],
        ['Convenience Fee', booking.convenienceFee, ''],
        ['Platform Fee', booking.platformFee, ''],
        ['Insurance Fee', booking.insuranceFee, ''],
        ['Visitation Charges', booking.visitationFee, ''],
        ['Priority Tip', booking.priorityFee, ''],
        ['Cash on Delivery Fee', booking.codFee, ''],
        [paymentChargeLabel(booking.paymentMethod), booking.paymentFee, ''],
        ['Coupon Discount', booking.discountAmount, '-'],
        ['Reward Coins Discount', booking.coinsUsed, '-'],
        ['Wallet Offer', booking.walletDiscount, '-'],
      ] as [string, number, string][]).forEach(([label, value, sign]) => {
        // The platform fee is listed even at ₹0, like on the in-app bill,
        // so the customer can see none was charged.
        if (booking.baseAmount && (Number(value) > 0 || label === 'Platform Fee')) {
          rows.push({ label, amount: `${sign}₹${(Number(value) || 0).toFixed(2)}`, kind: 'minor' });
        }
      });
      // Cash on Delivery with an advance: how the total was paid.
      const { advance, afterService } = bookingAdvance(booking);
      if (advance > 0) {
        rows.push({ label: 'Advance paid online', amount: `₹${advance.toFixed(2)}`, kind: 'minor' });
        rows.push({ label: 'Paid in cash after the service', amount: `₹${afterService.toFixed(2)}`, kind: 'minor' });
      }

      const bookingRef = String(booking.id).slice(-6).toUpperCase();
      const htmlContent = renderPrintDocument({
        tone: 'invoice',
        pageTitle: `Needs2U Invoice #${bookingRef}`,
        heading: 'Service Invoice',
        reference: `Receipt #${bookingRef}`,
        meta: [
          ['Booking ID', `#${bookingRef}`],
          ['Date', `${booking.date} at ${booking.time}`],
          ['Service', booking.subcategoryId?.name || booking.serviceName || 'Service'],
          ['Service partner', booking.workerId?.name || 'Assigned Helper'],
          ['Payment method', booking.paymentMethod],
          ['Status', booking.status],
          ['Service address', customerAddress],
        ],
        tracking,
        rowsTitle: 'Payment Summary',
        rows,
        total: { label: 'Total Amount Paid', amount: `₹${Number(booking.amount || 0).toFixed(2)}` },
        closingLine: 'Thank you for choosing Needs2U!',
      });

      const { uri } = await Print.printToFileAsync({ html: htmlContent });

      // expo-print writes the PDF directly via native Android APIs, bypassing
      // expo-file-system's own write path — expo-sharing's shareAsync then
      // runs its own internal read-permission check (expo-modules-core's
      // FilePermissionService) against that file, which is known to
      // intermittently reject a perfectly valid file with "Not allowed to
      // read file under given URL" on some devices (unresolved upstream:
      // github.com/expo/expo/issues/18887). Re-saving the file through
      // FileSystem's own copyAsync first — a plain JS-level file operation —
      // works around it in practice, so share the copy instead of the raw
      // print output.
      const shareableUri = `${FileSystem.cacheDirectory}invoice-${Date.now()}.pdf`;
      await FileSystem.copyAsync({ from: uri, to: shareableUri });

      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(shareableUri, {
          UTI: '.pdf',
          mimeType: 'application/pdf',
          dialogTitle: 'Download Invoice',
        });
      } else {
        Alert.alert('Success', `Invoice generated at: ${shareableUri}`);
      }
    } catch (error) {
      console.error('PDF Error:', error);
      Alert.alert('Error', 'Failed to generate invoice.');
    }
  };

  const filteredBookings = bookings.filter((b) => {
    if (!b || !b.status) return false;
    const s = String(b.status).toLowerCase().replace(/_/g, ' ').replace(/-/g, ' ').trim();
    if (activeTab === 'ongoing') {
      return ['pending', 'accepted', 'assigned', 'en route', 'enroute', 'arrived', 'in progress', 'inprogress', 'payment pending', 'paymentpending', 'ongoing', 'started'].includes(s);
    }
    if (activeTab === 'completed') return s === 'completed';
    // Expired requests (nobody accepted in time) sit with the cancelled ones:
    // both ended without the service happening.
    if (activeTab === 'cancelled') return s === 'cancelled' || s === 'expired';
    return true; // 'all'
  });

  const renderStatusBadge = (status: string) => {
    let bg = 'bg-primary-50 border-[#083281]/80';
    let text = 'text-[#083281]';
    if (status === 'Completed') {
      bg = '';
      text = 'text-[#2CA01C]';
    } else if (['Accepted', 'Enroute', 'Arrived', 'InProgress'].includes(status)) {
      bg = 'bg-amber-50 border-amber-100';
      text = 'text-amber-700';
    } else if (status === 'Cancelled' || status === 'Expired') {
      bg = '';
      text = 'text-red-600';
    }
    return (
      <View className={bg ? `${bg} px-2.5 py-1 rounded-full border` : 'py-1'}>
        <Text className={`${text} text-xxs font-extrabold`}>
          {t(status) || status}
        </Text>
      </View>
    );
  };

  // Help for one booking: raise a ticket already linked to it (category and
  // service filled in), chat with support, or call support. `before` closes
  // the details page first, like the other actions.
  const openBookingHelp = (item: any, before?: () => void) => {
    trackClick('booking_help', { status: item.status });
    const go = (fn: () => void) => () => { before?.(); fn(); };
    const sub = item.subcategoryId || {};
    const options: { text: string; style?: 'cancel'; onPress?: () => void }[] = [
      {
        text: 'Raise a Ticket',
        onPress: go(() => navigation.navigate('Tickets', {
          initialView: 'form',
          bookingId: item.id,
          categoryId: sub.categoryId || undefined,
          subcategoryId: sub.id || sub._id || undefined,
        })),
      },
      { text: 'Chat with Us', onPress: go(() => navigation.navigate('LiveChat')) },
      { text: 'Call Support', onPress: go(() => navigation.navigate('CallSupport')) },
    ];
    // Android shows at most three buttons and closes on an outside tap;
    // iOS needs its own Cancel.
    if (Platform.OS === 'ios') options.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert(
      'Need help with this booking?',
      `Booking #${String(item.id).slice(-6).toUpperCase()}`,
      options,
      { cancelable: true },
    );
  };

  // A full-width "Help" button for one booking.
  const renderHelpButton = (item: any, before?: () => void, extraClass = '') => (
    <TouchableOpacity
      className={`bg-white border border-[#083281]/30 py-3 rounded-2xl flex-row items-center justify-center active:bg-blue-50 active:scale-95 ${extraClass}`}
      onPress={() => openBookingHelp(item, before)}
      accessibilityRole="button"
      accessibilityLabel="Get help with this booking"
    >
      <LucideIcon name="HelpCircle" size={14} color="#083281" />
      <Text className="text-[#083281] font-bold text-[11px] ml-1.5">Help</Text>
    </TouchableOpacity>
  );

  // The status-dependent buttons of a service booking. Shown on the card and
  // again on its details page; `before` lets the details page close itself
  // first, since it would otherwise stay on top of the screen being opened.
  const renderServiceActions = (item: any, before?: () => void) => (
    <View>
    <View className="flex-row space-x-2">
      {/* 'Ongoing' is never actually a real booking status — the backend
          only ever sets Accepted/Enroute/Arrived/InProgress once a worker
          is assigned and the job is underway, so this button was never
          showing for any real active job. */}
      {['Accepted', 'Enroute', 'Arrived', 'InProgress'].includes(item.status) && (
        <TouchableOpacity
          className="bg-[#083281] py-3 rounded-2xl items-center flex-1 shadow-sm active:bg-[#083281] active:scale-95"
          style={styles.actionBtn}
          onPress={() => { before?.(); navigation.navigate('LiveTracking', { bookingId: item.id }); }}
        >
          <Text className="text-white font-extrabold text-[11px]">{t('track_location')}</Text>
        </TouchableOpacity>
      )}
      {item.status === 'Completed' && (
        <View className="flex-1 flex-row">
          {!item.rating && (
            <TouchableOpacity
              className="bg-amber-550 py-3 rounded-2xl items-center flex-1 shadow-sm active:bg-amber-600 active:scale-95 mr-2"
              style={styles.rateBtn}
              onPress={() => { before?.(); navigation.navigate('BookingCompleted', { bookingId: item.id }); }}
            >
              <Text className="text-white font-extrabold text-[11px]">{t('rate_service')}</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            className="bg-slate-800 py-3 rounded-2xl items-center flex-1 shadow-sm active:bg-slate-700 active:scale-95"
            onPress={() => { before?.(); handleDownloadInvoice(item); }}
          >
            <Text className="text-white font-extrabold text-[11px]">Invoice (PDF)</Text>
          </TouchableOpacity>
        </View>
      )}
      {item.status === 'Pending' && (
        <View className="flex-1 flex-row">
          <TouchableOpacity
            className="bg-[#083281] py-3 rounded-2xl items-center flex-1 shadow-sm active:bg-[#083281] active:scale-95 mr-2"
            style={styles.actionBtn}
            onPress={() => { before?.(); navigation.navigate('LiveTracking', { bookingId: item.id }); }}
          >
            <Text className="text-white font-extrabold text-[11px]">View Search</Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="bg-red-50 border border-red-200/80 py-3 rounded-2xl items-center flex-1 active:bg-red-100 active:scale-95"
            onPress={() => { before?.(); openCancelModal(item.id); }}
          >
            <Text className="text-red-600 font-bold text-[11px]">{t('cancel') || 'Cancel'}</Text>
          </TouchableOpacity>
        </View>
      )}
      {item.workerId ? (
        <TouchableOpacity
          className="bg-slate-50 border border-slate-200/80 py-3 rounded-2xl items-center flex-1 active:bg-slate-100 active:scale-95"
          onPress={() => { before?.(); navigation.navigate('WorkerDetails', { workerId: item.workerId._id || item.workerId }); }}
        >
          <Text className="text-slate-700 font-bold text-[11px]">{t('view_partner_profile')}</Text>
        </TouchableOpacity>
      ) : (
        <View className="bg-slate-100 border border-slate-200/80 py-3 rounded-2xl items-center flex-1 opacity-50">
          <Text className="text-slate-500 font-bold text-[11px]">Waiting for Partner...</Text>
        </View>
      )}
    </View>
    {renderHelpButton(item, before, 'mt-2')}
    </View>
  );

  const renderServiceBookingCard = (item: any) => (
    <View
      className="bg-white rounded-[28px] p-5 border border-slate-100 shadow-sm mb-4"
      style={styles.bookingCard}
    >
      {/* Header info */}
      <View className="flex-row justify-between items-start border-b border-slate-100/60 pb-3 mb-3.5">
        <Image
          source={getBookingServiceImage(item, 160, subServices)}
          style={{ width: 52, height: 52, borderRadius: 14, marginRight: 12, backgroundColor: '#F1F5F9' }}
          contentFit="cover"
        />
        <View className="flex-1 pr-4" style={{ flexShrink: 1, overflow: 'hidden' }}>
          <Text className="text-slate-800 font-extrabold text-sm" numberOfLines={1}>
            {t(item.subcategoryId?.name || item.serviceName) || item.subcategoryId?.name || 'Service'}
          </Text>
          <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mt-0.5" numberOfLines={1} ellipsizeMode="tail">ID: #{String(item.id).slice(-6).toUpperCase()}</Text>
        </View>
        {renderStatusBadge(item.status)}
      </View>

      {/* Amount and payment method. The partner's details and the action
          buttons are on the details page (View Details below). */}
      <View className="flex-row items-center justify-between mb-4">
        <Text className="text-[#083281] font-extrabold text-[13px]">₹{Number(item.amount || 0).toFixed(2)}</Text>
        <Text className="text-slate-400 text-[10px] font-bold">{item.paymentMethod === 'COD' ? 'Cash on Delivery' : (t(item.paymentMethod) || item.paymentMethod)}</Text>
      </View>

      {/* Date Time info */}
      <View className="bg-slate-50 rounded-2xl p-3 flex-row items-center justify-between mb-4">
        <View className="flex-row items-center flex-1 mr-2">
          <LucideIcon name="Calendar" size={12} color="#083281" className="mr-2" />
          <Text className="text-slate-600 text-xxs font-semibold" numberOfLines={1}>
            {item.date}
          </Text>
        </View>
        <View className="flex-row items-center">
          <LucideIcon name="Clock" size={12} color="#083281" className="mr-2" />
          <Text className="text-slate-600 text-xxs font-semibold">
            {item.time}
          </Text>
        </View>
      </View>

      {/* Start OTP — same unlock condition as LiveTrackingScreen.tsx, shown
          here too so the customer doesn't have to open tracking just to
          find the code to hand the worker. */}
      {['Accepted', 'Enroute', 'Arrived'].includes(item.status) && item.startOtp && (
        <View className="bg-primary-50 rounded-2xl p-3 mb-4 items-center">
          <Text className="text-slate-600 font-bold text-[10px]">Share OTP to start service</Text>
          <Text className="text-[#083281] font-black text-lg mt-0.5" style={{ letterSpacing: 4 }}>{item.startOtp}</Text>
        </View>
      )}

      {/* Cancellation / expiry reason */}
      {(item.status === 'Cancelled' || item.status === 'Expired') && item.cancelReason && (
        <View className="mb-4 flex-row items-start">
          <LucideIcon name="XCircle" size={14} color="#dc2626" className="mr-2 mt-0.5" />
          <View className="flex-1">
            <Text className="text-red-700 text-xxs font-extrabold mb-0.5">
              {item.status === 'Expired' ? 'No helper found' : 'Cancellation reason'}
            </Text>
            <Text className="text-red-600 text-[11px] font-semibold" numberOfLines={3}>
              {item.cancelReason}
            </Text>
          </View>
        </View>
      )}

      <View className="flex-row items-center">
        <TouchableOpacity
          className="flex-1 py-3 mr-2 rounded-2xl bg-slate-50 border border-slate-200/80 flex-row items-center justify-center active:opacity-60"
          onPress={() => setDetailsBooking(item)}
        >
          <Text className="text-[#083281] font-extrabold text-[11px] mr-1">View Details</Text>
          <LucideIcon name="ChevronRight" size={13} color="#083281" />
        </TouchableOpacity>
        {renderHelpButton(item, undefined, 'flex-1')}
      </View>

      {/* Tip Boost Section for Pending Jobs */}
      {item.status === 'Pending' && (
        <View className="mt-4 pt-4 border-t border-slate-100">
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-slate-700 font-bold text-[11px]">Boost Priority Tip</Text>
            <Text className="text-amber-600 text-[10px] font-bold">100% goes to the helper</Text>
          </View>

          {tippingBookingId === item.id ? (
            <View className="flex-row items-center gap-2">
              <TouchableOpacity
                onPress={() => handleAddTip(item.id, 20)}
                className="bg-amber-500/10 border border-amber-500/25 px-3 py-2 rounded-xl flex-1 items-center"
              >
                <Text className="text-amber-800 font-bold text-[11px]">+₹20</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleAddTip(item.id, 50)}
                className="bg-amber-500/10 border border-amber-500/25 px-3 py-2 rounded-xl flex-1 items-center"
              >
                <Text className="text-amber-800 font-bold text-[11px]">+₹50</Text>
              </TouchableOpacity>
              <View className="flex-row items-center border border-slate-200 rounded-xl px-2 h-9 flex-1">
                <Text className="text-slate-500 text-[11px] font-bold mr-1">₹</Text>
                <TextInput
                  placeholder="Custom"
                  keyboardType="number-pad"
                  value={customTip}
                  onChangeText={setCustomTip}
                  className="flex-1 p-0 text-[11px] font-bold text-slate-700 h-full"
                />
              </View>
              <TouchableOpacity
                onPress={() => {
                  const amt = parseInt(customTip, 10);
                  if (!isNaN(amt) && amt > 0) handleAddTip(item.id, amt);
                }}
                className="bg-amber-500 px-3 h-9 rounded-xl items-center justify-center"
              >
                <LucideIcon name="Check" size={16} color="white" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setTippingBookingId(null)}
                className="p-2"
              >
                <LucideIcon name="X" size={16} color="#94a3b8" />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              onPress={() => setTippingBookingId(item.id)}
              className="bg-amber-50 border border-amber-200 py-2.5 rounded-xl items-center flex-row justify-center active:scale-95"
            >
              <LucideIcon name="Zap" size={14} color="#d97706" className="mr-1.5 fill-amber-500" />
              <Text className="text-amber-700 font-bold text-[11px]">Add Tip for faster response</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );

  // A property-visit booking has no worker to search for, track, or tip —
  // it's a scheduled visit with a property owner. Distinct card: property
  // thumbnail/address instead of a worker row, visit status instead of
  // LiveTracking, and Chat with Owner instead of a partner profile link.
  const renderPropertyVisitCard = (item: any) => {
    const property = item.propertyId;
    const isChatting = chattingBookingId === (property.id || property._id);
    return (
      <View
        className="bg-white rounded-[28px] p-5 border border-slate-100 shadow-sm mb-4"
        style={styles.bookingCard}
      >
        {/* Header info */}
        <View className="flex-row justify-between items-start border-b border-slate-100/60 pb-3 mb-3.5">
          <View className="flex-1 pr-4" style={{ flexShrink: 1, overflow: 'hidden' }}>
            <Text className="text-slate-800 font-extrabold text-sm" numberOfLines={1}>
              Property Visit
            </Text>
            <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mt-0.5" numberOfLines={1} ellipsizeMode="tail">ID: #{String(item.id).slice(-6).toUpperCase()}</Text>
          </View>
          {renderStatusBadge(item.status)}
        </View>

        {/* Property card */}
        <TouchableOpacity
          activeOpacity={0.8}
          className="flex-row items-center mb-4"
          onPress={() => navigation.navigate('RentalsPropertyDetail', { id: property.id || property._id })}
        >
          <Image
            source={{ uri: getPropertyImage(property) }}
            className="w-14 h-14 rounded-2xl bg-slate-100 border border-slate-100 mr-3"
          />
          <View className="flex-1">
            <Text className="text-slate-800 font-extrabold text-[13px]" numberOfLines={1}>{property.title || 'Property'}</Text>
            <Text className="text-slate-400 text-xxs font-semibold mt-0.5" numberOfLines={1}>
              {property.location || item.address}
            </Text>
          </View>
          <View className="items-end">
            <Text className="text-[#083281] font-extrabold text-[13px]">₹{Number(item.amount || 0).toFixed(2)}</Text>
            <Text className="text-slate-400 text-[10px] font-bold mt-0.5">{item.paymentMethod === 'COD' ? 'Cash on Delivery' : (t(item.paymentMethod) || item.paymentMethod)}</Text>
          </View>
        </TouchableOpacity>

        {/* This property's own details — type/bedrooms/bathrooms/area/
            furnishing — previously the card only showed title, location,
            and price, with no way to tell which specific property this
            visit actually was without tapping through to the detail page. */}
        {(property.type || property.bedrooms || property.bathrooms || property.area || property.furnishing) && (
          <View className="flex-row flex-wrap items-center mb-4" style={{ gap: 6 }}>
            {property.type && (
              <View className="flex-row items-center bg-slate-50 rounded-full px-2.5 py-1">
                <LucideIcon name="Home" size={11} color="#083281" className="mr-1" />
                <Text className="text-slate-600 text-[10px] font-bold">{property.type}</Text>
              </View>
            )}
            {!!property.bedrooms && (
              <View className="flex-row items-center bg-slate-50 rounded-full px-2.5 py-1">
                <LucideIcon name="Bed" size={11} color="#083281" className="mr-1" />
                <Text className="text-slate-600 text-[10px] font-bold">{property.bedrooms} Bed</Text>
              </View>
            )}
            {!!property.bathrooms && (
              <View className="flex-row items-center bg-slate-50 rounded-full px-2.5 py-1">
                <LucideIcon name="Bath" size={11} color="#083281" className="mr-1" />
                <Text className="text-slate-600 text-[10px] font-bold">{property.bathrooms} Bath</Text>
              </View>
            )}
            {property.area && (
              <View className="flex-row items-center bg-slate-50 rounded-full px-2.5 py-1">
                <LucideIcon name="Maximize" size={11} color="#083281" className="mr-1" />
                <Text className="text-slate-600 text-[10px] font-bold">{property.area}</Text>
              </View>
            )}
            {property.furnishing && (
              <View className="flex-row items-center bg-slate-50 rounded-full px-2.5 py-1">
                <LucideIcon name="Sofa" size={11} color="#083281" className="mr-1" />
                <Text className="text-slate-600 text-[10px] font-bold">{property.furnishing}</Text>
              </View>
            )}
          </View>
        )}

        {/* Date Time info */}
        <View className="bg-slate-50 rounded-2xl p-3 flex-row items-center justify-between mb-4">
          <View className="flex-row items-center flex-1 mr-2">
            <LucideIcon name="Calendar" size={12} color="#083281" className="mr-2" />
            <Text className="text-slate-600 text-xxs font-semibold" numberOfLines={1}>
              {item.date}
            </Text>
          </View>
          <View className="flex-row items-center">
            <LucideIcon name="Clock" size={12} color="#083281" className="mr-2" />
            <Text className="text-slate-600 text-xxs font-semibold">
              {item.time}
            </Text>
          </View>
        </View>

        {/* Cancellation reason */}
        {item.status === 'Cancelled' && item.cancelReason && (
          <View className="mb-4 flex-row items-start">
            <LucideIcon name="XCircle" size={14} color="#dc2626" className="mr-2 mt-0.5" />
            <View className="flex-1">
              <Text className="text-red-700 text-xxs font-extrabold mb-0.5">
                Cancellation reason
              </Text>
              <Text className="text-red-600 text-[11px] font-semibold" numberOfLines={3}>
                {item.cancelReason}
              </Text>
            </View>
          </View>
        )}

        {/* Visit status */}
        {item.status === 'Pending' && (
          <View className="bg-slate-50 rounded-2xl p-3 mb-4 flex-row items-center">
            <LucideIcon name="Clock" size={14} color="#64748b" className="mr-2" />
            <Text className="text-slate-500 font-bold text-[11px]">Awaiting Owner Response</Text>
          </View>
        )}

        {/* This had no branch at all — a property visit that expired fell
            through to the same shared red badge a Cancelled booking gets,
            with no explanation of what "Expired" even means here (there's
            no worker involved in a visit request, so the service-booking
            "no worker accepted" wording doesn't apply). */}
        {item.status === 'Expired' && (
          <View className="mb-4 flex-row items-center">
            <LucideIcon name="Clock" size={14} color="#dc2626" className="mr-2" />
            <Text className="text-red-600 font-bold text-[11px]">The owner didn't respond to this visit request in time.</Text>
          </View>
        )}

        {/* Bottom Actions */}
        <View className="flex-row space-x-2">
          <TouchableOpacity
            className="bg-slate-50 border border-slate-200/80 py-3 rounded-2xl items-center flex-1 active:bg-slate-100 active:scale-95"
            onPress={() => navigation.navigate('RentalsPropertyDetail', { id: property.id || property._id })}
          >
            <Text className="text-slate-700 font-bold text-[11px]">View Property</Text>
          </TouchableOpacity>
          {property.postedByAgent ? (
            // Agent-posted listings have no real point of contact behind
            // chat — ownerId is the agent's own account. After payment,
            // the only way to reach the actual owner is the phone number
            // the agent submitted when posting (already unredacted here,
            // since this booking row IS the proof of payment).
            <TouchableOpacity
              className="bg-[#083281] py-3 rounded-2xl items-center flex-1 shadow-sm active:scale-95"
              style={styles.actionBtn}
              onPress={() => {
                if (property.ownerPhone) {
                  Linking.openURL(`tel:${property.ownerPhone}`);
                } else {
                  Alert.alert('Unavailable', 'Owner contact number is not available for this listing.');
                }
              }}
            >
              <Text className="text-white font-extrabold text-[11px]">Call Owner</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              className="bg-[#083281] py-3 rounded-2xl items-center flex-1 shadow-sm active:scale-95"
              style={styles.actionBtn}
              disabled={isChatting}
              onPress={() => handleChatWithOwner(property)}
            >
              <Text className="text-white font-extrabold text-[11px]">{isChatting ? 'Opening…' : 'Chat with Owner'}</Text>
            </TouchableOpacity>
          )}
        </View>

        {item.status === 'Pending' && (
          <TouchableOpacity
            className="bg-red-50 border border-red-200/80 py-3 rounded-2xl items-center mt-2 active:bg-red-100 active:scale-95"
            onPress={() => openCancelModal(item.id)}
          >
            <Text className="text-red-600 font-bold text-[11px]">{t('cancel') || 'Cancel Visit'}</Text>
          </TouchableOpacity>
        )}

        {item.status === 'Completed' && (
          <TouchableOpacity
            className="bg-slate-800 py-3 rounded-2xl items-center mt-2 shadow-sm active:bg-slate-700 active:scale-95"
            onPress={() => handleDownloadInvoice(item)}
          >
            <Text className="text-white font-extrabold text-[11px]">Invoice (PDF)</Text>
          </TouchableOpacity>
        )}

        {renderHelpButton(item, undefined, 'mt-2')}
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="bg-white px-5 py-4 border-b border-slate-100/80 flex-row items-center" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <BackButton
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main', { screen: 'HomeTab' }))}
          style={{ marginRight: 12 }}
        />
        <Text className="text-slate-800 font-extrabold text-lg">{t('my_bookings')}</Text>
      </View>

      {/* Tabs */}
      <View className="bg-white py-3.5 px-5 border-b border-slate-100 flex-row" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <TouchableOpacity
          className={`px-4 py-2 rounded-full mr-2 transition-all active:scale-95 ${activeTab === 'all' ? 'bg-[#083281]' : 'bg-slate-100/80'}`}
          style={activeTab === 'all' ? styles.activeTab : {}}
          onPress={() => setActiveTab('all')}
        >
          <Text className={`text-xs font-bold ${activeTab === 'all' ? 'text-white' : 'text-slate-600'}`}>
            {t('all_tab')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          className={`px-4 py-2 rounded-full mr-2 transition-all active:scale-95 ${activeTab === 'ongoing' ? 'bg-[#083281]' : 'bg-slate-100/80'}`}
          style={activeTab === 'ongoing' ? styles.activeTab : {}}
          onPress={() => setActiveTab('ongoing')}
        >
          <Text className={`text-xs font-bold ${activeTab === 'ongoing' ? 'text-white' : 'text-slate-600'}`}>
            {t('ongoing_tab')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          className={`px-4 py-2 rounded-full mr-2 transition-all active:scale-95 ${activeTab === 'completed' ? 'bg-[#083281]' : 'bg-slate-100/80'}`}
          style={activeTab === 'completed' ? styles.activeTab : {}}
          onPress={() => setActiveTab('completed')}
        >
          <Text className={`text-xs font-bold ${activeTab === 'completed' ? 'text-white' : 'text-slate-600'}`}>
            {t('completed_tab')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          className={`px-4 py-2 rounded-full transition-all active:scale-95 ${activeTab === 'cancelled' ? 'bg-[#083281]' : 'bg-slate-100/80'}`}
          style={activeTab === 'cancelled' ? styles.activeTab : {}}
          onPress={() => setActiveTab('cancelled')}
        >
          <Text className={`text-xs font-bold ${activeTab === 'cancelled' ? 'text-white' : 'text-slate-600'}`}>
            {t('Cancelled') || 'Cancelled'}
          </Text>
        </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Bookings List */}
      {/* Wrapped (rather than skipped) even though the tip TextInput lives inside a
          FlatList row rather than a plain ScrollView: KeyboardAvoidingView with
          style={{ flex: 1 }} around the whole list lets the list's own scrolling
          bring a focused row's tip input into view above the keyboard, without
          altering the FlatList's internal flex/layout props. */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
      <ReanimatedAnimated.FlatList
        data={filteredBookings}
        keyExtractor={(item) => item.id}
        style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        refreshing={refreshing}
        onRefresh={onRefresh}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        ListEmptyComponent={
          <View className="items-center justify-center py-24">
            <LucideIcon name="CalendarDays" size={48} color="#cbd5e1" className="mb-4" />
            <Text className="text-slate-400 font-bold text-base">{t('no_bookings_found')}</Text>
          </View>
        }
        renderItem={({ item }) => (
          item.propertyId ? renderPropertyVisitCard(item) : renderServiceBookingCard(item)
        )}
      />
      </KeyboardAvoidingView>

      <BookingDetailsModal
        booking={detailsBooking}
        onClose={() => setDetailsBooking(null)}
        actions={detailsBooking ? renderServiceActions(detailsBooking, () => setDetailsBooking(null)) : null}
      />

      <CancelBookingModal
        visible={cancelModalVisible}
        onClose={() => {
          setCancelModalVisible(false);
          setBookingToCancel(null);
        }}
        onConfirm={handleCancelConfirm}
        isLoading={isCancelling}
      />

    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  activeTab: {
    backgroundColor: '#083281',
  },
  actionBtn: {
    backgroundColor: '#083281',
  },
  rateBtn: {
    backgroundColor: '#d97706',
  },
  bookingCard: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
});

export default BookingsScreen;
