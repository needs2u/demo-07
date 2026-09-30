import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, TextInput, KeyboardAvoidingView, Platform, Linking } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { useTabBarScrollHandler } from '../lib/useTabBarScrollHandler';
import ReanimatedAnimated from 'react-native-reanimated';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
// SDK 57's main 'expo-file-system' export is the newer File/Directory/Paths
// class API — cacheDirectory/copyAsync only exist on this explicit legacy
// subpath now (the plain names throw at runtime from the main entry point).
import * as FileSystem from 'expo-file-system/legacy';
import CancelBookingModal from '../components/CancelBookingModal';
import apiClient from '../api/client';
import { getPropertyImage } from './rentals/utils/imageUtils';
import useResponsive from '../lib/useResponsive';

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
  const [activeTab, setActiveTab] = useState<'all' | 'ongoing' | 'completed'>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [tippingBookingId, setTippingBookingId] = useState<string | null>(null);
  const [customTip, setCustomTip] = useState<string>('');
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [bookingToCancel, setBookingToCancel] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [chattingBookingId, setChattingBookingId] = useState<string | null>(null);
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
      Alert.alert('Success', `Added ₹${amount.toFixed(0)} tip to the booking!`);
      setTippingBookingId(null);
      setCustomTip('');
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || 'Failed to add tip.');
    }
  };

  const handleDownloadInvoice = async (booking: any) => {
    try {
      const hasTracking = booking.workerStartLat && booking.lat;
      const mapUrl = hasTracking 
        ? `https://staticmap.openstreetmap.de/staticmap.php?center=${(booking.workerStartLat + booking.lat)/2},${(booking.workerStartLng + booking.lng)/2}&zoom=12&size=600x200&markers=${booking.workerStartLat},${booking.workerStartLng},lightblue-pushpin|${booking.lat},${booking.lng},red-pushpin`
        : '';
      
      const trackingHtml = hasTracking ? `
        <div style="margin-top: 20px; margin-bottom: 20px;">
          <img src="${mapUrl}" style="width: 100%; height: 150px; object-fit: cover; border-radius: 8px; border: 1px solid #ddd;" />
        </div>
        <div style="margin-bottom: 20px; font-size: 13px; display: flex; justify-content: space-between; background: #f8fafc; padding: 15px; border-radius: 8px;">
          <div style="width: 48%;">
            <span style="color: #666; font-size: 11px;">Partner Start Location</span><br/>
            <strong>${booking.workerStartAddress || 'Unknown Location'}</strong><br/>
            <span style="color: #666; font-size: 11px;">${booking.startedAt ? new Date(booking.startedAt).toLocaleString() : 'Time N/A'}</span>
          </div>
          <div style="width: 48%; text-align: right;">
            <span style="color: #666; font-size: 11px;">Customer Location</span><br/>
            <strong>${typeof booking.address === 'object' ? `${booking.address.street || ''}, ${booking.address.city || ''}` : booking.address}</strong><br/>
            <span style="color: #666; font-size: 11px;">${booking.completedAt ? new Date(booking.completedAt).toLocaleString() : 'Time N/A'}</span>
          </div>
        </div>
      ` : '';

      const htmlContent = `
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
            <style>
              body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 20px; color: #333; }
              .header { text-align: center; border-bottom: 2px solid #083281; padding-bottom: 20px; margin-bottom: 20px; }
              .logo { font-size: 24px; font-weight: bold; color: #083281; }
              .title { font-size: 18px; color: #666; margin-top: 5px; }
              .details-container { margin-bottom: 30px; }
              .detail-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #eee; }
              .detail-label { font-weight: bold; color: #555; }
              .detail-value { color: #222; }
              .total-row { display: flex; justify-content: space-between; padding: 15px 0; border-top: 2px solid #333; margin-top: 20px; font-size: 18px; font-weight: bold; }
              .footer { text-align: center; margin-top: 50px; color: #888; font-size: 12px; }
            </style>
          </head>
          <body>
            <div class="header">
              <div class="logo">Needs2U Services</div>
              <div class="title">Service Invoice / Receipt</div>
            </div>
            
            <div class="details-container">
              <div class="detail-row">
                <span class="detail-label">Booking ID:</span>
                <span class="detail-value">#${String(booking.id).slice(-6).toUpperCase()}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Date:</span>
                <span class="detail-value">${booking.date} at ${booking.time}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Service:</span>
                <span class="detail-value">${booking.subcategoryId?.name || booking.serviceName || 'Service'}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Helper:</span>
                <span class="detail-value">${booking.workerId?.name || 'Assigned Helper'}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Payment Method:</span>
                <span class="detail-value">${booking.paymentMethod}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Status:</span>
                <span class="detail-value">${booking.status}</span>
              </div>
            </div>

            ${trackingHtml}

            <div class="details-container" style="margin-top: 20px; margin-bottom: 0px;">
              <div class="detail-row">
                <span class="detail-label">Service Cost (${booking.chargesType === 'Exclusive' ? 'Base Price' : 'Includes Taxes & Fees'}):</span>
                <span class="detail-value">₹${Number((booking.chargesType === 'Exclusive' ? (booking.baseAmount || booking.amount) : booking.amount) || 0).toFixed(0)}</span>
              </div>
              ${(booking.insuranceFee || 0) > 0 ? `
              <div class="detail-row" style="font-size: 14px; color: #666; border: none; padding: 4px 0;">
                <span class="detail-label">Insurance Fee:</span>
                <span class="detail-value">₹${Number(booking.insuranceFee || 0).toFixed(0)}</span>
              </div>
              ` : ''}
              ${((booking.gstAmount || 0) + (booking.convenienceFee || 0)) > 0 ? `
              <div class="detail-row" style="font-size: 14px; color: #666; border: none; padding: 4px 0;">
                <span class="detail-label">Taxes and Fees:</span>
                <span class="detail-value">₹${Number((booking.gstAmount || 0) + (booking.convenienceFee || 0)).toFixed(0)}</span>
              </div>
              ` : ''}
            </div>

            <div class="total-row">
              <span>Total Amount Paid:</span>
              <span>₹${Number(booking.amount || 0).toFixed(0)}</span>
            </div>

            <div class="footer">
              <p>Thank you for choosing Needs2U Services!</p>
              <p>If you have any questions, please contact our support.</p>
            </div>
          </body>
        </html>
      `;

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
    return true; // 'all'
  });

  const renderStatusBadge = (status: string) => {
    let bg = 'bg-primary-50 border-[#083281]/80';
    let text = 'text-[#083281]';
    if (status === 'Completed') {
      bg = 'bg-[#eaf5e8] border-[#2CA01C]';
      text = 'text-[#2CA01C]';
    } else if (['Accepted', 'Enroute', 'Arrived', 'InProgress'].includes(status)) {
      bg = 'bg-amber-50 border-amber-100';
      text = 'text-amber-700';
    } else if (status === 'Cancelled' || status === 'Expired') {
      bg = 'bg-red-50 border-red-100';
      text = 'text-red-600';
    }
    return (
      <View className={`${bg} px-2.5 py-1 rounded-full border`}>
        <Text className={`${text} text-xxs font-extrabold uppercase tracking-wider`}>
          {t(status) || status}
        </Text>
      </View>
    );
  };

  const renderServiceBookingCard = (item: any) => (
    <View
      className="bg-white rounded-[28px] p-5 border border-slate-100 shadow-sm mb-4"
      style={styles.bookingCard}
    >
      {/* Header info */}
      <View className="flex-row justify-between items-start border-b border-slate-100/60 pb-3 mb-3.5">
        <View className="flex-1 pr-4" style={{ flexShrink: 1, overflow: 'hidden' }}>
          <Text className="text-slate-800 font-extrabold text-base" numberOfLines={1}>
            {t(item.subcategoryId?.name || item.serviceName) || item.subcategoryId?.name || 'Service'}
          </Text>
          <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mt-0.5" numberOfLines={1} ellipsizeMode="tail">ID: #{String(item.id).slice(-6).toUpperCase()}</Text>
        </View>
        {renderStatusBadge(item.status)}
      </View>

      {/* Helper avatar and name */}
      <View className="flex-row items-center mb-4">
        {item.worker?.avatar && item.worker.avatar.startsWith('http') ? (
          <Image
            source={{ uri: item.worker.avatar }}
            className="w-10 h-10 rounded-[12px] bg-slate-100 border border-slate-100 mr-3"
          />
        ) : (
          <View className="w-10 h-10 rounded-[12px] bg-primary-50 border border-[#083281] mr-3 items-center justify-center">
            <Text className="text-lg">{item.worker?.avatar || '👨‍🔧'}</Text>
          </View>
        )}
        <View className="flex-1">
          <Text className="text-slate-800 font-extrabold text-sm">{item.workerId?.name || 'Pending Assignment'}</Text>
          <Text className="text-slate-400 text-xxs font-semibold mt-0.5" numberOfLines={1}>
            {item.workerId ? t(item.workerId.profession || 'Partner') : 'Searching for partner...'}
          </Text>
        </View>
        <View className="items-end">
          <Text className="text-[#083281] font-extrabold text-sm">₹{Number(item.amount || 0).toFixed(0)}</Text>
          <Text className="text-slate-400 text-[10px] font-bold mt-0.5">{item.paymentMethod === 'COD' ? 'Cash on Delivery' : (t(item.paymentMethod) || item.paymentMethod)}</Text>
        </View>
      </View>

      {/* Date Time info */}
      <View className="bg-slate-50/50 rounded-2xl p-3 border border-slate-200/50 flex-row items-center justify-between mb-4">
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
        <View className="bg-primary-50 border border-[#083281]/30 rounded-2xl p-3 mb-4 items-center">
          <Text className="text-slate-600 font-bold text-[10px] uppercase tracking-wider">Share OTP to Start Service</Text>
          <Text className="text-[#083281] font-black text-xl mt-0.5" style={{ letterSpacing: 4 }}>{item.startOtp}</Text>
        </View>
      )}

      {/* Cancellation / expiry reason */}
      {(item.status === 'Cancelled' || item.status === 'Expired') && item.cancelReason && (
        <View className="bg-red-50 border border-red-100 rounded-2xl p-3 mb-4 flex-row items-start">
          <LucideIcon name="XCircle" size={14} color="#dc2626" className="mr-2 mt-0.5" />
          <View className="flex-1">
            <Text className="text-red-700 text-xxs font-extrabold uppercase tracking-wider mb-0.5">
              {item.status === 'Expired' ? 'No Helper Found' : 'Cancellation Reason'}
            </Text>
            <Text className="text-red-600 text-xs font-semibold" numberOfLines={3}>
              {item.cancelReason}
            </Text>
          </View>
        </View>
      )}

      {/* Bottom Actions based on status */}
      <View className="flex-row space-x-2">
        {/* 'Ongoing' is never actually a real booking status — the backend
            only ever sets Accepted/Enroute/Arrived/InProgress once a worker
            is assigned and the job is underway, so this button was never
            showing for any real active job. */}
        {['Accepted', 'Enroute', 'Arrived', 'InProgress'].includes(item.status) && (
          <TouchableOpacity
            className="bg-[#083281] py-3 rounded-2xl items-center flex-1 shadow-sm active:bg-[#083281] active:scale-95"
            style={styles.actionBtn}
            onPress={() => navigation.navigate('LiveTracking', { bookingId: item.id })}
          >
            <Text className="text-white font-extrabold text-xs">{t('track_location')}</Text>
          </TouchableOpacity>
        )}
        {item.status === 'Completed' && (
          <View className="flex-1 flex-row">
            {!item.rating && (
              <TouchableOpacity
                className="bg-amber-550 py-3 rounded-2xl items-center flex-1 shadow-sm active:bg-amber-600 active:scale-95 mr-2"
                style={styles.rateBtn}
                onPress={() => navigation.navigate('BookingCompleted', { bookingId: item.id })}
              >
                <Text className="text-white font-extrabold text-xs">{t('rate_service')}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              className="bg-slate-800 py-3 rounded-2xl items-center flex-1 shadow-sm active:bg-slate-700 active:scale-95"
              onPress={() => handleDownloadInvoice(item)}
            >
              <Text className="text-white font-extrabold text-xs">Invoice (PDF)</Text>
            </TouchableOpacity>
          </View>
        )}
        {item.status === 'Pending' && (
          <View className="flex-1 flex-row">
            <TouchableOpacity
              className="bg-[#083281] py-3 rounded-2xl items-center flex-1 shadow-sm active:bg-[#083281] active:scale-95 mr-2"
              style={styles.actionBtn}
              onPress={() => navigation.navigate('LiveTracking', { bookingId: item.id })}
            >
              <Text className="text-white font-extrabold text-xs">View Search</Text>
            </TouchableOpacity>
            <TouchableOpacity
              className="bg-red-50 border border-red-200/80 py-3 rounded-2xl items-center flex-1 active:bg-red-100 active:scale-95"
              onPress={() => openCancelModal(item.id)}
            >
              <Text className="text-red-600 font-bold text-xs">{t('cancel') || 'Cancel'}</Text>
            </TouchableOpacity>
          </View>
        )}
        {item.workerId ? (
          <TouchableOpacity
            className="bg-slate-50 border border-slate-200/80 py-3 rounded-2xl items-center flex-1 active:bg-slate-100 active:scale-95"
            onPress={() => navigation.navigate('WorkerDetails', { workerId: item.workerId._id || item.workerId })}
          >
            <Text className="text-slate-700 font-bold text-xs">{t('view_partner_profile')}</Text>
          </TouchableOpacity>
        ) : (
          <View className="bg-slate-100 border border-slate-200/80 py-3 rounded-2xl items-center flex-1 opacity-50">
            <Text className="text-slate-500 font-bold text-xs">Waiting for Partner...</Text>
          </View>
        )}
      </View>

      {/* Tip Boost Section for Pending Jobs */}
      {item.status === 'Pending' && (
        <View className="mt-4 pt-4 border-t border-slate-100">
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-slate-700 font-bold text-xs">Boost Priority Tip</Text>
            <Text className="text-amber-600 text-[10px] font-bold">100% goes to the worker</Text>
          </View>

          {tippingBookingId === item.id ? (
            <View className="flex-row items-center gap-2">
              <TouchableOpacity
                onPress={() => handleAddTip(item.id, 20)}
                className="bg-amber-500/10 border border-amber-500/25 px-3 py-2 rounded-xl flex-1 items-center"
              >
                <Text className="text-amber-800 font-bold text-xs">+₹20</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleAddTip(item.id, 50)}
                className="bg-amber-500/10 border border-amber-500/25 px-3 py-2 rounded-xl flex-1 items-center"
              >
                <Text className="text-amber-800 font-bold text-xs">+₹50</Text>
              </TouchableOpacity>
              <View className="flex-row items-center border border-slate-200 rounded-xl px-2 h-9 flex-1">
                <Text className="text-slate-500 text-xs font-bold mr-1">₹</Text>
                <TextInput
                  placeholder="Custom"
                  keyboardType="number-pad"
                  value={customTip}
                  onChangeText={setCustomTip}
                  className="flex-1 p-0 text-xs font-bold text-slate-700 h-full"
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
              <Text className="text-amber-700 font-bold text-xs">Add Tip for faster response</Text>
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
            <Text className="text-slate-800 font-extrabold text-base" numberOfLines={1}>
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
            <Text className="text-slate-800 font-extrabold text-sm" numberOfLines={1}>{property.title || 'Property'}</Text>
            <Text className="text-slate-400 text-xxs font-semibold mt-0.5" numberOfLines={1}>
              {property.location || item.address}
            </Text>
          </View>
          <View className="items-end">
            <Text className="text-[#083281] font-extrabold text-sm">₹{Number(item.amount || 0).toFixed(0)}</Text>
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
              <View className="flex-row items-center bg-slate-50 border border-slate-100 rounded-full px-2.5 py-1">
                <LucideIcon name="Home" size={11} color="#083281" className="mr-1" />
                <Text className="text-slate-600 text-[10px] font-bold">{property.type}</Text>
              </View>
            )}
            {!!property.bedrooms && (
              <View className="flex-row items-center bg-slate-50 border border-slate-100 rounded-full px-2.5 py-1">
                <LucideIcon name="Bed" size={11} color="#083281" className="mr-1" />
                <Text className="text-slate-600 text-[10px] font-bold">{property.bedrooms} Bed</Text>
              </View>
            )}
            {!!property.bathrooms && (
              <View className="flex-row items-center bg-slate-50 border border-slate-100 rounded-full px-2.5 py-1">
                <LucideIcon name="Bath" size={11} color="#083281" className="mr-1" />
                <Text className="text-slate-600 text-[10px] font-bold">{property.bathrooms} Bath</Text>
              </View>
            )}
            {property.area && (
              <View className="flex-row items-center bg-slate-50 border border-slate-100 rounded-full px-2.5 py-1">
                <LucideIcon name="Maximize" size={11} color="#083281" className="mr-1" />
                <Text className="text-slate-600 text-[10px] font-bold">{property.area}</Text>
              </View>
            )}
            {property.furnishing && (
              <View className="flex-row items-center bg-slate-50 border border-slate-100 rounded-full px-2.5 py-1">
                <LucideIcon name="Sofa" size={11} color="#083281" className="mr-1" />
                <Text className="text-slate-600 text-[10px] font-bold">{property.furnishing}</Text>
              </View>
            )}
          </View>
        )}

        {/* Date Time info */}
        <View className="bg-slate-50/50 rounded-2xl p-3 border border-slate-200/50 flex-row items-center justify-between mb-4">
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
          <View className="bg-red-50 border border-red-100 rounded-2xl p-3 mb-4 flex-row items-start">
            <LucideIcon name="XCircle" size={14} color="#dc2626" className="mr-2 mt-0.5" />
            <View className="flex-1">
              <Text className="text-red-700 text-xxs font-extrabold uppercase tracking-wider mb-0.5">
                Cancellation Reason
              </Text>
              <Text className="text-red-600 text-xs font-semibold" numberOfLines={3}>
                {item.cancelReason}
              </Text>
            </View>
          </View>
        )}

        {/* Visit status */}
        {item.status === 'Pending' && (
          <View className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 mb-4 flex-row items-center">
            <LucideIcon name="Clock" size={14} color="#64748b" className="mr-2" />
            <Text className="text-slate-500 font-bold text-xs">Awaiting Owner Response</Text>
          </View>
        )}

        {/* This had no branch at all — a property visit that expired fell
            through to the same shared red badge a Cancelled booking gets,
            with no explanation of what "Expired" even means here (there's
            no worker involved in a visit request, so the service-booking
            "no worker accepted" wording doesn't apply). */}
        {item.status === 'Expired' && (
          <View className="bg-red-50 border border-red-100 rounded-2xl p-3 mb-4 flex-row items-center">
            <LucideIcon name="Clock" size={14} color="#dc2626" className="mr-2" />
            <Text className="text-red-600 font-bold text-xs">The owner didn't respond to this visit request in time.</Text>
          </View>
        )}

        {/* Bottom Actions */}
        <View className="flex-row space-x-2">
          <TouchableOpacity
            className="bg-slate-50 border border-slate-200/80 py-3 rounded-2xl items-center flex-1 active:bg-slate-100 active:scale-95"
            onPress={() => navigation.navigate('RentalsPropertyDetail', { id: property.id || property._id })}
          >
            <Text className="text-slate-700 font-bold text-xs">View Property</Text>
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
              <Text className="text-white font-extrabold text-xs">Call Owner</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              className="bg-[#083281] py-3 rounded-2xl items-center flex-1 shadow-sm active:scale-95"
              style={styles.actionBtn}
              disabled={isChatting}
              onPress={() => handleChatWithOwner(property)}
            >
              <Text className="text-white font-extrabold text-xs">{isChatting ? 'Opening…' : 'Chat with Owner'}</Text>
            </TouchableOpacity>
          )}
        </View>

        {item.status === 'Pending' && (
          <TouchableOpacity
            className="bg-red-50 border border-red-200/80 py-3 rounded-2xl items-center mt-2 active:bg-red-100 active:scale-95"
            onPress={() => openCancelModal(item.id)}
          >
            <Text className="text-red-600 font-bold text-xs">{t('cancel') || 'Cancel Visit'}</Text>
          </TouchableOpacity>
        )}

        {item.status === 'Completed' && (
          <TouchableOpacity
            className="bg-slate-800 py-3 rounded-2xl items-center mt-2 shadow-sm active:bg-slate-700 active:scale-95"
            onPress={() => handleDownloadInvoice(item)}
          >
            <Text className="text-white font-extrabold text-xs">Invoice (PDF)</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="bg-white px-5 py-4 border-b border-slate-100/80" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <Text className="text-slate-800 font-extrabold text-lg">{t('my_bookings')}</Text>
      </View>

      {/* Tabs */}
      <View className="bg-white py-3.5 px-5 border-b border-slate-100 flex-row" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <TouchableOpacity
          className={`px-5 py-2 rounded-full mr-2 transition-all active:scale-95 ${activeTab === 'all' ? 'bg-[#083281]' : 'bg-slate-100/80'}`}
          style={activeTab === 'all' ? styles.activeTab : {}}
          onPress={() => setActiveTab('all')}
        >
          <Text className={`text-xs font-bold ${activeTab === 'all' ? 'text-white' : 'text-slate-600'}`}>
            {t('all_tab')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          className={`px-5 py-2 rounded-full mr-2 transition-all active:scale-95 ${activeTab === 'ongoing' ? 'bg-[#083281]' : 'bg-slate-100/80'}`}
          style={activeTab === 'ongoing' ? styles.activeTab : {}}
          onPress={() => setActiveTab('ongoing')}
        >
          <Text className={`text-xs font-bold ${activeTab === 'ongoing' ? 'text-white' : 'text-slate-600'}`}>
            {t('ongoing_tab')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          className={`px-5 py-2 rounded-full transition-all active:scale-95 ${activeTab === 'completed' ? 'bg-[#083281]' : 'bg-slate-100/80'}`}
          style={activeTab === 'completed' ? styles.activeTab : {}}
          onPress={() => setActiveTab('completed')}
        >
          <Text className={`text-xs font-bold ${activeTab === 'completed' ? 'text-white' : 'text-slate-600'}`}>
            {t('completed_tab')}
          </Text>
        </TouchableOpacity>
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
