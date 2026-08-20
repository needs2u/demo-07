import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet, Alert, Linking, Modal, FlatList, KeyboardAvoidingView, Platform, TextInput, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { LucideIcon } from '../components/LucideIcon';
import PlatformMap from '../components/PlatformMap';
import apiClient, { SOCKET_URL } from '../api/client';
import { useNavigation, useRoute } from '@react-navigation/native';
import io from 'socket.io-client';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import * as Location from 'expo-location';
import CancelBookingModal from '../components/CancelBookingModal';
import SupportTicketModal from '../components/SupportTicketModal';
import { useResponsive } from '../lib/useResponsive';

export const LiveTrackingScreen: React.FC<RootStackScreenProps<'LiveTracking'>> = ({ route, navigation }) => {
  const { width: screenWidth, height: screenHeight, spacing, layout, typography, isTablet } = useResponsive();
  const { bookingId } = route.params;
  const { bookings, updateBookingStatus, userCoordinates, loadBookings, cart } = useStore();
  const { t } = useTranslation();
  
  // mapRef is only used on native for fitToCoordinates; null on web
  const mapRef = useRef<any>(null);
  const fallbackStartMs = useRef(Date.now());
  const [fetchedBooking, setFetchedBooking] = useState<any>(null);

  useEffect(() => {
    if (typeof loadBookings === 'function') loadBookings();
    const fetchSpecificBooking = async () => {
      try {
        const res = await apiClient.get(`/bookings/${bookingId}`);
        if (res.data) setFetchedBooking(res.data);
      } catch (e) {
        try {
          const allRes = await apiClient.get('/bookings');
          const found = (allRes.data || []).find((b: any) => b.id === bookingId);
          if (found) setFetchedBooking(found);
        } catch (err) {}
      }
    };
    fetchSpecificBooking();
  }, [bookingId]);

  const initialBooking = (route.params as any)?.initialBooking;
  const booking = fetchedBooking || initialBooking || bookings.find((b) => b.id === bookingId);

  // If booking not found, create a fallback so the screen renders
  const resolvedBooking = booking ?? {
    id: bookingId,
    status: 'Pending',
    address: 'Your Service Address',
    userAddress: 'Your Service Address',
    etaMinutes: 12,
    startOtp: null,
    lat: userCoordinates?.latitude || 17.4400,
    lng: userCoordinates?.longitude || 78.3800,
    worker: { name: 'Service Partner', avatar: '👨‍🔧', profession: 'Service Professional' },
    workerId: null,
    subcategory: { name: 'Service', price: 0 },
    totalAmount: 0,
    baseAmount: 0,
    startedAt: null,
  };

  const [workerLocation, setWorkerLocation] = useState({ 
    latitude: booking?.worker?.lat || 17.4474, 
    longitude: booking?.worker?.lng || 78.3762 
  });
  const [userLocation, setUserLocation] = useState(
    booking?.lat && booking?.lng 
      ? { latitude: booking.lat, longitude: booking.lng }
      : (userCoordinates || { latitude: 17.4400, longitude: 78.3800 })
  );
  const [pulseScale, setPulseScale] = useState(1);
  const socketRef = React.useRef<any>(null);

  // Automatically fit map view to show both customer and worker (native only)
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (mapRef.current && workerLocation && userLocation) {
      const timeoutId = setTimeout(() => {
        try {
          mapRef.current?.fitToCoordinates([
            { latitude: userLocation.latitude, longitude: userLocation.longitude },
            { latitude: workerLocation.latitude, longitude: workerLocation.longitude }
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
  }, [workerLocation, userLocation]);

  // Chat States
  const [chatModalVisible, setChatModalVisible] = useState(false);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [unreadMessages, setUnreadMessages] = useState(0);
  const chatModalVisibleRef = useRef(chatModalVisible);
  useEffect(() => { chatModalVisibleRef.current = chatModalVisible; }, [chatModalVisible]);

  // WIP and Payment States
  const [liveBookingStatus, setLiveBookingStatus] = useState<any>(booking?.status || 'Pending');
  const [elapsedTime, setElapsedTime] = useState(0);
  const [serverTimeOffset, setServerTimeOffset] = useState(0);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    const syncTime = async () => {
      try {
        const start = Date.now();
        const res = await apiClient.get('/bookings');
        const end = Date.now();
        const latency = (end - start) / 2;
        const serverDateHeader = res.headers?.date || res.headers?.Date;
        if (serverDateHeader) {
          const serverMs = new Date(serverDateHeader).getTime() + latency;
          setServerTimeOffset(Date.now() - serverMs);
        }
      } catch (err) {
        console.warn('Failed to sync server time:', err);
      }
    };
    syncTime();
  }, []);

  const [paymentSheetVisible, setPaymentSheetVisible] = useState(resolvedBooking?.status === 'PaymentPending');
  const [cashWaiting, setCashWaiting] = useState(false);
  
  const [supportOptionsVisible, setSupportOptionsVisible] = useState(false);
  const [ticketModalVisible, setTicketModalVisible] = useState(false);
  const [issueModalVisible, setIssueModalVisible] = useState(false);
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  // Polling fallback to ensure status stays up to date
  useEffect(() => {
    let interval: NodeJS.Timeout;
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

  // Handle status transitions
  useEffect(() => {
    if (liveBookingStatus === 'PaymentPending') {
      setPaymentSheetVisible(true);
    } else if (liveBookingStatus === 'Completed') {
      setPaymentSheetVisible(false);
    }
  }, [liveBookingStatus, bookingId, navigation]);

  useEffect(() => {
    const isMock = typeof bookingId === 'string' && bookingId.startsWith('MOCK');
    if (isMock) return; // skip socket setup for mock bookings
    let socket: any = null;
    let locationSubscription: any = null;
    let progressTimer: NodeJS.Timeout;
    let interval: NodeJS.Timeout;

    try {
      const workerId = resolvedBooking.workerId?._id || resolvedBooking.workerId || 'mock-worker-123';
      socket = io(SOCKET_URL, { timeout: 5000, reconnectionAttempts: 2 });
      socketRef.current = socket;

      const startTracking = async () => {
        try {
          let { status } = await Location.requestForegroundPermissionsAsync();
          if (status !== 'granted') return;
          let loc: any;
          try { loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }); }
          catch (e) { loc = await Location.getLastKnownPositionAsync({}); }
          if (!loc) return;
          setUserLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
          socket?.emit('customer_location_update', { bookingId, lat: loc.coords.latitude, lng: loc.coords.longitude });
        } catch (e) { console.warn('Location error:', e); }
      };

      socket.on('connect', () => {
        socket.emit('join_tracking_room', bookingId);
        socket.emit('join_booking_chat', bookingId);
        startTracking();
        fetch(`${SOCKET_URL}/api/chat/booking/${bookingId}`)
          .then(res => res.json())
          .then(data => { if (Array.isArray(data)) setChatMessages(data); })
          .catch(() => {});
      });

      socket.on(`worker_location_${bookingId}`, (data: { lat: number, lng: number }) => {
        if (data.lat && data.lng) setWorkerLocation({ latitude: data.lat, longitude: data.lng });
      });

      socket.on(`location_changed_${workerId}`, (data: { lat: number, lng: number }) => {
        if (data.lat && data.lng) setWorkerLocation({ latitude: data.lat, longitude: data.lng });
      });

      socket.on('receive_booking_message', (message: any) => {
        setChatMessages(prev => [...prev, message]);
        if (!chatModalVisibleRef.current) setUnreadMessages(prev => prev + 1);
      });

      socket.on(`booking_status_updated_${bookingId}`, (data: any) => {
        const newStatus = typeof data === 'string' ? data : data.status;
        setLiveBookingStatus(newStatus);
        updateBookingStatus(bookingId, newStatus as any);
        if (data.startedAt) {
          const currentBooking = useStore.getState().bookings.find(b => b.id === bookingId);
          if (currentBooking) currentBooking.startedAt = data.startedAt;
        }
      });

      const isJobStartedStatus = ['InProgress', 'In Progress', 'Ongoing', 'WorkStarted', 'JobStarted', 'Started'].includes(liveBookingStatus);
      if (isJobStartedStatus) {
        const updateTimer = () => {
          const currentBooking = useStore.getState().bookings.find(b => b.id === bookingId);
          const bookingStart = currentBooking?.startedAt || resolvedBooking?.startedAt;
          let elapsedSecs = 0;
          if (bookingStart) {
            const startMs = new Date(bookingStart).getTime();
            const currentMs = Date.now() - serverTimeOffset;
            elapsedSecs = Math.floor((currentMs - startMs) / 1000);
          } else {
            const startMs = fallbackStartMs.current;
            elapsedSecs = Math.floor((Date.now() - startMs) / 1000);
          }
          setElapsedTime(Math.max(0, elapsedSecs));
        };
        updateTimer();
        progressTimer = setInterval(updateTimer, 1000);
      }

      interval = setInterval(() => setPulseScale(prev => prev === 1 ? 1.2 : 1), 1000);
    } catch (e) {
      console.warn('Socket setup error (non-critical):', e);
    }

    return () => {
      if (interval) clearInterval(interval);
      if (progressTimer) clearInterval(progressTimer);
      if (locationSubscription) locationSubscription?.remove?.();
      try { socket?.disconnect?.(); } catch (_) {}
    };
  }, [bookingId, booking, liveBookingStatus, navigation, updateBookingStatus]);

  const workerName = resolvedBooking.workerId?.name || resolvedBooking.worker?.name || 'Service Partner';
  const workerAvatar = resolvedBooking.workerId?.avatar || resolvedBooking.worker?.avatar || '👨‍🔧';
  const workerProfession = resolvedBooking.workerId?.profession || resolvedBooking.worker?.profession || 'Service Professional';
  const phoneToCall = (resolvedBooking.workerId as any)?.phone || (resolvedBooking.worker as any)?.phone || (resolvedBooking.workerId as any)?.phoneNumber || (resolvedBooking.worker as any)?.phoneNumber || '';

  const handleReloadWorker = () => { if (socketRef.current) socketRef.current.emit('request_worker_coordinate_refresh', { bookingId }); };
  const handleCallWorker = () => {
    if (!resolvedBooking.workerId && !resolvedBooking.worker) { Alert.alert('Error', 'Worker details not available'); return; }
    const targetId = (resolvedBooking.workerId as any)?._id || (resolvedBooking.workerId as any)?.id || (resolvedBooking.worker as any)?.id || (resolvedBooking.worker as any)?._id || '';
    navigation.navigate('InAppCall', { targetId, bookingId });
  };
  const handleSendChatMessage = () => {
    if (!chatInput.trim() || !socketRef.current) return;
    socketRef.current.emit('send_booking_message', { bookingId: bookingId, text: chatInput.trim(), senderRole: 'user', timestamp: new Date().toISOString() });
    setChatInput('');
  };

  const getWorkerIconInfo = (serviceName: string) => {
    const defaultInfo = { name: 'Wrench', color: '#083281', bg: '#f5f3ff' };
    if (!serviceName) return defaultInfo;
    const nameLower = serviceName.toLowerCase();
    if (nameLower.includes('plumb')) return { name: 'Droplet', color: '#0284c7', bg: '#f0f9ff' };
    if (nameLower.includes('electr')) return { name: 'Zap', color: '#ea580c', bg: '#fff7ed' };
    if (nameLower.includes('clean')) return { name: 'Sparkles', color: '#db2777', bg: '#fdf2f8' };
    if (nameLower.includes('paint')) return { name: 'Palette', color: '#16a34a', bg: '#f0fdf4' };
    return defaultInfo;
  };

  const getIssueCategories = (serviceName: string) => {
    const defaultIssues = ['Delay in starting', 'Professional behavior issue', 'Requested extra charges', 'Materials unavailable'];
    if (!serviceName) return defaultIssues;
    const nameLower = serviceName.toLowerCase();
    if (nameLower.includes('plumb')) return ['Tap still leaking after fix', 'Water pressure is low', 'Incomplete work installation', ...defaultIssues];
    if (nameLower.includes('electr')) return ['Sparking / short circuit check', 'Incomplete wiring work', 'Switch still not working', ...defaultIssues];
    return defaultIssues;
  };

  const handleRaiseIssue = (issue: string) => { Alert.alert('Issue Raised', `Your support ticket for "${issue}" has been registered. Our manager will call you in 5 minutes.`, [{ text: 'OK', onPress: () => setIssueModalVisible(false) }]); };
  const handleCancelBooking = async (reason: string) => {
    setIsCancelling(true);
    try { await useStore.getState().cancelBooking(bookingId, reason); setCancelModalVisible(false); Alert.alert('Cancelled', 'Your booking request was cancelled successfully.'); navigation.goBack(); } 
    catch (e) { Alert.alert('Error', 'Could not cancel booking at this time.'); } 
    finally { setIsCancelling(false); }
  };  
  const cardWidth = Math.min(screenWidth - 32, 540);
  const cardLeft = Math.max(16, (screenWidth - cardWidth) / 2);

  const totalAmount = resolvedBooking?.totalAmount ?? resolvedBooking?.finalAmount ?? resolvedBooking?.baseAmount ?? 0;
  const baseRate = (resolvedBooking as any)?.baseAmount ?? (resolvedBooking as any)?.base_rate ?? (totalAmount > 0 ? totalAmount : 0);
  const convenienceFee = (resolvedBooking as any)?.convenienceFee ?? (resolvedBooking as any)?.convenience_fee ?? 0;
  const gstAmount = (resolvedBooking as any)?.taxAmount ?? (resolvedBooking as any)?.gst ?? 0;
  const discountAmount = (resolvedBooking as any)?.discountAmount ?? (resolvedBooking as any)?.discount ?? 0;
  const displayAddress = resolvedBooking?.address || (resolvedBooking as any)?.userAddress || 'Service Location';
  const displayDateTime = (resolvedBooking as any)?.date 
    ? `${(resolvedBooking as any).date}${(resolvedBooking as any).time ? ` · ${(resolvedBooking as any).time}` : ''}`
    : 'Scheduled Service';

  return (
    <SafeAreaView className="flex-1 bg-white relative" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <View className="bg-white border-b border-slate-100 z-20">
        <View 
          style={{
            maxWidth: 1200,
            width: '100%',
            alignSelf: 'center',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 20,
            paddingVertical: 14,
          }}
        >
          <TouchableOpacity 
            className="bg-slate-50 p-2.5 rounded-full border border-slate-100 active:scale-95" 
            onPress={() => navigation.navigate('Main', { screen: 'HomeTab' })}
          >
            <LucideIcon name="ArrowLeft" size={18} color="#1e293b" />
          </TouchableOpacity>
          <Text className="text-slate-800 font-extrabold text-lg flex-1 text-center">{t('track_booking')}</Text>
          
          <View className="flex-row items-center space-x-2 gap-2">
            <TouchableOpacity 
              className="bg-slate-50 p-2.5 rounded-full border border-slate-100 active:scale-95" 
              onPress={() => setSupportOptionsVisible(true)}
            >
              <LucideIcon name="Headphones" size={18} color="#083281" />
            </TouchableOpacity>
            <TouchableOpacity 
              className="bg-slate-50 p-2.5 rounded-full border border-slate-100 active:scale-95" 
              onPress={() => navigation.navigate('Cart')}
            >
              <LucideIcon name="ShoppingCart" size={18} color="#083281" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {screenWidth < 768 ? (
        // Mobile Layout: Floating cards on top of full-screen map
        <View className="flex-1 relative overflow-hidden" style={styles.mapContainer}>
          <PlatformMap
            latitude={(userLocation.latitude + workerLocation.latitude) / 2}
            longitude={(userLocation.longitude + workerLocation.longitude) / 2}
            latitudeDelta={0.02}
            longitudeDelta={0.02}
            style={{ width: '100%', height: '100%' }}
            markers={[
              { latitude: userLocation.latitude, longitude: userLocation.longitude, title: 'My Location', description: 'Your service address', color: 'blue' },
              ...(resolvedBooking?.status && resolvedBooking.status.toLowerCase() !== 'pending' ? [{ latitude: workerLocation.latitude, longitude: workerLocation.longitude, title: workerName, description: 'Service Partner', color: 'green' }] : []),
            ]}
            route={resolvedBooking?.status && resolvedBooking.status.toLowerCase() !== 'pending' ? {
              origin: workerLocation,
              destination: userLocation,
              color: '#083281',
            } : undefined}
            zoom={14}
            addressText={resolvedBooking?.address || (resolvedBooking as any)?.userAddress || ''}
          />
          
          {/* Floating Map Actions */}
          <View style={{ position: 'absolute', right: Math.max(16, cardLeft), bottom: 240, zIndex: 15, gap: 10 }}>
            <TouchableOpacity 
              style={styles.mapControlBtn}
              onPress={handleReloadWorker}
              activeOpacity={0.8}
            >
              <LucideIcon name="RefreshCw" size={18} color="#083281" />
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.mapControlBtn}
              onPress={() => { 
                if (mapRef.current) {
                  mapRef.current.animateToRegion({ latitude: userLocation.latitude, longitude: userLocation.longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 1000); 
                }
              }}
              activeOpacity={0.8}
            >
              <LucideIcon name="LocateFixed" size={18} color="#083281" />
            </TouchableOpacity>
          </View>

          {/* Floating Top Panel Card */}
          <View 
            style={[
              styles.floatingPanel, 
              { 
                position: 'absolute',
                top: 16, 
                left: cardLeft,
                width: cardWidth,
                backgroundColor: '#ffffff',
                borderRadius: 24,
                paddingHorizontal: 18,
                paddingVertical: 14,
                borderWidth: 1,
                borderColor: '#f1f5f9',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                zIndex: 20,
                elevation: 4,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.08,
                shadowRadius: 8,
              }
            ]}
          >
            <View style={{ flex: 1, paddingRight: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 2 }}>
                <View style={{ width: 8, height: 8, backgroundColor: '#083281', borderRadius: 4, marginRight: 6 }} />
                <Text style={{ fontSize: 13, fontWeight: '800', color: '#0f172a' }}>
                  {t(liveBookingStatus) || liveBookingStatus}
                </Text>
              </View>
              {/* Service Name */}
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#0f172a', marginTop: 1 }} numberOfLines={1}>
                {(resolvedBooking as any)?.serviceName || (resolvedBooking as any)?.subcategoryName || (resolvedBooking as any)?.serviceType || (resolvedBooking as any)?.subcategory?.name || 'Home Service'}
              </Text>
              <Text style={{ fontSize: 11, fontWeight: '600', color: '#64748b', marginTop: 2 }} numberOfLines={1}>
                Booking ID: {String(resolvedBooking?.id || bookingId).substring(0, 24)}...
              </Text>
            </View>
            <View style={{ backgroundColor: '#ffffff', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: '#cbd5e1' }}>
              <Text style={{ color: '#083281', fontSize: 12, fontWeight: '800' }}>
                {resolvedBooking?.etaMinutes || 12} {t('mins') || 'Mins'}
              </Text>
            </View>
          </View>

          {/* Floating Bottom Card */}
          <View 
            style={[
              styles.floatingPanel, 
              { 
                position: 'absolute',
                bottom: 20,
                left: cardLeft,
                width: cardWidth,
                backgroundColor: '#ffffff',
                borderRadius: 28,
                paddingHorizontal: 20,
                paddingVertical: 18,
                borderWidth: 1,
                borderColor: '#f1f5f9',
                zIndex: 20,
                elevation: 6,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.1,
                shadowRadius: 12,
              }
            ]}
          >
            {liveBookingStatus?.toLowerCase() === 'pending' ? (
              <View style={{ alignItems: 'center', width: '100%' }}>
                {/* Search Icon */}
                <View style={{ width: 54, height: 54, backgroundColor: '#f0f7ff', borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
                  <LucideIcon name="Search" size={24} color="#083281" />
                </View>
                
                <Text style={{ fontSize: 18, fontWeight: '800', color: '#0f172a', textAlign: 'center', marginBottom: 4 }}>
                  {t('finding_partners') || 'Finding Partners...'}
                </Text>
                
                <TouchableOpacity 
                  onPress={() => setCancelModalVisible(true)}
                  activeOpacity={0.8}
                  style={{ marginBottom: 16 }}
                >
                  <Text style={{ color: '#ef4444', fontWeight: '700', fontSize: 13 }}>
                    {t('cancel_request') || 'Cancel Request'}
                  </Text>
                </TouchableOpacity>

                {/* Service Name & Price Row */}
                <View style={{ width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingTop: 12, borderTopWidth: 1, borderTopColor: '#f1f5f9' }}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={{ fontSize: 16, fontWeight: '800', color: '#0f172a' }}>
                      {(resolvedBooking as any)?.serviceName || (resolvedBooking as any)?.serviceType || (resolvedBooking as any)?.subcategoryName || 'Home Service'}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: '#64748b', marginTop: 2 }}>
                      {(resolvedBooking as any)?.subcategoryName || (resolvedBooking as any)?.serviceType || (resolvedBooking as any)?.subcategory?.name || 'Deep Cleaning'}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 18, fontWeight: '800', color: '#059669' }}>
                      ₹{totalAmount}
                    </Text>
                    <View style={{ backgroundColor: '#ecfdf5', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, marginTop: 4, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#a7f3d0' }}>
                      <Text style={{ fontSize: 10, fontWeight: '800', color: '#059669', textTransform: 'uppercase' }}>
                        ◫ {resolvedBooking?.paymentMethod || 'CASH'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* View Details / Hide Details Toggle */}
                <TouchableOpacity 
                  onPress={() => setShowDetails(!showDetails)}
                  activeOpacity={0.8}
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 12, paddingVertical: 4 }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#083281', marginRight: 4 }}>
                    {showDetails ? 'Hide Details' : 'View Details'}
                  </Text>
                  <LucideIcon name={showDetails ? 'ChevronUp' : 'ChevronDown'} size={14} color="#083281" />
                </TouchableOpacity>

                {/* Expanded Details Breakdown Box */}
                {showDetails && (
                  <View style={{ width: '100%', backgroundColor: '#f8fafc', borderRadius: 16, padding: 14, marginTop: 12, borderWidth: 1, borderColor: '#e2e8f0' }}>
                    {/* Location Row */}
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 }}>
                      <LucideIcon name="MapPin" size={14} color="#64748b" style={{ marginTop: 2, marginRight: 8 }} />
                      <Text style={{ flex: 1, fontSize: 12, fontWeight: '600', color: '#334155', lineHeight: 17 }} numberOfLines={2}>
                        {displayAddress}
                      </Text>
                    </View>

                    {/* Date & Time Row */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
                      <LucideIcon name="Calendar" size={14} color="#64748b" style={{ marginRight: 8 }} />
                      <Text style={{ fontSize: 12, fontWeight: '600', color: '#334155' }}>
                        {displayDateTime}
                      </Text>
                    </View>

                    {/* Price Breakdown */}
                    <View style={{ borderTopWidth: 1, borderTopColor: '#e2e8f0', paddingTop: 10, gap: 8 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 12, color: '#64748b', fontWeight: '500' }}>Base Rate</Text>
                        <Text style={{ fontSize: 12, color: '#1e293b', fontWeight: '600' }}>₹{baseRate}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 12, color: '#64748b', fontWeight: '500' }}>Convenience Fee</Text>
                        <Text style={{ fontSize: 12, color: '#1e293b', fontWeight: '600' }}>₹{convenienceFee}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 12, color: '#64748b', fontWeight: '500' }}>GST</Text>
                        <Text style={{ fontSize: 12, color: '#1e293b', fontWeight: '600' }}>₹{gstAmount}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 12, color: '#059669', fontWeight: '600' }}>Discount</Text>
                        <Text style={{ fontSize: 12, color: '#059669', fontWeight: '700' }}>-₹{discountAmount}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#e2e8f0', paddingTop: 8, marginTop: 2 }}>
                        <Text style={{ fontSize: 13, fontWeight: '800', color: '#0f172a' }}>Total Amount</Text>
                        <Text style={{ fontSize: 14, fontWeight: '800', color: '#059669' }}>₹{totalAmount}</Text>
                      </View>
                    </View>
                  </View>
                )}
              </View>
            ) : ['InProgress', 'In Progress', 'Ongoing', 'WorkStarted', 'JobStarted', 'Started'].includes(liveBookingStatus) ? (
              <View className="items-center py-2">
                <View style={{ backgroundColor: '#eff6ff', paddingHorizontal: 14, paddingVertical: 5, borderRadius: 20, marginBottom: 8, borderWidth: 1, borderColor: '#bfdbfe' }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#083281' }}>⚡ Service In Progress</Text>
                </View>
                <Text style={{ fontSize: 36, fontWeight: '800', color: '#083281', letterSpacing: 2 }}>
                  {String(Math.floor(Math.max(0, elapsedTime) / 60)).padStart(2, '0')}:{String(Math.max(0, elapsedTime) % 60).padStart(2, '0')}
                </Text>
                <Text style={{ fontSize: 13, color: '#475569', marginTop: 6, fontWeight: '600' }}>
                  Started at: {
                    (resolvedBooking?.startedAt || useStore.getState().bookings.find(b => b.id === bookingId)?.startedAt)
                      ? new Date(resolvedBooking?.startedAt || useStore.getState().bookings.find(b => b.id === bookingId)!.startedAt!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })
                      : new Date(fallbackStartMs.current).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })
                  }
                </Text>
                <TouchableOpacity className="mt-4 bg-red-50/50 py-3.5 px-4 w-full rounded-2xl items-center border border-red-100" onPress={() => setCancelModalVisible(true)}>
                  <Text className="text-red-500 font-bold">Cancel Service</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View>
                {(liveBookingStatus === 'Accepted' || liveBookingStatus === 'Enroute' || liveBookingStatus === 'Arrived') && resolvedBooking?.startOtp ? (
                  <View className="bg-primary-50 border border-[#083281]/30 rounded-2xl p-3 mb-4 items-center">
                    <Text className="text-slate-500 font-bold text-xs uppercase tracking-wider">Share OTP to Start Service</Text>
                    <Text className="text-[#083281] font-black text-2xl mt-0.5 tracking-[4px]">{resolvedBooking.startOtp}</Text>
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
                    <View className="flex-1"><Text className="text-slate-800 font-extrabold text-base">{workerName}</Text></View>
                  </View>
                  <View className="flex-row items-center space-x-2">
                    <TouchableOpacity className="bg-slate-50 p-3 rounded-full border border-slate-200/80 active:scale-90" onPress={handleCallWorker}><LucideIcon name="Phone" size={18} color="#1e293b" /></TouchableOpacity>
                    <TouchableOpacity className="bg-slate-50 p-3 rounded-full border border-slate-200/80 relative active:scale-90" onPress={() => { setChatModalVisible(true); setUnreadMessages(0); }}><LucideIcon name="MessageSquare" size={18} color="#083281" /></TouchableOpacity>
                  </View>
                </View>

                {(liveBookingStatus === 'Completed' || liveBookingStatus === 'Resolved') ? (
                  <View style={{ gap: 10, marginTop: 16, width: '100%' }}>
                    <TouchableOpacity 
                      className="bg-white py-3.5 rounded-2xl items-center border border-[#083281] active:scale-[0.99] active:bg-slate-50" 
                      onPress={() => {
                        if (navigation.canGoBack()) {
                          navigation.goBack();
                        } else {
                          navigation.navigate('Main', { screen: 'HomeTab' });
                        }
                      }}
                    >
                      <Text className="text-[#083281] font-bold text-sm">Back</Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                      className="bg-[#083281] py-3.5 rounded-2xl items-center shadow-sm active:scale-[0.99]" 
                      onPress={() => navigation.navigate('Main', { screen: 'HomeTab' })}
                    >
                      <Text className="text-white font-bold text-sm">Return to Home</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity className="mt-4 bg-white py-3.5 rounded-2xl items-center border border-red-200 shadow-sm active:scale-[0.99] active:bg-slate-50" onPress={() => setCancelModalVisible(true)}><Text className="text-red-500 font-bold text-sm">Cancel Booking</Text></TouchableOpacity>
                )}
              </View>
            )}
          </View>
        </View>
      ) : (
        // Desktop / Laptop Split Screen Layout
        <View style={{ flex: 1, flexDirection: 'row', backgroundColor: '#f8fafc' }}>
          {/* Left Panel Sidebar */}
          <View style={{ width: 440, backgroundColor: '#ffffff', borderRightWidth: 1, borderRightColor: '#e2e8f0', padding: 24, shadowColor: '#0f172a', shadowOffset: { width: 4, height: 0 }, shadowOpacity: 0.03, shadowRadius: 10, elevation: 2 }}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
              
              {/* Top Panel Replica */}
              <View style={{ backgroundColor: '#f8fafc', borderRadius: 20, padding: 18, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 20 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#083281', marginRight: 8 }} />
                    <Text style={{ fontSize: 15, fontWeight: '800', color: '#1e293b' }}>{t(liveBookingStatus) || liveBookingStatus}</Text>
                  </View>
                  <View style={{ backgroundColor: '#eff6ff', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#083281' }}>{resolvedBooking?.etaMinutes || 12} Mins</Text>
                  </View>
                </View>
                {/* Service Name */}
                {((resolvedBooking as any)?.serviceName || (resolvedBooking as any)?.serviceType || (resolvedBooking as any)?.subcategory?.name) ? (
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#1e293b', marginTop: 8 }} numberOfLines={1}>
                    {(resolvedBooking as any)?.serviceName || (resolvedBooking as any)?.serviceType || (resolvedBooking as any)?.subcategory?.name}
                  </Text>
                ) : null}
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#94a3b8', marginTop: 6 }}>
                  Booking ID: {resolvedBooking?.id}
                  { (resolvedBooking?.startedAt || useStore.getState().bookings.find(b => b.id === bookingId)?.startedAt) ? ` • Started ${new Date(resolvedBooking?.startedAt || useStore.getState().bookings.find(b => b.id === bookingId)!.startedAt!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}` : '' }
                </Text>
              </View>

              {/* Bottom Panel Replica */}
              <View style={{ backgroundColor: '#ffffff', borderRadius: 24, padding: 22, borderWidth: 1, borderColor: '#e2e8f0' }}>
                {liveBookingStatus?.toLowerCase() === 'pending' ? (
                  <View style={{ alignItems: 'center', paddingVertical: 6 }}>
                    <View style={{ width: 56, height: 56, borderRadius: 20, backgroundColor: '#f0f7ff', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                      <LucideIcon name="Search" size={26} color="#083281" />
                    </View>
                    <Text style={{ fontSize: 18, fontWeight: '800', color: '#1e293b', marginBottom: 4 }}>Finding Partners...</Text>
                    <TouchableOpacity style={{ marginBottom: 16 }} onPress={() => setCancelModalVisible(true)}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: '#ef4444' }}>Cancel Request</Text>
                    </TouchableOpacity>

                    {/* Service Name & Price Row */}
                    <View style={{ width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingTop: 12, borderTopWidth: 1, borderTopColor: '#f1f5f9' }}>
                      <View style={{ flex: 1, paddingRight: 10 }}>
                        <Text style={{ fontSize: 16, fontWeight: '800', color: '#0f172a' }}>
                          {(resolvedBooking as any)?.serviceName || (resolvedBooking as any)?.serviceType || (resolvedBooking as any)?.subcategoryName || 'Home Service'}
                        </Text>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: '#64748b', marginTop: 2 }}>
                          {(resolvedBooking as any)?.subcategoryName || (resolvedBooking as any)?.serviceType || (resolvedBooking as any)?.subcategory?.name || 'Deep Cleaning'}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={{ fontSize: 18, fontWeight: '800', color: '#059669' }}>
                          ₹{totalAmount}
                        </Text>
                        <View style={{ backgroundColor: '#ecfdf5', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, marginTop: 4, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#a7f3d0' }}>
                          <Text style={{ fontSize: 10, fontWeight: '800', color: '#059669', textTransform: 'uppercase' }}>
                            ◫ {resolvedBooking?.paymentMethod || 'CASH'}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* View Details / Hide Details Toggle */}
                    <TouchableOpacity 
                      onPress={() => setShowDetails(!showDetails)}
                      activeOpacity={0.8}
                      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 12, paddingVertical: 4 }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#083281', marginRight: 4 }}>
                        {showDetails ? 'Hide Details' : 'View Details'}
                      </Text>
                      <LucideIcon name={showDetails ? 'ChevronUp' : 'ChevronDown'} size={14} color="#083281" />
                    </TouchableOpacity>

                    {/* Expanded Details Breakdown Box */}
                    {showDetails && (
                      <View style={{ width: '100%', backgroundColor: '#f8fafc', borderRadius: 16, padding: 14, marginTop: 12, borderWidth: 1, borderColor: '#e2e8f0' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 }}>
                          <LucideIcon name="MapPin" size={14} color="#64748b" style={{ marginTop: 2, marginRight: 8 }} />
                          <Text style={{ flex: 1, fontSize: 12, fontWeight: '600', color: '#334155', lineHeight: 17 }} numberOfLines={2}>
                            {displayAddress}
                          </Text>
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
                          <LucideIcon name="Calendar" size={14} color="#64748b" style={{ marginRight: 8 }} />
                          <Text style={{ fontSize: 12, fontWeight: '600', color: '#334155' }}>
                            {displayDateTime}
                          </Text>
                        </View>

                        <View style={{ borderTopWidth: 1, borderTopColor: '#e2e8f0', paddingTop: 10, gap: 8 }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                            <Text style={{ fontSize: 12, color: '#64748b', fontWeight: '500' }}>Base Rate</Text>
                            <Text style={{ fontSize: 12, color: '#1e293b', fontWeight: '600' }}>₹{baseRate}</Text>
                          </View>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                            <Text style={{ fontSize: 12, color: '#64748b', fontWeight: '500' }}>Convenience Fee</Text>
                            <Text style={{ fontSize: 12, color: '#1e293b', fontWeight: '600' }}>₹{convenienceFee}</Text>
                          </View>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                            <Text style={{ fontSize: 12, color: '#64748b', fontWeight: '500' }}>GST</Text>
                            <Text style={{ fontSize: 12, color: '#1e293b', fontWeight: '600' }}>₹{gstAmount}</Text>
                          </View>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                            <Text style={{ fontSize: 12, color: '#059669', fontWeight: '600' }}>Discount</Text>
                            <Text style={{ fontSize: 12, color: '#059669', fontWeight: '700' }}>-₹{discountAmount}</Text>
                          </View>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#e2e8f0', paddingTop: 8, marginTop: 2 }}>
                            <Text style={{ fontSize: 13, fontWeight: '800', color: '#0f172a' }}>Total Amount</Text>
                            <Text style={{ fontSize: 14, fontWeight: '800', color: '#059669' }}>₹{totalAmount}</Text>
                          </View>
                        </View>
                      </View>
                    )}
                  </View>
                ) : ['InProgress', 'In Progress', 'Ongoing', 'WorkStarted', 'JobStarted', 'Started'].includes(liveBookingStatus) ? (
                  <View style={{ alignItems: 'center', paddingVertical: 10 }}>
                    <View style={{ backgroundColor: '#eff6ff', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, marginBottom: 12, borderWidth: 1, borderColor: '#bfdbfe' }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#083281' }}>⚡ Service In Progress</Text>
                    </View>
                    <Text style={{ fontSize: 38, fontWeight: '900', color: '#083281', letterSpacing: 2 }}>
                      {String(Math.floor(Math.max(0, elapsedTime) / 60)).padStart(2, '0')}:{String(Math.max(0, elapsedTime) % 60).padStart(2, '0')}
                    </Text>
                    <Text style={{ fontSize: 13, color: '#475569', marginTop: 10, fontWeight: '600' }}>
                      Started at: {
                        (resolvedBooking?.startedAt || useStore.getState().bookings.find(b => b.id === bookingId)?.startedAt)
                          ? new Date(resolvedBooking?.startedAt || useStore.getState().bookings.find(b => b.id === bookingId)!.startedAt!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })
                          : new Date(fallbackStartMs.current).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })
                      }
                    </Text>
                    <TouchableOpacity style={{ width: '100%', paddingVertical: 14, backgroundColor: '#fef2f2', borderRadius: 14, alignItems: 'center', borderWidth: 1, borderColor: '#fee2e2', marginTop: 24 }} onPress={() => setCancelModalVisible(true)}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: '#ef4444' }}>Cancel Service</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View>
                    {(liveBookingStatus === 'Accepted' || liveBookingStatus === 'Enroute' || liveBookingStatus === 'Arrived') && resolvedBooking?.startOtp ? (
                      <View style={{ backgroundColor: '#eff6ff', borderRadius: 16, padding: 12, marginBottom: 18, alignItems: 'center', borderWidth: 1, borderColor: '#bfdbfe' }}>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.8 }}>Share OTP to Start Service</Text>
                        <Text style={{ fontSize: 24, fontWeight: '900', color: '#083281', letterSpacing: 3, marginTop: 4 }}>{resolvedBooking.startOtp}</Text>
                      </View>
                    ) : null}

                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 12 }}>
                        {workerAvatar && workerAvatar.startsWith('http') ? (
                          <Image source={{ uri: workerAvatar }} style={{ width: 48, height: 48, borderRadius: 12, marginRight: 12 }} />
                        ) : (
                          <View style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: '#eff6ff', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                            <Text style={{ fontSize: 24 }}>{workerAvatar || '👨‍🔧'}</Text>
                          </View>
                        )}
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 15, fontWeight: '800', color: '#1e293b' }} numberOfLines={1}>{workerName}</Text>
                          <Text style={{ fontSize: 11, fontWeight: '600', color: '#94a3b8', marginTop: 2 }}>{workerProfession}</Text>
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' }} onPress={handleCallWorker}>
                          <LucideIcon name="Phone" size={16} color="#1e293b" />
                        </TouchableOpacity>
                        <TouchableOpacity style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' }} onPress={() => { setChatModalVisible(true); setUnreadMessages(0); }}>
                          <LucideIcon name="MessageSquare" size={16} color="#083281" />
                        </TouchableOpacity>
                      </View>
                    </View>

                    {(liveBookingStatus === 'Completed' || liveBookingStatus === 'Resolved') ? (
                      <View style={{ gap: 10, marginTop: 20, width: '100%' }}>
                        <TouchableOpacity 
                          style={{ backgroundColor: '#ffffff', paddingVertical: 14, borderRadius: 14, alignItems: 'center', borderWidth: 1, borderColor: '#083281' }} 
                          onPress={() => {
                            if (navigation.canGoBack()) {
                              navigation.goBack();
                            } else {
                              navigation.navigate('Main', { screen: 'HomeTab' });
                            }
                          }}
                        >
                          <Text style={{ color: '#083281', fontWeight: '700', fontSize: 13 }}>Back</Text>
                        </TouchableOpacity>

                        <TouchableOpacity 
                          style={{ backgroundColor: '#083281', paddingVertical: 14, borderRadius: 14, alignItems: 'center' }} 
                          onPress={() => navigation.navigate('Main', { screen: 'HomeTab' })}
                        >
                          <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 13 }}>Return to Home</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <TouchableOpacity style={{ marginTop: 20, backgroundColor: '#ffffff', paddingVertical: 14, borderRadius: 14, alignItems: 'center', borderWidth: 1, borderColor: '#fee2e2' }} onPress={() => setCancelModalVisible(true)}>
                        <Text style={{ color: '#ef4444', fontWeight: '700', fontSize: 13 }}>Cancel Booking</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>

            </ScrollView>
          </View>

          {/* Right Panel Map */}
          <View style={{ flex: 1, position: 'relative' }}>
            <PlatformMap
              latitude={(userLocation.latitude + workerLocation.latitude) / 2}
              longitude={(userLocation.longitude + workerLocation.longitude) / 2}
              latitudeDelta={0.02}
              longitudeDelta={0.02}
              style={{ width: '100%', height: '100%' }}
              markers={[
                { latitude: userLocation.latitude, longitude: userLocation.longitude, title: 'My Location', description: 'Your service address', color: 'blue' },
                ...(resolvedBooking?.status && resolvedBooking.status !== 'Pending' ? [{ latitude: workerLocation.latitude, longitude: workerLocation.longitude, title: workerName, description: 'Service Partner', color: 'green' }] : []),
              ]}
              route={resolvedBooking?.status && resolvedBooking.status !== 'Pending' ? {
                origin: workerLocation,
                destination: userLocation,
                color: '#083281',
              } : undefined}
              zoom={14}
              addressText={resolvedBooking?.address || (resolvedBooking as any)?.userAddress || ''}
            />

            {/* Map actions */}
            <View style={{ position: 'absolute', right: 20, bottom: 20, zIndex: 15, gap: 10 }}>
              <TouchableOpacity style={styles.mapControlBtn} onPress={handleReloadWorker}>
                <LucideIcon name="RefreshCw" size={18} color="#083281" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.mapControlBtn} onPress={() => { if (mapRef.current) mapRef.current.animateToRegion({ latitude: userLocation.latitude, longitude: userLocation.longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 1000); }}>
                <LucideIcon name="LocateFixed" size={18} color="#083281" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      <Modal visible={chatModalVisible} animationType="slide" transparent={true}>
        <KeyboardAvoidingView style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.4)', justifyContent: 'flex-end' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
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
                className="flex-row items-center bg-primary-50/50 p-4 rounded-xl border border-[#083281]/20 mb-3 active:bg-primary-50"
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
  floatingPanel: { shadowColor: '#0f172a', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.12, shadowRadius: 20, elevation: 12 },
  mapControlBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e2e8f0', alignItems: 'center', justifyContent: 'center', shadowColor: '#0f172a', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 4 },
  chatModalContainer: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, height: '65%', shadowColor: '#0f172a', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.08, shadowRadius: 10, elevation: 10 },
  chatModalHeader: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' },
  chatModalTitle: { fontSize: 16, fontWeight: '800', color: '#1e293b' },
  chatInputRow: { flexDirection: 'row', padding: 12, borderTopWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' },
  chatInputText: { flex: 1, backgroundColor: '#f8fafc', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, outlineStyle: 'none' as any, outlineWidth: 0 as any, borderWidth: 0 as any },
  chatSendBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }
});

export default LiveTrackingScreen;
