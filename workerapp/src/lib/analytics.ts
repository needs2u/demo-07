import { AppState, AppStateStatus, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { api } from './api';

// App usage analytics → POST /api/analytics/events (admin: App Analytics).
//
// - Screens and time spent are tracked automatically (App.tsx calls
//   trackScreen whenever activeScreen changes).
// - Key actions call track(): going online/offline, job requests shown,
//   accepted, declined, started and completed, and important buttons.
//
// Events are queued and sent in batches (every 20 s, at 30 events, and
// when the app goes to the background), never block the UI, and are
// dropped silently if sending fails. No names, phone numbers, emails or
// addresses go in events: who it was comes from the signed-in token.

const APP = 'partner';
const FLUSH_MS = 20_000;
const BATCH = 30;
const MAX_QUEUE = 300;
// A new session starts after this long in the background.
const SESSION_GAP_MS = 30 * 60_000;
const DEVICE_KEY = 'n2u_partner_analytics_device_id';

type EventType =
  | 'screen_view' | 'click' | 'app_open' | 'go_online' | 'go_offline'
  | 'job_request_shown' | 'job_accepted' | 'job_declined' | 'job_started' | 'job_completed' | 'job_cancelled';

interface QueuedEvent {
  type: EventType;
  name: string;
  screen?: string | null;
  durationMs?: number;
  props?: Record<string, string | number | boolean | null | undefined>;
  ts: number;
}

const randomId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 6)}`;

let deviceId: string | null = null;
let sessionId = randomId();
let backgroundAt: number | null = null;
let queue: QueuedEvent[] = [];
let sending = false;
let started = false;
let currentScreen: string | null = null;
let screenStartedAt = 0;

const ensureDeviceId = async () => {
  if (deviceId) return deviceId;
  try {
    deviceId = await AsyncStorage.getItem(DEVICE_KEY);
    if (!deviceId) {
      deviceId = randomId();
      await AsyncStorage.setItem(DEVICE_KEY, deviceId);
    }
  } catch {
    deviceId = deviceId || randomId();
  }
  return deviceId;
};

const enqueue = (event: Omit<QueuedEvent, 'ts'>) => {
  queue.push({ ...event, ts: Date.now() });
  if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
  if (queue.length >= BATCH) void flush();
};

export const flush = async () => {
  if (sending || queue.length === 0) return;
  sending = true;
  const batch = queue.splice(0, 100);
  try {
    await api.post('/api/analytics/events', {
      app: APP,
      deviceId: await ensureDeviceId(),
      sessionId,
      platform: Platform.OS,
      appVersion: Constants.expoConfig?.version || null,
      events: batch,
    }, { timeout: 10_000 });
  } catch {
    // Analytics must never bother the user: a failed batch is dropped.
  } finally {
    sending = false;
  }
};

// Closes the current screen's timer (its view is logged with time spent).
const endScreen = () => {
  if (!currentScreen) return;
  enqueue({ type: 'screen_view', name: currentScreen, durationMs: Date.now() - screenStartedAt });
  currentScreen = null;
};

// Call on every navigation; repeated calls for the same screen are ignored.
export const trackScreen = (name: string | undefined | null) => {
  if (!name || name === currentScreen) return;
  endScreen();
  currentScreen = name;
  screenStartedAt = Date.now();
};

export const track = (type: EventType, name: string, props?: QueuedEvent['props']) => {
  enqueue({ type, name: String(name).slice(0, 120), screen: currentScreen, props });
};

// A button tap, named in snake_case ("book_now", "add_to_cart").
export const trackClick = (name: string, props?: QueuedEvent['props']) => track('click', name, props);

const onAppState = (state: AppStateStatus) => {
  if (state === 'active') {
    if (backgroundAt && Date.now() - backgroundAt > SESSION_GAP_MS) sessionId = randomId();
    backgroundAt = null;
    // Resume timing the screen the user came back to.
    if (currentScreen) screenStartedAt = Date.now();
  } else if (state === 'background' || state === 'inactive') {
    if (backgroundAt) return;
    backgroundAt = Date.now();
    const screen = currentScreen;
    endScreen();
    currentScreen = screen; // still on it; timer restarts on return
    void flush();
  }
};

// Once, at app start.
export const startAnalytics = () => {
  if (started) return;
  started = true;
  void ensureDeviceId();
  enqueue({ type: 'app_open', name: 'app_open' });
  AppState.addEventListener('change', onAppState);
  setInterval(() => { void flush(); }, FLUSH_MS);
};
