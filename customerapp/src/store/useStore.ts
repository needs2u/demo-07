import { create } from 'zustand';
import { Category, Subcategory, Worker, Booking, Transaction } from '../types';
import { Language } from '../constants/translations';
import apiClient, { setAuthToken } from '../api/client';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Real haversine distance between the customer and a worker, used instead of
// a hardcoded placeholder. Returns a generic label when either coordinate is
// unavailable (e.g. worker hasn't shared a location yet).
const formatWorkerDistance = (
  myCoords: { latitude: number; longitude: number } | null,
  workerLat?: number | null,
  workerLng?: number | null
): string => {
  if (!myCoords || workerLat == null || workerLng == null) {
    return 'Distance unavailable';
  }
  const R = 6371;
  const dLat = (workerLat - myCoords.latitude) * (Math.PI / 180);
  const dLon = (workerLng - myCoords.longitude) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(myCoords.latitude * (Math.PI / 180)) * Math.cos(workerLat * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const km = R * c;
  return `${km < 1 ? Math.max(0.1, Math.round(km * 10) / 10) : Math.round(km * 10) / 10} km away`;
};

const SUBCAT_MAPPING: Record<string, string> = {
  'apt-babysitter': 'babysitter',
  'apt-adult-care': 'adult_care',
  'apt-car-wash': 'car_cleaning',
  'apt-pest-control': 'pest_control_house',
  'apt-housekeeping': 'sweeping_mopping',
  'apt-maid': 'maid',
  'maid': 'utensils',
  'pest_control_house': 'utensils',
  'pest_control_skilled': 'electrician',
  'pest_control_daily': 'construction_labor',
  'lift_maintenance': 'electrician',
  'apt-electrician': 'electrician',
  'apt-plumbing': 'plumber',
  'apt-ac': 'ac-cooling',
  'apt-laundry': 'laundry',
  'apt-security': 'security_guard',
  'apt-lift': 'lift_maintenance'
};

const mapBookingBackendToFrontend = (b: any): Booking => {
  const workerObj = b.worker || b.workerId;
  let subcategoryObj = b.subcategory || b.subcategoryId;
  let serviceName = b.serviceName;
  let subServicePreference = b.subServicePreference;
  
  if (subServicePreference) {
    try {
      if (subServicePreference.startsWith('{') && subServicePreference.includes('__isMockBooking')) {
        const parsed = JSON.parse(subServicePreference);
        if (parsed.__isMockBooking) {
          const mockId = parsed.mockSubcatId;
          subServicePreference = parsed.originalPref || null;
          
          const allSubs = useStore.getState().subcategories || [];
          const mockSub = allSubs.find((s: any) => s.id === mockId);
          if (mockSub) {
            subcategoryObj = mockSub;
            serviceName = mockSub.name;
          } else {
            let fallbackName = 'Service';
            if (mockId === 'pest_control_house' || mockId === 'pest_control_skilled' || mockId === 'pest_control_daily' || mockId === 'apt-pest-control') {
              fallbackName = 'Pest Control';
            } else if (mockId === 'lift_maintenance' || mockId === 'apt-lift') {
              fallbackName = 'Lift Maintenance';
            } else if (mockId === 'apt-babysitter') {
              fallbackName = 'Babysitter';
            } else if (mockId === 'apt-adult-care') {
              fallbackName = 'Adult Care';
            } else if (mockId === 'maid' || mockId === 'apt-maid') {
              fallbackName = 'Maid Service';
            } else if (mockId === 'apt-car-wash') {
              fallbackName = 'Car Cleaning';
            } else if (mockId === 'apt-housekeeping') {
              fallbackName = 'Sweeping & Mopping';
            } else if (mockId === 'apt-security') {
              fallbackName = 'Security Guard';
            }
            subcategoryObj = { id: mockId, _id: mockId, name: fallbackName };
            serviceName = fallbackName;
          }
        }
      }
    } catch (e) {
      // safe fallback
    }
  }

  let worker: Worker | null = null;
  if (workerObj) {
    worker = {
      id: workerObj.id || workerObj._id,
      name: workerObj.name || 'Worker',
      avatar: workerObj.avatar || '👨‍🔧',
      rating: workerObj.rating || 5,
      reviewsCount: workerObj.reviews || workerObj.reviewsCount || 0,
      pricePerDay: workerObj.pricePerDay || (workerObj.subcategories?.[0]?.price) || 1000,
      pricePerHour: workerObj.pricePerHour || Math.round((workerObj.subcategories?.[0]?.price || 1000) / 8),
      distance: workerObj.distance || '2.1 km away',
      availability: workerObj.availability || 'Available',
      experienceYears: workerObj.experienceYears || 3,
      jobsCompleted: workerObj.jobsCompleted || workerObj.completedJobs || 0,
      memberSince: workerObj.memberSince || '2023',
      about: workerObj.about || 'Professional worker.',
      profession: workerObj.profession || (workerObj.subcategories?.[0]?.name) || 'Expert',
      skills: workerObj.skills || [],
      phoneNumber: workerObj.phone || workerObj.phoneNumber || '',
      lat: workerObj.lat,
      lng: workerObj.lng,
    };
  } else {
    worker = {
      id: 'pending',
      name: 'Pending Assignment',
      avatar: '👨‍🔧',
      rating: 5,
      reviewsCount: 0,
      pricePerDay: 1000,
      pricePerHour: 125,
      distance: '0 km away',
      availability: 'Available',
      experienceYears: 0,
      jobsCompleted: 0,
      memberSince: '2026',
      about: 'Searching for worker...',
      profession: serviceName || subcategoryObj?.name || 'Expert',
      skills: [],
      phoneNumber: '',
    };
  }

  return {
    id: b.id || b._id,
    serviceName: serviceName || subcategoryObj?.name || 'Service',
    worker: worker,
    workerId: workerObj,
    subcategoryId: subcategoryObj,
    date: b.date,
    time: b.time,
    address: b.address,
    durationHours: b.durationHours || 8,
    amount: b.totalAmount !== undefined ? b.totalAmount : (b.amount || 0),
    baseAmount: b.baseAmount || 0,
    gstAmount: b.gstAmount || 0,
    convenienceFee: b.convenienceFee || 0,
    insuranceFee: b.insuranceFee || 0,
    chargesType: b.chargesType || 'Inclusive',
    priorityFee: b.priorityFee || 0,
    paymentMethod: b.paymentMethod || 'UPI',
    status: b.status || 'Pending',
    etaMinutes: b.etaMinutes || 12,
    rating: b.rating,
    review: b.review,
    cancelReason: b.cancelReason,
    startOtp: b.startOtp,
    startedAt: b.startedAt || b.inProgressAt || b.started_at || b.rawBooking?.startedAt || b.updatedAt,
    beforeImage: b.beforeImage,
    afterImage: b.afterImage,
    lat: b.lat,
    lng: b.lng,
    subServicePreference: subServicePreference,
    createdAt: b.createdAt,
  };
};


interface AppState {
  // Auth
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  user: any | null;
  checkAuth: () => Promise<void>;
  login: (data?: any) => Promise<void>;
  register: (data: any) => Promise<void>;
  updateUser: (data: { name?: string; email?: string; phone?: string }) => Promise<void>;
  logout: () => Promise<void>;
  // Language
  language: Language;
  setLanguage: (lang: Language) => void;
  isLanguageSelected: boolean;
  setIsLanguageSelected: (selected: boolean) => void;

  // Push Notifications
  pushNotifications: boolean;
  setPushNotifications: (enabled: boolean) => Promise<void>;
  updateUserPushToken: (token: string | null) => Promise<void>;

  // Location
  location: string;
  userCoordinates: { latitude: number, longitude: number } | null;
  setLocation: (loc: string) => void;
  setUserCoordinates: (coords: { latitude: number, longitude: number } | null) => void;

  // Categories & Subcategories
  categories: Category[];
  subcategories: Subcategory[];
  trendingServices: Subcategory[];
  selectedCategory: Category | null;
  selectedSubcategory: Subcategory | null;
  selectedWorker: Worker | null;
  setSelectedCategory: (category: Category | null) => void;
  setSelectedSubcategory: (subcat: Subcategory | null) => void;
  setSelectedWorker: (worker: Worker | null) => void;

  // Cart — persisted server-side (backend/src/routes/cart.ts), not local-only
  cart: Subcategory[];
  loadCart: () => Promise<void>;
  addToCart: (item: Subcategory) => Promise<void>;
  removeFromCart: (itemId: string) => Promise<void>;
  updateCartQuantity: (itemId: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;

  // API Loading States
  isLoading: boolean;
  error: string | null;

  // Search
  searchQuery: string;
  setSearchQuery: (query: string) => void;

  // Bookings
  bookings: Booking[];
  addBooking: (bookingData: any) => Promise<Booking | undefined>;
  addBookingTip: (bookingId: string, amount: number) => Promise<void>;
  completeBooking: (bookingId: string, rating: number, review: string) => Promise<void>;
  updateBookingStatus: (bookingId: string, status: Booking['status']) => void;
  cancelBooking: (bookingId: string, cancelReason?: string) => Promise<void>;

  // Wallet & Rewards
  walletBalance: number;
  rewardCoins: number;
  transactions: Transaction[];
  addWalletFunds: (amount: number) => void;
  deductWalletFunds: (amount: number) => boolean;

  // Coupons
  coupons: any[];
  loadCoupons: () => Promise<void>;
  validateCoupon: (code: string, cartTotal: number, categoryId?: string, subcategoryId?: string) => Promise<any>;

  // Async API Actions
  loadCategories: () => Promise<void>;
  loadSubcategories: (categoryId: string) => Promise<void>;
  loadAllSubcategories: () => Promise<void>;
  loadTrendingServices: () => Promise<void>;
  loadWorkers: (subcategoryId?: string) => Promise<Worker[]>;
  loadBookings: () => Promise<void>;
  fetchTransactions: () => Promise<void>;
  
  // Properties
  properties: any[];
  loadProperties: () => Promise<void>;
  addProperty: (propertyData: any) => Promise<any>;
  updateProperty: (id: string, updatedData: any) => Promise<any>;
  deleteProperty: (id: string) => Promise<void>;
  getMyProperties: () => any[];

  // Tab Bar Visibility
  isTabBarVisible: boolean;
  setTabBarVisible: (visible: boolean) => void;
}

const processSubcategories = (subcats: any[]) => {
  let list = subcats.map((item: any) => {
    let copy = { ...item, id: item._id || item.id };
    if (copy.id === 'apt-car-wash') {
      copy.name = 'Car Cleaning';
    } else if (copy.id === 'apt-housekeeping') {
      copy.name = 'Sweeping & Mopping';
    }
    return copy;
  });

  // Filter out the combined card apt-care
  list = list.filter((s: any) => s.id !== 'apt-care');

  // Inject apt-babysitter
  if (!list.some((s: any) => s.id === 'apt-babysitter')) {
    list.push({
      id: 'apt-babysitter',
      _id: 'apt-babysitter',
      name: 'Babysitter',
      description: 'Professional babysitting and childcare assistance in community.',
      price: 999,
      estimatedTime: '2 - 4 Hours',
      categoryId: 'apartment-community',
      icon: 'heart',
      imageKey: 'babysitter'
    });
  }

  // Inject apt-adult-care
  if (!list.some((s: any) => s.id === 'apt-adult-care')) {
    list.push({
      id: 'apt-adult-care',
      _id: 'apt-adult-care',
      name: 'Adult Care',
      description: 'Dedicated senior citizen care and adult companion support.',
      price: 1199,
      estimatedTime: '2 - 4 Hours',
      categoryId: 'apartment-community',
      icon: 'heart',
      imageKey: 'adult_care'
    });
  }

  // Inject maid to house-workers
  if (!list.some((s: any) => s.id === 'maid')) {
    list.push({
      id: 'maid',
      _id: 'maid',
      name: 'Maid Service',
      description: 'Regular daily cleaning, sweeping, mopping, and utensils cleaning.',
      price: 499,
      estimatedTime: '1 - 2 Hours',
      categoryId: 'house-workers',
      icon: 'brush',
      imageKey: 'maid'
    });
  }

  return list;
};

export const useStore = create<AppState>((set, get) => ({
  // Auth initial state
  isAuthenticated: false,
  isAuthLoading: true,
  user: null,
  checkAuth: async () => {
    try {
      const savedLang = await AsyncStorage.getItem('appLanguage');
      const savedIsLangSelected = await AsyncStorage.getItem('appIsLanguageSelected');
      
      if (savedLang) {
        set({ language: savedLang as Language });
      }
      if (savedIsLangSelected === 'true') {
        set({ isLanguageSelected: true });
      }

      const savedPushPref = await AsyncStorage.getItem('appPushNotifications');
      if (savedPushPref !== null) {
        set({ pushNotifications: savedPushPref === 'true' });
      }

      let auth = await AsyncStorage.getItem('userLoggedIn');
      let userStr = await AsyncStorage.getItem('user');
      const token = await AsyncStorage.getItem('token');
      
      if (token) {
        setAuthToken(token);
        // Fetch fresh user data from backend
        try {
          const res = await apiClient.get('/auth/me');
          if (res.data) {
            userStr = JSON.stringify(res.data);
            await AsyncStorage.setItem('user', userStr);
          }
        } catch (meError: any) {
          if (meError.response?.status === 401 || meError.response?.status === 403) {
            // Token is invalid or expired, log out cleanly
            await AsyncStorage.removeItem('token');
            await AsyncStorage.removeItem('userLoggedIn');
            await AsyncStorage.removeItem('user');
            setAuthToken(null);
            set({ isAuthenticated: false, user: null, isAuthLoading: false, walletBalance: 0 });
            return;
          }
          console.warn('Failed to fetch fresh user profile', meError);
        }
      }
      
      const parsedUser = userStr ? JSON.parse(userStr) : null;
      set({
        isAuthenticated: auth === 'true',
        user: parsedUser,
        isAuthLoading: false,
        walletBalance: parsedUser?.walletBalance || 0,
        rewardCoins: parsedUser?.rewardCoins || 0
      });
      if (token && auth === 'true') {
        get().loadCart();
      }
    } catch (e) {
      setAuthToken(null);
      set({ isAuthenticated: false, user: null, isAuthLoading: false, walletBalance: 0, rewardCoins: 0 });
    }
  },
  login: async (data: any) => {
    const endpoint = data.otp ? '/auth/verify-otp' : '/auth/login';
    const res = await apiClient.post(endpoint, data);

    if (res.data && res.data.exists === false) {
      return res.data;
    }

    await AsyncStorage.setItem('token', res.data.token);
    await AsyncStorage.setItem('userLoggedIn', 'true');
    await AsyncStorage.setItem('user', JSON.stringify(res.data.user));
    setAuthToken(res.data.token);
    set({ isAuthenticated: true, user: res.data.user, walletBalance: res.data.user.walletBalance || 0, rewardCoins: res.data.user.rewardCoins || 0 });
    get().loadCart();
    return res.data;
  },
  register: async (data: any) => {
    const res = await apiClient.post('/auth/register', data);
    await AsyncStorage.setItem('token', res.data.token);
    await AsyncStorage.setItem('userLoggedIn', 'true');
    await AsyncStorage.setItem('user', JSON.stringify(res.data.user));
    setAuthToken(res.data.token);
    set({ isAuthenticated: true, user: res.data.user, walletBalance: res.data.user.walletBalance || 0, rewardCoins: res.data.user.rewardCoins || 0 });
    get().loadCart();
  },
  updateUser: async (data: { name?: string; email?: string; phone?: string }) => {
    try {
      const res = await apiClient.put('/auth/me', data);
      const updatedUser = res.data;
      await AsyncStorage.setItem('user', JSON.stringify(updatedUser));
      set({ user: updatedUser, walletBalance: updatedUser.walletBalance || 0, rewardCoins: updatedUser.rewardCoins || 0 });
    } catch (error) {
      console.error('Update user failed:', error);
    }
  },
  logout: async () => {
    await AsyncStorage.removeItem('userLoggedIn');
    await AsyncStorage.removeItem('user');
    await AsyncStorage.removeItem('token');
    setAuthToken(null);
    // Clear the on-screen cart (it stays saved server-side for this user;
    // the next signed-in user on this device must not see it).
    set({ isAuthenticated: false, user: null, walletBalance: 0, rewardCoins: 0, cart: [] });
  },

  // Language initial state
  language: 'en',
  setLanguage: (language) => {
    AsyncStorage.setItem('appLanguage', language);
    set({ language });
  },
  isLanguageSelected: false,
  setIsLanguageSelected: (isLanguageSelected) => {
    AsyncStorage.setItem('appIsLanguageSelected', isLanguageSelected ? 'true' : 'false');
    set({ isLanguageSelected });
  },

  // Push Notifications
  pushNotifications: true,
  setPushNotifications: async (enabled) => {
    await AsyncStorage.setItem('appPushNotifications', enabled ? 'true' : 'false');
    set({ pushNotifications: enabled });
  },
  updateUserPushToken: async (token) => {
    const user = get().user;
    if (!user?.id) return;
    try {
      await apiClient.post(`/users/${user.id}/push-token`, { token });
    } catch (err) {
      console.warn('Failed to update push token', err);
    }
  },

  // Tab Bar Visibility
  isTabBarVisible: true,
  setTabBarVisible: (isTabBarVisible) => set({ isTabBarVisible }),

  // Location initial state
  location: 'Hyderabad, Telangana',
  userCoordinates: null,
  setLocation: (location) => set({ location }),
  setUserCoordinates: (userCoordinates) => set({ userCoordinates }),

  // API State
  isLoading: false,
  error: null,

  // Lists & selections
  categories: [],
  subcategories: [],
  trendingServices: [],
  selectedCategory: null,
  selectedSubcategory: null,
  selectedWorker: null,
  setSelectedCategory: (selectedCategory) => set({ selectedCategory }),
  setSelectedSubcategory: (selectedSubcategory) => set({ selectedSubcategory }),
  setSelectedWorker: (selectedWorker) => set({ selectedWorker }),

  // Cart implementation — synced with the backend (CartItem table) so it
  // survives app restarts and stays consistent across devices. Updates apply
  // optimistically for a responsive UI; on failure we re-pull the server's
  // copy rather than leaving the local state silently out of sync.
  cart: [],
  loadCart: async () => {
    try {
      const res = await apiClient.get('/cart');
      set({ cart: res.data });
    } catch (err: any) {
      console.warn('Failed to load cart:', err.message);
    }
  },
  addToCart: async (item) => {
    const state = get();
    const existing = state.cart.find((x) => x.id === item.id);
    set({
      cart: existing
        ? state.cart.map((x) => (x.id === item.id ? { ...x, quantity: (x.quantity || 1) + 1 } : x))
        : [...state.cart, { ...item, quantity: 1 }]
    });
    try {
      await apiClient.post('/cart', item);
    } catch (err: any) {
      console.warn('Failed to sync cart add, reloading from server:', err.message);
      await get().loadCart();
    }
  },
  removeFromCart: async (itemId) => {
    const previous = get().cart;
    set({ cart: previous.filter((x) => x.id !== itemId) });
    try {
      await apiClient.delete(`/cart/${encodeURIComponent(itemId)}`);
    } catch (err: any) {
      console.warn('Failed to sync cart removal, reloading from server:', err.message);
      await get().loadCart();
    }
  },
  updateCartQuantity: async (itemId, quantity) => {
    const previous = get().cart;
    if (quantity <= 0) {
      set({ cart: previous.filter((x) => x.id !== itemId) });
      try {
        await apiClient.delete(`/cart/${encodeURIComponent(itemId)}`);
      } catch (err: any) {
        console.warn('Failed to sync cart removal, reloading from server:', err.message);
        await get().loadCart();
      }
      return;
    }
    set({ cart: previous.map((x) => (x.id === itemId ? { ...x, quantity } : x)) });
    try {
      await apiClient.patch(`/cart/${encodeURIComponent(itemId)}`, { quantity });
    } catch (err: any) {
      console.warn('Failed to sync cart quantity, reloading from server:', err.message);
      await get().loadCart();
    }
  },
  clearCart: async () => {
    set({ cart: [] });
    try {
      await apiClient.delete('/cart');
    } catch (err: any) {
      console.warn('Failed to sync cart clear, reloading from server:', err.message);
      await get().loadCart();
    }
  },

  // Async API Actions
  loadCategories: async () => {
    set({ isLoading: true, error: null });
    try {
      const res = await apiClient.get('/categories');
      // Map MongoDB _id or id to id to match frontend types
      const mapped = res.data.map((item: any) => ({ ...item, id: item.id || item._id || item.id }));
      set({ categories: mapped, isLoading: false });
    } catch (err: any) {
      console.warn('Backend categories failed:', err.message);
      set({ categories: [], isLoading: false, error: err.message });
    }
  },

  loadSubcategories: async (categoryId: string) => {
    set({ isLoading: true, error: null });
    try {
      const res = await apiClient.get(`/categories/${categoryId}/subcategories`);
      let mapped = res.data.map((item: any) => ({ ...item, id: item.id || item._id || item.id }));
      
      const mockPestControlHouse = {
        id: 'pest_control_house',
        _id: 'pest_control_house',
        name: 'Pest Control',
        description: 'Professional termite, bedbug, and general pest control services.',
        price: 999,
        estimatedTime: '2 - 3 Hours',
        categoryId: 'house-workers',
        icon: 'bug',
        imageKey: 'pest_control_house'
      };

      const mockPestControlSkilled = {
        id: 'pest_control_skilled',
        _id: 'pest_control_skilled',
        name: 'Pest Control',
        description: 'Advanced commercial and residential chemical pest treatment.',
        price: 1499,
        estimatedTime: '2 - 4 Hours',
        categoryId: 'skilled-professionals',
        icon: 'bug',
        imageKey: 'pest_control_skilled'
      };

      const mockPestControlDaily = {
        id: 'pest_control_daily',
        _id: 'pest_control_daily',
        name: 'Pest Control',
        description: 'Professional general pest control and pest spraying helper.',
        price: 799,
        estimatedTime: '2 - 3 Hours',
        categoryId: 'daily-workers',
        icon: 'bug',
        imageKey: 'pest_control_daily'
      };

      const mockLiftMaintenance = {
        id: 'lift_maintenance',
        _id: 'lift_maintenance',
        name: 'Lift Maintenance',
        description: 'Elevator diagnostics, routine servicing, and safety checks.',
        price: 2499,
        estimatedTime: '2 - 4 Hours',
        categoryId: 'skilled-professionals',
        icon: 'wrench',
        imageKey: 'lift_maintenance'
      };

      if (categoryId === 'house-workers' && !mapped.some((s: any) => s.id === 'pest_control_house')) {
        mapped.push(mockPestControlHouse);
      }
      if (categoryId === 'skilled-professionals' && !mapped.some((s: any) => s.id === 'pest_control_skilled')) {
        mapped.push(mockPestControlSkilled);
      }
      if (categoryId === 'daily-workers' && !mapped.some((s: any) => s.id === 'pest_control_daily')) {
        mapped.push(mockPestControlDaily);
      }
      if (categoryId === 'skilled-professionals' && !mapped.some((s: any) => s.id === 'lift_maintenance')) {
        mapped.push(mockLiftMaintenance);
      }

      const processed = processSubcategories(mapped);

      set((state) => ({
        subcategories: [
          ...state.subcategories.filter(s => s.categoryId !== categoryId),
          ...processed.filter((s: any) => s.categoryId === categoryId)
        ],
        isLoading: false
      }));
    } catch (err: any) {
      console.warn('Backend subcategories failed:', err.message);
      set({ isLoading: false, error: err.message });
    }
  },

  loadAllSubcategories: async () => {
    set({ isLoading: true, error: null });
    try {
      const res = await apiClient.get(`/categories/subcategories/all`);
      let mapped = res.data.map((item: any) => ({ ...item, id: item.id || item._id || item.id }));
      
      const mockPestControlHouse = {
        id: 'pest_control_house',
        _id: 'pest_control_house',
        name: 'Pest Control',
        description: 'Professional termite, bedbug, and general pest control services.',
        price: 999,
        estimatedTime: '2 - 3 Hours',
        categoryId: 'house-workers',
        icon: 'bug',
        imageKey: 'pest_control_house'
      };

      const mockPestControlSkilled = {
        id: 'pest_control_skilled',
        _id: 'pest_control_skilled',
        name: 'Pest Control',
        description: 'Advanced commercial and residential chemical pest treatment.',
        price: 1499,
        estimatedTime: '2 - 4 Hours',
        categoryId: 'skilled-professionals',
        icon: 'bug',
        imageKey: 'pest_control_skilled'
      };

      const mockPestControlDaily = {
        id: 'pest_control_daily',
        _id: 'pest_control_daily',
        name: 'Pest Control',
        description: 'Professional general pest control and pest spraying helper.',
        price: 799,
        estimatedTime: '2 - 3 Hours',
        categoryId: 'daily-workers',
        icon: 'bug',
        imageKey: 'pest_control_daily'
      };

      const mockLiftMaintenance = {
        id: 'lift_maintenance',
        _id: 'lift_maintenance',
        name: 'Lift Maintenance',
        description: 'Elevator diagnostics, routine servicing, and safety checks.',
        price: 2499,
        estimatedTime: '2 - 4 Hours',
        categoryId: 'skilled-professionals',
        icon: 'wrench',
        imageKey: 'lift_maintenance'
      };

      if (!mapped.some((s: any) => s.id === 'pest_control_house')) {
        mapped.push(mockPestControlHouse);
      }
      if (!mapped.some((s: any) => s.id === 'pest_control_skilled')) {
        mapped.push(mockPestControlSkilled);
      }
      if (!mapped.some((s: any) => s.id === 'pest_control_daily')) {
        mapped.push(mockPestControlDaily);
      }
      if (!mapped.some((s: any) => s.id === 'lift_maintenance')) {
        mapped.push(mockLiftMaintenance);
      }

      const processed = processSubcategories(mapped);
      set({ subcategories: processed, isLoading: false });
    } catch (err: any) {
      console.warn('Backend all subcategories failed:', err.message);
      set({ subcategories: [], isLoading: false, error: err.message });
    }
  },

  loadTrendingServices: async () => {
    set({ isLoading: true, error: null });
    try {
      const res = await apiClient.get('/categories/subcategories/trending');
      const mapped = res.data.map((item: any) => ({ ...item, id: item.id || item._id || item.id }));
      set({ trendingServices: mapped, isLoading: false });
    } catch (err: any) {
      console.warn('Backend trending subcategories failed:', err.message);
      set({ trendingServices: [], isLoading: false, error: err.message });
    }
  },
  loadWorkers: async (subcategoryId?: string) => {
    set({ isLoading: true, error: null });
    try {
      const url = subcategoryId ? `/workers?subcategoryId=${subcategoryId}` : '/workers';
      const res = await apiClient.get(url);
      const myCoords = get().userCoordinates;
      const mapped = res.data.map((item: any) => {
        const subPrice = item.subcategories?.[0]?.price || 1000;
        const subName = item.subcategories?.[0]?.name || 'Expert';
        return {
          ...item,
          id: item.id || item._id || item.id,
          pricePerDay: item.pricePerDay || subPrice,
          pricePerHour: item.pricePerHour || Math.round(subPrice / 8),
          reviewsCount: item.reviews || 0,
          distance: formatWorkerDistance(myCoords, item.lat, item.lng),
          experienceYears: item.experienceYears || 3,
          jobsCompleted: item.completedJobs || 0,
          memberSince: item.createdAt ? new Date(item.createdAt).getFullYear().toString() : '2023',
          about: item.about || 'Professional worker.',
          profession: item.profession || subName,
          skills: item.skills || [],
        };
      });
      set({ isLoading: false });
      return mapped;
    } catch (err: any) {
      console.warn('Backend workers failed:', err.message);
      set({ error: err.message, isLoading: false });
      return [];
    }
  },

  // Search
  searchQuery: '',
  setSearchQuery: (searchQuery) => set({ searchQuery }),

  // Bookings initial state
  bookings: [],
  loadBookings: async () => {
    set({ isLoading: true });
    try {
      const res = await apiClient.get('/bookings');
      const data = Array.isArray(res.data) ? res.data : [];
      set({ bookings: data.map(mapBookingBackendToFrontend), isLoading: false });
    } catch (err: any) {
      set({ error: err.message, isLoading: false });
    }
  },
  addBooking: async (bookingData) => {
    try {
      const mockIds = [
        'pest_control_house',
        'pest_control_skilled',
        'pest_control_daily',
        'lift_maintenance',
        'apt-babysitter',
        'apt-adult-care',
        'maid'
      ];
      
      let finalBookingData = { ...bookingData };
      const requestedId = bookingData.subcategoryId;
      
      if (SUBCAT_MAPPING[requestedId]) {
        let targetDbId = requestedId;
        while (SUBCAT_MAPPING[targetDbId]) {
          targetDbId = SUBCAT_MAPPING[targetDbId];
        }
        
        finalBookingData.subcategoryId = targetDbId;
        
        const originalPref = bookingData.subServicePreference || '';
        finalBookingData.subServicePreference = JSON.stringify({
          __isMockBooking: true,
          mockSubcatId: requestedId,
          originalPref: originalPref
        });
      }
      
      const res = await apiClient.post('/bookings', finalBookingData);
      const mapped = mapBookingBackendToFrontend(res.data);
      set((state) => ({
        bookings: [mapped, ...state.bookings]
      }));
      return mapped;
    } catch (err) {
      console.error(err);
      throw err;
    }
  },
  addBookingTip: async (bookingId, amount) => {
    try {
      const res = await apiClient.patch(`/bookings/${bookingId}/tip`, { amount });
      const mapped = mapBookingBackendToFrontend(res.data);
      set((state) => ({
        bookings: state.bookings.map((b) => b.id === bookingId ? mapped : b)
      }));
    } catch (err) {
      console.error('Failed to add tip:', err);
      throw err;
    }
  },
  completeBooking: async (bookingId, rating, review) => {
    try {
      await apiClient.patch(`/bookings/${bookingId}/review`, { rating, review });
      set((state) => ({
        bookings: state.bookings.map((b) => 
          b.id === bookingId 
            ? { ...b, status: 'Completed', rating, review } 
            : b
        )
      }));
    } catch (err) {
      console.error('Failed to submit review:', err);
    }
  },
  updateBookingStatus: (bookingId, status) => set((state) => ({
    bookings: state.bookings.map((b) => 
      b.id === bookingId ? { ...b, status } : b
    )
  })),
  cancelBooking: async (bookingId, cancelReason) => {
    try {
      await apiClient.patch(`/bookings/${bookingId}/status`, { status: 'Cancelled', cancelReason });
      set((state) => ({
        bookings: state.bookings.map((b) => 
          b.id === bookingId ? { ...b, status: 'Cancelled', cancelReason } : b
        )
      }));
    } catch (err) {
      console.error('Failed to cancel booking:', err);
      throw err;
    }
  },

  // Wallet initial state
  walletBalance: 0,
  rewardCoins: 0,
  transactions: [],
  fetchTransactions: async () => {
    try {
      const res = await apiClient.get('/wallet/transactions');
      const data = Array.isArray(res.data) ? res.data : [];
      set({ transactions: data.map((t: any) => ({ ...t, id: t.id || t._id || t.id })) });
    } catch (err: any) {
      console.error(err);
    }
  },
  addWalletFunds: async (amount) => {
    try {
      const res = await apiClient.post('/wallet/add-funds', { amount });
      set((state) => ({
        walletBalance: res.data.walletBalance,
        transactions: [res.data.transaction, ...state.transactions]
      }));
    } catch (err) {
      console.error(err);
    }
  },
  deductWalletFunds: (amount) => {
    const state = get();
    if (state.walletBalance < amount) {
      return false;
    }
    // We can handle deduction via booking creation later, but for now just update locally to simulate
    const newTx: Transaction = {
      id: `tx-${Date.now()}`,
      title: `Payment for Service`,
      amount,
      type: 'debit',
      date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
      status: 'Success'
    };
    set((state) => ({
      walletBalance: state.walletBalance - amount,
      transactions: [newTx, ...state.transactions]
    }));
    return true;
  },

  // Coupons
  coupons: [],
  loadCoupons: async () => {
    try {
      const res = await apiClient.get('/coupons');
      set({ coupons: res.data });
    } catch (err: any) {
      console.error('Failed to load coupons', err);
    }
  },
  validateCoupon: async (code, cartTotal, categoryId, subcategoryId) => {
    try {
      const res = await apiClient.post('/coupons/validate', {
        code, cartTotal, categoryId, subcategoryId
      });
      return res.data;
    } catch (err: any) {
      throw new Error(err.response?.data?.error || 'Failed to validate coupon');
    }
  },

  // Properties
  properties: [],
  addProperty: async (propertyData: any) => {
    let created: any = null;
    try {
      const res = await apiClient.post('/properties', propertyData);
      created = res.data;
    } catch (err: any) {
      console.warn('Backend addProperty failed, storing local copy:', err.message);
      created = {
        ...propertyData,
        id: 'prop-' + Date.now(),
        isLocalOwner: true,
        rating: 5.0,
        verified: true,
        noBrokerage: true,
        createdAt: new Date().toISOString(),
      };
    }

    if (created) {
      created.isLocalOwner = true;
      set((state) => ({
        properties: [created, ...state.properties.filter((p: any) => (p.id || p._id) !== (created.id || created._id))],
      }));

      // Save to local storage for permanence
      try {
        const saved = await AsyncStorage.getItem('@needs2u_my_properties');
        const localProps = saved ? JSON.parse(saved) : [];
        const filtered = localProps.filter((p: any) => (p.id || p._id) !== (created.id || created._id));
        await AsyncStorage.setItem('@needs2u_my_properties', JSON.stringify([created, ...filtered]));
      } catch (e) {
        console.warn('Failed to cache property locally:', e);
      }
    }
    return created;
  },
  updateProperty: async (id: string, updatedData: any) => {
    let updated: any = null;
    try {
      const res = await apiClient.put(`/properties/${id}`, updatedData);
      updated = res.data;
    } catch (err: any) {
      console.warn('Backend updateProperty failed, updating locally:', err.message);
      updated = updatedData;
    }

    set((state) => ({
      properties: state.properties.map((p: any) => (p.id === id || p._id === id) ? { ...p, ...updatedData, ...updated } : p),
    }));

    try {
      const saved = await AsyncStorage.getItem('@needs2u_my_properties');
      if (saved) {
        const localProps = JSON.parse(saved);
        const updatedLocal = localProps.map((p: any) => (p.id === id || p._id === id) ? { ...p, ...updatedData, ...updated } : p);
        await AsyncStorage.setItem('@needs2u_my_properties', JSON.stringify(updatedLocal));
      }
    } catch (e) {
      console.warn('Failed to update cached property:', e);
    }
    return updated;
  },
  deleteProperty: async (id: string) => {
    try {
      await apiClient.delete(`/properties/${id}`);
    } catch (err: any) {
      console.warn('Backend deleteProperty failed, deleting locally:', err.message);
    }

    set((state) => ({
      properties: state.properties.filter((p: any) => p.id !== id && p._id !== id),
    }));

    try {
      const saved = await AsyncStorage.getItem('@needs2u_my_properties');
      if (saved) {
        const localProps = JSON.parse(saved);
        const updatedLocal = localProps.filter((p: any) => p.id !== id && p._id !== id);
        await AsyncStorage.setItem('@needs2u_my_properties', JSON.stringify(updatedLocal));
      }
    } catch (e) {
      console.warn('Failed to remove cached property:', e);
    }
  },
  getMyProperties: () => {
    const user = get().user;
    const all = get().properties || [];
    if (!user) {
      return all.filter((p: any) => p.isLocalOwner || p.ownerId === 'owner_user' || p.ownerId === 'default_owner');
    }
    return all.filter((p: any) => 
      p.isLocalOwner ||
      p.ownerId === user.id || 
      p.ownerId === user._id ||
      p.ownerId === 'owner_user' ||
      (user.phone && (p.owner?.phone === user.phone || p.owner?.phoneNumber === user.phone)) ||
      (user.phoneNumber && (p.owner?.phone === user.phoneNumber || p.owner?.phoneNumber === user.phoneNumber))
    );
  },
  loadProperties: async () => {
    let remoteProps: any[] = [];
    try {
      const res = await apiClient.get('/properties?includeUnverified=true');
      if (Array.isArray(res.data) && res.data.length > 0) {
        remoteProps = res.data;
      }
    } catch (err: any) {
      console.warn('Backend properties fetch failed:', err.message);
    }

    let localProps: any[] = [];
    try {
      const saved = await AsyncStorage.getItem('@needs2u_my_properties');
      if (saved) {
        localProps = JSON.parse(saved);
      }
    } catch (e) {}

    // Combine local uploaded + remote properties (Strictly real data)
    const combined: any[] = [...localProps];

    for (const item of remoteProps) {
      const itemId = item.id || item._id;
      if (!combined.some((p: any) => (p.id || p._id) === itemId)) {
        combined.push(item);
      }
    }

    set({ properties: combined, isLoading: false });
  }
}));
