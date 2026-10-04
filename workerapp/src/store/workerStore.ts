import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getWorkerProfile, getWorkerBookings, getAvailableJobs, api, setAuthToken, setInvalidTokenHandler } from '../lib/api';

// preferences.language stores the full English language name (see
// SettingsScreen.tsx) — the backend's shared /api/translate endpoint (also
// used by the customer app) expects an ISO 639-1 code instead.
const LANGUAGE_TO_ISO: Record<string, string> = {
  English: 'en',
  Hindi: 'hi',
  Telugu: 'te',
  Tamil: 'ta',
  Kannada: 'kn',
  Malayalam: 'ml',
};

export interface Worker {
  _id: string;
  name: string;
  email?: string;
  phone: string;
  rating: number;
  reviews: number;
  completedJobs: number;
  isAvailable: boolean;
  avatar: string;
  subcategories?: any[];
  isVerified?: boolean;
  address?: string;
  experienceYears?: number;
  about?: string;
  skills?: string[];
  qrCode?: string;
  lat?: number;
  lng?: number;
  dob?: string;
  gender?: string;
  languages?: string[];
  prefArea?: string;
  // Already included by the backend's GET /workers/:id (`include: { kyc: true }`
  // for a worker's own token) but was never typed here, so nothing in the app
  // surfaced "Rejected" distinctly from "still Pending" outside KycScreen's
  // own separate fetch.
  kyc?: { status?: string; rejectionReason?: string };
  // Same reasoning as kyc above — already returned by GET /workers/:id
  // (`include: { bankInfo: true }`) but never typed here, so nothing
  // outside BankInfoScreen's own separate fetch could show a worker their
  // bank verification status (e.g. the Profile menu subtitle, which just
  // showed a static "Manage bank details" regardless of Pending/Rejected).
  bankInfo?: { status?: string; rejectionReason?: string };
  // Same again — used by ApplicationStatusScreen to show vehicle
  // verification alongside KYC/Bank without a separate fetch.
  vehicles?: { id: string; type: string; status?: string; rejectionReason?: string }[];
}

export interface Booking {
  _id: string;
  id?: string;
  userId: string;
  workerId: string;
  status: string;
  date: string;
  time: string;
  address: string;
  notes?: string;
  totalAmount: number;
  user: any;
  subcategory: any;
  rating?: number;
  review?: string;
  cancelReason?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  priorityFee?: number;
  quantity?: number;
  serviceName?: string;
  subServicePreference?: string;
  lat?: number;
  lng?: number;
  dropAddress?: string;
  dropLat?: number;
  dropLng?: number;
  gstAmount?: number;
  convenienceFee?: number;
  insuranceFee?: number;
  amount?: number;
}

interface WorkerState {
  worker: Worker | null;
  // Every worker route except registration/login/OTP now requires this —
  // previously there was no auth at all, so nothing needed a token.
  // Persisted alongside `worker` so a relaunch doesn't need a fresh login.
  token: string | null;
  isOnline: boolean;
  bookings: Booking[];
  isLoading: boolean;
  preferences: {
    alarmSound: boolean;
    pushNotifications: boolean;
    locationServices: boolean;
    autoAcceptJobs: boolean;
    language: string;
  };
  setWorker: (worker: Worker | null) => void;
  setToken: (token: string | null) => void;
  setOnlineStatus: (status: boolean) => void;
  setBookings: (bookings: Booking[]) => void;
  setLoading: (loading: boolean) => void;
  setPreferences: (prefs: Partial<WorkerState['preferences']>) => void;
  refreshWorker: () => Promise<void>;
  logout: () => void;
  // Admin-entered content (subcategory names/descriptions, etc.) translated
  // on demand via the backend's cached MyMemory-backed /api/translate —
  // mirrors customerapp/src/store/useStore.ts's identical mechanism.
  dynamicTranslations: Record<string, string>;
  translateTexts: (texts: string[]) => Promise<string[]>;
}

