import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { ActivityIndicator, Alert, AppState } from 'react-native';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import io from 'socket.io-client';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  TextInput, 
  Dimensions, 
  Image,
  RefreshControl,
  Linking,
  Modal,
  FlatList,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import MapView, { Marker, Polyline } from 'react-native-maps';
import MapViewDirections from 'react-native-maps-directions';
import { COLORS } from '../theme/colors';
import { Card, Button, Badge, Input } from '../components/UI';
import { API_URL, api } from '../lib/api';
import { MapWorkerMarker } from '../components/MapWorkerMarker';
import { MapCustomerMarker } from '../components/MapCustomerMarker';
import { 
  MapPinIcon, 
  PhoneIcon, 
  MessageSquareIcon, 
  CheckCircleIcon,
  CheckIcon,
  UploadCloudIcon,
  SearchIcon,
  MoonIcon,
  AwardIcon,
  TruckIcon,
  HomeIcon,
  CameraIcon,
  LockIcon,
  StarIcon,
  PackageIcon,
  UserIcon,
  WrenchIcon,
  MicIcon,
  XCircleIcon
} from '../components/CustomIcons';
import { VoiceSearchModal } from '../components/VoiceSearchModal';
import { useWorkerStore, Booking } from '../store/workerStore';
import { useTranslation } from '../constants/translations';
import { updateBookingStatus, acceptJob, cancelJob, uploadImage, resolveImageUrl, getNetWorkerPayout, toFiniteNumber } from '../lib/api';
import SupportTicketModal from '../components/SupportTicketModal';
import { CancelJobModal } from '../components/CancelJobModal';
// In-app calling disabled — Phone icons now open the native dialer instead. See InAppCallScreen.tsx.
// import InAppCallScreen from './InAppCallScreen';

// Temporary mock type for Job backwards compatibility
export interface Job {
  id: string;
  tag: 'Urgent' | 'Highest Pay' | 'Nearby' | 'Latest' | 'Assigned';
  amount: number;
  priorityFee?: number;
  serviceType: string;
  address: string;
  eta: string;
  distance: string;
  customerName: string;
  customerPhone?: string;
  duration: string;
  notes: string;
  checklist: string[];
  rawBooking?: any;
  status?: string;
  distanceKm?: number | null;
}

const { width, height } = Dimensions.get('window');

interface JobScreensProps {
  isOnline: boolean;
  onNavigateTo: (screen: string) => void;
  activeJob: Job | null;
  setActiveJob: (job: Job | null) => void;
}

