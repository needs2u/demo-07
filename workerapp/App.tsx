import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Image,
  TouchableOpacity,
  StatusBar as RNStatusBar,
  Platform,
  useWindowDimensions,
  Alert,
  AppState,
  BackHandler
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, Inter_900Black } from '@expo-google-fonts/inter';
import * as ReactNative from 'react-native';
import * as ExpoSplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { COLORS } from './src/theme/colors';
import AppOpeningVideo from './src/components/AppOpeningVideo';

const StatusBar: any = RNStatusBar;

// The native splash previously had no preventAutoHideAsync() protection at
// all here — it auto-hid the instant the native view was ready, which in a
// release/APK build is well before the JS bundle has actually rendered
// anything (Hermes load + first paint is slower than that). The comment
// on the preFontSplash fallback further down already described this exact
// blank-flash gap, but nothing was actually holding the native splash up
// to prevent it. Must run at module load, before first render.
ExpoSplashScreen.preventAutoHideAsync().catch(() => {});

// Matches customerapp's fix for the same Android 12+ issue: the OS shows its
// own system-determined splash screen for a brief instant before the app's
// own splash config (app.json's expo-splash-screen plugin, baked into the
// native theme at build time) takes over. This JS-side call is belt-and-
// suspenders for any later runtime reveal of the root view.
SystemUI.setBackgroundColorAsync('#ffffff').catch(() => {});
import { getWorkerById, registerWorker, uploadImage, updateWorkerProfile, updateWorkerKyc, updateWorkerBankInfo, addWorkerVehicle, acceptJob, updateWorkerPushToken, getSubcategories, getAvailableJobs, getNetWorkerPayout, getCustomerTotal } from './src/lib/api';
import { socket } from './src/lib/socket';
import { useWorkerStore } from './src/store/workerStore';
import { setCrashUser } from './src/lib/crashReporting';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from './src/constants/translations';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import * as Location from 'expo-location';
import Constants from 'expo-constants';

// Apply Inter as the default font for every Text/TextInput in the app.
//
// `Text.defaultProps.style = [...]` (the previous approach here) is a
// silent no-op: Text/TextInput are plain function components in modern
// React Native, and React 19 (this app is on 19.1.0) removed defaultProps
// support for function components entirely — so this was never actually
// applying Montserrat anywhere, every bare <Text> was silently falling
// back to the OS default font. Matches the working fix already in place
// in customerapp: patch the *exported* Text/TextInput on the shared
// `react-native` module object instead — every file's
// `import { Text } from 'react-native'` compiles (via Babel's CJS interop)
// to a live property read at render time, not a value captured at import
// time, so overwriting the property here, before anything renders, is
// what every screen's <Text> (including this file's own) resolves to.
// react-native's real exports (see further down for why `require`), and
// the Text and TextInput it had before this file replaced them. They are
// remembered outside this file: when the app reloads this file while
// running, react-native has already been changed, and reading Text from it
// again would wrap the replacement inside itself.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const realReactNative = require('react-native');
const originals: { Text: any; TextInput: any } =
  (globalThis as any).__needs2uOriginalText ||
  ((globalThis as any).__needs2uOriginalText = { Text: realReactNative.Text, TextInput: realReactNative.TextInput });
const OriginalText = originals.Text;
const OriginalTextInput = originals.TextInput;

// Text does not follow the phone's own text settings. The "Font size"
// setting is ignored, so every screen is drawn at the sizes it was
// designed with, the same on every phone; and the typeface is always
// Inter (below), never the phone's font. A screen that should grow with
// the phone's setting can still pass allowFontScaling itself.
const FOLLOW_PHONE_FONT_SIZE = false;

// Every Text and TextInput is drawn in Inter, at the weight, size floor and
// spacing set out in src/lib/typography.ts (see that file for why).
const PatchedText = React.forwardRef<any, any>((props, ref) => {
  // A section wrapped in KeepOriginalText is drawn the way it used to be.
  const keepOriginal = React.useContext(KeepOriginalText);
  return <OriginalText ref={ref} allowFontScaling={FOLLOW_PHONE_FONT_SIZE} {...props} style={keepOriginal ? originalTextStyle(props.style) : standardTextStyle(props.style)} />;
});
PatchedText.displayName = 'Text';

const PatchedTextInput = React.forwardRef<any, any>((props, ref) => {
  const keepOriginal = React.useContext(KeepOriginalText);
  return <OriginalTextInput ref={ref} allowFontScaling={FOLLOW_PHONE_FONT_SIZE} {...props} style={keepOriginal ? originalTextStyle(props.style) : standardTextStyle(props.style)} />;
});
PatchedTextInput.displayName = 'TextInput';