export const useWorkerStore = create<WorkerState>()(
  persist(
    (set, get) => ({
      worker: null,
      token: null,
      isOnline: false,
      bookings: [],
      isLoading: false,
      preferences: {
        alarmSound: true,
        pushNotifications: true,
        locationServices: true,
        autoAcceptJobs: false,
        language: 'English',
      },
      setWorker: (worker) => set({ worker, isOnline: worker?.isAvailable || false }),
      setToken: (token) => {
        setAuthToken(token);
        set({ token });
      },
      setOnlineStatus: (status) => set({ isOnline: status }),
      setBookings: (bookings) => set({ bookings }),
      setLoading: (loading) => set({ isLoading: loading }),
      setPreferences: (prefs) => set((state) => ({ 
        preferences: { ...state.preferences, ...prefs } 
      })),
      refreshWorker: async () => {
        const { worker, setWorker, setBookings } = get();
        const wId = worker?._id || (worker as any)?.id;
        if (wId) {
          try {
            const data = await getWorkerProfile(wId);
            if (data && (data._id || data.id || data.name)) {
              setWorker(data);
            }
            
            const [assignedBookings, availableBookings] = await Promise.all([
              getWorkerBookings(wId).catch(() => []),
              getAvailableJobs(wId).catch(() => [])
            ]);

            const allBookings = [...(assignedBookings || []), ...(availableBookings || [])];
            
            // Deduplicate by ID
            const uniqueBookingsMap = new Map();
            allBookings.forEach(b => {
              if (b && (b._id || b.id)) {
                uniqueBookingsMap.set(b._id || b.id, b);
              }
            });

            const mergedBookings = Array.from(uniqueBookingsMap.values());
            setBookings(mergedBookings);
          } catch (e: any) {
            console.error('Failed to refresh worker', e);
            if (e.response?.status === 401 || e.response?.status === 403 || e.response?.status === 404) {
              get().logout();
            }
          }
        }
      },
      logout: () => {
        setAuthToken(null);
        set({ worker: null, token: null, isOnline: false, bookings: [] });
      },

      dynamicTranslations: {},
      translateTexts: async (texts) => {
        const state = get();
        const isoLang = LANGUAGE_TO_ISO[state.preferences.language] || 'en';
        if (isoLang === 'en' || texts.length === 0) return texts;

        const cache = state.dynamicTranslations;
        const results: string[] = new Array(texts.length);
        const missing: { index: number; text: string }[] = [];

        texts.forEach((text, i) => {
          if (!text || !text.trim()) {
            results[i] = text;
            return;
          }
          const key = `${isoLang}:${text}`;
          if (cache[key] !== undefined) {
            results[i] = cache[key];
          } else {
            missing.push({ index: i, text });
          }
        });

        if (missing.length === 0) return results;

        try {
          const res = await api.post('/translate', {
            texts: missing.map((m) => m.text),
            targetLang: isoLang,
          });
          const translated: string[] = res.data?.translations || [];
          const newCacheEntries: Record<string, string> = {};
          missing.forEach(({ index, text }, i) => {
            const value = translated[i] || text;
            results[index] = value;
            newCacheEntries[`${isoLang}:${text}`] = value;
          });
          set((s) => ({ dynamicTranslations: { ...s.dynamicTranslations, ...newCacheEntries } }));
        } catch (err) {
          missing.forEach(({ index, text }) => { results[index] = text; });
        }

        return results;
      },
    }),
    {
      name: 'worker-storage',
      storage: createJSONStorage(() => AsyncStorage),
      // Default persist merge replaces `preferences` wholesale, so an
      // install that persisted state before newer preference keys existed
      // would rehydrate them as undefined instead of falling back to the
      // defaults above. Merge preferences key-by-key instead.
      merge: (persistedState, currentState) => {
        const persisted = (persistedState || {}) as Partial<WorkerState>;
        return {
          ...currentState,
          ...persisted,
          preferences: { ...currentState.preferences, ...(persisted.preferences || {}) },
        };
      },
      // api.ts's Authorization interceptor reads from its own module-level
      // variable (not this store, to avoid a circular import), which only
      // this store's actions keep in sync — so on a fresh app launch,
      // before any action runs, it would otherwise stay null even though a
      // token was already persisted from a previous session.
      onRehydrateStorage: () => (state) => {
        setAuthToken(state?.token || null);
        // Sessions saved before partner logins issued a token (30 Sep 2026)
        // have a worker but no token, so every protected request got 401.
        // Send those back to login instead of a dashboard that cannot load.
        if (state?.worker && !state.token) {
          state.logout();
        }
      },
    }
  )
);

setInvalidTokenHandler(() => {
  if (useWorkerStore.getState().worker) useWorkerStore.getState().logout();
});