export const JobScreens: React.FC<JobScreensProps> = ({
  isOnline,
  onNavigateTo,
  activeJob,
  setActiveJob
}) => {
  // Navigation inside the Job screens:
  // 'list' -> 'details' -> 'accepted' -> 'navigation' -> 'start' -> 'wip' -> 'complete' -> 'success'
  const [jobFlowStep, setJobFlowStep] = useState<'list' | 'details' | 'accepted' | 'navigation' | 'start' | 'wip' | 'complete' | 'success'>('list');
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [activeFilter, setActiveFilter] = useState<'Nearby' | 'Urgent' | 'Highest Pay' | 'Latest'>('Nearby');
  
  // Guards the auto-redirect-into-flow logic below so it only fires once per
  // newly-active job, not on every `bookings` refresh (socket/poll updates
  // fire constantly). Without this, a worker with one ongoing job could
  // never stay on the list to see other upcoming/available jobs — every
  // background refresh would yank them straight back into the ongoing
  // job's flow screen, even after they'd manually navigated back to 'list'.
  const lastAutoRoutedJobIdRef = useRef<string | null>(null);
  const hasRestoredOnMountRef = useRef(false);

  // Sync selectedJob with activeJob prop or persistent store when JobScreens mounts or updates
  useEffect(() => {
    if (activeJob) {
      const jobId = activeJob.id || (activeJob as any)._id;
      if (jobId && jobId === lastAutoRoutedJobIdRef.current) {
        // Same active job as last time this effect ran — keep its data
        // fresh (status may have changed) without forcing the screen away
        // from wherever the worker currently is (e.g. back on 'list').
        setSelectedJob(prev => (prev && (prev.id === jobId || (prev as any)._id === jobId) ? activeJob : prev));
        return;
      }
      lastAutoRoutedJobIdRef.current = jobId || null;
      setSelectedJob(activeJob);
      if (activeJob.status === 'Accepted' || activeJob.status === 'Enroute') {
        setJobFlowStep('navigation');
      } else if (activeJob.status === 'Arrived') {
        setJobFlowStep('start');
      } else if (activeJob.status === 'InProgress') {
        setJobFlowStep('wip');
      } else if (activeJob.status === 'PaymentPending') {
        setJobFlowStep('complete');
      } else {
        setJobFlowStep('details');
      }
      return;
    }

    // Auto-detect & restore active job from persistent store if app was
    // closed & reopened — only on the very first run (cold start), not on
    // every subsequent bookings refresh. Once shown, the worker can freely
    // navigate to the list (where the active job still appears as a
    // resumable card) without being pulled back automatically.
    if (!hasRestoredOnMountRef.current) {
      hasRestoredOnMountRef.current = true;
      const activeBooking = bookings.find(b =>
        ['Accepted', 'Enroute', 'Arrived', 'InProgress', 'PaymentPending'].includes(b.status)
      );

      if (activeBooking) {
        const restoredJob: Job = {
          id: activeBooking._id || (activeBooking as any).id,
          tag: 'Active Service',
          amount: getNetWorkerPayout(activeBooking),
          priorityFee: activeBooking.priorityFee || 0,
          serviceType: tName(activeBooking.subcategory?.id, activeBooking.subcategory?.name || activeBooking.serviceName || 'General Service') + ((activeBooking.quantity || 1) > 1 ? ` × ${activeBooking.quantity}` : ''),
          address: typeof activeBooking.address === 'object' ? `${activeBooking.address.street || ''}, ${activeBooking.address.city || ''}` : (activeBooking.address || 'Customer Location'),
          eta: '15 mins',
          distance: '3.2 km',
          customerName: activeBooking.user?.name || 'Customer',
          customerPhone: activeBooking.user?.phone || activeBooking.user?.phoneNumber || '1234567890',
          duration: activeBooking.subcategory?.estimatedTime || '1 hr',
          notes: 'Active ongoing service',
          checklist: ['Verify customer name', 'Check equipment', 'Wear safety gear', 'Confirm service details', 'Clean up workspace'],
          rawBooking: activeBooking,
          status: activeBooking.status
        };

        lastAutoRoutedJobIdRef.current = restoredJob.id;
        setSelectedJob(restoredJob);
        setActiveJob(restoredJob);

        if (activeBooking.status === 'Accepted' || activeBooking.status === 'Enroute') {
          setJobFlowStep('navigation');
        } else if (activeBooking.status === 'Arrived') {
          setJobFlowStep('start');
        } else if (activeBooking.status === 'InProgress') {
          setJobFlowStep('wip');
        } else if (activeBooking.status === 'PaymentPending') {
          setJobFlowStep('complete');
        }
        return;
      }
    }

    // We were showing an active job but it's no longer active (e.g. cleared
    // by App.tsx after a customer cancellation received while this screen
    // wasn't mounted, or while sitting on the post-accept screen before
    // starting navigation) and there's nothing to restore — drop back to
    // the list instead of leaving stale job details on screen. Scoped to
    // the active-job flow steps only, so this doesn't clobber a worker
    // who's just browsing an unaccepted job's details (jobFlowStep
    // 'details').
    if (['accepted', 'navigation', 'start', 'wip', 'complete'].includes(jobFlowStep)) {
      setSelectedJob(null);
      setJobFlowStep('list');
    }
  }, [activeJob, bookings]);
  
  // Interaction States
  const [customerRating, setCustomerRating] = useState(5);
  const [otpValue, setOtpValue] = useState('');
  const [otpError, setOtpError] = useState('');
  const [checklist, setChecklist] = useState<boolean[]>([false, false, false, false, false]);
  const [searchQuery, setSearchQuery] = useState('');
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [routeCoordinates, setRouteCoordinates] = useState<{latitude: number, longitude: number}[]>([]);
  const [routeDistance, setRouteDistance] = useState<number | null>(null);
  const [routeDuration, setRouteDuration] = useState<number | null>(null);

  const [beforePhoto, setBeforePhoto] = useState<string | null>(null);
  const [afterPhoto, setAfterPhoto] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [addNotes, setAddNotes] = useState('');
  const [addCharges, setAddCharges] = useState('0');

  const handleCapturePhoto = async (type: 'before' | 'after') => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        alert(t('jobs_camera_permission_error'));
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.7,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setIsUploadingPhoto(true);
        const url = await uploadImage(result.assets[0].uri);
        if (type === 'before') {
          setBeforePhoto(url);
        } else {
          setAfterPhoto(url);
        }
      }
    } catch (e) {
      console.error('Camera error', e);
      alert(t('jobs_photo_capture_upload_error'));
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  // Chat States
  const [chatModalVisible, setChatModalVisible] = useState(false);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState('');
  // In-app calling disabled — Phone icons now open the native dialer instead.
  // const [isCalling, setIsCalling] = useState(false);
  const socketRef = React.useRef<any>(null);
  
  const [elapsedTime, setElapsedTime] = useState(0);
  // Cash on Delivery / Razorpay QR cash-collection disabled — kept commented, not deleted.
  // const [qrModalVisible, setQrModalVisible] = useState(false);
  // const [qrCodeData, setQrCodeData] = useState<{ id: string; image_url: string; amount: number } | null>(null);
  // const [isGeneratingQr, setIsGeneratingQr] = useState(false);
  // const [qrGenerationError, setQrGenerationError] = useState<string | null>(null);
  // const [isCheckingPayment, setIsCheckingPayment] = useState(false);
  // const [qrPaymentStatus, setQrPaymentStatus] = useState<{ isPaid: boolean; amountReceived: number } | null>(null);
  const [issueModalVisible, setIssueModalVisible] = useState(false);
  const [supportOptionsVisible, setSupportOptionsVisible] = useState(false);
  const [ticketModalVisible, setTicketModalVisible] = useState(false);
  const [cancelJobModalVisible, setCancelJobModalVisible] = useState(false);
  const [isCancellingJob, setIsCancellingJob] = useState(false);

  const { worker, bookings, setBookings, refreshWorker } = useWorkerStore();
  const { t, tName } = useTranslation();

  // A worker can only back out before actually starting the job (OTP-verified
  // start) — same cutoff the backend enforces in workers.ts. Past that point
  // it needs a real refund/dispute flow, not a self-serve cancel.
  const handleConfirmCancelJob = async (reason: string) => {
    if (!worker || !selectedJob) return;
    setIsCancellingJob(true);
    try {
      await cancelJob(worker._id, selectedJob.id, reason);
      if (socketRef.current) {
        socketRef.current.emit('update_booking_status', { bookingId: selectedJob.id, status: 'Cancelled', cancelReason: reason });
      }
      setBookings(bookings.filter(b => (b as any)._id !== selectedJob.id && (b as any).id !== selectedJob.id));
      setCancelJobModalVisible(false);
      setActiveJob(null);
      setJobFlowStep('list');
      Alert.alert('Job Cancelled', 'The customer has been notified.');
    } catch (e: any) {
      console.error('Failed to cancel job', e);
      Alert.alert(t('error'), e?.response?.data?.message || 'Could not cancel this job. Please try again.');
    } finally {
      setIsCancellingJob(false);
    }
  };

  // Job "tag" (Urgent/Nearby/Highest Pay/Latest/Assigned/Active Service) and
  // filter pill values are compared by strict equality all over this file,
  // so the underlying values must stay in English — only the on-screen
  // label goes through translation.
  const TAG_LABEL_KEYS: Record<string, string> = {
    Urgent: 'filter_urgent',
    Nearby: 'filter_nearby',
    'Highest Pay': 'filter_highest_pay',
    Latest: 'filter_latest',
    Assigned: 'tag_assigned',
    'Active Service': 'tag_active_service',
  };
  const tagLabel = (tag?: string) => (tag && TAG_LABEL_KEYS[tag] ? t(TAG_LABEL_KEYS[tag]) : (tag || ''));

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshWorker();
    setRefreshing(false);
  }, [refreshWorker]);

  // Real-time map tracking states
  const [workerLocation, setWorkerLocation] = useState<any>(null);
  const [customerLocation, setCustomerLocation] = useState({ latitude: 17.4400, longitude: 78.3800 });

  useEffect(() => {
    if (selectedJob?.rawBooking?.lat && selectedJob?.rawBooking?.lng) {
      setCustomerLocation({
        latitude: selectedJob.rawBooking.lat,
        longitude: selectedJob.rawBooking.lng,
      });
    }
  }, [selectedJob]);

  const [isStartingService, setIsStartingService] = useState(false);
  // Every one of these calls a network endpoint and then transitions the
  // screen on success — without a loading flag the button just sat there
  // doing nothing visible for however long that round-trip took, which
  // read as the app being broken/unresponsive rather than just busy.
  const [acceptingJobId, setAcceptingJobId] = useState<string | null>(null);
  const [isMarkingArrived, setIsMarkingArrived] = useState(false);
  const [isEndingService, setIsEndingService] = useState(false);
  const [isCompletingJob, setIsCompletingJob] = useState(false);

  useEffect(() => {
    let timer: any;
    let appStateSub: any;
    if (jobFlowStep === 'wip' && selectedJob) {
      const rawStart = (selectedJob as any)?.startedAt || selectedJob?.rawBooking?.startedAt;
      let startMs = Date.now();

      if (rawStart) {
        const parsed = new Date(rawStart).getTime();
        if (!isNaN(parsed) && parsed > 0 && parsed <= Date.now() + 5000) {
          startMs = Math.min(parsed, Date.now());
        }
      }

      const updateTimer = () => {
        const diffSecs = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
        setElapsedTime(diffSecs);
      };

      updateTimer();
      timer = setInterval(updateTimer, 1000);

      appStateSub = AppState.addEventListener('change', (nextState) => {
        if (nextState === 'active') {
          updateTimer();
        }
      });
    }
    return () => {
      if (timer) clearInterval(timer);
      if (appStateSub) appStateSub.remove();
    };
  }, [jobFlowStep, (selectedJob as any)?.startedAt, selectedJob?.rawBooking?.startedAt]);

  useEffect(() => {
    // This connection is what keeps the worker in the booking's tracking
    // room (live location, chat, and the booking_status_updated_<id>
    // cancellation listener below). It used to tear down the instant the
    // worker left 'navigation' (i.e. the moment they arrived), which meant
    // a customer cancelling anytime after that — while status is still
    // 'start'/'wip'/'complete', all of which the backend still allows
    // cancelling out of short of InProgress — never reached the worker.
    // Keep it alive for the whole active-job lifecycle instead.
    if (!['navigation', 'start', 'wip', 'complete'].includes(jobFlowStep) || !selectedJob) return;

    socketRef.current = io(API_URL, { transports: ['polling', 'websocket'] });
    const socket = socketRef.current;

    let pollInterval: NodeJS.Timeout | null = null;
    
    const sendLocationUpdate = async () => {
      try {
        let loc;
        try {
          loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
        } catch (e) {
          loc = await Location.getLastKnownPositionAsync({});
        }
        if (!loc) {
          if (worker?.address) {
            try {
              const geocoded = await Location.geocodeAsync(worker.address);
              if (geocoded && geocoded.length > 0) {
                loc = { coords: { latitude: geocoded[0].latitude, longitude: geocoded[0].longitude } } as any;
              }
            } catch (e) {
              console.warn('Geocoding failed for worker address');
            }
          }
        }
        // No hardcoded fallback here on purpose — if GPS and address-geocoding
        // both fail, skip this ping rather than broadcast a fake position; the
        // customer's live tracking map only trusts what it receives here, so a
        // made-up coordinate would show up on their screen as if it were real.
        if (!loc) {
          console.warn('No real location available for this ping — skipping broadcast.');
          return;
        }
        setWorkerLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
        socket.emit('worker_location_update', {
          workerId: worker?._id,
          bookingId: selectedJob.id,
          lat: loc.coords.latitude,
          lng: loc.coords.longitude
        });
      } catch (err) {
        console.warn("Failed to get location update", err);
      }
    };

    const startTracking = async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        console.warn('Worker location permission denied');
        return;
      }
      
      // Immediate first ping
      await sendLocationUpdate();

      // Poll exactly every 10 seconds
      pollInterval = setInterval(sendLocationUpdate, 10000);
    };

    // Start tracking immediately
    startTracking();

    const joinAndFetch = () => {
      socket.emit('join_tracking_room', selectedJob.id);
      socket.emit('join_booking_chat', selectedJob.id);
      
      // Fetch initial chat history
      fetch(`${API_URL}/api/chat/booking/${selectedJob.id}`)
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) {
            setChatMessages(data);
          }
        })
        .catch(console.error);
    };

    if (socket.connected) {
      joinAndFetch();
    }
    
    socket.on('connect', joinAndFetch);

    // Listen for customer's manual reload request
    socket.on('force_location_ping', () => {
      console.log('Customer requested location ping. Updating immediately...');
      sendLocationUpdate();
    });

    socket.on(`customer_location_${selectedJob.id}`, (data: { lat: number, lng: number }) => {
      if (data.lat && data.lng) {
        setCustomerLocation({ latitude: data.lat, longitude: data.lng });
      }
    });

    socket.on('receive_booking_message', (message: any) => {
      setChatMessages(prev => [...prev, message]);
    });

    return () => {
      if (pollInterval) clearInterval(pollInterval);
      socket.disconnect();
    };
  }, [jobFlowStep, selectedJob, worker?._id]);

  // Fetch real road route from OSRM
  useEffect(() => {
    if (workerLocation && customerLocation && jobFlowStep === 'navigation') {
      const fetchRoute = async () => {
        try {
          const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${workerLocation.longitude},${workerLocation.latitude};${customerLocation.longitude},${customerLocation.latitude}?overview=full&geometries=geojson`);
          const data = await res.json();
          if (data.routes && data.routes.length > 0) {
            const coords = data.routes[0].geometry.coordinates.map((point: [number, number]) => ({
              latitude: point[1],
              longitude: point[0]
            }));
            setRouteCoordinates(coords);
            setRouteDistance(data.routes[0].distance); // distance in meters
            setRouteDuration(data.routes[0].duration); // duration in seconds
          }
        } catch (error) {
          console.warn("Failed to fetch OSRM route", error);
        }
      };
      fetchRoute();
    }
  }, [workerLocation, customerLocation, jobFlowStep]);

  // Calculate actual distance between two coordinates
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; // Radius of the earth in km
    const dLat = (lat2 - lat1) * Math.PI / 180;  
    const dLon = (lon2 - lon1) * Math.PI / 180; 
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2); 
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
    return R * c; // Distance in km
  };

  // Dynamic Distance and ETA
  const computedDistance = useMemo(() => {
    if (routeDistance !== null) {
      return (routeDistance / 1000).toFixed(1) + ' km';
    }
    if (workerLocation && customerLocation) {
      const dist = calculateDistance(workerLocation.latitude, workerLocation.longitude, customerLocation.latitude, customerLocation.longitude);
      return dist.toFixed(1) + ' km';
    }
    return selectedJob?.distance || '---';
  }, [workerLocation, customerLocation, selectedJob, routeDistance]);

  const computedEta = useMemo(() => {
    if (routeDuration !== null) {
      const mins = Math.ceil(routeDuration / 60);
      return `${mins} min`;
    }
    if (workerLocation && customerLocation) {
      const dist = calculateDistance(workerLocation.latitude, workerLocation.longitude, customerLocation.latitude, customerLocation.longitude);
      // Assuming average city speed of 30 km/h (0.5 km/min)
      const minutes = Math.ceil(dist / 0.5);
      return `${minutes} min`;
    }
    return selectedJob?.eta || '---';
  }, [workerLocation, customerLocation, selectedJob, routeDuration]);

  const dynamicJobs: Job[] = bookings.filter(b => b.status === 'Pending').map(b => {
    const hasCoords = worker?.lat != null && worker?.lng != null && b.lat != null && b.lng != null;
    const distanceKm = hasCoords ? calculateDistance(worker!.lat!, worker!.lng!, b.lat!, b.lng!) : null;
    return {
      id: b._id,
      // 'Urgent' reflects a real signal (customer paid a priority fee to get
      // faster acceptance) instead of every job always being tagged 'Nearby'
      // regardless of actual distance or priority.
      tag: (b.priorityFee && b.priorityFee > 0) ? 'Urgent' : 'Nearby',
      amount: getNetWorkerPayout(b),
      priorityFee: b.priorityFee || 0,
      serviceType: tName(b.subcategory?.id, b.subcategory?.name || b.serviceName || 'General Service') + ((b.quantity || 1) > 1 ? ` × ${b.quantity}` : ''),
      address: b.address,
      eta: distanceKm !== null ? `${Math.max(1, Math.round((distanceKm / 20) * 60))} mins` : '—',
      distance: distanceKm !== null ? `${distanceKm.toFixed(1)} km` : '—',
      customerName: b.user?.name || 'Customer',
      customerPhone: b.user?.phone || b.user?.phoneNumber || '1234567890',
      duration: b.subcategory?.estimatedTime || '1 hr',
      notes: 'Please call when you reach the gate.',
      checklist: ['Verify customer name', 'Check equipment', 'Wear safety gear', 'Confirm service details', 'Clean up workspace'],
      rawBooking: b,
      status: b.status,
      distanceKm
    };
  });

  const getMarkerIcon = (serviceName?: string) => {
    let imgSource = require('../../assets/n2pics/hel.png');
    if (serviceName) {
      const nameLower = serviceName.toLowerCase();
      if (nameLower.includes('2 wheeler') || nameLower.includes('bike') || nameLower.includes('scooty')) {
        imgSource = require('../../assets/n2pics/bike.png');
      } else if (nameLower.includes('3 wheeler') || nameLower.includes('auto')) {
        imgSource = require('../../assets/n2pics/auto.png');
      } else if (nameLower.includes('truck') || nameLower.includes('packers') || nameLower.includes('mover')) {
        imgSource = require('../../assets/n2pics/delivery1_small.png');
      }
    }
    return (
      <View style={{ alignItems: 'center', justifyContent: 'center', shadowColor: COLORS.textPrimary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 4, elevation: 5 }}>
        <Image 
          source={imgSource}
          style={{ width: 40, height: 40, resizeMode: 'contain' }}
        />
      </View>
    );
  };

  // Filters — each pill used to just check job.tag === activeFilter, but
  // every job's tag was hardcoded to 'Nearby', so 'Urgent'/'Highest Pay'/
  // 'Latest' always matched nothing and showed an empty list. These are
  // really sort orders (plus a real filter for Urgent), not fixed
  // categories a job belongs to.
  const filteredJobs = dynamicJobs
    .filter(job => activeFilter !== 'Urgent' || job.tag === 'Urgent')
    .filter(job => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        job.serviceType.toLowerCase().includes(q) ||
        job.address.toLowerCase().includes(q) ||
        job.id.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (activeFilter === 'Highest Pay') return b.amount - a.amount;
      if (activeFilter === 'Urgent') return (b.priorityFee || 0) - (a.priorityFee || 0);
      if (activeFilter === 'Latest') {
        const bTime = b.rawBooking?.createdAt ? new Date(b.rawBooking.createdAt).getTime() : 0;
        const aTime = a.rawBooking?.createdAt ? new Date(a.rawBooking.createdAt).getTime() : 0;
        return bTime - aTime;
      }
      // 'Nearby' (default): closest first; jobs with unknown distance sink
      // to the bottom instead of interrupting the real ordering.
      if (a.distanceKm == null && b.distanceKm == null) return 0;
      if (a.distanceKm == null) return 1;
      if (b.distanceKm == null) return -1;
      return a.distanceKm - b.distanceKm;
    });

  const handleSelectJob = (job: Job) => {
    setSelectedJob(job);
    setJobFlowStep('details');
  };

  const handleAcceptJob = async (job: Job) => {
    if (!worker || acceptingJobId) return;
    setAcceptingJobId(job.id);
    try {
      await acceptJob(worker._id, job.id);
      setActiveJob(job);
      setSelectedJob(job);
      setJobFlowStep('navigation');

      // Update local store status
      const updatedBookings = bookings.map(b => b._id === job.id ? { ...b, status: 'Accepted' } : b);
      setBookings(updatedBookings);
    } catch (e: any) {
      const errMsg = e.response?.data?.message || e.message || 'Unknown error';
      alert(`Failed to accept job: ${errMsg}`);
      console.error('Failed to accept job', e);
    } finally {
      setAcceptingJobId(null);
    }
  };

  const handleRejectJob = (jobId: string) => {
    // Remove the rejected job from the local store so it disappears from the list
    const updatedBookings = bookings.filter(b => b._id !== jobId);
    setBookings(updatedBookings);
    setJobFlowStep('list');
  };

  // Cash on Delivery / Razorpay QR cash-collection disabled — kept commented, not deleted.
  // Opens the cash-collection QR modal and generates a real, single-use
  // Razorpay UPI QR code for this booking's exact amount (replaces a previous
  // placeholder that faked a UPI link and rendered it via an unrelated
  // third-party QR image service).
  // const handleOpenQrModal = async () => {
  //   setQrModalVisible(true);
  //   setQrCodeData(null);
  //   setQrPaymentStatus(null);
  //   setQrGenerationError(null);
  //   setIsGeneratingQr(true);
  //   try {
  //     // Must include Additional Material Charges — the worker enters that
  //     // on this same screen before tapping this button, but the QR was
  //     // always generated for the original booking amount alone, so the
  //     // customer's scan-to-pay QR silently excluded whatever was just added.
  //     const amount = Number(selectedJob?.amount || selectedJob?.rawBooking?.totalAmount || 0) + (parseInt(addCharges) || 0);
  //     if (!amount || amount <= 0) {
  //       setQrGenerationError(t('qr_no_valid_amount'));
  //       return;
  //     }
  //     const res = await api.post('/api/razorpay/create-qr', {
  //       amount,
  //       bookingId: selectedJob?.id,
  //       description: `Needs2U - ${selectedJob?.serviceType || 'Service'}`,
  //     });
  //     setQrCodeData(res.data);
  //   } catch (e: any) {
  //     console.error('Failed to create Razorpay QR code:', e);
  //     setQrGenerationError(t('qr_generation_failed'));
  //   } finally {
  //     setIsGeneratingQr(false);
  //   }
  // };
  //
  // const handleCheckQrPayment = async () => {
  //   if (!qrCodeData?.id) return;
  //   setIsCheckingPayment(true);
  //   try {
  //     const res = await api.get(`/api/razorpay/qr-status/${qrCodeData.id}`);
  //     setQrPaymentStatus({ isPaid: res.data.isPaid, amountReceived: res.data.amountReceived });
  //     if (!res.data.isPaid) {
  //       Alert.alert(t('qr_not_received_title'), t('qr_not_received_body'));
  //     }
  //   } catch (e) {
  //     console.error('Failed to check QR payment status:', e);
  //     Alert.alert(t('error'), t('qr_check_error_body'));
  //   } finally {
  //     setIsCheckingPayment(false);
  //   }
  // };

  const handleSendChatMessage = () => {
    if (!chatInput.trim() || !selectedJob || !worker) return;
    
    if (socketRef.current) {
      socketRef.current.emit('send_booking_message', {
        bookingId: selectedJob.id,
        text: chatInput.trim(),
        senderId: worker._id,
        senderRole: 'worker'
      });
      setChatInput('');
    }
  };

  const getIssueCategories = (serviceName: string) => {
    const name = (serviceName || '').toLowerCase();
    if (name.includes('clean') || name.includes('wash') || name.includes('paint')) {
      return ['Customer refuses to pay', 'Location unsafe', 'Customer not present', 'Customer asking for out-of-scope work', 'Other'];
    }
    if (name.includes('repair') || name.includes('ac ') || name.includes('plumb') || name.includes('electric')) {
      return ['Additional parts required but customer refuses to pay', 'Location unsafe', 'Customer not present', 'Other'];
    }
    if (name.includes('bike') || name.includes('truck') || name.includes('delivery') || name.includes('logistic') || name.includes('courier')) {
      return ['Customer unreachable', 'Package too heavy/large', 'Customer refuses to pay', 'Vehicle breakdown', 'Other'];
    }
    return ['Customer unreachable', 'Location unsafe', 'Payment dispute', 'Other'];
  };

  const handleRaiseIssue = (issue: string) => {
    setIssueModalVisible(false);
    Linking.openURL(`mailto:support@needs2u.com?subject=Worker Issue with Booking ${selectedJob?.id}: ${issue}&body=Hi Support,%0D%0A%0D%0AI have an issue with my ongoing booking (${selectedJob?.id}).%0D%0A%0D%0AIssue: ${issue}%0D%0ADetails:%0D%0A%0D%0A`);
  };

  const toggleChecklist = (idx: number) => {
    const newCheck = [...checklist];
    newCheck[idx] = !newCheck[idx];
    setChecklist(newCheck);
  };

  // In-app calling disabled — Phone icons now open the native dialer instead.
  // if (isCalling && selectedJob) {
  //   const rawB = selectedJob.rawBooking || {};
  //   const userObj = rawB.user || selectedJob.user || {};
  //   const targetUserId = rawB.userId || userObj._id || userObj.id || '';
  //   const targetCustomerPhone = rawB.phone || rawB.customerPhone || userObj.phone || '';
  //   return (
  //     <InAppCallScreen
  //       targetId={targetUserId}
  //       bookingId={selectedJob.id}
  //       targetPhone={targetCustomerPhone}
  //       onBack={() => setIsCalling(false)}
  //     />
  //   );
  // }

  const handleCallCustomer = () => {
    if (!selectedJob) return;
    const rawB = selectedJob.rawBooking || {};
    const userObj = rawB.user || selectedJob.user || {};
    const targetCustomerPhone = rawB.phone || rawB.customerPhone || userObj.phone || '';
    if (!targetCustomerPhone) { Alert.alert(t('error'), 'Customer phone number not available'); return; }
    Linking.openURL(`tel:${targetCustomerPhone}`);
  };

  return (
    <View style={styles.container}>
      
      {/* ==========================================
          1. AVAILABLE JOBS LIST SCREEN
          ========================================== */}
      {jobFlowStep === 'list' && (
        <KeyboardAwareScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
          }
          enableOnAndroid
          keyboardShouldPersistTaps="handled"
          extraScrollHeight={20}
        >
          <Text style={styles.screenHeading}>{t('jobs_available_jobs')}</Text>
          <Text style={styles.screenSub}>{t('jobs_available_jobs_sub')}</Text>

          {/* Search Bar with Mic */}
          <View style={styles.searchBarBox}>
            <SearchIcon color={COLORS.textMuted} size={18} />
            <TextInput
              style={styles.searchBarInput}
              placeholder={t('jobs_search_placeholder')}
              placeholderTextColor={COLORS.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 4 }}>
                <XCircleIcon color={COLORS.textMuted} size={18} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={() => setVoiceModalOpen(true)} style={{ padding: 4 }}>
                <MicIcon color={COLORS.primary} size={20} />
              </TouchableOpacity>
            )}
          </View>
          <VoiceSearchModal
            visible={voiceModalOpen}
            onClose={() => setVoiceModalOpen(false)}
            onSpeechResult={(result) => setSearchQuery(result)}
            placeholderHint={t('jobs_voice_hint')}
            sampleSuggestions={['Cleaning', 'Electrician', 'Plumber', 'AC Service', 'Madhapur']}
          />

          {/* Active Ongoing Job Card */}
          {(() => {
            const activeB = bookings.find(b => ['Accepted', 'Enroute', 'Arrived', 'InProgress', 'PaymentPending'].includes(b.status));
            if (!activeB) return null;
            const statusLabel = activeB.status === 'Arrived'
              ? t('jobs_status_arrived')
              : activeB.status === 'InProgress'
                ? t('jobs_status_inprogress')
                : activeB.status === 'PaymentPending'
                  ? t('jobs_status_payment_pending')
                  : t('jobs_status_enroute');

            const buttonLabel = activeB.status === 'PaymentPending' ? t('jobs_collect_payment_btn') : t('jobs_resume_active_btn');
            return (
              <Card style={{ backgroundColor: '#0f172a', borderRadius: 16, padding: 16, marginBottom: 16, borderLeftWidth: 4, borderLeftColor: activeB.status === 'PaymentPending' ? '#f59e0b' : '#10b981' }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: activeB.status === 'PaymentPending' ? '#f59e0b' : '#10b981', marginRight: 6 }} />
                    <Text style={{ color: activeB.status === 'PaymentPending' ? '#f59e0b' : '#10b981', fontSize: 11, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase' }}>
                      {statusLabel}
                    </Text>
                  </View>
                  <Text style={{ color: '#ffffff', fontSize: 16, fontWeight: '800' }}>₹{Number(getNetWorkerPayout(activeB) || 0).toFixed(2)}</Text>
                </View>
                <Text style={{ color: '#ffffff', fontSize: 16, fontWeight: '800', marginBottom: 4 }}>
                  {tName(activeB.subcategory?.id, activeB.subcategory?.name || activeB.serviceName || t('dash_service_fallback'))}
                </Text>
                <Text style={{ color: '#94a3b8', fontSize: 12, marginBottom: 12 }} numberOfLines={1}>
                  {t('dash_customer_prefix')} {activeB.user?.name || t('dash_customer_fallback')} • {typeof activeB.address === 'object' ? `${activeB.address.street || ''}, ${activeB.address.city || ''}` : (activeB.address || 'Customer Location')}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    const restoredJob: Job = {
                      id: activeB._id || (activeB as any).id,
                      tag: 'Active Service',
                      amount: getNetWorkerPayout(activeB),
                      priorityFee: activeB.priorityFee || 0,
                      serviceType: tName(activeB.subcategory?.id, activeB.subcategory?.name || activeB.serviceName || 'General Service') + ((activeB.quantity || 1) > 1 ? ` × ${activeB.quantity}` : ''),
                      address: typeof activeB.address === 'object' ? `${activeB.address.street || ''}, ${activeB.address.city || ''}` : (activeB.address || 'Customer Location'),
                      eta: '15 mins',
                      distance: '3.2 km',
                      customerName: activeB.user?.name || 'Customer',
                      customerPhone: activeB.user?.phone || activeB.user?.phoneNumber || '1234567890',
                      duration: activeB.subcategory?.estimatedTime || '1 hr',
                      notes: 'Active ongoing service',
                      checklist: ['Verify customer name', 'Check equipment', 'Wear safety gear', 'Confirm service details', 'Clean up workspace'],
                      rawBooking: activeB,
                      status: activeB.status
                    };
                    setSelectedJob(restoredJob);
                    setActiveJob(restoredJob);
                    if (activeB.status === 'Arrived') setJobFlowStep('start');
                    else if (activeB.status === 'InProgress') setJobFlowStep('wip');
                    else if (activeB.status === 'PaymentPending') setJobFlowStep('complete');
                    else setJobFlowStep('navigation');
                  }}
                  style={{ backgroundColor: activeB.status === 'PaymentPending' ? '#d97706' : '#2563eb', paddingVertical: 10, borderRadius: 10, alignItems: 'center' }}
                >
                  <Text style={{ color: '#ffffff', fontSize: 13, fontWeight: '800' }}>{buttonLabel}</Text>
                </TouchableOpacity>
              </Card>
            );
          })()}

          {/* Filter Pills */}
          <View style={styles.filterContainer}>
            {(['Nearby', 'Urgent', 'Highest Pay', 'Latest'] as const).map(filter => (
              <TouchableOpacity
                key={filter}
                style={[styles.filterPill, activeFilter === filter ? styles.filterPillActive : null]}
                onPress={() => setActiveFilter(filter)}
              >
                <Text style={[styles.filterText, activeFilter === filter ? styles.filterTextActive : null]}>{tagLabel(filter)}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Job Card List */}
          {isOnline ? (
            filteredJobs.length > 0 ? (
              filteredJobs.map(job => (
                <Card key={job.id} style={styles.jobListCard} onPress={() => handleSelectJob(job)}>
                  <View style={styles.jobListHeader}>
                    <Badge label={tagLabel(job.tag)} type={job.tag === 'Urgent' ? 'danger' : job.tag === 'Highest Pay' ? 'info' : 'success'} />
                    <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1, justifyContent: 'flex-end' }}>
                      {(job.priorityFee || 0) > 0 ? (
                        <View style={{ backgroundColor: '#FEF3C7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginRight: 8, borderWidth: 1, borderColor: '#F59E0B', flexShrink: 1 }}>
                          <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#B45309' }} numberOfLines={1}>⚡ +₹{Number(job.priorityFee || 0).toFixed(2)} {t('jobs_tip_suffix')}</Text>
                        </View>
                      ) : null}
                      <Text style={styles.jobListAmount}>₹{Number(job.amount || 0).toFixed(2)}</Text>
                    </View>
                  </View>
                  <Text style={styles.jobListService} numberOfLines={1}>{job.serviceType}</Text>

                  <View style={styles.jobListDetail}>
                    <MapPinIcon color={COLORS.textMuted} size={15} />
                    <Text style={styles.jobListDetailText} numberOfLines={1}>{job.address}</Text>
                  </View>

                  <View style={styles.jobListFooter}>
                    <Text style={styles.jobListMeta}>{t('jobs_eta_prefix')} <Text style={{ color: COLORS.primaryDark, fontWeight: '700' }}>{job.eta}</Text> ({job.distance})</Text>
                    <View style={styles.jobListActions}>
                      <TouchableOpacity
                        style={[styles.rejectBtn, acceptingJobId ? { opacity: 0.5 } : null]}
                        onPress={() => handleRejectJob(job.id)}
                        disabled={!!acceptingJobId}
                      >
                        <Text style={styles.rejectBtnText}>{t('jobs_reject')}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.acceptBtn, acceptingJobId && acceptingJobId !== job.id ? { opacity: 0.5 } : null]}
                        onPress={() => handleAcceptJob(job)}
                        disabled={!!acceptingJobId}
                      >
                        {acceptingJobId === job.id ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <Text style={styles.acceptBtnText}>{t('jobs_accept')}</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                </Card>
              ))
            ) : (
              <Card style={styles.emptyCard}>
                <SearchIcon color={COLORS.textMuted} size={40} />
                <Text style={styles.emptyTitle}>{t('jobs_no_matching_title')}</Text>
                <Text style={styles.emptyDesc}>{t('jobs_no_matching_desc')}</Text>
              </Card>
            )
          ) : (
            <Card style={styles.emptyCard}>
              <MoonIcon color={COLORS.textMuted} size={40} />
              <Text style={styles.emptyTitle}>{t('jobs_offline_title')}</Text>
              <Text style={styles.emptyDesc}>{t('jobs_offline_desc')}</Text>
            </Card>
          )}
        </KeyboardAwareScrollView>
      )}

      {/* ==========================================
          2. JOB DETAILS SCREEN
          ========================================== */}
      {jobFlowStep === 'details' && selectedJob && (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <TouchableOpacity style={styles.backBtn} onPress={() => setJobFlowStep('list')}>
            <Text style={styles.backBtnText}>{t('jobs_back_to_list')}</Text>
          </TouchableOpacity>

          <Card style={styles.detailCard}>
            <View style={styles.detailHeader}>
              <Badge label={tagLabel(selectedJob.tag)} type={selectedJob.tag === 'Urgent' ? 'danger' : 'success'} />
              <Text style={styles.detailAmount}>₹{Number(selectedJob.amount || 0).toFixed(2)}</Text>
            </View>

            <Text style={styles.detailTitle}>{selectedJob.serviceType}</Text>
            <Text style={styles.detailMetaText}>{t('jobs_est_duration_prefix')} {selectedJob.duration}  •  {t('jobs_distance_prefix')} {selectedJob.distance}</Text>

            <View style={styles.divider} />

            <Text style={styles.detailSectionLabel}>{t('jobs_customer_details')}</Text>
            <Text style={styles.detailValText}>{selectedJob.customerName}</Text>

            <Text style={[styles.detailSectionLabel, { marginTop: 12 }]}>{t('jobs_service_location_address')}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <MapPinIcon color={COLORS.primary} size={18} />
              <Text style={styles.detailAddressText}>{selectedJob.address}</Text>
            </View>

            {/* Service Location Map Preview — real map centered on the
                customer's actual coordinates, widened to include the
                worker's last-known position when available. */}
            <View style={styles.mockMapContainer}>
              <MapView
                style={{ flex: 1 }}
                scrollEnabled={false}
                zoomEnabled={false}
                rotateEnabled={false}
                pitchEnabled={false}
                initialRegion={{
                  latitude: customerLocation.latitude,
                  longitude: customerLocation.longitude,
                  latitudeDelta: worker?.lat != null && worker?.lng != null
                    ? Math.max(0.02, Math.abs(customerLocation.latitude - worker.lat) * 2.5)
                    : 0.02,
                  longitudeDelta: worker?.lat != null && worker?.lng != null
                    ? Math.max(0.02, Math.abs(customerLocation.longitude - worker.lng) * 2.5)
                    : 0.02,
                }}
              >
                <Marker coordinate={customerLocation} anchor={{ x: 0.5, y: 1.0 }}>
                  <MapCustomerMarker label={t('jobs_service_location_label')} type="customer" size={20} />
                </Marker>
                {worker?.lat != null && worker?.lng != null && (
                  <Marker coordinate={{ latitude: worker.lat, longitude: worker.lng }} anchor={{ x: 0.5, y: 1.0 }}>
                    <MapWorkerMarker serviceName={selectedJob.serviceType} categoryName={selectedJob.tag} size={32} />
                  </Marker>
                )}
              </MapView>
              <Text style={styles.mapEtaBadge}>{selectedJob.eta} {t('jobs_travel_time_suffix')}</Text>
            </View>

            {selectedJob.rawBooking?.subServicePreference && (
              <>
                <Text style={[styles.detailSectionLabel, { marginTop: 12 }]}>{t('jobs_requested_subservices')}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6, marginBottom: 12 }}>
                  {selectedJob.rawBooking.subServicePreference.split(',').map((item: string, idx: number) => (
                    <View key={idx} style={{ backgroundColor: COLORS.primary + '10', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, borderWidth: 1, borderColor: COLORS.primary + '20' }}>
                      <Text style={{ color: COLORS.primary, fontSize: 12, fontWeight: '700' }}>{item.trim()}</Text>
                    </View>
                  ))}
                </View>
              </>
            )}

            <Text style={styles.detailSectionLabel}>{t('jobs_additional_notes')}</Text>
            <View style={styles.notesBox}>
              <Text style={styles.notesText}>"{selectedJob.notes}"</Text>
            </View>

            <View style={styles.detailsActionRow}>
              <Button
                title={t('jobs_reject_job_request')}
                onPress={() => handleRejectJob(selectedJob.id)}
                variant="outline"
                disabled={!!acceptingJobId}
                style={{ flex: 1, marginRight: 8 }}
              />
              <Button
                title={t('jobs_accept_job')}
                onPress={() => handleAcceptJob(selectedJob)}
                variant="primary"
                loading={acceptingJobId === selectedJob.id}
                disabled={!!acceptingJobId}
                style={{ flex: 1, marginLeft: 8 }}
              />
            </View>
          </Card>
        </ScrollView>
      )}

      {/* ==========================================
          3. JOB ACCEPTED SCREEN
          ========================================== */}
      {jobFlowStep === 'accepted' && selectedJob && (
        <View style={styles.stepContainer}>
          <Card style={styles.flowCard}>
            <View style={styles.successPulse}>
              <AwardIcon color={COLORS.primary} size={32} />
            </View>
            <Text style={styles.flowCardTitle}>{t('accepted_title')}</Text>
            <Text style={styles.flowCardSub}>{t('accepted_sub')}</Text>

            <Card style={styles.compactJobCard}>
              <Text style={styles.compactJobLabel}>{t('accepted_service_label')}</Text>
              <Text style={styles.compactJobTitle}>{selectedJob.serviceType}</Text>
              <Text style={styles.compactJobAddress}>{selectedJob.address}</Text>
              <View style={styles.compactJobGrid}>
                <View>
                  <Text style={styles.compactGridTitle}>{t('accepted_earnings_label')}</Text>
                  <Text style={styles.compactGridVal}>₹{Number(selectedJob.amount || 0).toFixed(2)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.compactGridTitle}>{t('accepted_travel_eta_label')}</Text>
                  <Text style={styles.compactGridVal}>{selectedJob.eta}</Text>
                </View>
              </View>
            </Card>

            <View style={styles.travelActions}>
              <TouchableOpacity
                style={styles.travelCallBtn}
                onPress={handleCallCustomer}
              >
                <PhoneIcon color="#083281" size={18} />
                <Text style={styles.travelCallText}>{t('accepted_call_customer')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.travelCallBtn} onPress={() => setChatModalVisible(true)}>
                <MessageSquareIcon color="#083281" size={20} />
                <Text style={[styles.travelCallText, { color: '#083281' }]}>{t('accepted_chat')}</Text>
              </TouchableOpacity>
            </View>

            <Button
              title={t('accepted_start_navigation')}
              onPress={() => setJobFlowStep('navigation')}
              variant="primary"
              size="lg"
              style={{ width: '100%', marginTop: 20 }}
            />

            <TouchableOpacity
              style={{ paddingVertical: 12, alignItems: 'center', marginTop: 8 }}
              onPress={() => setCancelJobModalVisible(true)}
            >
              <Text style={{ color: COLORS.danger, fontWeight: '600', fontSize: 13 }}>Cancel Job</Text>
            </TouchableOpacity>
          </Card>
        </View>
      )}

      {/* ==========================================
          4. LIVE NAVIGATION SCREEN (REAL MAPS)
          ========================================== */}
      {jobFlowStep === 'navigation' && selectedJob && (
        <View style={styles.navigationFullContainer}>
          {workerLocation ? (
            <MapView
              style={StyleSheet.absoluteFillObject}
              initialRegion={{
                latitude: workerLocation.latitude,
                longitude: workerLocation.longitude,
                latitudeDelta: 0.02,
                longitudeDelta: 0.02,
              }}
            >
              <Marker coordinate={workerLocation} anchor={{ x: 0.5, y: 1.0 }} tracksViewChanges={true}>
                <MapWorkerMarker
                  serviceName={selectedJob.serviceType}
                  categoryName={selectedJob.tag}
                  workerName={t('nav_worker_location_label')}
                />
              </Marker>

              <Marker coordinate={customerLocation} anchor={{ x: 0.5, y: 1.0 }} tracksViewChanges={true}>
                <MapCustomerMarker label={t('nav_customer_address_label')} type="customer" />
              </Marker>

              {routeCoordinates.length > 0 ? (
                <Polyline 
                  key="osrm-route"
                  coordinates={routeCoordinates} 
                  strokeWidth={5} 
                  strokeColor={COLORS.primary} 
                />
              ) : null}
              
              {routeCoordinates.length === 0 ? (
                <Polyline 
                  key="straight-route"
                  coordinates={[workerLocation, customerLocation]} 
                  strokeWidth={5} 
                  strokeColor={COLORS.primary} 
                  lineDashPattern={[5, 5]} 
                />
              ) : null}
            </MapView>
          ) : (
            <View style={styles.loadingMapOverlay}>
              <View style={styles.loadingRadar}>
                <View style={styles.loadingRadarCircle1} />
                <View style={styles.loadingRadarCircle2} />
                <ActivityIndicator size="large" color={COLORS.primary} style={{ zIndex: 10 }} />
                <View style={styles.radarCenterDot} />
              </View>
              <Text style={styles.loadingMapText}>{t('nav_acquiring_gps')}</Text>
              <Text style={styles.loadingMapSubText}>{t('nav_plotting_route')}</Text>
            </View>
          )}

          <TouchableOpacity
            style={styles.externalNavBtn}
            onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${customerLocation.latitude},${customerLocation.longitude}`)}
          >
            <MapPinIcon color="#fff" size={20} />
            <Text style={styles.externalNavText}>{t('nav_navigate_btn')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.externalNavBtn, { right: 20, top: 40, bottom: 'auto', left: undefined, backgroundColor: COLORS.primaryDark }]}
            onPress={() => setSupportOptionsVisible(true)}
          >
            <MessageSquareIcon color="#fff" size={20} />
            <Text style={styles.externalNavText}>{t('nav_support_btn')}</Text>
          </TouchableOpacity>

          {/* Map footer navigation tray */}
          <View style={styles.mapNavigationTray}>
            <View style={styles.mapTrayGrid}>
              <View>
                <Text style={styles.mapTrayTitle}>{t('nav_estimated_arrival')}</Text>
                <Text style={styles.mapTrayVal}>{computedEta}</Text>
              </View>
              <View style={{ alignItems: 'center' }}>
                <Text style={styles.mapTrayTitle}>{t('nav_distance_label')}</Text>
                <Text style={styles.mapTrayVal}>{computedDistance}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.mapTrayTitle}>{t('nav_earning_label')}</Text>
                <Text style={styles.mapTrayVal}>₹{Number(selectedJob.amount || 0).toFixed(2)}</Text>
              </View>
            </View>

            <View style={styles.trayButtonRow}>
              <TouchableOpacity
                style={styles.trayIconBtn}
                onPress={handleCallCustomer}
              >
                <PhoneIcon color={COLORS.textPrimary} size={20} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.trayIconBtn} onPress={() => setChatModalVisible(true)}>
                <MessageSquareIcon color={COLORS.textPrimary} size={20} />
              </TouchableOpacity>
              <Button
                title={t('nav_mark_arrived')}
                loading={isMarkingArrived}
                disabled={isMarkingArrived}
                onPress={async () => {
                  if (worker && selectedJob) {
                    setIsMarkingArrived(true);
                    try {
                      await updateBookingStatus(worker._id, selectedJob.id, 'Arrived');
                      if (socketRef.current) {
                        socketRef.current.emit('update_booking_status', { bookingId: selectedJob.id, status: 'Arrived' });
                      }
                      const updatedBookings = bookings.map(b => b._id === selectedJob.id ? { ...b, status: 'Arrived' } : b);
                      setBookings(updatedBookings);
                      setJobFlowStep('start');
                    } catch (e: any) {
                      console.error('Failed to mark arrived', e);
                      Alert.alert(t('error'), e?.response?.data?.message || t('status_update_failed'));
                    } finally {
                      setIsMarkingArrived(false);
                    }
                  } else {
                    setJobFlowStep('start');
                  }
                }}
                variant="primary"
                style={{ flex: 1, marginLeft: 12 }}
              />
            </View>
          </View>

          <Modal visible={supportOptionsVisible} animationType="fade" transparent={true} onRequestClose={() => setSupportOptionsVisible(false)}>
            <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)', justifyContent: 'center', alignItems: 'center' }}>
              <View style={{ backgroundColor: COLORS.surface, borderRadius: 16, width: '85%', overflow: 'hidden' }}>
                <View style={{ backgroundColor: COLORS.background, paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: COLORS.borderLight, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: COLORS.textPrimary, fontWeight: '800', fontSize: 18 }}>{t('support_modal_title')}</Text>
                  <TouchableOpacity onPress={() => setSupportOptionsVisible(false)} style={{ padding: 4, borderRadius: 20, backgroundColor: COLORS.border }}>
                    <Text style={{ fontSize: 16, color: COLORS.textSecondary, fontWeight: 'bold' }}>✕</Text>
                  </TouchableOpacity>
                </View>
                <View style={{ padding: 20 }}>
                  <TouchableOpacity 
                    style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.primaryLight, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: COLORS.primaryLightHover, marginBottom: 12 }}
                    onPress={() => {
                      setSupportOptionsVisible(false);
                      onNavigateTo('SupportChat');
                    }}
                  >
                    <View style={{ backgroundColor: COLORS.primary, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 16 }}>
                      <MessageSquareIcon color="#fff" size={20} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: COLORS.textPrimary, fontWeight: '800', fontSize: 14, marginBottom: 2 }}>{t('support_modal_live_chat')}</Text>
                      <Text style={{ color: COLORS.textSecondary, fontWeight: '500', fontSize: 12 }}>{t('support_modal_live_chat_sub')}</Text>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity 
                    style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.warningLight, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: COLORS.warning, opacity: 0.95 }}
                    onPress={() => {
                      setSupportOptionsVisible(false);
                      setTicketModalVisible(true);
                    }}
                  >
                    <View style={{ backgroundColor: COLORS.warning, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 16 }}>
                      <MapPinIcon color="#fff" size={20} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: COLORS.textPrimary, fontWeight: '800', fontSize: 14, marginBottom: 2 }}>{t('support_modal_raise_ticket')}</Text>
                      <Text style={{ color: COLORS.textSecondary, fontWeight: '500', fontSize: 12 }}>{t('support_modal_raise_ticket_sub')}</Text>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.dangerLight, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: COLORS.danger, marginTop: 12 }}
                    onPress={() => {
                      setSupportOptionsVisible(false);
                      setCancelJobModalVisible(true);
                    }}
                  >
                    <View style={{ backgroundColor: COLORS.danger, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 16 }}>
                      <XCircleIcon color="#fff" size={20} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: COLORS.textPrimary, fontWeight: '800', fontSize: 14, marginBottom: 2 }}>Cancel This Job</Text>
                      <Text style={{ color: COLORS.textSecondary, fontWeight: '500', fontSize: 12 }}>Notify the customer you can't complete this job</Text>
                    </View>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>

        </View>
      )}

      {/* ==========================================
          5. START WORK SCREEN (OTP & PHOTOS)
          ========================================== */}
      {jobFlowStep === 'start' && selectedJob && (
        <KeyboardAwareScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          enableOnAndroid
          keyboardShouldPersistTaps="handled"
          extraScrollHeight={20}
        >
          <Text style={styles.screenHeading}>{t('start_title')}</Text>
          <Text style={styles.screenSub}>{t('start_sub')}</Text>

          <Card style={styles.flowCard}>
            {/* Customer OTP Verification */}
            <Text style={styles.inputSectionHeader}>{t('start_otp_step')}</Text>
            <Text style={styles.inputSectionSub}>{t('start_otp_step_sub')}</Text>

            <View style={styles.otpVerifyContainer}>
              <TextInput
                style={styles.otpVerifyInput}
                placeholder={t('start_otp_placeholder')}
                placeholderTextColor={COLORS.textMuted}
                maxLength={4}
                value={otpValue}
                onChangeText={setOtpValue}
                keyboardType="number-pad"
              />
            </View>
            {otpError ? <Text style={styles.otpErrorMsg}>{otpError}</Text> : null}

            {/* Pre work photos */}
            <Text style={[styles.inputSectionHeader, { marginTop: 18 }]}>{t('start_photo_step')}</Text>
            <Text style={styles.inputSectionSub}>{t('start_photo_step_sub')}</Text>

            <TouchableOpacity
              style={[styles.cameraCaptureCard, beforePhoto ? styles.cameraCaptureCardActive : null]}
              onPress={() => handleCapturePhoto('before')}
              disabled={isUploadingPhoto}
            >
              {isUploadingPhoto && !beforePhoto ? (
                <ActivityIndicator color={COLORS.primary} />
              ) : beforePhoto ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                  <CheckCircleIcon color="#2CA01C" size={16} />
                  <Text style={[styles.cameraCaptureTextActive, { marginLeft: 6 }]}>{t('start_photo_saved')}</Text>
                </View>
              ) : (
                <View style={{ alignItems: 'center' }}>
                  <UploadCloudIcon color={COLORS.primary} size={26} />
                  <Text style={styles.cameraCaptureText}>{t('start_photo_capture_hint')}</Text>
                </View>
              )}
            </TouchableOpacity>

            <Button
              title={isStartingService ? t('start_starting_service') : t('start_service_now')}
              loading={isStartingService}
              disabled={isStartingService}
              onPress={async () => {
                if (!beforePhoto) {
                  setOtpError(t('start_photo_required_error'));
                  return;
                }
                if (!otpValue || otpValue.trim().length !== 4) {
                  setOtpError(t('start_otp_invalid_length'));
                  return;
                }

                if (worker && selectedJob) {
                  setOtpError('');
                  setIsStartingService(true);
                  const nowIso = new Date().toISOString();

                  try {
                    // Verify the OTP with the backend FIRST — it rejects a
                    // wrong code with a 400, so the UI must only advance to
                    // the in-progress screen once the server has actually
                    // confirmed it. Advancing optimistically before this
                    // resolved (the previous behavior) meant any OTP value,
                    // right or wrong, looked like it "worked" from the
                    // worker's side even when the backend silently rejected
                    // it in the background.
                    await updateBookingStatus(worker._id, selectedJob.id, 'InProgress', otpValue, nowIso, beforePhoto || undefined);

                    setSelectedJob((prev: any) => prev ? {
                      ...prev,
                      status: 'InProgress',
                      startedAt: nowIso,
                      rawBooking: {
                        ...(prev.rawBooking || {}),
                        status: 'InProgress',
                        startedAt: nowIso,
                      }
                    } : null);

                    const updatedBookings = bookings.map(b =>
                      (b._id === selectedJob.id || b.id === selectedJob.id)
                        ? { ...b, status: 'InProgress', startedAt: nowIso }
                        : b
                    );
                    setBookings(updatedBookings);

                    if (socketRef.current) {
                      socketRef.current.emit('update_booking_status', { bookingId: selectedJob.id, status: 'InProgress', startedAt: nowIso });
                    }

                    setJobFlowStep('wip');
                  } catch (e: any) {
                    setOtpError(e?.response?.data?.message || t('start_otp_verify_failed'));
                  } finally {
                    setIsStartingService(false);
                  }
                } else {
                  setJobFlowStep('wip');
                }
              }}
              variant="primary"
              size="lg"
              style={{ width: '100%', marginTop: 24 }}
            />

            <TouchableOpacity
              style={{ paddingVertical: 12, alignItems: 'center', marginTop: 8 }}
              onPress={() => setCancelJobModalVisible(true)}
            >
              <Text style={{ color: COLORS.danger, fontWeight: '600', fontSize: 13 }}>Cancel Job</Text>
            </TouchableOpacity>
          </Card>
        </KeyboardAwareScrollView>
      )}

      {/* ==========================================
          6. WORK IN PROGRESS (WIP) SCREEN
          ========================================== */}
      {jobFlowStep === 'wip' && selectedJob && (
        <View style={styles.stepContainer}>
          <Card style={styles.flowCard}>
            {(() => {
              // Delivery & Logistics bookings have a separate drop-off point
              // from the pickup address/coords already shown on the details
              // screen. Only that category actually has a drop location to
              // show, and only once it's actually present on the booking.
              const rawBooking = selectedJob.rawBooking || {};
              const isDeliveryJob = rawBooking.subcategory?.categoryId === 'delivery-logistics';
              const dropLat = rawBooking.dropLat;
              const dropLng = rawBooking.dropLng;
              if (!isDeliveryJob || dropLat == null || dropLng == null) return null;

              const pickupLat = rawBooking.lat;
              const pickupLng = rawBooking.lng;
              const hasPickup = pickupLat != null && pickupLng != null;
              const dropPoint = { latitude: dropLat, longitude: dropLng };
              const pickupPoint = hasPickup ? { latitude: pickupLat, longitude: pickupLng } : dropPoint;

              return (
                <>
                  <View style={styles.mockMapContainer}>
                    <MapView
                      style={{ flex: 1 }}
                      scrollEnabled={false}
                      zoomEnabled={false}
                      rotateEnabled={false}
                      pitchEnabled={false}
                      initialRegion={{
                        latitude: (pickupPoint.latitude + dropPoint.latitude) / 2,
                        longitude: (pickupPoint.longitude + dropPoint.longitude) / 2,
                        latitudeDelta: Math.max(0.02, Math.abs(pickupPoint.latitude - dropPoint.latitude) * 2.2),
                        longitudeDelta: Math.max(0.02, Math.abs(pickupPoint.longitude - dropPoint.longitude) * 2.2),
                      }}
                    >
                      {hasPickup && (
                        <Marker coordinate={pickupPoint} anchor={{ x: 0.5, y: 1.0 }}>
                          <MapWorkerMarker serviceName={selectedJob.serviceType} categoryName={selectedJob.tag} size={28} />
                        </Marker>
                      )}
                      <Marker coordinate={dropPoint} anchor={{ x: 0.5, y: 1.0 }}>
                        <MapCustomerMarker label={t('wip_drop_location_label')} type="customer" size={20} />
                      </Marker>
                      {hasPickup && (
                        <Polyline
                          coordinates={[pickupPoint, dropPoint]}
                          strokeWidth={4}
                          strokeColor={COLORS.primary}
                          lineDashPattern={[6, 6]}
                        />
                      )}
                    </MapView>
                  </View>
                  <TouchableOpacity
                    style={styles.wipDropRouteBtn}
                    onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${dropLat},${dropLng}`)}
                  >
                    <MapPinIcon color="#fff" size={16} />
                    <Text style={styles.wipDropRouteBtnText}>{t('wip_open_route_to_drop')}</Text>
                  </TouchableOpacity>
                </>
              );
            })()}

            {/* Clean Timer Display without Ring */}
            <View style={{ alignItems: 'center', marginVertical: 12 }}>
              <Text style={{ fontSize: 32, fontWeight: '900', color: COLORS.textPrimary, letterSpacing: 1 }}>
                {String(Math.floor(elapsedTime / 60)).padStart(2, '0')}:{String(elapsedTime % 60).padStart(2, '0')}
              </Text>
              <Text style={{ fontSize: 11, fontWeight: '700', color: COLORS.textMuted, marginTop: 2, letterSpacing: 1 }}>
                {t('wip_elapsed_time')}
              </Text>
            </View>

            <Text style={styles.flowCardTitle}>{t('wip_title')}</Text>
            <Text style={styles.flowCardSub}>{t('wip_sub')}</Text>

            <Card style={styles.innerJobStats}>
              <Text style={styles.innerJobStatsTitle}>{t('wip_current_task')}</Text>
              <Text style={styles.innerJobStatsVal}>{selectedJob.serviceType}</Text>
              <Text style={styles.innerJobStatsSub}>{t('dash_customer_prefix')} {selectedJob.customerName}</Text>
            </Card>

            <View style={styles.wipPhotoUploadRow}>
              <TouchableOpacity
                style={[styles.wipPhotoBtn, afterPhoto ? styles.wipPhotoBtnActive : null]}
                onPress={() => handleCapturePhoto('after')}
                disabled={isUploadingPhoto}
              >
                {isUploadingPhoto && !afterPhoto ? (
                  <ActivityIndicator color={COLORS.primary} />
                ) : afterPhoto ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                    <CheckCircleIcon color="#2CA01C" size={16} />
                    <Text style={[styles.wipPhotoTextActive, { marginLeft: 6 }]}>{t('wip_photo_uploaded')}</Text>
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <CameraIcon color={COLORS.textSecondary} size={16} />
                    <Text style={[styles.wipPhotoText, { marginLeft: 6 }]}>{t('wip_photo_upload_hint')}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.notesWipInput}
              placeholder={t('wip_notes_placeholder')}
              placeholderTextColor={COLORS.textMuted}
              value={addNotes}
              onChangeText={setAddNotes}
            />

            <TouchableOpacity
              style={{ padding: 12, alignItems: 'center', marginTop: 8 }}
              onPress={() => setIssueModalVisible(true)}
            >
              <Text style={{ color: COLORS.danger, fontWeight: '600', fontSize: 13 }}>{t('wip_raise_issue')}</Text>
            </TouchableOpacity>

            <Button
              title={t('wip_end_service')}
              loading={isEndingService}
              disabled={isEndingService}
              onPress={async () => {
                if (!afterPhoto) {
                  Alert.alert(t('wip_photo_required_title'), t('wip_photo_required_body'));
                  return;
                }
                if (worker && selectedJob) {
                  setIsEndingService(true);
                  try {
                    await updateBookingStatus(worker._id, selectedJob.id, 'PaymentPending', undefined, undefined, undefined, afterPhoto || undefined);
                    if (socketRef.current) {
                      socketRef.current.emit('update_booking_status', { bookingId: selectedJob.id, status: 'PaymentPending' });
                    }
                    const updatedBookings = bookings.map(b => b._id === selectedJob.id ? { ...b, status: 'PaymentPending' } : b);
                    setBookings(updatedBookings);
                    setJobFlowStep('complete');
                  } catch (e: any) {
                    console.error('Failed to update status', e);
                    Alert.alert(t('error'), e?.response?.data?.message || t('status_update_failed'));
                  } finally {
                    setIsEndingService(false);
                  }
                } else {
                  setJobFlowStep('complete');
                }
              }}
              variant="primary"
              size="lg"
              style={{ width: '100%', marginTop: 8 }}
            />
          </Card>
        </View>
      )}

      {/* ==========================================
          7. COMPLETE JOB SCREEN (INVOICE GENERATOR)
          ========================================== */}
      {jobFlowStep === 'complete' && selectedJob && (
        <KeyboardAwareScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          enableOnAndroid
          keyboardShouldPersistTaps="handled"
          extraScrollHeight={20}
        >
          <Text style={styles.screenHeading}>{t('complete_title')}</Text>
          <Text style={styles.screenSub}>{t('complete_sub')}</Text>

          <Card style={styles.flowCard}>
            <Text style={styles.invoiceTitle}>{t('complete_invoice_title')}</Text>

            <View style={styles.invoiceRow}>
              <Text style={styles.invoiceLabel}>{t('invoice_total_payment')}</Text>
              <Text style={styles.invoiceVal}>₹{Number(selectedJob.amount || 0).toFixed(2)}</Text>
            </View>

            {(() => {
              const bookingObj = selectedJob?.rawBooking || {};
              const subcatObj = bookingObj.subcategory || {};

              const gstRate = toFiniteNumber(subcatObj.gstRate !== undefined ? subcatObj.gstRate : bookingObj.gstRate, 0);
              const convenienceRate = toFiniteNumber(subcatObj.convenienceRate !== undefined ? subcatObj.convenienceRate : bookingObj.convenienceRate, 0);

              const baseAmt = toFiniteNumber(selectedJob?.amount, 0) + (parseInt(addCharges) || 0);

              const gstAmount = toFiniteNumber(bookingObj.gstAmount !== undefined ? bookingObj.gstAmount : baseAmt * (gstRate / 100), 0);
              const convenienceAmount = toFiniteNumber(bookingObj.convenienceFee !== undefined ? bookingObj.convenienceFee : baseAmt * (convenienceRate / 100), 0);
              const insuranceAmount = toFiniteNumber(bookingObj.insuranceFee, 0);

              return (
                <>
                  {(gstAmount + convenienceAmount) > 0 && (
                    <View style={styles.invoiceRow}>
                      <Text style={styles.invoiceLabel}>{t('invoice_taxes_fees_label')} ({gstRate}% + {convenienceRate}%)</Text>
                      <Text style={{...styles.invoiceVal, color: '#ef4444'}}>-₹{(gstAmount + convenienceAmount).toFixed(2)}</Text>
                    </View>
                  )}

                  {insuranceAmount > 0 && (
                    <View style={styles.invoiceRow}>
                      <Text style={styles.invoiceLabel}>{t('invoice_insurance_label')}</Text>
                      <Text style={{...styles.invoiceVal, color: '#ef4444'}}>-₹{insuranceAmount.toFixed(2)}</Text>
                    </View>
                  )}
                </>
              );
            })()}

            {/* Additional Payout fields */}
            <View style={styles.invoiceInputRow}>
              <Text style={styles.invoiceLabelInput}>{t('invoice_additional_charges')}</Text>
              <TextInput
                style={styles.invoiceInputBox}
                keyboardType="number-pad"
                value={addCharges}
                onChangeText={setAddCharges}
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.invoiceTotalRow}>
              <Text style={styles.invoiceTotalLabel}>{t('invoice_total_earnings')}</Text>
              <Text style={styles.invoiceTotalVal}>
                ₹{(() => {
                  const bookingObj = selectedJob?.rawBooking || {};
                  const subcatObj = bookingObj.subcategory || {};

                  const gstRate = toFiniteNumber(subcatObj.gstRate !== undefined ? subcatObj.gstRate : bookingObj.gstRate, 0);
                  const convenienceRate = toFiniteNumber(subcatObj.convenienceRate !== undefined ? subcatObj.convenienceRate : bookingObj.convenienceRate, 0);

                  const baseAmt = toFiniteNumber(selectedJob?.amount, 0) + (parseInt(addCharges) || 0);

                  const gst = toFiniteNumber(bookingObj.gstAmount !== undefined ? bookingObj.gstAmount : baseAmt * (gstRate / 100), 0);
                  const conv = toFiniteNumber(bookingObj.convenienceFee !== undefined ? bookingObj.convenienceFee : baseAmt * (convenienceRate / 100), 0);
                  const ins = toFiniteNumber(bookingObj.insuranceFee, 0);

                  const net = baseAmt - gst - conv - ins;
                  return Math.max(0, Number.isFinite(net) ? net : baseAmt).toFixed(2);
                })()}
              </Text>
            </View>

            <View style={styles.invoiceSecurityBanner}>
              <LockIcon color={COLORS.primaryDark} size={24} />
              <View style={{ width: 8 }} />
              <Text style={styles.invoiceSecurityText}>
                {t('invoice_security_note')}
              </Text>
            </View>

            {(() => {
              const bookingObj = selectedJob?.rawBooking || {};
              const pStatus = String(bookingObj.paymentStatus || bookingObj.payment_status || '').toUpperCase();

              // paymentStatus is the only field that reflects money actually
              // collected. paymentMethod only records what the customer
              // *selected* before ever reaching (or completing) checkout —
              // trusting it alone let any UPI/Card booking skip cash/QR
              // collection whether or not it was ever actually paid.
              const isPaidOnline = pStatus === 'PAID' || pStatus === 'SUCCESS';

              // Cash on Delivery / Razorpay QR cash-collection disabled — kept
              // commented, not deleted. Previously showed a "Show QR" button
              // here for unpaid-online bookings.
              // if (!isPaidOnline) {
              //   return (
              //     <Button
              //       title={t('invoice_show_qr_btn')}
              //       onPress={handleOpenQrModal}
              //       variant="outline"
              //       size="lg"
              //       style={{ width: '100%', marginTop: 16, marginBottom: 12 }}
              //     />
              //   );
              // }
              if (!isPaidOnline) {
                return null;
              }

              return (
                <View style={{ backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#10B981', padding: 14, borderRadius: 12, alignItems: 'center', marginTop: 16, marginBottom: 12 }}>
                  <Text style={{ color: '#047857', fontWeight: '800', fontSize: 14 }}>
                    {t('invoice_paid_online')}
                  </Text>
                  <Text style={{ color: '#059669', fontSize: 12, marginTop: 2 }}>
                    {t('invoice_no_cash_needed')}
                  </Text>
                </View>
              );
            })()}

            <View style={{ marginTop: 20, marginBottom: 16, alignItems: 'center' }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: '#333', marginBottom: 10 }}>{t('invoice_rate_customer')}</Text>
              <View style={{ flexDirection: 'row', gap: 12, marginVertical: 10 }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <TouchableOpacity 
                    key={star} 
                    onPress={() => setCustomerRating(star)}
                    hitSlop={{ top: 20, bottom: 20, left: 10, right: 10 }}
                    style={{ padding: 4 }}
                  >
                    <StarIcon color={customerRating >= star ? COLORS.warning : '#e2e8f0'} size={40} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <Button
              title={t('invoice_payment_received_btn')}
              loading={isCompletingJob}
              disabled={isCompletingJob}
              onPress={async () => {
                if (worker && selectedJob) {
                  setIsCompletingJob(true);
                  try {
                    // Pass customerRating to updateBookingStatus
                    await updateBookingStatus(worker._id, selectedJob.id, 'Completed', undefined, undefined, undefined, undefined, customerRating);
                    if (socketRef.current) {
                      socketRef.current.emit('update_booking_status', { bookingId: selectedJob.id, status: 'Completed', customerRating });
                    }
                    const updatedBookings = bookings.map(b => b._id === selectedJob.id ? { ...b, status: 'Completed', customerRating } : b);
                    setBookings(updatedBookings);
                    setJobFlowStep('success');
                  } catch (e: any) {
                    console.error('Failed to complete job', e);
                    Alert.alert(t('error'), e?.response?.data?.message || t('status_update_failed'));
                  } finally {
                    setIsCompletingJob(false);
                  }
                }
              }}
              variant="success"
              size="lg"
              style={{ width: '100%' }}
            />
          </Card>
        </KeyboardAwareScrollView>
      )}

      {/* ==========================================
          8. JOB COMPLETION SUCCESS SCREEN
          ========================================== */}
      {jobFlowStep === 'success' && selectedJob && (
        <View style={styles.stepContainer}>
          <Card style={styles.successScreenCard}>
            <View style={styles.successDoublePulse}>
              <CheckCircleIcon color={COLORS.success} size={50} />
            </View>
            
            <Text style={styles.successFlowTitle}>{t('success_title')}</Text>
            <Text style={styles.successFlowSub}>
              {t('success_sub')}
            </Text>

            <View style={styles.summaryStatsRow}>
              <View style={styles.summaryStatItem}>
                <Text style={styles.summaryStatLabel}>{t('success_total_earned')}</Text>
                <Text style={styles.summaryStatVal}>₹{(() => {
                  const amt = toFiniteNumber(selectedJob.amount, 0) + (parseInt(addCharges) || 0);
                  const gst = toFiniteNumber(
                    selectedJob.rawBooking?.gstAmount !== undefined ? selectedJob.rawBooking.gstAmount : amt * (toFiniteNumber(selectedJob.rawBooking?.subcategory?.gstRate, 18) / 100),
                    0
                  );
                  const conv = toFiniteNumber(
                    selectedJob.rawBooking?.convenienceFee !== undefined ? selectedJob.rawBooking.convenienceFee : amt * (toFiniteNumber(selectedJob.rawBooking?.subcategory?.convenienceRate, 10) / 100),
                    0
                  );
                  const ins = toFiniteNumber(selectedJob.rawBooking?.insuranceFee, 0);
                  const net = amt - gst - conv - ins;
                  return (Number.isFinite(net) ? net : amt).toFixed(2);
                })()}</Text>
                <Text style={styles.summaryStatSub}>{t('success_credited')}</Text>
              </View>
              <View style={styles.summaryStatItem}>
                <Text style={styles.summaryStatLabel}>{t('success_rating_label')}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                  <StarIcon color={COLORS.warning} size={16} />
                  <Text style={[styles.summaryStatVal, { marginTop: 0, marginLeft: 4 }]}>5.0</Text>
                </View>
                <Text style={styles.summaryStatSub}>{t('perf_status_excellent')}</Text>
              </View>
            </View>

            <Button
              title={t('success_return_dashboard')}
              onPress={() => {
                setActiveJob(null);
                setJobFlowStep('list');
              }} 
              variant="primary" 
              size="lg" 
              style={{ width: '100%', marginTop: 24 }}
            />
          </Card>
        </View>
      )}

      {/* Booking Chat Modal */}
      <Modal visible={chatModalVisible} animationType="slide" transparent={true}>
        <KeyboardAvoidingView 
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.chatModalContainer}>
            <View style={styles.chatModalHeader}>
              <Text style={styles.chatModalTitle}>{t('chat_with_prefix')} {selectedJob?.customerName}</Text>
              <TouchableOpacity onPress={() => setChatModalVisible(false)} style={styles.chatModalClose}>
                <Text style={{ fontSize: 18, color: COLORS.textMuted }}>✕</Text>
              </TouchableOpacity>
            </View>
            
            <FlatList
              data={chatMessages}
              keyExtractor={item => item.id || Math.random().toString()}
              contentContainerStyle={{ padding: 16 }}
              renderItem={({ item }) => {
                const isMe = item.senderRole === 'worker';
                return (
                  <View style={{ alignSelf: isMe ? 'flex-end' : 'flex-start', marginBottom: 12, maxWidth: '80%' }}>
                    <View style={{ 
                      backgroundColor: isMe ? COLORS.primary : '#F1F5F9', 
                      padding: 12, 
                      borderRadius: 16,
                      borderBottomRightRadius: isMe ? 4 : 16,
                      borderBottomLeftRadius: isMe ? 16 : 4
                    }}>
                      <Text style={{ color: isMe ? '#fff' : COLORS.textPrimary, fontSize: 13 }}>{item.text}</Text>
                    </View>
                  </View>
                );
              }}
              ListEmptyComponent={
                <View style={{ alignItems: 'center', marginTop: 40 }}>
                  <Text style={{ color: COLORS.textMuted, fontSize: 13 }}>{t('chat_empty_hint')}</Text>
                </View>
              }
            />

            <View style={styles.chatInputRow}>
              <TextInput
                value={chatInput}
                onChangeText={setChatInput}
                placeholder={t('chat_input_placeholder')}
                placeholderTextColor={COLORS.textMuted}
                style={styles.chatInputText}
              />
              <TouchableOpacity onPress={handleSendChatMessage} style={[styles.chatSendBtn, { backgroundColor: chatInput.trim() ? COLORS.primary : COLORS.border }]}>
                <Text style={{ color: COLORS.textOnPrimary, fontSize: 16, fontWeight: '800' }}>{'>'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Cash on Delivery / Razorpay QR cash-collection disabled — kept
          commented, not deleted. */}
      {/*
      <Modal visible={qrModalVisible} animationType="fade" transparent={true}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: COLORS.surface, padding: 24, borderRadius: 24, width: '92%', maxWidth: 420, alignItems: 'center' }}>
            <Text style={{ fontSize: 18, fontWeight: '900', color: COLORS.textPrimary, marginBottom: 4 }}>
              {t('qr_modal_title')}
            </Text>
            <Text style={{ fontSize: 12, color: COLORS.textMuted, textAlign: 'center', marginBottom: 16 }}>
              {t('qr_modal_sub')}
            </Text>

            <View style={{ padding: 16, backgroundColor: '#ffffff', borderRadius: 20, borderWidth: 2, borderColor: COLORS.primaryLight, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 8, alignItems: 'center', justifyContent: 'center', width: Math.min(320, width * 0.78), height: Math.min(320, width * 0.78) }}>
              {isGeneratingQr ? (
                <ActivityIndicator size="large" color={COLORS.primary} />
              ) : qrGenerationError ? (
                <Text style={{ color: COLORS.danger, fontSize: 12, textAlign: 'center', maxWidth: 220 }}>
                  {qrGenerationError}
                </Text>
              ) : qrCodeData ? (
                <Image
                  source={{ uri: qrCodeData.image_url }}
                  style={{ width: '100%', height: '100%', borderRadius: 8 }}
                  resizeMode="contain"
                />
              ) : null}
            </View>

            {qrCodeData && (
              <>
                <View style={{ backgroundColor: '#EFF6FF', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, marginTop: 16, borderWidth: 1, borderColor: '#BFDBFE' }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: '#1E40AF', textAlign: 'center' }}>
                    {t('qr_modal_amount_prefix')} ₹{qrCodeData.amount}
                  </Text>
                </View>

                <Text style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 8, fontWeight: '600' }}>
                  {t('qr_modal_supports')}
                </Text>

                {qrPaymentStatus?.isPaid ? (
                  <View style={{ backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#10B981', padding: 10, borderRadius: 12, marginTop: 12, width: '100%', alignItems: 'center' }}>
                    <Text style={{ color: '#047857', fontWeight: '800', fontSize: 13 }}>
                      {t('qr_modal_payment_confirmed')} (₹{qrPaymentStatus.amountReceived})
                    </Text>
                  </View>
                ) : (
                  <Button
                    title={isCheckingPayment ? t('qr_modal_checking') : t('qr_modal_check_status')}
                    onPress={handleCheckQrPayment}
                    variant="outline"
                    style={{ width: '100%', marginTop: 16 }}
                    disabled={isCheckingPayment}
                  />
                )}
              </>
            )}

            {qrGenerationError && (
              <Button
                title={t('qr_modal_retry')}
                onPress={handleOpenQrModal}
                variant="outline"
                style={{ width: '100%', marginTop: 16 }}
              />
            )}

            <Button
              title={t('qr_modal_close')}
              onPress={() => setQrModalVisible(false)}
              variant="primary"
              style={{ width: '100%', marginTop: 12 }}
            />
          </View>
        </View>
      </Modal>
      */}

      <Modal
        visible={issueModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIssueModalVisible(false)}
      >
        <KeyboardAvoidingView 
          style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.4)', justifyContent: 'flex-end' }} 
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.chatModalContainer}>
            <View style={styles.chatModalHeader}>
              <Text style={styles.chatModalTitle}>{t('issue_modal_title')}</Text>
              <TouchableOpacity onPress={() => setIssueModalVisible(false)}>
                <Text style={{ fontSize: 18, color: '#94a3b8', paddingHorizontal: 10 }}>X</Text>
              </TouchableOpacity>
            </View>
            <View style={{ padding: 20 }}>
              {getIssueCategories(selectedJob?.serviceType || '').map((cat, idx) => (
                <TouchableOpacity 
                  key={idx} 
                  style={{ padding: 16, backgroundColor: '#f1f5f9', marginBottom: 12, borderRadius: 12 }}
                  onPress={() => handleRaiseIssue(cat)}
                >
                  <Text style={{ color: '#334155', fontWeight: '600' }}>{cat}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      
      <SupportTicketModal
        visible={ticketModalVisible}
        onClose={() => setTicketModalVisible(false)}
        workerId={worker?._id}
      />

      <CancelJobModal
        visible={cancelJobModalVisible}
        onClose={() => setCancelJobModalVisible(false)}
        onConfirm={handleConfirmCancelJob}
        isLoading={isCancellingJob}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  stepContainer: {
    flex: 1,
    padding: 16,
    justifyContent: 'center',
    minHeight: height * 0.7,
  },
  screenHeading: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 10,
  },
  screenSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
    marginBottom: 16,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
    marginVertical: 12,
  },

  // 1. Available Jobs Screen
  searchBarBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    paddingHorizontal: 14,
    height: 46,
    marginBottom: 14,
  },
  searchBarInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginLeft: 10,
  },
  filterContainer: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    marginRight: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterTextActive: {
    color: COLORS.textOnPrimary,
    fontWeight: '700',
  },
  jobListCard: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  jobListHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  jobListAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  jobListService: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  jobListDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4,
  },
  jobListDetailText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginLeft: 6,
    flex: 1,
  },
  jobListFooter: {
    borderTopWidth: 1,
    borderColor: COLORS.borderLight,
    paddingTop: 12,
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  jobListMeta: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  jobListActions: {
    flexDirection: 'row',
  },
  rejectBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: COLORS.dangerLight,
    marginRight: 8,
  },
  rejectBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.danger,
  },
  acceptBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: COLORS.primary,
  },
  acceptBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  emptyCard: {
    alignItems: 'center',
    padding: 24,
    borderRadius: 16,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 8,
  },
  emptyDesc: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },

  // 2. Job Details Screen
  backBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
  },
  backBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  detailCard: {
    padding: 20,
    borderRadius: 18,
  },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  detailAmount: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.primaryDark,
  },
  detailTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  detailMetaText: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  detailSectionLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 8,
  },
  detailValText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  detailAddressText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginLeft: 6,
    flex: 1,
  },
  notesBox: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 12,
    marginTop: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  notesText: {
    fontSize: 13,
    fontStyle: 'italic',
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  detailsActionRow: {
    flexDirection: 'row',
    marginTop: 20,
  },

  // Mock Map preview box
  mockMapContainer: {
    width: '100%',
    height: 120,
    backgroundColor: COLORS.border,
    borderRadius: 14,
    marginVertical: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  mapEtaBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    color: COLORS.textOnPrimary,
    fontSize: 10,
    fontWeight: '700',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  wipDropRouteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  wipDropRouteBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 6,
  },

  // 3. Job Accepted Screen
  flowCard: {
    padding: 20,
    borderRadius: 18,
    alignItems: 'center',
  },
  successPulse: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  flowCardTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  flowCardSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  compactJobCard: {
    width: '100%',
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    borderRadius: 14,
    alignItems: 'stretch',
  },
  compactJobLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textMuted,
  },
  compactJobTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  compactJobAddress: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  compactJobGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderColor: COLORS.border,
    paddingTop: 10,
    marginTop: 10,
  },
  compactGridTitle: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.textMuted,
  },
  compactGridVal: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primaryDark,
    marginTop: 2,
  },
  travelActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 16,
  },
  travelCallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    height: 44,
    width: '48%',
  },
  travelCallText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
    marginLeft: 8,
  },

  // 4. Live Navigation Screen
  navigationFullContainer: {
    flex: 1,
    height: height * 0.75,
  },
  fullMapCanvas: {
    flex: 1,
    backgroundColor: '#CBD5E1',
    position: 'relative',
  },
  markerWorkerMap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    borderWidth: 2,
    borderColor: COLORS.surface,
  },
  markerCustomerMap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2CA01C', // Emerald 500
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    borderWidth: 2,
    borderColor: COLORS.surface,
  },
  externalNavBtn: {
    position: 'absolute',
    bottom: 180,
    right: 16,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 24,
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 8,
  },
  loadingMapOverlay: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingRadar: {
    width: 120,
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  loadingRadarCircle1: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: COLORS.primaryLight,
    opacity: 0.3,
  },
  loadingRadarCircle2: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.primary,
    opacity: 0.15,
  },
  radarCenterDot: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.primaryDark,
    zIndex: 11,
  },
  loadingMapText: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  loadingMapSubText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  externalNavText: {
    color: COLORS.textOnPrimary,
    fontSize: 14,
    fontWeight: '800',
    marginLeft: 8,
  },
  mapFloatHeader: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 12,
    padding: 10,
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  mapFloatHeaderTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  mapFloatHeaderSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  mapNavigationTray: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 8,
  },
  mapTrayGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderColor: COLORS.borderLight,
  },
  mapTrayTitle: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.textMuted,
  },
  mapTrayVal: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  trayButtonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  trayIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    marginRight: 8,
  },

  // 5. Start Work Screen Details
  inputSectionHeader: {
    alignSelf: 'flex-start',
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  inputSectionSub: {
    alignSelf: 'flex-start',
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: 8,
  },
  otpVerifyContainer: {
    flexDirection: 'row',
    width: '100%',
    height: 48,
    marginVertical: 6,
  },
  otpVerifyInput: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  otpVerifyBtn: {
    width: 90,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpVerifyBtnText: {
    color: COLORS.textOnPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  otpErrorMsg: {
    color: COLORS.danger,
    fontSize: 12,
    alignSelf: 'flex-start',
    marginTop: 2,
    fontWeight: '600',
  },
  cameraCaptureCard: {
    width: '100%',
    height: 80,
    backgroundColor: COLORS.background,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 12,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 6,
  },
  cameraCaptureCardActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
    borderStyle: 'solid',
  },
  cameraCaptureText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
    marginTop: 4,
  },
  cameraCaptureTextActive: {
    fontSize: 12,
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  checklistList: {
    width: '100%',
    marginVertical: 6,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  checkBtnBox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: COLORS.textMuted,
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtnBoxActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  checkText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  checkTextActive: {
    color: COLORS.textPrimary,
    fontWeight: '600',
  },

  // 6. WIP Screen
  progressRingWrapper: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 6,
    borderColor: COLORS.primaryLight,
    borderTopColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  progressRingCircle: {
    alignItems: 'center',
  },
  progressRingText: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  progressRingSub: {
    fontSize: 7,
    color: COLORS.textMuted,
    fontWeight: '700',
    marginTop: 1,
  },
  innerJobStats: {
    width: '100%',
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    borderRadius: 12,
    alignItems: 'stretch',
    marginVertical: 12,
  },
  innerJobStatsTitle: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.textMuted,
  },
  innerJobStatsVal: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  innerJobStatsSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  wipPhotoUploadRow: {
    width: '100%',
    marginVertical: 6,
  },
  wipPhotoBtn: {
    height: 48,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wipPhotoBtnActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  wipPhotoText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  wipPhotoTextActive: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  notesWipInput: {
    width: '100%',
    height: 46,
    backgroundColor: COLORS.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    fontSize: 13,
    marginVertical: 10,
    color: COLORS.textPrimary,
  },

  // 7. Complete Payout
  invoiceTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: 16,
  },
  invoiceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: COLORS.borderLight,
    width: '100%',
  },
  invoiceLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  invoiceVal: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  invoiceInputRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    width: '100%',
  },
  invoiceLabelInput: {
    fontSize: 13,
    color: COLORS.textSecondary,
    flex: 1,
  },
  invoiceInputBox: {
    width: 60,
    height: 34,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
    backgroundColor: COLORS.background,
    padding: 0,
  },
  invoiceTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    width: '100%',
  },
  invoiceTotalLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  invoiceTotalVal: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.primaryDark,
  },
  invoiceSecurityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primaryLight,
    padding: 10,
    borderRadius: 10,
    marginVertical: 14,
  },
  invoiceSecurityText: {
    fontSize: 10,
    color: COLORS.primaryDark,
    fontWeight: '600',
    flex: 1,
    lineHeight: 14,
  },
  ticketSuccessText: {
    color: COLORS.primaryDark,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  chatModalContainer: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '65%',
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 10,
  },
  chatModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
  },
  chatModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  chatModalClose: {
    padding: 4,
  },
  chatInputRow: {
    flexDirection: 'row',
    padding: 12,
    borderTopWidth: 1,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    backgroundColor: COLORS.surface,
  },
  chatInputText: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 13,
    marginRight: 12,
  },
  chatSendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // 8. Success Job End
  successScreenCard: {
    padding: 24,
    borderRadius: 20,
    alignItems: 'center',
  },
  successDoublePulse: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  successFlowTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  successFlowSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  summaryStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 20,
    backgroundColor: COLORS.background,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  summaryStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryStatLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.textMuted,
  },
  summaryStatVal: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.primaryDark,
    marginTop: 2,
  },
  summaryStatSub: {
    fontSize: 10,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
});
