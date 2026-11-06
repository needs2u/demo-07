import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { ActivityIndicator, Alert, AppState } from 'react-native';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { downscaleImage } from '../lib/imageUtils';
import io from 'socket.io-client';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Dimensions,
  RefreshControl,
  Linking,
  Modal,
  FlatList,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { COLORS } from '../theme/colors';
import { Card, Button, Badge, Header } from '../components/UI';
import { BellIcon } from '../components/CustomIcons';
import { API_URL, socketAuth } from '../lib/api';
import { useResponsive } from '../lib/useResponsive';
import { calculateDistance, estimateEtaMinutes } from '../lib/distance';
import { useRoadDistances, fetchRoadRoute } from '../lib/roadDistance';
import { JobAddOns } from '../components/JobAddOns';
import { MapWorkerMarker } from '../components/MapWorkerMarker';
import { OtpBoxInput } from '../components/OtpBoxInput';
import { MapCustomerMarker } from '../components/MapCustomerMarker';
import {
  MapPinIcon,
  PhoneIcon,
  MessageSquareIcon,
  CheckCircleIcon,
  UploadCloudIcon,
  SearchIcon,
  MoonIcon,
  AwardIcon,
  CameraIcon,
  LockIcon,
  StarIcon,
  XCircleIcon,
  ClockIcon,
  CheckIcon,
  AlertTriangleIcon
} from '../components/CustomIcons';
import { VoiceSearchButton } from '../components/VoiceSearchButton';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../constants/translations';
import { updateBookingStatus, acceptJob, cancelJob, uploadImage, getNetWorkerPayout, getCustomerTotal, toFiniteNumber, isParcelDelivery, ParcelDeclaration } from '../lib/api';
import { JobPrice } from '../components/JobPrice';
import SupportTicketModal from '../components/SupportTicketModal';
import { CancelJobModal } from '../components/CancelJobModal';
import { track } from '../lib/analytics';

// Temporary mock type for Job backwards compatibility
export interface Job {
  id: string;
  tag: 'Urgent' | 'Highest Pay' | 'Nearby' | 'Latest' | 'Assigned';
  // What the partner receives after fees (getNetWorkerPayout)
  amount: number;
  // What the customer pays — the same price the customer app shows
  customerTotal?: number;
  priorityFee?: number;
  serviceType: string;
  address: string;
  eta: string;
  distance: string;
  customerName: string;
  customerPhone?: string;
  duration: string;
  scheduledDate: string;
  scheduledTime: string;
  notes: string;
  checklist: string[];
  rawBooking?: any;
  status?: string;
  distanceKm?: number | null;
  user?: any;
}

const { height } = Dimensions.get('window');

interface JobScreensProps {
  isOnline: boolean;
  onNavigateTo: (screen: string) => void;
  setActiveJob: (job: Job | null) => void;
  launchJob: Job | null;
  onLaunchConsumed: () => void;
}