// react-native's own index.js exports these as `get Text() {...}` accessors
// (for lazy module loading), not plain writable properties — a direct
// assignment throws "Cannot assign to property 'Text' which has only a
// getter". Object.defineProperty redefines the property outright instead
// of writing through the existing accessor, which works because
// object-literal getters default to configurable:true.
//
// It has to be done on react-native's real exports, which is what every
// screen's `_reactNative.Text` reads. `import * as ReactNative` above is not
// that object: the bundler hands this file a copy of it, so replacing Text
// on the copy alone changed nothing anywhere else, and every screen kept
// drawing with the plain Text in the phone's own font. `require` returns
// the real one.
// Code that reaches for TextInput.State (focus handling) still finds it.
(PatchedTextInput as any).State = (OriginalTextInput as any).State;
for (const target of [realReactNative, ReactNative]) {
  for (const [name, value] of [['Text', PatchedText], ['TextInput', PatchedTextInput]] as const) {
    try {
      Object.defineProperty(target, name, { value, configurable: true, writable: true, enumerable: true });
    } catch {
      // This file's own copy cannot be changed again after a reload while
      // the app is running. Screens read the real exports, set just above.
    }
  }
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// Import Icons
import {
  ChevronLeftIcon,
  TruckIcon,
  HelpCircleIcon, BellIcon} from './src/components/CustomIcons';
import { PartnerTabBar } from './src/components/PartnerTabBar';

// Import Screens
import { SplashScreen, WelcomeScreen, LoginScreen, OTPScreen } from './src/screens/AuthScreens';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { JobScreens } from './src/screens/JobScreens';
import { EarningsScreen } from './src/screens/EarningsScreen';
import { SheetTop } from './src/components/UI';
import { VehicleScreen } from './src/screens/VehicleScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { UtilityScreens } from './src/screens/UtilityScreens';
import { KycScreen } from './src/screens/KycScreen';
import { ApplicationStatusScreen } from './src/screens/ApplicationStatusScreen';
import { BankInfoScreen } from './src/screens/BankInfoScreen';
import { LoanInsuranceScreen } from './src/screens/LoanInsuranceScreen';
import { EditProfileScreen } from './src/screens/EditProfileScreen';
import { RegisteredServicesScreen } from './src/screens/RegisteredServicesScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { AccountSettingsScreen } from './src/screens/AccountSettingsScreen';
import { JobHistoryScreen } from './src/screens/JobHistoryScreen';
import { ActiveJobsScreen } from './src/screens/ActiveJobsScreen';
import { IncomingJobModal } from './src/components/IncomingJobModal';

import { Job } from './src/screens/JobScreens';
import { standardTextStyle, originalTextStyle, KeepOriginalText } from './src/lib/typography';
import { startAnalytics, trackScreen, track } from './src/lib/analytics';

const isWeb = Platform.OS === 'web';

async function registerForPushNotificationsAsync() {
  let token;

  // In Expo Go, skip remote push token registration to avoid Expo Go SDK 53 error log
  if (Constants.appOwnership === 'expo' || (Constants as any).executionEnvironment === 'storeClient') {
    return null;
  }

  if (Platform.OS === 'android') {
    // Android 13+ only shows the permission prompt once a channel exists
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }

  try {
    if (Device.isDevice) {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      if (finalStatus === 'granted') {
        const projectId = Constants.expoConfig?.extra?.eas?.projectId;
        if (!projectId) {
          // A fake fallback ID here would "succeed" with a token that can
          // never receive a real push — worse than not registering at all,
          // since it looks like registration worked. Fail loudly instead.
          console.warn('[Push] No EAS projectId found in app config — cannot register for push notifications.');
        } else {
          try {
            const tokenRes = await Notifications.getExpoPushTokenAsync({ projectId });
            token = tokenRes?.data;
          } catch (tokenErr: any) {
            // Swallowing this silently made every push failure (most
            // commonly: no FCM service account key uploaded to the EAS
            // project for Android) indistinguishable from "nothing tried
            // to register at all". Surface it so it shows up in device/
            // crash logs when notifications aren't arriving.
            console.warn('[Push] Failed to get push token:', tokenErr?.message || tokenErr);
          }
        }
      }
    }
  } catch (err: any) {
    console.warn('[Push] Registration error:', err?.message || err);
  }
  return token;
}

// Module-level polling state (avoids React hook dependency for interval tracking)
const _seenJobIds: Set<string> = new Set();
let _pollingInterval: ReturnType<typeof setInterval> | null = null;

// Shared by the manual "Accept" button (handleAcceptIncomingJob) and the
// Auto-Accept Jobs preference, so both build the same activeJob shape from
// a raw booking payload instead of drifting apart over time.
function buildJobFromSnapshot(bookingId: string, snapshot: any): Job {
  return {
    id: bookingId,
    serviceType: (snapshot.serviceName || 'Service') + (snapshot.subServicePreference ? ` - ${snapshot.subServicePreference}` : '') + ((snapshot.quantity || 1) > 1 ? ` × ${snapshot.quantity}` : ''),
    address: typeof snapshot.address === 'object'
      ? `${snapshot.address.street || ''}, ${snapshot.address.city || ''}`
      : snapshot.address || 'Customer Location',
    // Job.amount is treated as the NET payout everywhere it's displayed
    // (JobScreens.tsx's list/details/invoice all assume this) — this was
    // building it from the raw gross booking amount instead, so any job
    // accepted through this path (manual accept from the incoming popup,
    // or Auto-Accept) showed the wrong, higher amount throughout its flow.
    amount: getNetWorkerPayout(snapshot) || snapshot.subcategory?.price || 500,
    customerTotal: getCustomerTotal(snapshot) || undefined,
    eta: '10 min',
    distance: '2.5 km',
    tag: 'Assigned',
    status: 'Accepted',
    customerName: snapshot.user?.name || 'Customer',
    duration: '1 hr',
    scheduledDate: snapshot.date || '',
    scheduledTime: snapshot.time || '',
    notes: snapshot.notes || '',
    checklist: ['Verify customer name', 'Confirm service details'],
    rawBooking: snapshot,
    priorityFee: snapshot.priorityFee || 0,
  };
}

export default function App() {
  // Was a module-scope Dimensions.get('window') snapshot — stale if the
  // browser window is resized on web (the only place it's read: deciding
  // whether to show the phone-frame emulator wrapper). useWindowDimensions()
  // re-renders live instead.
  const { width: windowWidth } = useWindowDimensions();
  // Navigation State
  const [activeScreen, setActiveScreen] = useState<
    'Splash' | 'Welcome' | 'Login' | 'OTP' | 'Onboarding' | 'Dashboard' | 'Jobs' | 'Wallet' | 'Earnings' | 'Notifications' | 'Profile' | 'Support' | 'Vehicles' | 'Kyc' | 'BankInfo' | 'EditProfile' | 'RegisteredServices' | 'Settings' | 'JobHistory' | 'ActiveJobs' | 'LoanApplication' | 'InsuranceApplication' | 'ApplicationStatus' | 'AccountSettings'
  >('Splash');
  
  // App Global States
  const [activeJob, setActiveJob] = useState<Job | null>(null);
  // One-shot instruction for the Jobs tab: "open straight into this job's
  // flow step". Set right before navigating to 'Jobs' from accepting a job,
  // accepting an incoming job push, or picking one from the Active Jobs
  // list — JobScreens consumes it once (via onLaunchConsumed) and otherwise
  // always shows the plain available-jobs list.
  const [launchJob, setLaunchJob] = useState<Job | null>(null);
  const [loginMobile, setLoginMobile] = useState('');
  const [firebaseConfirmation, setFirebaseConfirmation] = useState<any>(null);
  const [isSimulationMode, setIsSimulationMode] = useState(false);
  const [firebaseIdToken, setFirebaseIdToken] = useState('');
  
  const { setWorker, setToken, isOnline, setOnlineStatus: setIsOnline, worker, refreshWorker, preferences } = useWorkerStore(
    useShallow((state) => ({
      setWorker: state.setWorker,
      setToken: state.setToken,
      isOnline: state.isOnline,
      setOnlineStatus: state.setOnlineStatus,
      worker: state.worker,
      refreshWorker: state.refreshWorker,
      preferences: state.preferences,
    }))
  );
  const { tName } = useTranslation();

  // ⚠️ BOOT-BLOCKING FONT LIST — KEEP THIS INTER-ONLY. ⚠️
  // This useFonts call gates the ENTIRE app's first render (see the
  // fontsLoaded check below) — it exists only because the global Text/
  // TextInput patch above hardcodes 'Inter_400Regular'. customerapp hit a
  // real incident from adding more fonts to this same call for a
  // screen-specific feature: still not infinite (there's a timeout below),
  // but it measurably slowed down every app boot for something only a
  // couple of screens needed. Any font that isn't used EVERYWHERE via the
  // global patch does NOT belong in this call — give it its own separate,
  // non-blocking useFonts call instead if one's ever added here.
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    Inter_900Black,
  });

  // useFonts has no built-in timeout. On some devices/builds (reported: no
  // consistent device pattern, happens in both Expo Go and production)
  // font registration itself hangs and never resolves `loaded` OR `error`
  // — with the old unconditional `if (!fontsLoaded) return <fallback>`,
  // that left the ENTIRE app stuck on the pre-font logo screen forever,
  // with no way to recover short of reinstalling. A missing custom font
  // (silently falling back to the OS default, which is what RN does for
  // any unregistered fontFamily name — not a crash) is a far better
  // outcome than a permanently unusable app, so give up waiting after a
  // short cap and render anyway. Cut from 6s to 2s to match customerapp —
  // Inter alone is a single small, already-cached local asset, so it has
  // no legitimate reason to ever need more than a couple seconds.
  const [fontWaitTimedOut, setFontWaitTimedOut] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setFontWaitTimedOut(true), 2000);
    return () => clearTimeout(timer);
  }, []);

  if (fontError) {
    console.error('[Font Load Error] Inter failed to load:', fontError);
  }

  // Hands off from the native splash (kept up by preventAutoHideAsync above)
  // to real content in one step, right when we're actually about to render
  // it — not any earlier. hideAsync() is safe to call even if the native
  // splash was already hidden (e.g. preventAutoHideAsync failed silently on
  // some device); it just no-ops.
  const isReadyToShowContent = fontsLoaded || fontError || fontWaitTimedOut;
  // The opening animation (AppOpeningVideo) plays over all of this on a
  // phone, so the native splash also hands over to it as soon as its first
  // frame is up — both are white, so there's no seam. It fades out once it
  // has played and the in-app splash has moved on to the real first screen.
  const [openingVisible, setOpeningVisible] = useState(false);
  const [openingDone, setOpeningDone] = useState(isWeb);
  useEffect(() => {
    if (isReadyToShowContent || openingVisible) {
      ExpoSplashScreen.hideAsync().catch(() => {});
    }
  }, [isReadyToShowContent, openingVisible]);

  // The store signs out by itself when the saved session has no token or the
  // server rejects it. Only these screens are reachable before login, so any
  // other screen without a worker means the session ended: go back to start.
  useEffect(() => {
    const preLoginScreens = ['Splash', 'Welcome', 'Login', 'OTP', 'Onboarding'];
    if (!worker && !preLoginScreens.includes(activeScreen)) {
      setActiveScreen('Welcome');
    }
  }, [worker, activeScreen]);

  const [incomingJobData, setIncomingJobData] = useState<any>(null);

  useEffect(() => {
    setCrashUser(worker?._id);
  }, [worker?._id]);
  
  useEffect(() => {
    // Setup Push Notifications if logged in and the worker hasn't opted out
    // in Settings. When opted out, clear any previously saved token so the
    // backend actually stops sending — leaving a stale token in place would
    // make the "Push Notifications" toggle purely cosmetic. Kept as its own
    // effect (rather than folded into the socket-listener effect below) so
    // toggling this preference doesn't tear down and re-subscribe sockets.
    if (worker?._id) {
      if (preferences.pushNotifications) {
        registerForPushNotificationsAsync().then(token => {
          if (token) {
            updateWorkerPushToken(worker._id, token).catch(e => console.error('Error saving push token:', e));
          }
        });
      } else {
        updateWorkerPushToken(worker._id, null).catch(e => console.error('Error clearing push token:', e));
      }
    }
  }, [worker?._id, preferences.pushNotifications]);

  useEffect(() => {
    // Handle incoming push notifications — these listener-registration calls
    // throw in Expo Go on SDK 53+ (remote push was removed from Expo Go
    // entirely), same restriction registerForPushNotificationsAsync already
    // guards against above. Unguarded here, this crashed the app on launch
    // in Expo Go before a single screen could render.
    const isExpoGoPushUnavailable =
      Constants.appOwnership === 'expo' || (Constants as any).executionEnvironment === 'storeClient';

    const notificationListener = isExpoGoPushUnavailable ? null : Notifications.addNotificationReceivedListener(notification => {
      refreshWorker();
    });

    const responseListener = isExpoGoPushUnavailable ? null : Notifications.addNotificationResponseReceivedListener(response => {
      const data = response.notification.request.content.data;
      if (data?.bookingId) {
        refreshWorker();
        navigateTo('Jobs');
      }
    });

    const onConnect = () => {
      const wId = worker?._id || (worker as any)?.id || '';
      socket.emit('worker_register', { workerId: wId });
      socket.emit('join', wId);
      socket.emit('join_worker', wId);
      socket.emit('join_room', wId);
      socket.emit('join_room', `worker_${wId}`);
    };

    const onDisconnect = (reason: string) => {
      if (reason === 'io server disconnect') {
        socket.connect();
      }
    };

    const onConnectError = (_error: any) => {};

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);

    socket.on('new_job_request', (data: any) => {
      
      const isCurrentlyOnline = useWorkerStore.getState().isOnline;
      if (!isCurrentlyOnline) {
        return; // Ignore if offline
      }

      if (data) {
        refreshWorker();

        const { preferences: currentPrefs, worker: currentWorker } = useWorkerStore.getState();
        const autoAccept = currentPrefs.autoAcceptJobs && currentWorker?._id && data.bookingId;

        if (autoAccept) {
          acceptJob(currentWorker!._id, data.bookingId)
            .then(() => {
              const acceptedJob = buildJobFromSnapshot(data.bookingId, data);
              setActiveJob(acceptedJob);
              setLaunchJob(acceptedJob);
              navigateTo('Jobs');
              refreshWorker();
            })
            .catch((e: any) => {
              // Most likely another worker took it first — just refresh so
              // nothing stale lingers. No popup either way, since the
              // worker opted into auto-accept rather than manual review.
              console.warn('[AutoAccept] Failed to auto-accept job:', e?.response?.data?.message || e?.message);
              refreshWorker();
            });
        } else {
          setIncomingJobData(data);
        }

        if (AppState.currentState !== 'active') {
          Notifications.scheduleNotificationAsync({
            content: {
              title: autoAccept ? "Job Auto-Accepted" : "New Job Request!",
              body: `A customer requested ${data.serviceName || 'a service'}${data.subServicePreference ? ` - ${data.subServicePreference}` : ''} nearby. Tap to view.`,
              sound: true,
              data: { bookingId: data.bookingId },
            },
            trigger: null,
          });
        }
      }
    });

    // Another worker accepted a job we were shown — drop it from the popup
    // (if it's still open) and the Dashboard list, instead of leaving it
    // sitting there looking acceptable until our next incidental refresh.
    // The server sends this to every partner, the one who took the job
    // included: that partner's app used to drop its own job here, so the job
    // was missing when it was finished and never reached Service History.
    socket.on('job_taken', ({ bookingId, workerId }: { bookingId: string; workerId?: string }) => {
      if (!bookingId) return;
      const me = useWorkerStore.getState().worker;
      if (workerId && workerId === (me?._id || (me as any)?.id)) return;
      setIncomingJobData((prev: any) => (prev?.bookingId === bookingId ? null : prev));
      const { bookings, setBookings } = useWorkerStore.getState();
      if (bookings.some(b => (b as any)._id === bookingId || (b as any).id === bookingId)) {
        setBookings(bookings.filter(b => (b as any)._id !== bookingId && (b as any).id !== bookingId));
      }
    });

    // A still-Pending booking (no worker had accepted it yet) dropped out —
    // either the customer cancelled it, or it auto-expired with no worker
    // accepting in time. Drop it from the popup/Dashboard list like
    // 'job_taken' above. Only pop an alert for an actual customer
    // cancellation ('System'-flagged auto-expiries are routine and would be
    // noisy popping up for every idle worker who merely had it in their
    // list — those disappear the same silent way 'job_taken' already does).
    socket.on('job_cancelled', ({ bookingId, cancelReason, cancelledBy }: { bookingId: string; cancelReason?: string; cancelledBy?: string }) => {
      if (!bookingId) return;
      const wasShowingThisJob = useWorkerStore.getState().bookings.some(
        (b: any) => b._id === bookingId || b.id === bookingId
      );
      let dismissedPopup = false;
      setIncomingJobData((prev: any) => {
        if (prev?.bookingId === bookingId) {
          dismissedPopup = true;
          return null;
        }
        return prev;
      });
      const { bookings, setBookings } = useWorkerStore.getState();
      if (bookings.some((b: any) => b._id === bookingId || b.id === bookingId)) {
        setBookings(bookings.filter((b: any) => b._id !== bookingId && b.id !== bookingId));
      }
      if ((dismissedPopup || wasShowingThisJob) && cancelledBy !== 'System') {
        Alert.alert(
          'Job Request Cancelled',
          cancelReason
            ? `The customer cancelled this request. Reason: ${cancelReason}`
            : 'The customer cancelled this request.'
        );
      }
    });

    return () => {
      notificationListener?.remove();
      responseListener?.remove();
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('new_job_request');
      socket.off('job_taken');
      socket.off('job_cancelled');
    };
  }, [worker?._id, refreshWorker]);

  // Keep the active job's tracking-room membership and cancellation listener
  // alive at the App level, not scoped to the Jobs screen. JobScreens only
  // exists while activeScreen === 'Jobs' (see renderScreenContent's switch
  // below) — it fully unmounts the instant a worker taps Dashboard/Earnings/
  // Profile, tearing down whatever socket wiring lived inside it. A worker
  // who accepts a job and then checks another tab would otherwise miss a
  // customer cancellation entirely. This lives here instead, on the same
  // persistent socket already used for new_job_request/job_taken above, so
  // it survives regardless of which tab is currently open.
  useEffect(() => {
    const bookingId = activeJob?.id;
    if (!bookingId) return;

    const joinTrackingRoom = () => socket.emit('join_tracking_room', bookingId);
    if (socket.connected) joinTrackingRoom();
    socket.on('connect', joinTrackingRoom);

    const handleStatusUpdate = (data: { status: string; cancelledBy?: string; cancelReason?: string }) => {
      if (data.status !== 'Cancelled') return;
      const { bookings, setBookings } = useWorkerStore.getState();
      setBookings(bookings.filter(b => (b as any)._id !== bookingId && (b as any).id !== bookingId));
      setActiveJob(null);
      const who = data.cancelledBy === 'Admin'
        ? 'This booking has been cancelled by Needs2U support.'
        : 'The customer has cancelled this booking.';
      Alert.alert(
        'Booking Cancelled',
        data.cancelReason ? `${who} Reason: ${data.cancelReason}` : who
      );
    };
    socket.on(`booking_status_updated_${bookingId}`, handleStatusUpdate);

    return () => {
      socket.off('connect', joinTrackingRoom);
      socket.off(`booking_status_updated_${bookingId}`, handleStatusUpdate);
    };
  }, [activeJob?.id]);

  // ── Polling-based job notifier (socket fallback) ──────────────────────────
  // Checks /available jobs every 8 s when online. If a new booking ID appears
  // that wasn't in the previous poll, it triggers the IncomingJobModal popup
  // exactly as the socket 'new_job_request' event would.

  useEffect(() => {
    if (!worker?._id || !isOnline) {
      if (_pollingInterval) clearInterval(_pollingInterval);
      return;
    }

    const checkForNewJobs = async () => {
      // Don't show another popup if one is already visible
      if (incomingJobData) return;
      try {
        const jobs = await getAvailableJobs(worker._id);
        const jobList: any[] = Array.isArray(jobs) ? jobs : jobs?.bookings ?? jobs?.jobs ?? [];
        jobList.forEach((job: any) => {
          const id = job._id || job.id;
          if (id && !_seenJobIds.has(id)) {
            _seenJobIds.add(id);
            // Only alert for jobs created in the last 2 minutes
            const created = job.createdAt ? new Date(job.createdAt).getTime() : Date.now();
            const ageMs = Date.now() - created;
            if (ageMs < 2 * 60 * 1000) {
              setIncomingJobData({
                bookingId: id,
                serviceName: tName(job.subcategory?.id, job.subcategory?.name || job.subcategoryName || job.serviceName || job.service || 'Service Request'),
                address: job.address || job.location || 'Customer Location',
                date: job.scheduledDate ? new Date(job.scheduledDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Today',
                time: job.scheduledTime || 'ASAP',
                // The job's price, as the customer sees it — the popup
                // shows what the partner receives next to it.
                totalAmount: getCustomerTotal(job) || job.subcategory?.price,
                lat: job.lat,
                lng: job.lng,
                user: job.user || job.customer,
                priorityFee: job.priorityFee || 0,
                rawBooking: job,
              });
            }
          }
        });
      } catch (_e) {
        // Silently ignore polling errors
      }
    };

    // Seed existing jobs so we don't alert on stale jobs at startup
    const seedExisting = async () => {
      try {
        const jobs = await getAvailableJobs(worker._id);
        const jobList: any[] = Array.isArray(jobs) ? jobs : jobs?.bookings ?? jobs?.jobs ?? [];
        jobList.forEach((job: any) => {
          const id = job._id || job.id;
          if (id) _seenJobIds.add(id);
        });
      } catch (_e) {}
    };

    seedExisting().then(() => {
      _pollingInterval = setInterval(checkForNewJobs, 8000);
    });

    return () => {
      if (_pollingInterval) clearInterval(_pollingInterval);
    };
  }, [worker?._id, isOnline, incomingJobData]);
  // ─────────────────────────────────────────────────────────────────────────


  useEffect(() => {
    let globalPoll: ReturnType<typeof setInterval> | null = null;
    
    const sendGlobalLocation = async () => {
      if (!isOnline || !worker?._id) return;
      if (!useWorkerStore.getState().preferences.locationServices) return;
      try {
        let { status } = await Location.getForegroundPermissionsAsync();
        if (status !== 'granted') {
          // Attempt to request if not granted yet
          const req = await Location.requestForegroundPermissionsAsync();
          if (req.status !== 'granted') return;
        }

        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        socket.emit('worker_location_update', { 
          workerId: worker._id, 
          bookingId: '', // Blank means they are just idle/online
          lat: loc.coords.latitude, 
          lng: loc.coords.longitude 
        });
      } catch (err) {
        // Silently fail global tracking
      }
    };

    if (isOnline) {
      // Fire immediately
      sendGlobalLocation();
      // Then every 10 seconds
      globalPoll = setInterval(sendGlobalLocation, 10000);
    }

    return () => {
      if (globalPoll) clearInterval(globalPoll);
    };
  }, [isOnline, worker?._id]);

  // App Analytics: screens and time spent on each
  useEffect(() => { startAnalytics(); }, []);
  useEffect(() => { trackScreen(activeScreen); }, [activeScreen]);
  // A job request popped up for this partner
  useEffect(() => {
    if (incomingJobData?.bookingId) {
      track('job_request_shown', incomingJobData.serviceName || 'Service', { subcategoryId: incomingJobData.subcategoryId || null });
    }
  }, [incomingJobData?.bookingId]);

  // Handle Android Hardware Back Button
  useEffect(() => {
    const onBackPress = () => {
      // Allow app to exit on main root screens
      if (['Splash', 'Welcome', 'Dashboard'].includes(activeScreen)) {
        return false;
      }
      
      // Map screens to their back destinations
      const backMap: Record<string, typeof activeScreen> = {
        'Jobs': 'Dashboard',
        'Wallet': 'Dashboard',
        'Notifications': 'Dashboard',
        'Profile': 'Dashboard',
        'Support': 'Dashboard',
        'Earnings': 'Wallet',
        'Vehicles': 'Profile',
        'Kyc': 'Profile',
        'BankInfo': 'Profile',
        'EditProfile': 'AccountSettings',
        'AccountSettings': 'Profile',
        'RegisteredServices': 'Profile',
        'Settings': 'Profile',
        'JobHistory': 'Profile',
        'ApplicationStatus': 'Profile',
        'LoanApplication': 'Profile',
        'InsuranceApplication': 'Profile',
        'ActiveJobs': 'Dashboard',
        'Login': 'Welcome',
        'OTP': 'Login',
        'Onboarding': 'Welcome'
      };

      const prevScreen = backMap[activeScreen];
      if (prevScreen) {
        navigateTo(prevScreen);
        return true; // Prevent default app exit
      }
      
      return false; // Allow exit if map not found (fallback)
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => backHandler.remove();
  }, [activeScreen]);

  const handleAcceptIncomingJob = async (bookingId: string) => {
    const jobSnapshot = incomingJobData; // capture before clearing

    // 1. Dismiss modal immediately so sound cleanup fires and user sees feedback
    setIncomingJobData(null);

    try {
      if (worker?._id && jobSnapshot) {
        // 2. Confirm with the backend FIRST — another worker may have already
        // taken this job (backend rejects with a non-Pending-status error in
        // that case). Only show it as accepted once the server agrees, so a
        // losing race never leaves this worker staring at a fake "Accepted"
        // job that isn't actually theirs.
        await acceptJob(worker._id, bookingId);

        // 3. Now build the activeJob object and navigate so the Jobs tab
        // opens with the job ready.
        const acceptedJob = buildJobFromSnapshot(bookingId, jobSnapshot);
        track('job_accepted', jobSnapshot.serviceName || 'Service', { source: 'popup', subcategoryId: jobSnapshot.subcategoryId || null });
        setActiveJob(acceptedJob);
        setLaunchJob(acceptedJob);
        navigateTo('Jobs');
        await refreshWorker();
      }
    } catch (e: any) {
      const errMsg = e.response?.data?.message || e.message || 'Unknown error';
      alert(`Couldn't accept this job: ${errMsg}`);
      // Intentionally no activeJob/navigation change here — the worker stays
      // right where they were (Dashboard/list), free to accept a different job.
    }
  };

  // Screen Change Helpers
  const navigateTo = (screen: any) => {
    setActiveScreen(screen);
  };

  const handleToggleOnline = () => {
    track(isOnline ? 'go_offline' : 'go_online', isOnline ? 'go_offline' : 'go_online');
    setIsOnline(!isOnline);
  };

  // Render current screen inside the viewport
  const renderScreenContent = () => {
    switch (activeScreen) {
      case 'Splash':
        return <SplashScreen onNext={() => {
          const currentWorker = useWorkerStore.getState().worker;
          navigateTo(currentWorker ? 'Dashboard' : 'Welcome');
        }} />;
      case 'Welcome':
        return (
          <WelcomeScreen 
            onRegister={() => navigateTo('Onboarding')} 
            onLogin={() => navigateTo('Login')} 
          />
        );
      case 'Login':
        return (
          <LoginScreen
            onLoginSuccess={(mobile, isSim, confirmation) => {
              setLoginMobile(mobile);
              setIsSimulationMode(isSim);
              setFirebaseConfirmation(confirmation);
              navigateTo('OTP');
            }}
            onGoogleLoginSuccess={(result) => {
              if (result.exists) {
                setToken(result.token || null);
                setWorker(result.worker);
                navigateTo('Dashboard');
              } else {
                alert("Signed in with Google! No partner account found for this email. Please complete onboarding to create your profile.");
                navigateTo('Onboarding');
              }
            }}
            onBack={() => navigateTo('Welcome')}
          />
        );
      case 'OTP':
        return (
          <OTPScreen 
            mobile={loginMobile} 
            confirmation={firebaseConfirmation}
            isSimulation={isSimulationMode}
            onVerifySuccess={(result) => {
              if (result.exists) {
                setToken(result.token || null);
                setWorker(result.worker);
                navigateTo('Dashboard');
              } else {
                if (result.idToken) {
                  setFirebaseIdToken(result.idToken);
                }
                alert("OTP verified! Number is not registered. Please complete onboarding to create your profile.");
                navigateTo('Onboarding');
              }
            }}
            onBack={() => navigateTo('Login')}
          />
        );
      case 'Onboarding':
        return (
          <OnboardingScreen 
            onComplete={async (data) => {
              try {
                const registrationPhone = data?.phoneNumber || loginMobile || `98765${Math.floor(10000 + Math.random() * 90000)}`;
                const workerName = data?.fullName && typeof data.fullName === 'string' ? data.fullName : "New Partner";
                const workerEmail = data?.email && typeof data.email === 'string' && data.email.trim() !== '' 
                  ? data.email 
                  : `partner_${registrationPhone}@needs2u.com`;
                
                // 1. Upload every document photo AND register the worker
                // account, all concurrently. These used to run as one long
                // sequential chain — up to 9 document uploads one at a
                // time, THEN registerWorker() only starting after every
                // single one finished, even though registration only needs
                // phone/name/email and has zero dependency on any of those
                // uploads. That chain (plus 4 more sequential update calls
                // further below) is what actually made "Enter App" feel
                // slow, not the Dashboard screen itself. Running everything
                // that's genuinely independent at once turns the wait into
                // "as slow as the single slowest operation" instead of "the
                // sum of every operation, one after another".
                // Each upload reads the local file natively (expo-file-system's
                // File.arrayBuffer(), see uploadImage() in lib/api.ts) before
                // ever sending a byte — up to 9 of those all starting at the
                // literal same instant is the same shape of risk that caused
                // a real OOM crash elsewhere in this app (see imagePicker.ts's
                // downscaleAll comment: several simultaneous native operations
                // right under memory pressure). A network-bound upload is far
                // lighter than that native image-manipulation crash was, but
                // capping how many run at once costs almost nothing in total
                // time (bounded by the slowest ~3-wide batch instead of the
                // single slowest upload) while removing the risk entirely.
                const UPLOAD_CONCURRENCY = 3;
                let activeUploads = 0;
                const uploadQueue: (() => void)[] = [];
                const withUploadSlot = async <T,>(fn: () => Promise<T>): Promise<T> => {
                  if (activeUploads >= UPLOAD_CONCURRENCY) {
                    await new Promise<void>((resolve) => uploadQueue.push(resolve));
                  }
                  activeUploads++;
                  try {
                    return await fn();
                  } finally {
                    activeUploads--;
                    uploadQueue.shift()?.();
                  }
                };

                const uploadOrEmpty = async (uri: string | undefined, label: string): Promise<string> => {
                  if (!uri) return '';
                  try {
                    return (await withUploadSlot(() => uploadImage(uri))) || '';
                  } catch (err) {
                    console.log(`${label} upload failed:`, err);
                    return '';
                  }
                };

                let avatarUploadFailed = false;
                const DEFAULT_AVATAR = '👨‍🔧';
                const avatarUploadPromise = data?.profilePic
                  ? withUploadSlot(() => uploadImage(data.profilePic)).then(
                      (uploaded) => uploaded || DEFAULT_AVATAR,
                      (err) => { console.log('Avatar upload failed:', err); avatarUploadFailed = true; return DEFAULT_AVATAR; }
                    )
                  : Promise.resolve(DEFAULT_AVATAR);

                const [
                  avatarUrl,
                  aadhaarUrl,
                  aadhaarBackUrl,
                  panUrl,
                  drivingLicenseUrl,
                  drivingLicenseBackUrl,
                  rcImageUrl,
                  rcBackImageUrl,
                  vehicleImageUrl,
                  workerData,
                  dbSubcategories,
                ] = await Promise.all([
                  avatarUploadPromise,
                  uploadOrEmpty(data?.docs?.aadhaarFront?.uri, 'Aadhaar Front'),
                  uploadOrEmpty(data?.docs?.aadhaarBack?.uri, 'Aadhaar Back'),
                  uploadOrEmpty(data?.docs?.panCard?.uri, 'PAN'),
                  uploadOrEmpty(data?.docs?.drivingLicense?.uri, 'Driving License'),
                  uploadOrEmpty(data?.docs?.drivingLicenseBack?.uri, 'Driving License Back'),
                  uploadOrEmpty(data?.docs?.vehicleRc?.uri, 'Vehicle RC'),
                  uploadOrEmpty(data?.docs?.vehicleRcBack?.uri, 'Vehicle RC Back'),
                  uploadOrEmpty(data?.docs?.vehiclePhoto?.uri, 'Vehicle Photo'),
                  // 2. Register worker — a real failure here must still
                  // abort the whole flow (unlike the uploads above, which
                  // always resolve so one bad photo can't sink registration
                  // itself), so this is the one promise in the batch that's
                  // allowed to reject.
                  registerWorker({
                    phone: registrationPhone,
                    name: workerName,
                    email: workerEmail,
                    idToken: firebaseIdToken,
                    // Proof the number was confirmed by SMS on onboarding's
                    // first step; the server requires it once SMS is set up.
                    phoneToken: data?.phoneToken
                  }),
                  // 3. Subcategory catalog — independent of everything else
                  // in this batch, only needed once we get to mapping
                  // selectedSubs below.
                  getSubcategories().catch((err) => {
                    console.log('Failed to match dynamic subcategories, falling back:', err);
                    return null;
                  }),
                ]);

                // Every call below (profile/KYC/bank/vehicle updates) now
                // requires auth — set the token immediately so they don't
                // 401 before onboarding even finishes.
                setToken(workerData.token || null);

                const workerId = workerData.id || workerData._id;

                let subcategories: string[] = [];
                if (dbSubcategories && dbSubcategories.length > 0) {
                  subcategories = dbSubcategories
                    .filter((s: any) => data?.selectedSubs?.includes(s.name))
                    .map((s: any) => s.id);
                }

                if (subcategories.length === 0) {
                  // Only '1'-'5' (WORKER_CATEGORIES, the static fallback
                  // OnboardingScreen itself falls back to if the category
                  // API is down from the very start) were recognized here
                  // — but the far more common case is that categories
                  // loaded fine (real ids like 'house-workers',
                  // 'skilled-professionals', ...) and only this specific
                  // getSubcategories() call above failed, in which case
                  // none of those real ids matched anything and a worker
                  // who picked real categories ended up registered with
                  // zero subcategories. Both sets of keys are handled now.
                  const catIdToSubcatDbId: Record<string, string> = {
                    '1': 'plumber',
                    '2': 'electrician',
                    '3': 'ac-cooling',
                    '4': 'carpenter',
                    '5': 'hourly-bookings',
                    'house-workers': 'maid',
                    'skilled-professionals': 'pest_control_skilled',
                    'daily-workers': 'pest_control_daily',
                    'apartment-community': 'apt-babysitter',
                  };
                  subcategories = (data?.selectedCatIds || []).map((id: string) => catIdToSubcatDbId[id]).filter(Boolean);
                }

                // Was rerouting several ids that are now real, backend-seeded
                // subcategories (OnboardingScreen.tsx's own loadDynamicCatalog
                // pushes apt-babysitter/apt-adult-care/apt-car-wash/
                // apt-housekeeping/apt-maid/maid/pest_control_house/
                // pest_control_skilled/pest_control_daily/lift_maintenance as
                // real, valid ids with real categoryIds) onto WRONG or
                // entirely nonexistent ids instead (e.g. 'utensils',
                // 'construction_labor' — the real one is hyphenated
                // 'construction-labor' — and 'security_guard'/'adult_care'/
                // 'sweeping_mopping'/'car_cleaning', none of which exist at
                // all). Prisma's subcategories `set` throws if any id in the
                // list doesn't exist, and since subcategories/dob/gender/
                // languages/prefArea/address/avatar/experienceYears all go
                // through the same updateWorkerProfile call, one worker
                // picking e.g. "Pest Control" or "Adult Care" silently lost
                // their ENTIRE profile update, not just the subcategory —
                // this is exactly what happened to a real worker record
                // (createdAt === updatedAt to the millisecond, meaning the
                // profile update never actually landed). Only the ids below
                // still genuinely need remapping (they're not pushed anywhere
                // as their own real id).
                const SUBCAT_MAPPING: Record<string, string> = {
                  'apt-pest-control': 'pest_control_house',
                  'apt-electrician': 'electrician',
                  'apt-plumbing': 'plumber',
                  'apt-ac': 'ac-cooling',
                  'apt-laundry': 'laundry',
                  'apt-lift': 'lift_maintenance'
                };

                const cleanSubcategories = Array.from(new Set(subcategories.map(id => {
                  let mapped = id;
                  while (SUBCAT_MAPPING[mapped]) {
                    mapped = SUBCAT_MAPPING[mapped];
                  }
                  return mapped;
                })));

                // Each step below is independently caught — a worker record
                // already exists at this point (step 2 succeeded), so a
                // failure in e.g. the profile update must not silently skip
                // KYC/Bank/Vehicle too, or the application never becomes
                // visible in admin's Verification Queue (which only looks at
                // kyc/bankInfo/vehicle status, not the worker profile fields).
                const submissionWarnings: string[] = [];
                if (avatarUploadFailed) submissionWarnings.push('profile photo');

                // 4-7. Update basic details, KYC, bank info and vehicle
                // info — four independent calls (each only touches its own
                // table: Worker, WorkerKYC, WorkerBankInfo, Vehicle) that
                // used to run one after another. Same independently-caught
                // behavior as before (a failure in one must not skip the
                // others, or the application never becomes visible in
                // admin's Verification Queue), just fired together instead
                // of sequentially awaited.
                const profileUpdatePromise = updateWorkerProfile(workerId, {
                  avatar: avatarUrl,
                  subcategories: cleanSubcategories,
                  experienceYears: data?.experience ? parseInt(data.experience) : undefined,
                  address: data?.address ? `${data.address}, ${data.city || ''}, ${data.state || ''} - ${data.pincode || ''}` : undefined,
                  dob: data?.dob || undefined,
                  gender: data?.gender || undefined,
                  languages: data?.languages || undefined,
                  prefArea: data?.prefArea || undefined
                }).catch((err) => {
                  console.log('Profile update failed:', err);
                  submissionWarnings.push('profile details');
                });

                // OnboardingScreen's Documents step now collects the real
                // Aadhaar/PAN numbers directly (previously only document
                // photos were collected here — this used to send the
                // literal string "PENDING" as if it were the real number,
                // which then got saved and later shown back to the worker
                // as if it were their actual saved ID; omitting the fields
                // was the interim fix until the real inputs existed).
                const kycUpdatePromise = updateWorkerKyc(workerId, {
                  aadhaarNumber: data?.aadhaarNumber || undefined,
                  panNumber: data?.panNumber ? data.panNumber.toUpperCase() : undefined,
                  aadhaarImage: aadhaarUrl,
                  aadhaarBackImage: aadhaarBackUrl,
                  panImage: panUrl,
                  drivingLicense: drivingLicenseUrl,
                  drivingLicenseBackImage: drivingLicenseBackUrl
                }).catch((err) => {
                  console.log('KYC update failed:', err);
                  submissionWarnings.push('KYC documents');
                });

                const bankUpdatePromise = data?.bankInfo
                  ? updateWorkerBankInfo(workerId, {
                      // accHolder was collected and required in Step 4 but
                      // never actually forwarded here — silently dropped
                      // before ever reaching the backend.
                      accountHolderName: data.bankInfo.accHolder || '',
                      bankName: data.bankInfo.bankName || '',
                      accountNumber: data.bankInfo.accNumber || '',
                      ifscCode: data.bankInfo.ifsc || '',
                      upiId: ''
                    }).catch((err) => {
                      console.log('Bank info update failed:', err);
                      submissionWarnings.push('bank details');
                    })
                  : Promise.resolve();

                // Was hardcoded to 'Motorcycle' / 'Honda Activa 6G' / 'Up to
                // 20 kg' for every delivery worker regardless of what they
                // actually drive, since onboarding never collected a real
                // type — it now does (OnboardingScreen's vehicleType).
                // Same model/capacity mapping VehicleScreen.tsx uses.
                const vehicleUpdatePromise = data?.vehicleNumber
                  ? (() => {
                      const vType = data?.vehicleType || 'Motorcycle';
                      const vModel = vType === 'Tata Ace (Open)' ? 'Tata Ace' : vType === 'Pickup Truck (Open)' ? 'Mahindra Bolero' : 'Honda Activa 6G';
                      const vCapacity = vType.includes('Ace') ? 'Up to 850 kg' : vType.includes('Pickup') ? 'Up to 1.5 Tons' : 'Up to 20 kg';
                      return addWorkerVehicle(workerId, {
                        type: vType,
                        model: vModel,
                        plate: data.vehicleNumber.trim().toUpperCase(),
                        capacity: vCapacity,
                        rcImage: rcImageUrl,
                        rcBackImage: rcBackImageUrl,
                        vehicleImage: vehicleImageUrl
                      }).catch((err) => {
                        console.log('Vehicle info update failed:', err);
                        submissionWarnings.push('vehicle details');
                      });
                    })()
                  : Promise.resolve();

                await Promise.all([profileUpdatePromise, kycUpdatePromise, bankUpdatePromise, vehicleUpdatePromise]);

                // 8. Fetch the full record now that profile/KYC/bank/vehicle
                // are all saved — reuses the token already issued by
                // registerWorker() above instead of a second "login" call
                // (the old /login endpoint this used to call accepted a
                // bare phone/email with no verification at all and has
                // since been removed).
                const finalWorker = await getWorkerById(workerId);
                const completeWorker = {
                  ...finalWorker,
                  _id: finalWorker.id || finalWorker._id
                };
                setWorker(completeWorker);

                if (submissionWarnings.length > 0) {
                  alert(`Application submitted, but we couldn't save your ${submissionWarnings.join(', ')}. Please update ${submissionWarnings.length > 1 ? 'these' : 'this'} from your profile.`);
                }

                navigateTo('Dashboard');
              } catch (error: any) {
                const errorMsg = error?.response?.data?.message || error?.message || "Please check your network or try again.";
                alert(`Registration failed! ${errorMsg}`);
              }
            }}
            onBackToWelcome={() => navigateTo('Welcome')}
          />
        );
      case 'Dashboard':
        return (
          <DashboardScreen 
            isOnline={isOnline} 
            onToggleOnline={handleToggleOnline} 
            onNavigateTo={(screen, params) => {
              if (screen === 'JobDetails' && params?.job) {
                setActiveJob(params.job);
                setLaunchJob(params.job);
                navigateTo('Jobs');
              } else {
                navigateTo(screen);
              }
            }}
          />
        );
      case 'Jobs':
        return (
          <JobScreens
            isOnline={isOnline}
            onNavigateTo={(screen) => navigateTo(screen)}
            setActiveJob={setActiveJob}
            launchJob={launchJob}
            onLaunchConsumed={() => setLaunchJob(null)}
          />
        );
      case 'Wallet':
      case 'Earnings':
        return <EarningsScreen onNavigateTo={(screen) => navigateTo(screen)} />;
      case 'Vehicles':
        return <VehicleScreen />;
      case 'Notifications':
        return <UtilityScreens activeModule="notifications" />;
      case 'Profile':
        return <ProfileScreen onNavigateTo={(screen) => navigateTo(screen)} />;
      case 'Support':
        return <UtilityScreens activeModule="support" />;
      case 'Kyc':
        return <KycScreen onBack={() => navigateTo('Profile')} />;
      case 'ApplicationStatus':
        return <ApplicationStatusScreen onBack={() => navigateTo('Profile')} onNavigateTo={(screen) => navigateTo(screen)} />;
      case 'BankInfo':
        return <BankInfoScreen onBack={() => navigateTo('Profile')} />;
      case 'LoanApplication':
        return <LoanInsuranceScreen initialTab="loan" onBack={() => navigateTo('Profile')} />;
      case 'InsuranceApplication':
        return <LoanInsuranceScreen initialTab="insurance" onBack={() => navigateTo('Profile')} />;
      case 'EditProfile':
        return <EditProfileScreen onBack={() => navigateTo('AccountSettings')} />;
      case 'AccountSettings':
        return <AccountSettingsScreen onBack={() => navigateTo('Profile')} onNavigateTo={(screen) => navigateTo(screen)} />;
      case 'RegisteredServices':
        return <RegisteredServicesScreen onBack={() => navigateTo('Profile')} />;
      case 'Settings':
        return <SettingsScreen onBack={() => navigateTo('Profile')} />;
      case 'JobHistory':
        return <JobHistoryScreen onNavigateTo={(screen) => navigateTo(screen)} />;
      case 'ActiveJobs':
        return (
          <ActiveJobsScreen
            onBack={() => navigateTo('Dashboard')}
            onSelectJob={(job) => {
              setActiveJob(job);
              setLaunchJob(job);
              navigateTo('Jobs');
            }}
          />
        );
      default:
        return <DashboardScreen isOnline={isOnline} onToggleOnline={handleToggleOnline} onNavigateTo={(screen) => navigateTo(screen)} />;
    }
  };

  // Bottom Navigation Bar Renderer — same floating-notch tab bar design as
  // the customer app (see PartnerTabBar.tsx), which also owns the
  // show/hide-per-screen logic.
  const renderBottomNavigation = () => (
    <PartnerTabBar activeScreen={activeScreen} onNavigate={(screen) => navigateTo(screen)} />
  );

  // Render custom header title based on active screen
  const getHeaderTitle = () => {
    switch (activeScreen) {
      case 'Dashboard': return 'Needs2U Partner';
      case 'Wallet': return 'Wallet & Earnings';
      case 'Earnings': return 'My Earnings';
      case 'Notifications': return 'Notifications';
      case 'Profile': return 'Partner Profile';
      case 'Support': return 'FAQ & Support';
      case 'Vehicles': return 'My Vehicles';
      default: return 'Needs2U Partner';
    }
  };

  const renderHeaderRight = () => {
    if (activeScreen === 'Profile') {
      return (
        <TouchableOpacity style={styles.headerOptionBtn} onPress={() => navigateTo('Vehicles')}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TruckIcon color={COLORS.primaryDark} size={11} />
            <Text style={[styles.headerOptionBtnText, { marginLeft: 4 }]}>Vehicles</Text>
          </View>
        </TouchableOpacity>
      );
    }
    if (activeScreen === 'Dashboard') {
      return (
        <TouchableOpacity style={styles.headerOptionBtn} onPress={() => navigateTo('Support')}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <HelpCircleIcon color={COLORS.primaryDark} size={11} />
            <Text style={[styles.headerOptionBtnText, { marginLeft: 4 }]}>Help</Text>
          </View>
        </TouchableOpacity>
      );
    }
    return null;
  };

  const isDashboardScreen = activeScreen === 'Dashboard';
  const AppContainerComponent = isDashboardScreen ? View : SafeAreaView;
  // SafeAreaView reserves space on every edge by default, including the
  // bottom — but PartnerTabBar already adds its own `insets.bottom` padding
  // internally (so it also works on Dashboard, whose container is a plain
  // View with no automatic insets). Stacking both pushed the whole tab bar
  // up by the safe-area inset's height on every non-Dashboard screen,
  // leaving a gap of bare background below it instead of sitting flush with
  // the bottom edge like it does on Dashboard.
  const containerProps = isDashboardScreen ? {} : { edges: ['top', 'left', 'right'] as const };

  // Pages whose header is drawn here, and pages that draw the same blue
  // header themselves. On all of them the blue runs up behind the status bar.
  const hasShellHeader = ['Wallet', 'Earnings', 'Notifications', 'Profile', 'Support', 'Vehicles'].includes(activeScreen);
  const hasBlueHeader = hasShellHeader || ['Jobs', 'Kyc', 'BankInfo', 'EditProfile', 'AccountSettings', 'RegisteredServices', 'Settings', 'JobHistory', 'ActiveJobs', 'LoanApplication', 'InsuranceApplication', 'ApplicationStatus'].includes(activeScreen);

  const appView = (
    <AppContainerComponent style={[styles.appContainer, hasBlueHeader && styles.walletContainer]} {...containerProps}>
      <StatusBar 
        barStyle={activeScreen === 'Dashboard' || hasBlueHeader ? "light-content" : "dark-content"} 
        backgroundColor={activeScreen === 'Dashboard' ? "transparent" : hasBlueHeader ? "#0B2A6F" : "#fff"}
        translucent={activeScreen === 'Dashboard'}
      />
      
      {/* Page header: blue, with the page's name */}
      {hasShellHeader && (
        <View style={styles.walletHeader}>
          <TouchableOpacity
            style={styles.walletHeaderBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={() => navigateTo(activeScreen === 'Earnings' ? 'Wallet' : activeScreen === 'Vehicles' ? 'Profile' : 'Dashboard')}
          >
            <ChevronLeftIcon color="#FFFFFF" size={24} strokeWidth={2.5} />
          </TouchableOpacity>
          <Text style={styles.walletHeaderTitle} numberOfLines={1}>{getHeaderTitle()}</Text>
          {activeScreen === 'Profile' ? (
            renderHeaderRight()
          ) : activeScreen === 'Notifications' ? null : (
            <TouchableOpacity
              style={styles.walletHeaderBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={() => navigateTo('Notifications')}
            >
              <BellIcon color="#FFFFFF" size={22} />
            </TouchableOpacity>
          )}
        </View>
      )}
      {/* The wallet page draws its own sheet. */}
      {hasShellHeader && activeScreen !== 'Wallet' && activeScreen !== 'Earnings' && <SheetTop />}

      {/* Screen Body Content */}
      <View style={styles.screenBody}>
        {renderScreenContent()}
      </View>

      {/* Bottom Tab Bar */}
      {renderBottomNavigation()}

    </AppContainerComponent>
  );

  // Kept at the same place in both renders below, so it keeps playing when
  // the fonts finish and the app itself takes over underneath.
  const openingVideo = !openingDone && (
    <AppOpeningVideo
      appReady={!!isReadyToShowContent && activeScreen !== 'Splash'}
      onVisible={() => setOpeningVisible(true)}
      onDone={() => setOpeningDone(true)}
    />
  );

  if (!fontsLoaded && !fontError && !fontWaitTimedOut) {
    // Was `return null` — a genuinely blank white flash between the native
    // splash hiding (as soon as JS takes over) and the custom font finishing
    // registration, on every cold start. Same background/logo the native
    // splash (app.json) and the SplashScreen component itself show next, so
    // there's no visible flash/mismatch once fonts resolve and take over.
    return (
      <View style={styles.root}>
        <View style={styles.preFontSplash}>
          <Image
            source={require('./assets/partner-logo.png')}
            style={styles.preFontLogo}
            resizeMode="contain"
          />
        </View>
        {openingVideo}
      </View>
    );
  }

  // If running on PC browser, wrap the app inside a gorgeous high-fidelity iPhone Frame Emulator
  return (
    <View style={styles.root}>
      <SafeAreaProvider>
        {isWeb && windowWidth > 500 ? (
          <View style={styles.webWrapper}>
            <View style={styles.webInfoContainer}>
              <View style={styles.webLogoRow}>
                <View style={styles.webLogo}>
                  <Text style={styles.webLogoText}>N2U</Text>
                </View>
                <View>
                  <Text style={styles.webPortalTitle}>Needs2U Partner</Text>
                  <Text style={styles.webPortalSub}>Helper Hub & Logistics Terminal</Text>
                </View>
              </View>
              
              <Text style={styles.webDesc}>
                Welcome to the official developer sandbox and preview console for the **Needs2U Partner** mobile application! 
                This responsive emulator allows you to click through and interact with the complete worker workflow.
              </Text>

              <View style={styles.sandboxCredentialsCard}>
                <Text style={styles.sandboxCredTitle}>Sandbox Test Guide</Text>
                <Text style={styles.sandboxCredBullet}>• **Splash Screen**: Auto-advances in 2.5s.</Text>
                <Text style={styles.sandboxCredBullet}>• **Register / Onboarding**: Complete the dynamic 9-step wizard flow, document uploads, and facial verification simulator.</Text>
                <Text style={styles.sandboxCredBullet}>• **Login**: Enter any 10-digit mobile number, secure password, and mock OTP verification (code: **1234**).</Text>
                <Text style={styles.sandboxCredBullet}>• **Dashboard**: Go Online/Offline to simulate job alerts, check ratings, and navigate quick actions.</Text>
                <Text style={styles.sandboxCredBullet}>• **Logistics Catalog**: View all 20 vehicles and register new ones.</Text>
                <Text style={styles.sandboxCredBullet}>• **Active Job Lifecycle**: Try accepting a job, launching live GPS routing, entering the customer start OTP (**1234**), and raising final invoices!</Text>
              </View>

              <Text style={styles.webFooter}>
                Designed & Engineered with Expo, TypeScript, and NativeWind styling presets.
              </Text>
            </View>

            {/* Dynamic Phone Emulator Frame */}
            <View style={styles.phoneFrame}>
              {/* Phone Speaker & Camera Bezel Bezel cutout */}
              <View style={styles.phoneSpeakerCutout} />
              
              {/* Phone Side volume/power keys decoration */}
              <View style={styles.phoneBtnLeft1} />
              <View style={styles.phoneBtnLeft2} />
              <View style={styles.phoneBtnRight} />

              {/* Simulated Mobile Status bar */}
              <View style={[styles.phoneStatusBar, activeScreen === 'Dashboard' && { backgroundColor: '#84a9e6ff' }]}>
                <Text style={[styles.phoneStatusTime, activeScreen === 'Dashboard' && { color: '#ffffff' }]}>4:20 PM</Text>
                <View style={styles.phoneStatusIcons}>
                  <Text style={[styles.phoneStatusText, activeScreen === 'Dashboard' && { color: '#ffffff' }]}>5G  100%</Text>
                </View>
              </View>

              {/* Internal App Viewport */}
              <View style={styles.phoneAppViewport}>
                {appView}
              </View>

              {/* iPhone Home Swipe Bar */}
              <View style={styles.phoneHomeIndicator} />
            </View>
          </View>
        ) : (
          appView
        )}
        <IncomingJobModal 
          jobData={incomingJobData} 
          onAccept={handleAcceptIncomingJob} 
          onDecline={() => {
            track('job_declined', incomingJobData?.serviceName || 'Service', { source: 'popup', subcategoryId: incomingJobData?.subcategoryId || null });
            setIncomingJobData(null);
          }}
        />
      </SafeAreaProvider>
      {openingVideo}
    </View>
  );
}

const styles = StyleSheet.create({
  // Web Wrapper Layout
  webWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0F172A', // Premium Slate Dark Mode Background
    paddingHorizontal: 40,
    minHeight: '100vh' as any,
    overflow: 'hidden',
  },
  webInfoContainer: {
    flex: 1,
    maxWidth: 550,
    marginRight: 80,
    paddingVertical: 20,
  },
  webLogoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  webLogo: {
    backgroundColor: COLORS.primary,
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
  },
  webLogoText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '900',
  },
  webPortalTitle: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  webPortalSub: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginTop: 2,
    textTransform: 'uppercase',
  },
  webDesc: {
    color: '#94A3B8',
    fontSize: 15,
    lineHeight: 24,
    marginBottom: 24,
  },
  sandboxCredentialsCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 24,
  },
  sandboxCredTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 12,
  },
  sandboxCredBullet: {
    color: '#CBD5E1',
    fontSize: 13,
    lineHeight: 20,
    marginVertical: 2,
  },
  webFooter: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
  },

  // iPhone 15 Frame Emulator
  phoneFrame: {
    width: 380,
    height: 780,
    backgroundColor: '#1E293B',
    borderRadius: 50,
    borderWidth: 10,
    borderColor: '#334155', // Slate Grey Bezel Frame
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.5,
    shadowRadius: 40,
    position: 'relative',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  },
  phoneSpeakerCutout: {
    position: 'absolute',
    top: 6,
    left: '50%',
    marginLeft: -55,
    width: 110,
    height: 25,
    borderRadius: 15,
    backgroundColor: '#000',
    zIndex: 100,
  },
  phoneBtnLeft1: {
    position: 'absolute',
    left: -13,
    top: 130,
    width: 4,
    height: 35,
    backgroundColor: '#334155',
    borderRadius: 2,
  },
  phoneBtnLeft2: {
    position: 'absolute',
    left: -13,
    top: 180,
    width: 4,
    height: 55,
    backgroundColor: '#334155',
    borderRadius: 2,
  },
  phoneBtnRight: {
    position: 'absolute',
    right: -13,
    top: 160,
    width: 4,
    height: 70,
    backgroundColor: '#334155',
    borderRadius: 2,
  },
  phoneStatusBar: {
    height: 32,
    backgroundColor: '#fff',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 28,
    zIndex: 99,
  },
  phoneStatusTime: {
    fontSize: 11,
    fontWeight: '700',
    color: '#000',
  },
  phoneStatusIcons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  phoneStatusText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#000',
  },
  phoneAppViewport: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  phoneHomeIndicator: {
    position: 'absolute',
    bottom: 8,
    left: '50%',
    marginLeft: -60,
    width: 120,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#000',
    zIndex: 100,
  },

  // Inside Mobile Container
  appContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    display: 'flex',
    flexDirection: 'column',
  },
  walletContainer: {
    backgroundColor: '#0B2A6F',
  },
  walletHeader: {
    height: 56,
    backgroundColor: '#0B2A6F',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  walletHeaderBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletHeaderTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginLeft: 8,
  },
  headerOptionBtn: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  headerOptionBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  screenBody: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  root: {
    flex: 1,
  },
  preFontSplash: {
    flex: 1,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  preFontLogo: {
    width: 200,
    height: 200,
  },
});
