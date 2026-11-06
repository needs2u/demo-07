import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, Linking, Modal, FlatList, KeyboardAvoidingView, Platform, TextInput, AppState } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { LucideIcon } from '../components/LucideIcon';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useRoadRoute } from '../lib/roadRoute';

// Shown only when neither the customer's nor the partner's position is known
// yet: the whole country, rather than a particular place that would be a guess.
const WHOLE_COUNTRY_VIEW = { latitude: 22.5, longitude: 79, latitudeDelta: 28, longitudeDelta: 28 };
import { SOCKET_URL, socketAuth } from '../api/client';
import io from 'socket.io-client';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import * as Location from 'expo-location';
import { getDeviceLocation } from '../lib/deviceLocation';
import CancelBookingModal from '../components/CancelBookingModal';
import SupportTicketModal from '../components/SupportTicketModal';
import { useResponsive } from '../lib/useResponsive';
import { bookingAdvance } from '../lib/advancePayment';
import { MapWorkerMarker } from '../components/MapWorkerMarker';
import { MapCustomerMarker } from '../components/MapCustomerMarker';
import { BackButton } from '../components/BackButton';
import { TaxesAndFees, taxAndFeeLines } from '../components/TaxesAndFees';

// Must match PENDING_TIMEOUT_MS in backend/src/server.ts — the server is the
// actual source of truth for when a Pending booking auto-expires; this is
// only for the countdown display and can drift a few seconds from network
// latency, but the two should be kept in sync when either changes.
const PENDING_TIMEOUT_SECS = 10 * 60;