export const JobScreens: React.FC<JobScreensProps> = ({
  isOnline,
  onNavigateTo,
  setActiveJob,
  launchJob,
  onLaunchConsumed
}) => {
  // Navigation inside the Job screens:
  // 'list' -> 'details' -> 'accepted' -> 'navigation' -> 'start' -> 'wip' -> 'complete' -> 'success'
  const [jobFlowStep, setJobFlowStep] = useState<'list' | 'details' | 'accepted' | 'navigation' | 'start' | 'wip' | 'complete' | 'success'>('list');
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [activeFilter, setActiveFilter] = useState<'Nearby' | 'Urgent' | 'Highest Pay' | 'Latest'>('Nearby');
  const { isTablet, gridColumns } = useResponsive();
  const travelColumns = isTablet ? gridColumns : 2;
  const travelCallBtnWidthPercent = 100 / travelColumns - 2;

  // This tab always opens on the available-jobs list — an active/accepted
  // job's status and progress live entirely on the separate Active Jobs
  // screens (Dashboard's "Upcoming Job Request" list, or the full Active
  // Jobs screen), not here. The only way into a specific job's flow step is
  // an explicit `launchJob` handed down from App.tsx — set right before
  // navigating here from: accepting a job (below), accepting an incoming
  // job push, or picking a job from the Active Jobs list.
  useEffect(() => {
    if (!launchJob) return;
    setSelectedJob(launchJob);
    if (launchJob.status === 'Accepted' || launchJob.status === 'Enroute') {
      // Land on the job-summary card, not the live map — the map only
      // opens when the worker taps "Start Navigation" on that card.
      setJobFlowStep('accepted');
    } else if (launchJob.status === 'Arrived') {
      setJobFlowStep('start');
    } else if (launchJob.status === 'InProgress') {
      setJobFlowStep('wip');
    } else if (launchJob.status === 'PaymentPending') {
      setJobFlowStep('complete');
    } else {
      setJobFlowStep('details');
    }
    onLaunchConsumed();
  }, [launchJob]);

  // Interaction States
  const [customerRating, setCustomerRating] = useState(5);
  const [otpValue, setOtpValue] = useState('');
  const [otpError, setOtpError] = useState('');
  const [] = useState<boolean[]>([false, false, false, false, false]);
  const [searchQuery, setSearchQuery] = useState('');
  const [] = useState(false);
  const [routeCoordinates, setRouteCoordinates] = useState<{latitude: number, longitude: number}[]>([]);
  const [routeDistance, setRouteDistance] = useState<number | null>(null);
  const [routeDuration, setRouteDuration] = useState<number | null>(null);

  const [beforePhoto, setBeforePhoto] = useState<string | null>(null);
  // Parcel pickup declaration — delivery jobs only, confirmed on the start
  // step before the ride can begin. Cleared whenever a different job opens.
  const EMPTY_DECLARATION: ParcelDeclaration = { noProhibitedItems: false, invoiceIncluded: false, matchesPhoto: false };
  const [parcelDeclaration, setParcelDeclaration] = useState<ParcelDeclaration>(EMPTY_DECLARATION);
  useEffect(() => {
    setParcelDeclaration(EMPTY_DECLARATION);
  }, [selectedJob?.id]);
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
        // quality: 1 — anything less makes expo-image-picker itself decode
        // the full-resolution photo unsampled just to compress it (see
        // imageUtils.ts), which crashed the app on lower-RAM devices right
        // after taking a before/after job photo. downscaleImage() below
        // does the resize instead, exactly once, at a safe target size.
        quality: 1,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setIsUploadingPhoto(true);
        const downscaledUri = await downscaleImage(result.assets[0].uri);
        const url = await uploadImage(downscaledUri);
        if (type === 'before') {
          setBeforePhoto(url);
        } else {
          setAfterPhoto(url);
        }
      }
    } catch (e: any) {
      console.error('Camera error', e);
      // Was always this one fixed string — since Start/End-Service hard-
      // block progress without a photo, a Supabase Storage quota/billing
      // outage (which this project has hit before) would silently stop
      // every worker from starting or completing any job platform-wide,
      // with nothing in the message to tell support or the worker why.
      const serverMsg = e?.response?.data?.message || e?.message;
      alert(serverMsg ? `${t('jobs_photo_capture_upload_error')} (${serverMsg})` : t('jobs_photo_capture_upload_error'));
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  // Chat States
  const [chatModalVisible, setChatModalVisible] = useState(false);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState('');
  const socketRef = React.useRef<any>(null);

  const [elapsedTime, setElapsedTime] = useState(0);
  const [issueModalVisible, setIssueModalVisible] = useState(false);
  const [supportOptionsVisible, setSupportOptionsVisible] = useState(false);
  const [ticketModalVisible, setTicketModalVisible] = useState(false);
  const [cancelJobModalVisible, setCancelJobModalVisible] = useState(false);
  const [isCancellingJob, setIsCancellingJob] = useState(false);

  const { worker, bookings, setBookings, refreshWorker } = useWorkerStore(
    useShallow((state) => ({
      worker: state.worker,
      bookings: state.bookings,
      setBookings: state.setBookings,
      refreshWorker: state.refreshWorker,
    }))
  );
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

  // An add-on the partner accepts (or the customer withdraws) changes the
  // open job's total and earnings on the server. Re-read the job so the
  // bill and "your earnings" on this screen show the new figures.
  const refreshSelectedJob = useCallback(async () => {
    await refreshWorker();
    const fresh = useWorkerStore.getState().bookings;
    setSelectedJob((prev: any) => {
      if (!prev) return prev;
      const latest = fresh.find((b: any) => b._id === prev.id);
      return latest ? { ...prev, rawBooking: latest, amount: getNetWorkerPayout(latest), customerTotal: getCustomerTotal(latest) } : prev;
    });
  }, [refreshWorker]);

  // Real-time map tracking states
  const [workerLocation, setWorkerLocation] = useState<any>(null);
  // Why the partner's own position can't be read right now. The navigation
  // screen shows it (with the button that fixes it) instead of spinning on
  // "Acquiring GPS" forever. Cleared by the next good fix.
  const [locationIssue, setLocationIssue] = useState<'permission' | 'services' | 'unavailable' | null>(null);
  // One location ping, run now. Set by the tracking effect below, so the
  // buttons that fix a location problem don't wait for the next 10 s tick.
  const locationPingRef = React.useRef<(() => void) | null>(null);
  // Where the customer is, from the booking. null when the booking has no
  // position: no pin is shown then, never a made-up one (this used to start
  // at a fixed spot in Hyderabad, and kept the previous job's position when
  // the next job had none).
  const [customerLocation, setCustomerLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  // True when customerLocation was looked up from the booking's address
  // because the booking itself had no position. That is good to street level
  // at best, so the map says so, and Google Maps is handed the address.
  const [customerLocationFromAddress, setCustomerLocationFromAddress] = useState(false);

  const bookingLat = selectedJob?.rawBooking?.lat;
  const bookingLng = selectedJob?.rawBooking?.lng;
  const bookingAddress: string = selectedJob?.rawBooking?.address || selectedJob?.address || '';
  // The pins on this job's maps, one look per role. The booking's position is
  // the customer's address, except on a delivery, where it is the pickup. The
  // partner's icon goes by the service's own name and category: serviceType
  // can be translated, and tag is "Urgent" or "Nearby", not a category, so a
  // delivery partner fell back to the general worker icon.
  const bookingPinType: 'customer' | 'pickup' =
    selectedJob?.rawBooking?.dropLat != null || isParcelDelivery(selectedJob?.rawBooking) ? 'pickup' : 'customer';
  const partnerPin = {
    serviceName: selectedJob?.rawBooking?.subcategory?.name || selectedJob?.rawBooking?.serviceName || selectedJob?.serviceType,
    categoryName: selectedJob?.rawBooking?.subcategory?.categoryId,
  };
  useEffect(() => {
    setCustomerLocationFromAddress(false);
    if (bookingLat && bookingLng) {
      setCustomerLocation({ latitude: bookingLat, longitude: bookingLng });
      return;
    }
    setCustomerLocation(null);

    // A booking made while the customer's GPS position was unknown carries
    // only the address, so look that up instead. These are what the customer
    // app saves when no address was given at all; looking them up would put
    // the pin somewhere random.
    const address = bookingAddress.trim();
    if (!address || ['select location', 'current location', 'service location'].includes(address.toLowerCase())) return;
    let cancelled = false;
    (async () => {
      try {
        // Android's geocoder needs location permission.
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted' || cancelled) return;
        const [found] = await Location.geocodeAsync(address);
        if (found && !cancelled) {
          setCustomerLocation({ latitude: found.latitude, longitude: found.longitude });
          setCustomerLocationFromAddress(true);
        }
      } catch (e) {
        console.warn('Geocoding failed for booking address');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedJob?.id, bookingLat, bookingLng, bookingAddress]);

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

    socketRef.current = io(API_URL, { transports: ['polling', 'websocket'], auth: socketAuth });
    const socket = socketRef.current;

    let pollInterval: ReturnType<typeof setInterval> | null = null;
    let stopped = false;

    const sendLocationUpdate = async () => {
      try {
        // Checked on every ping, not only at the start, so permission given
        // in Settings partway through the job is picked up on the next tick.
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status !== 'granted') {
          setLocationIssue('permission');
          return;
        }
        let loc;
        try {
          // GPS-grade: this is the position the customer watches on the live
          // tracking map during the job. It was read at "Low" accuracy, which
          // is only good to within a few kilometres, so the partner appeared
          // in the wrong place. Capped at 10 s: indoors a GPS-grade fix can
          // take minutes or never come, and the map waited on it.
          loc = await Promise.race([
            Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
            new Promise<never>((_, reject) => setTimeout(() => reject(new Error('GPS fix timed out')), 10000)),
          ]);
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
          setLocationIssue((await Location.hasServicesEnabledAsync()) ? 'unavailable' : 'services');
          return;
        }
        setLocationIssue(null);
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
        // Pinging carries on anyway: each ping reports what is missing, and
        // starts sending once permission is given.
        console.warn('Worker location permission denied');
      } else {
        // Puts the map up straight away from the phone's recent position.
        // Shown only, not sent: the first ping replaces it with a fresh fix.
        try {
          const recent = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 });
          if (recent && !stopped) {
            setWorkerLocation((prev: any) => prev ?? { latitude: recent.coords.latitude, longitude: recent.coords.longitude });
          }
        } catch (e) {
          // The first ping below will try again.
        }
      }
      if (stopped) return;

      // Immediate first ping
      await sendLocationUpdate();
      // This effect may have been cleaned up while the ping was waiting on
      // GPS; an interval set after that would never be cleared.
      if (stopped) return;

      // Poll exactly every 10 seconds
      pollInterval = setInterval(sendLocationUpdate, 10000);
    };
    locationPingRef.current = sendLocationUpdate;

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
      sendLocationUpdate();
    });

    // Deliberately NOT wired to setCustomerLocation. This event is the
    // customer's own live GPS position (sent while they have Live Tracking
    // open), which is not necessarily where the booked service is — for a
    // home service, the worker needs to navigate to the booked address
    // (seeded from rawBooking.lat/lng above), not wherever the customer
    // happens to be standing right now. Kept as a no-op listener rather than
    // removed entirely so a future delivery/meet-up flow that genuinely
    // wants to follow the customer can hook back in here explicitly.
    socket.on(`customer_location_${selectedJob.id}`, () => {});

    socket.on('receive_booking_message', (message: any) => {
      setChatMessages(prev => [...prev, message]);
    });

    return () => {
      stopped = true;
      if (locationPingRef.current === sendLocationUpdate) locationPingRef.current = null;
      if (pollInterval) clearInterval(pollInterval);
      socket.disconnect();
    };
  }, [jobFlowStep, selectedJob, worker?._id]);

  // The way by road to the customer. Asked from our own server (Google's
  // route); the public OSRM server is tried only when that has none. The
  // partner's position is rounded to about 100 m, so the route is asked for
  // again as they move along, not on every GPS tick. If neither gives a
  // route, no line is drawn: a straight line would show a way that does not
  // exist.
  const routeKey = workerLocation && customerLocation
    ? `${workerLocation.latitude.toFixed(3)},${workerLocation.longitude.toFixed(3)}>${customerLocation.latitude.toFixed(4)},${customerLocation.longitude.toFixed(4)}`
    : '';
  useEffect(() => {
    if (workerLocation && customerLocation && jobFlowStep === 'navigation') {
      let cancelled = false;
      const fetchRoute = async () => {
        const ours = await fetchRoadRoute(
          { lat: workerLocation.latitude, lng: workerLocation.longitude },
          { lat: customerLocation.latitude, lng: customerLocation.longitude },
        );
        if (cancelled) return;
        if (ours) {
          setRouteCoordinates(ours.points);
          setRouteDistance(ours.distanceKm !== null ? ours.distanceKm * 1000 : null);
          setRouteDuration(ours.durationSeconds);
          return;
        }
        try {
          const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${workerLocation.longitude},${workerLocation.latitude};${customerLocation.longitude},${customerLocation.latitude}?overview=full&geometries=geojson`);
          const data = await res.json();
          if (cancelled) return;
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
      return () => {
        cancelled = true;
      };
    }
    // `routeKey` stands for both positions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey, jobFlowStep]);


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

  // What the navigation screen says when the partner's position can't be
  // read. A position that just can't be refreshed for a moment is not worth
  // a notice once one is already on the map.
  const locationNotice = locationIssue === 'permission'
    ? { title: t('nav_location_permission_title'), body: t('nav_location_permission_body'), action: t('nav_location_permission_btn') }
    : locationIssue === 'services'
      ? { title: t('nav_location_off_title'), body: t('nav_location_off_body'), action: t('nav_location_off_btn') }
      : locationIssue === 'unavailable' && !workerLocation
        ? { title: t('nav_location_unavailable_title'), body: t('nav_location_unavailable_body'), action: null }
        : null;

  const fixLocationIssue = async () => {
    try {
      if (locationIssue === 'permission') {
        const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
        // Android stops showing the prompt after it has been turned down twice.
        if (status !== 'granted' && !canAskAgain) {
          Linking.openSettings();
          return;
        }
      } else if (locationIssue === 'services') {
        if (Platform.OS !== 'android') {
          Linking.openSettings();
          return;
        }
        // Google's "turn on location" dialog; throws if it is turned down.
        await Location.enableNetworkProviderAsync();
      }
    } catch (e) {
      return;
    }
    locationPingRef.current?.();
  };

  // Distance to each waiting job by road; the direct distance stands in
  // until it arrives, and where there is none.
  const pendingBookings = bookings.filter(b => b.status === 'Pending');
  const roadKmByJob = useRoadDistances(
    worker?.lat != null && worker?.lng != null ? { lat: worker.lat, lng: worker.lng } : null,
    pendingBookings.map(b => ({ id: String(b._id), lat: b.lat, lng: b.lng })),
  );
  const dynamicJobs: Job[] = pendingBookings.map(b => {
    const hasCoords = worker?.lat != null && worker?.lng != null && b.lat != null && b.lng != null;
    const distanceKm = roadKmByJob[String(b._id)] ?? (hasCoords ? calculateDistance(worker!.lat!, worker!.lng!, b.lat!, b.lng!) : null);
    return {
      id: b._id,
      // 'Urgent' reflects a real signal (customer paid a priority fee to get
      // faster acceptance) instead of every job always being tagged 'Nearby'
      // regardless of actual distance or priority.
      tag: (b.priorityFee && b.priorityFee > 0) ? 'Urgent' : 'Nearby',
      amount: getNetWorkerPayout(b),
      customerTotal: getCustomerTotal(b),
      priorityFee: b.priorityFee || 0,
      serviceType: tName(b.subcategory?.id, b.subcategory?.name || b.serviceName || 'General Service') + (b.subServicePreference ? ` - ${b.subServicePreference}` : '') + ((b.quantity || 1) > 1 ? ` × ${b.quantity}` : ''),
      address: b.address,
      eta: distanceKm !== null ? `${estimateEtaMinutes(distanceKm)} mins` : '—',
      distance: distanceKm !== null ? `${distanceKm.toFixed(1)} km` : '—',
      customerName: b.user?.name || 'Customer',
      // Was '1234567890' — see ActiveJobsScreen.tsx's identical fix.
      customerPhone: b.user?.phone || b.user?.phoneNumber || '',
      duration: b.subcategory?.estimatedTime || '1 hr',
      scheduledDate: b.date || '',
      scheduledTime: b.time || '',
      notes: b.notes || '',
      checklist: ['Verify customer name', 'Check equipment', 'Wear safety gear', 'Confirm service details', 'Clean up workspace'],
      rawBooking: b,
      status: b.status,
      distanceKm
    };
  });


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
      const accepted = await acceptJob(worker._id, job.id);
      track('job_accepted', job.serviceType, { source: 'list', subcategoryId: job.rawBooking?.subcategoryId || null });
      // The customer's phone comes with the accepted job: waiting jobs, which
      // every nearby partner sees, leave it out.
      const customer = accepted?.user;
      const acceptedJob = customer
        ? { ...job, customerPhone: customer.phone || job.customerPhone, rawBooking: { ...job.rawBooking, user: { ...(job.rawBooking?.user || {}), ...customer } } }
        : job;
      setActiveJob(acceptedJob);
      setSelectedJob(acceptedJob);
      setJobFlowStep('accepted');

      // Update local store status
      const updatedBookings = bookings.map(b => b._id === job.id ? { ...b, status: 'Accepted', ...(customer && { user: { ...(b.user || {}), ...customer } }) } : b);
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
    track('job_declined', bookings.find((b) => b._id === jobId)?.subcategory?.name || 'Service', { source: 'list' });
    // Remove the rejected job from the local store so it disappears from the list
    const updatedBookings = bookings.filter(b => b._id !== jobId);
    setBookings(updatedBookings);
    setJobFlowStep('list');
  };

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
    Linking.openURL(`mailto:support@needs2u.com?subject=Helper Issue with Booking ${selectedJob?.id}: ${issue}&body=Hi Support,%0D%0A%0D%0AI have an issue with my ongoing booking (${selectedJob?.id}).%0D%0A%0D%0AIssue: ${issue}%0D%0ADetails:%0D%0A%0D%0A`);
  };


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
      {/* Back header on every job step past the list. Details and the
          finished screen go back to the list; mid-job steps leave to the
          Dashboard — the job stays active and reopens from Active Jobs. */}
      {jobFlowStep !== 'list' && selectedJob && (
        <Header
          title={selectedJob.serviceType}
          onBack={() => {
            if (jobFlowStep === 'details' || jobFlowStep === 'success') {
              setJobFlowStep('list');
            } else {
              onNavigateTo('Dashboard');
            }
          }}
        />
      )}

      {/* Services the customer asks to add while the job is under way */}
      {selectedJob && ['accepted', 'navigation', 'start', 'wip'].includes(jobFlowStep) && (
        <JobAddOns bookingId={selectedJob.id} mode="live" onChanged={refreshSelectedJob} />
      )}

      {/* ==========================================
          1. AVAILABLE JOBS LIST SCREEN
          ========================================== */}
      {jobFlowStep === 'list' && (
        <Header
          title={t('jobs_available_jobs')}
          onBack={() => onNavigateTo('Dashboard')}
          rightAction={
            <TouchableOpacity onPress={() => onNavigateTo('Notifications')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <BellIcon color="#FFFFFF" size={22} />
            </TouchableOpacity>
          }
        />
      )}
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
            ) : null}
            <VoiceSearchButton onResult={setSearchQuery} />
          </View>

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
                      <JobPrice customerTotal={job.customerTotal ?? job.amount} partnerEarns={job.amount} priceStyle={styles.jobListAmount} />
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
          <Card style={styles.detailCard}>
            <View style={styles.detailHeader}>
              <Badge label={tagLabel(selectedJob.tag)} type={selectedJob.tag === 'Urgent' ? 'danger' : 'success'} />
              <JobPrice customerTotal={selectedJob.customerTotal ?? selectedJob.amount} partnerEarns={selectedJob.amount} priceStyle={styles.detailAmount} />
            </View>

            <Text style={styles.detailTitle}>{selectedJob.serviceType}</Text>
            <Text style={styles.detailMetaText}>{t('jobs_est_duration_prefix')} {selectedJob.duration}  •  {t('jobs_distance_prefix')} {selectedJob.distance}</Text>
            {!!(selectedJob.scheduledDate || selectedJob.scheduledTime) && (
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
                <ClockIcon color={COLORS.textSecondary} size={16} />
                <Text style={[styles.detailMetaText, { marginLeft: 6 }]}>
                  {[selectedJob.scheduledDate, selectedJob.scheduledTime].filter(Boolean).join(' • ')}
                </Text>
              </View>
            )}

            <View style={styles.divider} />

            <Text style={styles.detailSectionLabel}>{t('jobs_customer_details')}</Text>
            <Text style={styles.detailValText}>{selectedJob.customerName}</Text>

            <Text style={[styles.detailSectionLabel, { marginTop: 12 }]}>{t('jobs_service_location_address')}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <MapPinIcon color={COLORS.primary} size={18} />
              <Text style={styles.detailAddressText}>{selectedJob.address}</Text>
            </View>

            {/* Delivery/logistics jobs only — pickup and drop-off are
                different places, so the worker needs the destination shown
                explicitly, not just the pickup address above. */}
            {!!selectedJob.rawBooking?.dropAddress && (
              <>
                <Text style={[styles.detailSectionLabel, { marginTop: 12 }]}>{t('jobs_dropoff_location_address')}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                  <MapPinIcon color={COLORS.danger} size={18} />
                  <Text style={styles.detailAddressText}>{selectedJob.rawBooking.dropAddress}</Text>
                </View>
              </>
            )}

            {/* Service Location Map Preview — real map centered on the
                customer's actual coordinates, widened to include the
                worker's last-known position when available. */}
            {customerLocation ? (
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
                  <MapCustomerMarker label={t('jobs_service_location_label')} type={bookingPinType} size={20} />
                </Marker>
                {selectedJob.rawBooking?.dropLat != null && selectedJob.rawBooking?.dropLng != null && (
                  <Marker
                    coordinate={{ latitude: selectedJob.rawBooking.dropLat, longitude: selectedJob.rawBooking.dropLng }}
                    anchor={{ x: 0.5, y: 1.0 }}
                  >
                    <MapCustomerMarker label={t('jobs_dropoff_location_label')} type="dropoff" size={20} />
                  </Marker>
                )}
                {worker?.lat != null && worker?.lng != null && (
                  <Marker coordinate={{ latitude: worker.lat, longitude: worker.lng }} anchor={{ x: 0.5, y: 1.0 }}>
                    <MapWorkerMarker {...partnerPin} size={32} />
                  </Marker>
                )}
              </MapView>
              <Text style={styles.mapEtaBadge}>{selectedJob.eta} {t('jobs_travel_time_suffix')}</Text>
              {customerLocationFromAddress ? (
                <Text style={styles.mapApproxBadge}>{t('jobs_location_from_address')}</Text>
              ) : null}
            </View>
            ) : null}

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

            {!!selectedJob.notes && (
              <>
                <Text style={styles.detailSectionLabel}>{t('jobs_additional_notes')}</Text>
                <View style={styles.notesBox}>
                  <Text style={styles.notesText}>"{selectedJob.notes}"</Text>
                </View>
              </>
            )}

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
                  <Text style={styles.compactGridTitle}>Job Price</Text>
                  <Text style={styles.compactGridVal}>₹{Number(selectedJob.customerTotal ?? selectedJob.amount ?? 0).toFixed(2)}</Text>
                </View>
                <View>
                  <Text style={styles.compactGridTitle}>{t('accepted_earnings_label')}</Text>
                  <Text style={[styles.compactGridVal, { color: COLORS.success }]}>₹{Number(selectedJob.amount || 0).toFixed(2)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.compactGridTitle}>{t('accepted_travel_eta_label')}</Text>
                  <Text style={styles.compactGridVal}>{selectedJob.eta}</Text>
                </View>
              </View>
            </Card>

            <View style={styles.travelActions}>
              <TouchableOpacity
                style={[styles.travelCallBtn, { width: `${travelCallBtnWidthPercent}%` }]}
                onPress={handleCallCustomer}
              >
                <PhoneIcon color="#083281" size={18} />
                <Text style={styles.travelCallText}>{t('accepted_call_customer')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.travelCallBtn, { width: `${travelCallBtnWidthPercent}%` }]} onPress={() => setChatModalVisible(true)}>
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
          {workerLocation || customerLocation ? (
            <MapView
              // Opens on the partner. Until their position is known it opens
              // on the customer instead, and reopens on the partner once it is.
              key={workerLocation ? 'worker' : 'customer'}
              style={StyleSheet.absoluteFill}
              initialRegion={{
                latitude: (workerLocation || customerLocation).latitude,
                longitude: (workerLocation || customerLocation).longitude,
                latitudeDelta: 0.02,
                longitudeDelta: 0.02,
              }}
            >
              {workerLocation ? (
              <Marker coordinate={workerLocation} anchor={{ x: 0.5, y: 1.0 }} tracksViewChanges={true}>
                <MapWorkerMarker {...partnerPin} workerName={t('nav_worker_location_label')} />
              </Marker>
              ) : null}

              {customerLocation ? (
              <Marker coordinate={customerLocation} anchor={{ x: 0.5, y: 1.0 }} tracksViewChanges={true}>
                <MapCustomerMarker label={t('nav_customer_address_label')} type={bookingPinType} />
              </Marker>
              ) : null}

              {routeCoordinates.length > 0 ? (
                <Polyline
                  key="osrm-route"
                  coordinates={routeCoordinates}
                  strokeWidth={5}
                  strokeColor={COLORS.primary}
                />
              ) : null}


            </MapView>
          ) : (
            <View style={styles.loadingMapOverlay}>
              {locationNotice ? (
                <View style={styles.locationNoticeFull}>
                  <AlertTriangleIcon color={COLORS.danger} size={40} />
                  <Text style={[styles.loadingMapText, { textAlign: 'center', marginTop: 16 }]}>{locationNotice.title}</Text>
                  <Text style={[styles.loadingMapSubText, { textAlign: 'center' }]}>{locationNotice.body}</Text>
                  {locationNotice.action ? (
                    <Button title={locationNotice.action} onPress={fixLocationIssue} variant="primary" size="md" style={{ marginTop: 20 }} />
                  ) : null}
                </View>
              ) : (
                <>
                  <View style={styles.loadingRadar}>
                    <View style={styles.loadingRadarCircle1} />
                    <View style={styles.loadingRadarCircle2} />
                    <ActivityIndicator size="large" color={COLORS.primary} style={{ zIndex: 10 }} />
                    <View style={styles.radarCenterDot} />
                  </View>
                  <Text style={styles.loadingMapText}>{t('nav_acquiring_gps')}</Text>
                  <Text style={styles.loadingMapSubText}>{t('nav_plotting_route')}</Text>
                </>
              )}
            </View>
          )}

          {/* Over the map: why the partner's own pin is missing or not moving. */}
          {(workerLocation || customerLocation) && (locationNotice || !workerLocation) ? (
            <View style={[styles.mapFloatHeader, styles.navLocationNotice]}>
              {locationNotice ? (
                <>
                  <Text style={styles.mapFloatHeaderTitle}>{locationNotice.title}</Text>
                  <Text style={styles.mapFloatHeaderSub}>{locationNotice.body}</Text>
                  {locationNotice.action ? (
                    <TouchableOpacity style={styles.navLocationNoticeBtn} onPress={fixLocationIssue}>
                      <Text style={styles.navLocationNoticeBtnText}>{locationNotice.action}</Text>
                    </TouchableOpacity>
                  ) : null}
                </>
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <ActivityIndicator size="small" color={COLORS.primary} />
                  <Text style={[styles.mapFloatHeaderTitle, { marginLeft: 8 }]}>{t('nav_acquiring_gps')}</Text>
                </View>
              )}
            </View>
          ) : null}

          <TouchableOpacity
            style={styles.externalNavBtn}
            onPress={() => Linking.openURL(customerLocation && !customerLocationFromAddress
              ? `https://www.google.com/maps/dir/?api=1&destination=${customerLocation.latitude},${customerLocation.longitude}`
              // No position on the booking: Google Maps finds the way from the
              // address, and does that better than the phone's own lookup.
              : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(selectedJob?.address || '')}`)}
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
              <View style={{ backgroundColor: COLORS.surface, borderRadius: 16, width: '85%', maxWidth: 420, overflow: 'hidden' }}>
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
              <OtpBoxInput
                length={4}
                value={otpValue}
                onChangeText={setOtpValue}
                smsAutofill={false}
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

            {isParcelDelivery(selectedJob.rawBooking) && (
              <View style={styles.declarationCard}>
                <View style={styles.declarationHead}>
                  <AlertTriangleIcon color="#B45309" size={18} />
                  <Text style={styles.declarationTitle}>Parcel Pickup Declaration</Text>
                </View>
                <Text style={styles.declarationIntro}>
                  Check the parcel with the sender before you pick it up. Do not carry it if any of these is not true.
                </Text>

                {([
                  {
                    key: 'noProhibitedItems',
                    label: 'No illegal or prohibited items',
                    sub: 'No drugs, weapons, explosives, fuel or gas, hazardous chemicals, live animals, cash or jewellery.',
                  },
                  {
                    key: 'invoiceIncluded',
                    label: 'Invoice / bill is included',
                    sub: 'The sender has given the invoice or bill for the goods, and it travels with the parcel.',
                  },
                  {
                    key: 'matchesPhoto',
                    label: 'Parcel matches the photo',
                    sub: 'It is packed and sealed, and it is the same parcel shown in the pickup photo above.',
                  },
                ] as const).map((item) => {
                  const checked = parcelDeclaration[item.key];
                  return (
                    <TouchableOpacity
                      key={item.key}
                      style={[styles.declarationRow, checked && styles.declarationRowChecked]}
                      onPress={() => {
                        setParcelDeclaration((prev) => ({ ...prev, [item.key]: !prev[item.key] }));
                        setOtpError('');
                      }}
                      activeOpacity={0.8}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                    >
                      <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                        {checked ? <CheckIcon color="#FFFFFF" size={14} /> : null}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.declarationLabel}>{item.label}</Text>
                        <Text style={styles.declarationSub}>{item.sub}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}

                <Text style={styles.declarationFootnote}>
                  By starting the ride you confirm the above. It is saved with this booking.
                </Text>
              </View>
            )}

            <Button
              title={isStartingService ? t('start_starting_service') : t('start_service_now')}
              loading={isStartingService}
              disabled={isStartingService}
              onPress={async () => {
                if (!beforePhoto) {
                  setOtpError(t('start_photo_required_error'));
                  return;
                }
                const isDelivery = isParcelDelivery(selectedJob?.rawBooking);
                if (isDelivery && !(parcelDeclaration.noProhibitedItems && parcelDeclaration.invoiceIncluded && parcelDeclaration.matchesPhoto)) {
                  setOtpError('Confirm all three points of the Parcel Pickup Declaration before starting the ride.');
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
                    await updateBookingStatus(
                      worker._id, selectedJob.id, 'InProgress', otpValue, nowIso, beforePhoto || undefined,
                      undefined, undefined, undefined, undefined,
                      isDelivery ? parcelDeclaration : undefined,
                    );
                    track('job_started', selectedJob.serviceType, { delivery: isDelivery });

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
        // Scrolls, like the Start and Complete steps: with a delivery's map
        // on top it is taller than the screen, and End Service sat out of
        // reach under the tab bar. Still centred when it is short.
        <KeyboardAwareScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { flexGrow: 1, justifyContent: 'center' }]}
          enableOnAndroid
          keyboardShouldPersistTaps="handled"
          extraScrollHeight={20}
        >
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
                  {/* Only to look at: touches go through to the page, so a
                      drag that starts on the map still scrolls it. */}
                  <View style={styles.mockMapContainer} pointerEvents="none">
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
                          <MapCustomerMarker type="pickup" size={20} />
                        </Marker>
                      )}
                      <Marker coordinate={dropPoint} anchor={{ x: 0.5, y: 1.0 }}>
                        <MapCustomerMarker label={t('wip_drop_location_label')} type="dropoff" size={20} />
                      </Marker>
                      {/* Where the partner really is. This icon used to stay
                          on the pickup point the whole ride. */}
                      {workerLocation && (
                        <Marker coordinate={workerLocation} anchor={{ x: 0.5, y: 1.0 }}>
                          <MapWorkerMarker {...partnerPin} size={28} />
                        </Marker>
                      )}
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
                    // The final bill: the job's figures as the server has
                    // them now (accepted add-ons, what is left to collect).
                    refreshSelectedJob().catch(() => {});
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
        </KeyboardAwareScrollView>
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

            {(() => {
              // selectedJob.amount is already the NET payout (computed by
              // getNetWorkerPayout when the job list was built — gross minus
              // GST/convenience/insurance/platform fee, see lib/api.ts). This
              // card used to treat it as the GROSS amount and subtract those
              // same fees a second time, showing the worker a "Total
              // Earnings" figure 20-40% lower than what they're actually
              // paid, right at the moment they confirm completion. Now shows
              // the real gross (bookingObj.totalAmount) at top, the real
              // stored fee amounts as line items, and the net total as
              // selectedJob.amount + additionalCharges with no re-subtraction.
              const bookingObj = selectedJob?.rawBooking || {};

              const grossAmt = toFiniteNumber(bookingObj.totalAmount !== undefined ? bookingObj.totalAmount : selectedJob?.amount, 0);
              const gstAmount = toFiniteNumber(bookingObj.gstAmount, 0);
              const convenienceAmount = toFiniteNumber(bookingObj.convenienceFee, 0);
              const insuranceAmount = toFiniteNumber(bookingObj.insuranceFee, 0);
              const platformFeeAmount = toFiniteNumber(bookingObj.platformFee, 0);
              const paymentChargeAmount = toFiniteNumber(bookingObj.paymentFee, 0);

              return (
                <>
                  <View style={styles.invoiceRow}>
                    <Text style={styles.invoiceLabel}>{t('invoice_total_payment')}</Text>
                    <Text style={styles.invoiceVal}>₹{grossAmt.toFixed(2)}</Text>
                  </View>
                  {/* Convenience fee and GST are shown as one combined line. */}
                  {convenienceAmount + gstAmount > 0 && (
                    <View style={styles.invoiceRow}>
                      <Text style={styles.invoiceLabel}>Convenience Fee & GST</Text>
                      <Text style={{...styles.invoiceVal, color: '#ef4444'}}>-₹{(convenienceAmount + gstAmount).toFixed(2)}</Text>
                    </View>
                  )}

                  {/* Always listed, ₹0.00 included, so the partner can see no
                      platform fee was taken — same as the customer's bill. */}
                  <View style={styles.invoiceRow}>
                    <Text style={styles.invoiceLabel}>Platform Fee</Text>
                    <Text style={{ ...styles.invoiceVal, color: platformFeeAmount > 0 ? '#ef4444' : COLORS.textSecondary }}>
                      {platformFeeAmount > 0 ? `-₹${platformFeeAmount.toFixed(2)}` : '₹0.00'}
                    </Text>
                  </View>

                  {insuranceAmount > 0 && (
                    <View style={styles.invoiceRow}>
                      <Text style={styles.invoiceLabel}>{t('invoice_insurance_label')}</Text>
                      <Text style={{...styles.invoiceVal, color: '#ef4444'}}>-₹{insuranceAmount.toFixed(2)}</Text>
                    </View>
                  )}

                  {/* The customer's payment-method charge, kept by Needs2U. */}
                  {paymentChargeAmount > 0 && (
                    <View style={styles.invoiceRow}>
                      <Text style={styles.invoiceLabel}>Payment Charges</Text>
                      <Text style={{...styles.invoiceVal, color: '#ef4444'}}>-₹{paymentChargeAmount.toFixed(2)}</Text>
                    </View>
                  )}
                </>
              );
            })()}

            <JobAddOns bookingId={selectedJob.id} mode="summary" onChanged={refreshSelectedJob} />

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
                {/* selectedJob.amount is already net (fees already
                    subtracted) — the only genuinely new adjustment here is
                    additionalCharges, which getNetWorkerPayout can't have
                    included yet since it's still being typed. */}
                ₹{Math.max(0, toFiniteNumber(selectedJob?.amount, 0) + (parseInt(addCharges, 10) || 0)).toFixed(2)}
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

              // Cash on Delivery for a service that needs an advance: the
              // customer paid the advance online while booking, and the
              // rest of this booking is collected now. Add-ons have their
              // own "collect" line above; material charges typed here are
              // collected too.
              if (pStatus === 'ADVANCE PAID') {
                const advancePaid = toFiniteNumber(bookingObj.advanceAmount, 0);
                // payAfterService comes from the server with the partner's
                // own bookings; a job opened from the offers list has only
                // its totals, which have no add-ons in them yet.
                const bookingBalance = bookingObj.payAfterService != null
                  ? toFiniteNumber(bookingObj.payAfterService, 0)
                  : toFiniteNumber(bookingObj.totalAmount, 0) - advancePaid;
                const toCollect = Math.max(0, bookingBalance + (parseInt(addCharges, 10) || 0));
                return (
                  <View style={{ backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#F59E0B', padding: 14, borderRadius: 12, alignItems: 'center', marginTop: 16, marginBottom: 12 }}>
                    <Text style={{ color: '#92400E', fontWeight: '800', fontSize: 14, textAlign: 'center' }}>
                      Collect ₹{toCollect.toFixed(2)} from the customer
                    </Text>
                    <Text style={{ color: '#B45309', fontSize: 12, marginTop: 2, textAlign: 'center' }}>
                      ₹{advancePaid.toFixed(2)} was paid online as an advance. Collect the rest in cash or by UPI.
                    </Text>
                  </View>
                );
              }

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
                    // addCharges/addNotes were being computed into the
                    // invoice shown here but never actually sent — the
                    // worker saw a bigger "Total Earnings" number on this
                    // screen than what the backend ever recorded.
                    await updateBookingStatus(worker._id, selectedJob.id, 'Completed', undefined, undefined, undefined, undefined, customerRating, parseInt(addCharges, 10) || 0, addNotes.trim() || undefined);
                    track('job_completed', selectedJob.serviceType, { amount: selectedJob.customerTotal ?? null });
                    if (socketRef.current) {
                      socketRef.current.emit('update_booking_status', { bookingId: selectedJob.id, status: 'Completed', customerRating });
                    }
                    const updatedBookings = bookings.map(b => b._id === selectedJob.id ? { ...b, status: 'Completed', customerRating } : b);
                    setBookings(updatedBookings);
                    setJobFlowStep('success');
                    // From the server too: a job taken from the new-job popup
                    // may not be in this phone's list at all, and would be
                    // missing from Service History until the next reload.
                    refreshWorker().catch(() => {});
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
                {/* selectedJob.amount is already the net payout (see
                    getNetWorkerPayout in lib/api.ts) — this used to
                    subtract GST/convenience/insurance/platform fee AGAIN
                    from it, showing a "Total Earned" figure well below
                    what the worker actually gets credited. */}
                <Text style={styles.summaryStatVal}>₹{Math.max(0, toFiniteNumber(selectedJob.amount, 0) + (parseInt(addCharges, 10) || 0)).toFixed(2)}</Text>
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
        {/* behavior was undefined on Android, which makes KeyboardAvoidingView a
            complete no-op there — the keyboard just overlapped the input/messages
            instead of the panel shrinking to stay above it. 'height' fixes that. */}
        <KeyboardAvoidingView
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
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

      <Modal
        visible={issueModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIssueModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.4)', justifyContent: 'flex-end' }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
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
    backgroundColor: '#F6F9FE',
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
  mapApproxBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    color: COLORS.textOnPrimary,
    fontSize: 10,
    fontWeight: '600',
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
  // Clear of the Support button in the top-right corner.
  navLocationNotice: {
    top: 96,
    elevation: 6,
  },
  navLocationNoticeBtn: {
    alignSelf: 'flex-start',
    marginTop: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
  },
  navLocationNoticeBtnText: {
    color: COLORS.textOnPrimary,
    fontSize: 12,
    fontWeight: '800',
  },
  locationNoticeFull: {
    alignItems: 'center',
    paddingHorizontal: 32,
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
  declarationCard: {
    alignSelf: 'stretch',
    marginTop: 18,
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  declarationHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  declarationTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  declarationIntro: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 4,
    marginBottom: 10,
    lineHeight: 16,
  },
  declarationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
  },
  declarationRowChecked: {
    borderColor: COLORS.success,
    backgroundColor: '#F0FDF4',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: COLORS.success,
    borderColor: COLORS.success,
  },
  declarationLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  declarationSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 15,
  },
  declarationFootnote: {
    fontSize: 10.5,
    color: '#92400E',
    fontWeight: '600',
    marginTop: 2,
  },
  otpVerifyContainer: {
    flexDirection: 'row',
    width: '100%',
    marginVertical: 6,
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
