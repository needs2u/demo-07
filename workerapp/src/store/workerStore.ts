import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getWorkerProfile, getWorkerBookings, getAvailableJobs } from '../lib/api';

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
}

export interface Booking {
  _id: string;
  userId: string;
  workerId: string;
  status: string;
  date: string;
  time: string;
  address: string;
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
  setOnlineStatus: (status: boolean) => void;
  setBookings: (bookings: Booking[]) => void;
  setLoading: (loading: boolean) => void;
  setPreferences: (prefs: Partial<WorkerState['preferences']>) => void;
  refreshWorker: () => Promise<void>;
  logout: () => void;
}

export const useWorkerStore = create<WorkerState>()(
  persist(
    (set, get) => ({
      worker: null,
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
      logout: () => set({ worker: null, isOnline: false, bookings: [] }),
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
    }
  )
);