export const LiveTrackingScreen: React.FC<RootStackScreenProps<'LiveTracking'>> = ({ route, navigation }) => {
  const { width: screenWidth, layout, isTablet } = useResponsive();
  const insets = useSafeAreaInsets();
  const { bookingId } = route.params;
  const { bookings, updateBookingStatus, userCoordinates, loadBookings, cart } = useStore(
    useShallow((state) => ({
      bookings: state.bookings,
      updateBookingStatus: state.updateBookingStatus,
      userCoordinates: state.userCoordinates,
      loadBookings: state.loadBookings,
      cart: state.cart
    }))
  );
  const { t } = useTranslation();

  const mapRef = useRef<MapView>(null);
  const fallbackStartMs = useRef(Date.now());

  const booking = bookings.find((b) => b.id === bookingId);

  // No fallback coordinates here on purpose — the Worker model has no stored
  // lat/lng, so booking?.worker?.lat is always undefined and a hardcoded
  // fallback would show a fake "mock" pin (previously Madhapur) instead of
  // the worker's real position. Stay null until a real fix arrives via the
  // worker_location_${bookingId} socket event below.
  const [workerLocation, setWorkerLocation] = useState<{ latitude: number; longitude: number } | null>(
    booking?.worker?.lat && booking?.worker?.lng
      ? { latitude: booking.worker.lat, longitude: booking.worker.lng }
      : null
  );
  // The booking's own address, or failing that where the customer is now.
  // When neither is known there is no pin: a made-up spot is never shown.
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    booking?.lat && booking?.lng
      ? { latitude: booking.lat, longitude: booking.lng }
      : (userCoordinates || null)
  );
  // Opened before the bookings had loaded (from a notification, say).
  useEffect(() => {
    if (booking?.lat && booking?.lng) setUserLocation({ latitude: booking.lat, longitude: booking.lng });
  }, [booking?.lat, booking?.lng]);
  // A delivery has a drop-off too, and its booking position is the pickup, not
  // the customer's home. null for every other service.
  const dropLocation = booking?.dropLat != null && booking?.dropLng != null
    ? { latitude: booking.dropLat, longitude: booking.dropLng }
    : null;
  // Once a delivery has been collected, the partner is heading for the drop-off.
  const deliveryCollected = !!dropLocation && ['InProgress', 'PaymentPending', 'Completed'].includes(booking?.status || '');
  // The way by road from the partner to where they are going. Null until it
  // is known, and when there is none; no straight line stands in for it.
  const roadRoute = useRoadRoute(booking?.status !== 'Pending' ? workerLocation : null, deliveryCollected ? dropLocation : userLocation, 3);
  const [, setPulseScale] = useState(1);
  const socketRef = React.useRef<any>(null);

  // Automatically fit map view to show the customer (or a delivery's two
  // stops) and the worker
  const dropLatitude = dropLocation?.latitude;
  const dropLongitude = dropLocation?.longitude;
  useEffect(() => {
    if (mapRef.current && workerLocation && userLocation) {
      const timeoutId = setTimeout(() => {
        try {
          mapRef.current?.fitToCoordinates([
            { latitude: userLocation.latitude, longitude: userLocation.longitude },
            { latitude: workerLocation.latitude, longitude: workerLocation.longitude },
            ...(dropLatitude != null && dropLongitude != null ? [{ latitude: dropLatitude, longitude: dropLongitude }] : []),
          ], {
            edgePadding: { top: 120, right: 60, bottom: 320, left: 60 },
            animated: true,
          });
        } catch (e) {
          console.warn('fitToCoordinates failed:', e);
        }
      }, 600);

      return () => clearTimeout(timeoutId);
    }
  }, [workerLocation, userLocation, dropLatitude, dropLongitude]);

  // Chat States
  const [chatModalVisible, setChatModalVisible] = useState(false);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [, setUnreadMessages] = useState(0);
  const chatModalVisibleRef = useRef(chatModalVisible);
  useEffect(() => { chatModalVisibleRef.current = chatModalVisible; }, [chatModalVisible]);

  // WIP and Payment States
  const [liveBookingStatus, setLiveBookingStatus] = useState<any>(booking?.status || 'Pending');
  const [elapsedTime, setElapsedTime] = useState(0);
  const [searchSecondsLeft, setSearchSecondsLeft] = useState<number | null>(null);
  const [showDetailsBreakdown, setShowDetailsBreakdown] = useState(false);
  const [, setPaymentSheetVisible] = useState(booking?.status === 'PaymentPending');
  const [] = useState(false);

  const [supportOptionsVisible, setSupportOptionsVisible] = useState(false);
  const [ticketModalVisible, setTicketModalVisible] = useState(false);
  const [] = useState(false);
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  // Polling fallback to ensure status stays up to date
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (liveBookingStatus !== 'Completed' && liveBookingStatus !== 'Cancelled') {
      interval = setInterval(() => {
        if (typeof loadBookings === 'function') {
          loadBookings();
        }
      }, 5000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [liveBookingStatus]);

  // Sync state status with store status (for polling updates)
  useEffect(() => {
    if (booking?.status && booking.status !== liveBookingStatus) {
      setLiveBookingStatus(booking.status);
    }
  }, [booking?.status]);

  // Handle status transitions (payment and completion screens)
  useEffect(() => {
    if (liveBookingStatus === 'PaymentPending') {
      setPaymentSheetVisible(true);
    } else if (liveBookingStatus === 'Completed') {
      setPaymentSheetVisible(false);
      navigation.navigate('BookingCompleted', { bookingId: bookingId });
    }
  }, [liveBookingStatus, bookingId, navigation]);

  useEffect(() => {
    // Read the current booking fresh via getState() rather than closing over
    // the `booking` prop — deliberately NOT a dependency of this effect (see
    // below), since loadBookings() polling every 5s replaces the whole
    // `bookings` array with new object references, and this effect used to
    // depend on `booking` directly, which meant the socket connection itself
    // was being torn down and reconnected every ~5s. That churn was heavy
    // enough to visibly stall other timers on the same screen (e.g. the
    // Pending countdown ticking unevenly / jumping several seconds at once).
    const initialBooking = useStore.getState().bookings.find(b => b.id === bookingId);
    if (!initialBooking) return;
    const workerId = initialBooking.workerId?._id || initialBooking.workerId || initialBooking.worker?.id;
    // Connect to Socket.IO using the exact same API base URL
    const socket = io(SOCKET_URL, { transports: ['polling', 'websocket'], auth: socketAuth });
    socketRef.current = socket;
    let locationSubscription: any = null;

    const startTracking = async () => {
      // Checks only, never prompts — this runs automatically as soon as
      // tracking starts, not from a user tapping anything, so it must not
      // pop the native OS permission dialog unprompted. Deny that and any
      // real "enable location" button elsewhere breaks permanently, since
      // the OS won't show its dialog again — it just returns "denied"
      // immediately from then on.
      let { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted') {
        console.warn('Permission to access location was denied');
        return;
      }

      const loc = await getDeviceLocation().catch(() => null);
      if (!loc) return;

      // The pin stays on the booked address when there is one, which is where
      // the partner is going: this moved it to wherever the phone was. The
      // phone's position only stands in for a booking without an address.
      if (!(booking?.lat && booking?.lng)) {
        setUserLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
      }

      // Emit the customer's fixed location once
      socket.emit('customer_location_update', {
        bookingId,
        lat: loc.coords.latitude,
        lng: loc.coords.longitude
      });
    };

    socket.on('connect', () => {
      socket.emit('join_tracking_room', bookingId);
      socket.emit('join_booking_chat', bookingId);
      startTracking();

      // Fetch initial chat history
      fetch(`${SOCKET_URL}/api/chat/booking/${bookingId}`)
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) {
            setChatMessages(data);
          }
        })
        .catch(console.error);
    });

    socket.on(`worker_location_${bookingId}`, (data: { lat: number, lng: number }) => {
      if (data.lat && data.lng) {
        setWorkerLocation({ latitude: data.lat, longitude: data.lng });
      }
    });

    // Fallback for legacy global broadcast
    if (workerId) {
      socket.on(`location_changed_${workerId}`, (data: { lat: number, lng: number }) => {
        if (data.lat && data.lng) {
          setWorkerLocation({ latitude: data.lat, longitude: data.lng });
        }
      });
    }

    socket.on('receive_booking_message', (message: any) => {
      setChatMessages(prev => [...prev, message]);
      if (!chatModalVisibleRef.current) {
        setUnreadMessages(prev => prev + 1);
      }
    });

    socket.on(`booking_status_updated_${bookingId}`, (data: any) => {
      const newStatus = typeof data === 'string' ? data : data.status;
      const startedAt = data.startedAt;

      setLiveBookingStatus(newStatus);
      updateBookingStatus(bookingId, newStatus as any);

      if (startedAt) {
        // Update local booking data
        const currentBooking = useStore.getState().bookings.find(b => b.id === bookingId);
        if (currentBooking) {
           currentBooking.startedAt = startedAt;
        }
      }

      // A cancellation the customer didn't just trigger themselves (their own
      // cancel flow already shows its own alert and navigates back before any
      // socket echo could arrive) — surface who cancelled and why, instead of
      // silently flipping the status with no feedback. 'Expired' is always
      // system-initiated (no worker accepted in time), so it always alerts.
      if ((newStatus === 'Cancelled' && data.cancelledBy && data.cancelledBy !== 'Customer') || newStatus === 'Expired') {
        const who = newStatus === 'Expired'
          ? "We couldn't find a partner for this request in time."
          : data.cancelledBy === 'Worker'
          ? 'The assigned professional has cancelled this booking.'
          : 'This booking has been cancelled by Needs2U support.';
        Alert.alert(
          newStatus === 'Expired' ? 'No Helper Found' : 'Booking Cancelled',
          data.cancelReason ? `${who} Reason: ${data.cancelReason}` : who,
          [{ text: 'OK', onPress: () => navigation.goBack() }]
        );
      }
    });

    const interval = setInterval(() => {
      setPulseScale((prev) => (prev === 1 ? 1.2 : 1));
    }, 1000);

    return () => {
      clearInterval(interval);
      if (locationSubscription) locationSubscription.remove();
      socket.disconnect();
    };
  }, [bookingId, navigation, updateBookingStatus]);

  // Elapsed-time ("Xm Ys in progress") ticker — its own effect for the same
  // reason the countdown below is: it only needs to restart when the status
  // actually transitions into/out of InProgress, not on every 5s poll tick.
  useEffect(() => {
    if (liveBookingStatus !== 'InProgress') return;
    const currentBooking = useStore.getState().bookings.find(b => b.id === bookingId);
    const rawStart = currentBooking?.startedAt || (booking as any)?.startedAt || (booking as any)?.rawBooking?.startedAt || (booking as any)?.inProgressAt;
    let startMs = fallbackStartMs.current;

    if (rawStart) {
      const parsed = new Date(rawStart).getTime();
      if (!isNaN(parsed) && parsed > 0 && parsed <= Date.now() + 5000) {
        startMs = Math.min(parsed, Date.now());
        fallbackStartMs.current = startMs;
      }
    }

    const updateTimer = () => {
      const diffSecs = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
      setElapsedTime(diffSecs);
    };

    updateTimer();
    const progressTimer = setInterval(updateTimer, 1000);
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        updateTimer();
      }
    });

    return () => {
      clearInterval(progressTimer);
      appStateSub.remove();
    };
  }, [liveBookingStatus, bookingId]);

  // Kept as its own effect, keyed on the stable createdAt string rather than
  // the whole `booking` object — the giant socket-setup effect above re-runs
  // every ~5s (loadBookings() polling replaces the whole `bookings` array
  // with new object references), which would tear this timer down and
  // restart it constantly if it lived in there too.
  useEffect(() => {
    if (liveBookingStatus !== 'Pending') {
      setSearchSecondsLeft(null);
      return;
    }
    const createdMs = booking?.createdAt ? new Date(booking.createdAt).getTime() : Date.now();
    const updateCountdown = () => {
      const remaining = Math.max(0, PENDING_TIMEOUT_SECS - Math.floor((Date.now() - createdMs) / 1000));
      setSearchSecondsLeft(remaining);
    };
    updateCountdown();
    const searchTimer = setInterval(updateCountdown, 1000);
    return () => clearInterval(searchTimer);
  }, [liveBookingStatus, booking?.createdAt]);

  if (!booking) {
    return (
      <SafeAreaView className="flex-1 bg-white justify-center items-center">
        <Text className="text-slate-500 font-bold">{t('booking_details_not_found')}</Text>
      </SafeAreaView>
    );
  }

  const workerName = booking.workerId?.name || booking.worker?.name || 'Service Partner';
  const workerAvatar = booking.workerId?.avatar || booking.worker?.avatar || 'https://via.placeholder.com/150';
  const workerProfession = booking.workerId?.profession || booking.worker?.profession || 'Service Professional';

  const serviceName =
    (booking as any)?.serviceName ||
    (booking as any)?.subcategory?.name ||
    (booking as any)?.title ||
    (booking as any)?.subcategoryId?.name ||
    (booking as any)?.requirements?.serviceName ||
    'Home Service';

  const subService =
    (booking as any)?.subServicePreference ||
    (booking as any)?.subcategoryPreference ||
    (booking as any)?.requirements?.subServicePreference ||
    (booking as any)?.selectedOption;

  const totalAmount =
    booking?.totalAmount ??
    booking?.amount ??
    (booking as any)?.estimatedPrice ??
    (booking as any)?.baseAmount ??
    0;

  const baseAmount =
    booking?.baseAmount ??
    totalAmount;

  const paymentMethod =
    booking?.paymentMethod || 'Online Payment';
  // Cash on Delivery with an advance paid online while booking.
  const { advance, afterService } = bookingAdvance(booking);

  const serviceAddress =
    booking?.address ||
    (booking as any)?.addressDetails?.locality ||
    (booking as any)?.pickupAddress ||
    'Your Service Address';

  const bookingDate = booking?.date || 'Today';
  const bookingTime = booking?.time || (booking as any)?.timeSlot || 'Scheduled';

  const handleReloadWorker = () => { if (socketRef.current) socketRef.current.emit('request_worker_location_update', { bookingId }); };
  const handleCallWorker = () => {
    if (!booking?.workerId && !booking?.worker) { Alert.alert('Error', 'Helper details not available'); return; }
    const rawWorker = booking.workerId || booking.worker;
    const targetPhone = typeof rawWorker === 'object' ? (rawWorker?.phone || rawWorker?.mobile || '') : '';
    if (!targetPhone) { Alert.alert('Error', 'Helper phone number not available'); return; }
    Linking.openURL(`tel:${targetPhone}`);
  };
  const handleSendChatMessage = () => {
    if (!chatInput.trim() || !socketRef.current) return;
    // senderId is a required field on the backend's BookingMessage row — without
    // it, prisma.bookingMessage.create() throws and the handler's catch block
    // only logs server-side, so the message silently never saves or broadcasts
    // (the worker never receives it, with no error shown here either).
    const senderId = useStore.getState().user?.id;
    socketRef.current.emit('send_booking_message', { bookingId: bookingId, text: chatInput.trim(), senderId, senderRole: 'user', timestamp: new Date().toISOString() });
    setChatInput('');
  };



  const handleCancelBooking = async (reason: string) => {
    setIsCancelling(true);
    try {
      const hadWorker = !!(booking?.workerId || booking?.worker);
      await useStore.getState().cancelBooking(bookingId, reason);
      setCancelModalVisible(false);
      Alert.alert(
        'Cancelled',
        hadWorker
          ? 'Your booking was cancelled successfully. The assigned professional has been notified.'
          : 'Your booking request was cancelled successfully.'
      );
      navigation.goBack();
    }
    catch (e: any) { Alert.alert('Error', e?.response?.data?.message || 'Could not cancel booking at this time.'); }
    finally { setIsCancelling(false); }
  };

  return (
    <SafeAreaView className="flex-1 bg-white relative" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <View className="bg-white px-5 py-4 border-b border-slate-100 flex-row items-center justify-between z-10">
        <BackButton onPress={() => navigation.navigate('Main', { screen: 'HomeTab' })} />
        <Text className="text-slate-800 font-extrabold text-lg flex-1 text-center">{t('track_booking')}</Text>

        <View className="flex-row items-center space-x-2">
          <TouchableOpacity className="bg-slate-50 p-2.5 rounded-full border border-slate-100 active:scale-95" onPress={() => setSupportOptionsVisible(true)}>
            <LucideIcon name="Headphones" size={18} color="#063970" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('Cart')}
            className="p-2.5 rounded-full relative active:scale-95"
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
      </View>

      <View className="flex-1 relative overflow-hidden" style={styles.mapContainer}>
        <MapView
          ref={mapRef}
          style={{ width: '100%', height: '100%' }}
          initialRegion={userLocation ? {
            latitude: workerLocation ? (userLocation.latitude + workerLocation.latitude) / 2 : userLocation.latitude,
            longitude: workerLocation ? (userLocation.longitude + workerLocation.longitude) / 2 : userLocation.longitude,
            latitudeDelta: 0.02,
            longitudeDelta: 0.02
          } : workerLocation ? {
            latitude: workerLocation.latitude,
            longitude: workerLocation.longitude,
            latitudeDelta: 0.02,
            longitudeDelta: 0.02
          } : WHOLE_COUNTRY_VIEW}
        >
          {/* The service address, or a delivery's pickup */}
          {userLocation && <Marker
            coordinate={userLocation}
            title={dropLocation ? 'Pickup Location' : 'Service Address'}
            description={dropLocation ? 'Where the parcel is collected' : 'Your service address'}
            anchor={{ x: 0.5, y: 1.0 }}
            tracksViewChanges={true}
          >
            <MapCustomerMarker type={dropLocation ? 'pickup' : 'customer'} />
          </Marker>}

          {/* A delivery's drop-off */}
          {dropLocation && <Marker
            coordinate={dropLocation}
            title="Drop-off Location"
            description={(booking as any)?.dropAddress || 'Where the parcel is going'}
            anchor={{ x: 0.5, y: 1.0 }}
            tracksViewChanges={true}
          >
            <MapCustomerMarker type="dropoff" />
          </Marker>}

          {/* Worker Marker — only rendered once a real GPS fix has arrived */}
          {booking.status !== 'Pending' && workerLocation && (
            <Marker
              coordinate={workerLocation}
              title={workerName}
              description="Service Partner"
              anchor={{ x: 0.5, y: 1.0 }}
              tracksViewChanges={true}
            >
              <MapWorkerMarker
                serviceName={booking.subcategoryId?.name || booking.serviceName}
                // Bookings carry the category's id ("delivery-logistics"),
                // not a category object: this was always empty.
                categoryName={booking.subcategoryId?.categoryId}
                workerName={workerName}
              />
            </Marker>
          )}

          {booking.status !== 'Pending' && workerLocation && roadRoute && (
            <Polyline
              coordinates={roadRoute.points}
              strokeWidth={4}
              strokeColor="#083281"
            />
          )}
        </MapView>
        {booking.status !== 'Pending' && !workerLocation && (
          <View className="absolute top-4 self-center bg-white/95 px-4 py-2 rounded-full border border-slate-100 shadow-md flex-row items-center" style={{ alignSelf: 'center' }}>
            <LucideIcon name="Loader" size={14} color="#083281" className="mr-2" />
            <Text className="text-slate-700 text-xs font-bold">Locating your service partner...</Text>
          </View>
        )}
        <TouchableOpacity className="absolute bottom-64 right-6 bg-white p-3 rounded-full shadow-md border border-slate-100 active:scale-90" onPress={handleReloadWorker}><LucideIcon name="RefreshCw" size={20} color="#475569" /></TouchableOpacity>
        <TouchableOpacity className="absolute bottom-80 right-6 bg-white p-3 rounded-full shadow-md border border-slate-100 active:scale-90" onPress={() => { if (mapRef.current && userLocation) mapRef.current.animateToRegion({ latitude: userLocation.latitude, longitude: userLocation.longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 1000); }}><LucideIcon name="LocateFixed" size={20} color="#475569" /></TouchableOpacity>
      </View>

      {/* Top Floating Status Panel with Service Header */}
      <View
        className="absolute top-24 bg-white/95 rounded-[24px] px-5 py-4 border border-slate-100 shadow-lg z-10"
        style={[
          styles.floatingPanel,
          {
            width: isTablet ? layout.maxContentWidth : screenWidth - 48,
            left: isTablet ? '50%' : 24,
            marginLeft: isTablet ? -layout.maxContentWidth / 2 : 0
          }
        ]}
      >
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pr-3">
            <View className="flex-row items-center">
              <View className="w-2.5 h-2.5 bg-[#083281] rounded-full mr-2" />
              <Text className="text-slate-900 text-[15px] font-black">{liveBookingStatus}</Text>
            </View>
            <Text className="text-slate-800 font-extrabold text-[13.5px] mt-0.5" numberOfLines={1}>
              {serviceName}
            </Text>
            <Text className="text-slate-500 text-[11.5px] font-bold mt-0.5" numberOfLines={1}>
              Booking ID: #{String(booking.id).slice(-6).toUpperCase()}
            </Text>
          </View>
          <View className="bg-primary-50 px-3.5 py-2 rounded-xl border border-[#083281]/30">
            {booking.etaMinutes ? (
              <Text className="text-[#083281] text-[13px] font-extrabold">{booking.etaMinutes} {t('mins')}</Text>
            ) : (
              <Text className="text-[#083281] text-[11px] font-bold">Calculating...</Text>
            )}
          </View>
        </View>
      </View>

      {/* Bottom Floating Panel with Partner Status & Service / Payment Details */}
      <View
        className="absolute bg-white rounded-[28px] p-5 border border-slate-100 shadow-xl z-10"
        style={[
          styles.floatingPanel,
          {
            width: isTablet ? layout.maxContentWidth : screenWidth - 48,
            left: isTablet ? '50%' : 24,
            marginLeft: isTablet ? -layout.maxContentWidth / 2 : 0,
            bottom: 24 + Math.max(insets.bottom, 20)
          }
        ]}
      >
        {liveBookingStatus === 'Pending' ? (
          <View className="items-center py-2">
            <View className="w-14 h-14 bg-primary-50 rounded-[20px] items-center justify-center mb-2 border-4 border-slate-50 shadow-inner">
              <LucideIcon name="Search" size={26} color="#083281" className="opacity-80" />
            </View>
            <Text className="text-slate-900 font-black text-[18px] text-center mb-0.5">Finding Partners...</Text>
            {searchSecondsLeft !== null && (
              <Text className="text-slate-400 font-bold text-[12.5px] mb-1">
                {searchSecondsLeft > 0
                  ? `Auto-cancels in ${String(Math.floor(searchSecondsLeft / 60)).padStart(2, '0')}:${String(searchSecondsLeft % 60).padStart(2, '0')}`
                  : 'Still searching...'}
              </Text>
            )}
            <TouchableOpacity className="py-1 active:scale-95" onPress={() => setCancelModalVisible(true)}>
              <Text className="text-red-500 font-bold text-[13.5px]">Cancel Request</Text>
            </TouchableOpacity>
          </View>
        ) : liveBookingStatus === 'InProgress' ? (
          <View className="items-center py-2">
            <Text style={{ fontSize: 34, fontWeight: '800', color: '#083281' }}>{String(Math.floor(elapsedTime / 60)).padStart(2, '0')}:{String(elapsedTime % 60).padStart(2, '0')}</Text>
            <TouchableOpacity className="mt-3 bg-red-50/50 py-3 px-4 w-full rounded-2xl items-center border border-red-100" onPress={() => setCancelModalVisible(true)}>
              <Text className="text-red-500 font-bold text-[13.5px]">Cancel Service</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View>
            {(liveBookingStatus === 'Accepted' || liveBookingStatus === 'Enroute' || liveBookingStatus === 'Arrived') && booking.startOtp ? (
              <View className="bg-primary-50 border border-[#083281]/30 rounded-2xl p-2.5 mb-3 items-center">
                <Text className="text-slate-600 font-bold text-[11px] uppercase tracking-wider">Share OTP to Start Service</Text>
                <Text className="text-[#083281] font-black text-2xl mt-0.5 tracking-[4px]">{booking.startOtp}</Text>
              </View>
            ) : null}

            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center flex-1 mr-4">
                {workerAvatar && workerAvatar.startsWith('http') ? (
                  <Image source={{ uri: workerAvatar }} style={{ width: 48, height: 48, borderRadius: 14, borderWidth: 1, borderColor: '#f1f5f9', marginRight: 12, backgroundColor: '#f8fafc' }} />
                ) : (
                  <View style={{ width: 48, height: 48, borderRadius: 14, borderWidth: 1, borderColor: '#f1f5f9', marginRight: 12, backgroundColor: '#eff6ff', alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontSize: 22 }}>{workerAvatar || '👨‍🔧'}</Text>
                  </View>
                )}
                <View className="flex-1">
                  <Text className="text-slate-900 font-black text-[16px]">{workerName}</Text>
                  <Text className="text-slate-500 font-semibold text-[12.5px]">{workerProfession}</Text>
                </View>
              </View>
              <View className="flex-row items-center space-x-2">
                <TouchableOpacity className="bg-slate-50 p-2.5 rounded-full border border-slate-200/80 active:scale-90" onPress={handleCallWorker}>
                  <LucideIcon name="Phone" size={17} color="#1e293b" />
                </TouchableOpacity>
                <TouchableOpacity className="bg-slate-50 p-2.5 rounded-full border border-slate-200/80 relative active:scale-90" onPress={() => { setChatModalVisible(true); setUnreadMessages(0); }}>
                  <LucideIcon name="MessageSquare" size={17} color="#083281" />
                </TouchableOpacity>
              </View>
            </View>
            {/* More services while the partner is on the job (see BookingAddOnsScreen) */}
            {['Accepted', 'Arrived', 'OnTheWay', 'InProgress'].includes(liveBookingStatus) && !(booking as any)?.propertyId && (
              <TouchableOpacity
                className="mt-3 bg-[#083281]/5 py-3 rounded-2xl items-center border border-[#083281]/25 flex-row justify-center active:scale-[0.99]"
                onPress={() => navigation.navigate('BookingAddOns', { bookingId })}
              >
                <LucideIcon name="Plus" size={15} color="#083281" />
                <Text className="text-[#083281] font-bold text-[13.5px] ml-1.5">Add more services</Text>
              </TouchableOpacity>
            )}
            {(liveBookingStatus === 'Completed' || liveBookingStatus === 'Resolved') ? (
              <TouchableOpacity className="mt-3 bg-[#083281] py-3.5 rounded-2xl items-center shadow-sm active:scale-[0.99]" onPress={() => {
                import('react-native').then(({ DeviceEventEmitter }) => {
                  const sub = DeviceEventEmitter.addListener(`PAYMENT_SUCCESS_${bookingId}`, (proof: { paymentId?: string }) => {
                    setLiveBookingStatus('Completed'); Alert.alert('Success', 'Payment completed: ' + (proof?.paymentId || ''));
                    sub.remove();
                  });
                });
                // The server charges what the booking still owes and marks
                // it paid once HDFC confirms the payment (see /api/pay).
                navigation.navigate('PaymentCheckout', { bookingId, billBookingId: bookingId });
              }}><Text className="text-white font-bold text-[14px]">Pay through app</Text></TouchableOpacity>
            ) : (
              <TouchableOpacity className="mt-3 bg-white py-3 rounded-2xl items-center border border-red-200 shadow-sm active:scale-[0.99] active:bg-slate-50" onPress={() => setCancelModalVisible(true)}>
                <Text className="text-red-500 font-bold text-[13.5px]">Cancel Booking</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Booked Service & Payment Details Card */}
        <View className="mt-3 pt-3 border-t border-slate-100 w-full">
          {/* Service Header Row */}
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center flex-1 mr-2">
              <View className="flex-1">
                <Text className="text-slate-900 font-black text-[15.5px]" numberOfLines={1}>
                  {serviceName}
                </Text>
                {subService ? (
                  <Text className="text-slate-500 text-[12px] font-semibold mt-0.5" numberOfLines={1}>
                    {subService}
                  </Text>
                ) : (
                  <Text className="text-slate-400 text-[12px] font-medium mt-0.5">
                    {bookingDate} • {bookingTime}
                  </Text>
                )}
              </View>
            </View>

            {/* Payment Amount & Method */}
            <View className="items-end">
              <Text className="text-emerald-700 font-black text-[18px]">
                ₹{Number(totalAmount || 0).toFixed(2)}
              </Text>
              <View className="flex-row items-center mt-0.5 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                <LucideIcon name={paymentMethod.toUpperCase().includes('CASH') || paymentMethod.toUpperCase().includes('COD') ? 'Banknote' : 'CreditCard'} size={9} color="#059669" className="mr-1" />
                <Text className="text-emerald-800 font-bold text-[10px] uppercase">
                  {paymentMethod.toUpperCase().includes('CASH') || paymentMethod.toUpperCase().includes('COD') ? 'Cash on Delivery' : paymentMethod}
                </Text>
              </View>
              {/* An advance paid online: what is left to pay the partner. */}
              {advance > 0 && (
                <Text className="text-slate-500 font-semibold text-[10px] mt-1">
                  ₹{advance.toFixed(2)} paid · ₹{afterService.toFixed(2)} in cash after
                </Text>
              )}
            </View>
          </View>

          {/* Action Row with View Details Toggle */}
          <View className="flex-row justify-end mt-2 pt-2 border-t border-slate-100">
            <TouchableOpacity
              onPress={() => setShowDetailsBreakdown(prev => !prev)}
              className="flex-row items-center"
              activeOpacity={0.7}
              hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
              style={{ paddingVertical: 4 }}
            >
              <Text className="text-[#083281] font-bold text-[11px] mr-1">
                {showDetailsBreakdown ? 'Hide Details' : 'View Details'}
              </Text>
              <LucideIcon name={showDetailsBreakdown ? 'ChevronUp' : 'ChevronDown'} size={12} color="#083281" />
            </TouchableOpacity>
          </View>

          {/* Details Breakdown Block (Address, Schedule, and Pricing) */}
          {showDetailsBreakdown && (
            <View className="bg-slate-50/90 rounded-2xl p-3 mt-2.5 border border-slate-100">
              {/* Address */}
              <View className="flex-row items-center mb-2">
                <LucideIcon name="MapPin" size={13} color="#64748B" className="mr-1.5" />
                <Text className="text-slate-700 text-[12px] font-semibold flex-1 leading-4">
                  {serviceAddress}
                </Text>
              </View>

              {/* Drop-off Address — delivery/logistics bookings only */}
              {!!(booking as any)?.dropAddress && (
                <View className="flex-row items-center mb-2">
                  <LucideIcon name="Flag" size={13} color="#DC2626" className="mr-1.5" />
                  <Text className="text-slate-700 text-[12px] font-semibold flex-1 leading-4">
                    {(booking as any).dropAddress}
                  </Text>
                </View>
              )}

              {/* Schedule */}
              <View className="flex-row items-center pb-2.5 mb-2.5 border-b border-slate-200/50">
                <LucideIcon name="Calendar" size={12} color="#64748B" className="mr-1.5" />
                <Text className="text-slate-600 text-[11px] font-semibold flex-1" numberOfLines={1}>{bookingDate} • {bookingTime}</Text>
              </View>

              {/* Pricing breakdown */}
              <View className="space-y-1.5">
                <View className="flex-row justify-between items-center py-0.5">
                  <Text className="text-slate-600 text-[12px] font-medium">Item Total</Text>
                  <Text className="text-slate-800 font-bold text-[12px]">₹{Number(baseAmount || 0).toFixed(2)}</Text>
                </View>
                <TaxesAndFees
                  lines={taxAndFeeLines({
                    gst: (booking as any)?.gstAmount,
                    convenience: (booking as any)?.convenienceFee,
                    platform: (booking as any)?.platformFee,
                    insurance: (booking as any)?.insuranceFee,
                  })}
                  rowStyle={{ paddingVertical: 2 }}
                  labelStyle={{ fontWeight: '500', color: '#475569' }}
                  valueStyle={{ color: '#1e293b' }}
                />
                <View className="flex-row justify-between items-center py-0.5">
                  <Text className="text-emerald-600 text-[12px] font-semibold">Discount</Text>
                  <Text className="text-emerald-600 font-bold text-[12px]">-₹{Number((booking as any)?.discountAmount || 0).toFixed(2)}</Text>
                </View>
                <View className="flex-row justify-between items-center pt-2 mt-1.5 border-t border-slate-200/60">
                  <Text className="text-slate-900 font-black text-[13px]">Total Amount</Text>
                  <Text className="text-emerald-700 font-black text-[14px]">₹{Number(totalAmount || 0).toFixed(2)}</Text>
                </View>
              </View>
            </View>
          )}
        </View>
      </View>

      <Modal visible={chatModalVisible} animationType="slide" transparent={true}>
        {/* behavior was undefined on Android, which makes KeyboardAvoidingView a
            complete no-op there — the keyboard just overlapped the input/messages
            instead of the panel shrinking to stay above it. 'height' fixes that. */}
        <KeyboardAvoidingView style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.4)', justifyContent: 'flex-end' }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[styles.chatModalContainer, isTablet ? { width: layout.maxContentWidth, alignSelf: 'center', borderTopLeftRadius: 28, borderTopRightRadius: 28, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, marginBottom: 40, height: '65%' } : {}]}>
            <View style={styles.chatModalHeader}><Text style={styles.chatModalTitle}>Chat with {workerName}</Text><TouchableOpacity onPress={() => setChatModalVisible(false)}><Text style={{ fontSize: 18, color: '#94a3b8' }}>✕</Text></TouchableOpacity></View>
            <FlatList data={chatMessages} renderItem={({ item }) => <View style={{ alignSelf: item.senderRole === 'user' ? 'flex-end' : 'flex-start', marginBottom: 12 }}><View style={{ backgroundColor: item.senderRole === 'user' ? '#083281' : '#f1f5f9', padding: 12, borderRadius: 16 }}><Text style={{ color: item.senderRole === 'user' ? '#fff' : '#1e293b' }}>{item.text}</Text></View></View>} />
            <View style={styles.chatInputRow}><TextInput value={chatInput} onChangeText={setChatInput} placeholder="Type..." style={styles.chatInputText} /><TouchableOpacity onPress={handleSendChatMessage} style={[styles.chatSendBtn, { backgroundColor: chatInput.trim() ? '#083281' : '#e2e8f0' }]}><Text style={{ color: '#fff' }}>{'>'}</Text></TouchableOpacity></View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <CancelBookingModal visible={cancelModalVisible} onClose={() => setCancelModalVisible(false)} onConfirm={handleCancelBooking} isLoading={isCancelling} />

      {/* Support Options Modal */}
      <Modal visible={supportOptionsVisible} animationType="fade" transparent={true} onRequestClose={() => setSupportOptionsVisible(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)', justifyContent: 'center', alignItems: 'center' }}>
          <View className="bg-white rounded-2xl w-5/6 overflow-hidden">
            <View className="bg-slate-50 px-5 py-4 border-b border-slate-100 flex-row justify-between items-center">
              <Text className="text-slate-800 font-extrabold text-lg">Help & Support</Text>
              <TouchableOpacity onPress={() => setSupportOptionsVisible(false)} className="p-1 rounded-full bg-slate-200">
                <LucideIcon name="X" size={16} color="#64748b" />
              </TouchableOpacity>
            </View>
            <View className="p-5">
              <TouchableOpacity
                className="flex-row items-center bg-primary-50/50 p-4 rounded-xl border border-[#083281] mb-3 active:bg-[#083281]/50"
                onPress={() => {
                  setSupportOptionsVisible(false);
                  navigation.navigate('LiveChat');
                }}
              >
                <View className="bg-[#083281] w-10 h-10 rounded-full items-center justify-center mr-4 shadow-sm shadow-blue-500/20">
                  <LucideIcon name="MessageSquare" size={20} color="#ffffff" />
                </View>
                <View className="flex-1">
                  <Text className="text-slate-800 font-extrabold text-sm mb-0.5">Live Support Chat</Text>
                  <Text className="text-slate-500 font-medium text-xs">Chat directly with our support team</Text>
                </View>
                <LucideIcon name="ChevronRight" size={18} color="#94a3b8" />
              </TouchableOpacity>

              <TouchableOpacity
                className="flex-row items-center bg-orange-50/50 p-4 rounded-xl border border-orange-100 active:bg-orange-100/50"
                onPress={() => {
                  setSupportOptionsVisible(false);
                  setTicketModalVisible(true);
                }}
              >
                <View className="bg-orange-500 w-10 h-10 rounded-full items-center justify-center mr-4 shadow-sm shadow-orange-500/20">
                  <LucideIcon name="FileText" size={20} color="#ffffff" />
                </View>
                <View className="flex-1">
                  <Text className="text-slate-800 font-extrabold text-sm mb-0.5">Raise a Ticket</Text>
                  <Text className="text-slate-500 font-medium text-xs">Submit an issue for review</Text>
                </View>
                <LucideIcon name="ChevronRight" size={18} color="#94a3b8" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <SupportTicketModal
        visible={ticketModalVisible}
        onClose={() => setTicketModalVisible(false)}
        userId={useStore.getState().user?.id}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  mapContainer: { width: '100%', height: '100%' },
  floatingPanel: { shadowColor: '#0f172a', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.08, shadowRadius: 16, elevation: 8 },
  chatModalContainer: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, height: '65%', shadowColor: '#0f172a', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.08, shadowRadius: 10, elevation: 10 },
  chatModalHeader: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' },
  chatModalTitle: { fontSize: 16, fontWeight: '800', color: '#1e293b' },
  chatInputRow: { flexDirection: 'row', padding: 12, borderTopWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' },
  chatInputText: { flex: 1, backgroundColor: '#f8fafc', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10 },
  chatSendBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }
});

export default LiveTrackingScreen;
