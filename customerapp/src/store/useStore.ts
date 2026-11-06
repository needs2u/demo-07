import { create } from 'zustand';
import { Category, Subcategory, Worker, Booking, Transaction } from '../types';
import { Language } from '../constants/translations';
import apiClient, { setAuthToken, resolveImageUrl } from '../api/client';
import { TimePricingRule, parseTimePricingRules, TIME_PRICING_KEY } from '../lib/timePricing';
import { loadSubServiceRows, resolveEffectivePricing } from '../lib/subServiceCatalog';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseWalletOffers, WalletOffer } from '../lib/walletOffers';
import { parsePaymentCharges, PaymentCharges, DEFAULT_PAYMENT_CHARGES } from '../lib/paymentCharges';
import { track } from '../lib/analytics';

// Android can reclaim this app's whole process while a camera/gallery
// picker is in the foreground (see AppNavigator.tsx's nav-state-restore
// comment) — on lower-RAM devices this was crashing the app straight back
// to Home. The nav-state restore that recovers from that cold restart
// immediately fires checkAuth() plus several screens' own mount effects,
// each independently caching its fetched list back to AsyncStorage
// (categories/subcategories/trending/recommended/bookings/user) — none of
// those calls are awaited by their callers ("fire and forget" with just a
// .catch()), so they all fire their native AsyncTask writes concurrently.
// Each write is small alone, but several simultaneous JSON.stringify'd
// lists, right when the heap is already critical from the very recovery
// path that triggered them, was enough to tip a second, harder crash
// (OutOfMemoryError inside AsyncStorageModule itself, force-stopping the
// app with no recovery this time). Serializing these specific cache
// writes into a queue removes that concurrency spike; each write still
// only takes milliseconds, so nothing user-visible gets slower.
let cacheWriteQueue: Promise<any> = Promise.resolve();
const queuedCacheWrite = (key: string, value: string): Promise<void> => {
  const result = cacheWriteQueue.then(() => AsyncStorage.setItem(key, value));
  cacheWriteQueue = result.catch(() => {});
  return result;
};

// Android reads a stored value back through a ~2 MB window; a bookings list
// saved larger than that could never be read again ("Row too big to fit
// into CursorWindow") and the app warned about it on every launch. The
// copy kept for offline start-up is therefore trimmed: embedded images and
// other very long text are dropped, and older bookings are left out until
// it fits. The full list still comes from the server each time.
const BOOKINGS_CACHE_MAX_CHARS = 700000;
const BOOKINGS_CACHE_MAX_TEXT = 4000;
const bookingsCacheJson = (bookings: any[]): string => {
  const slim = (key: string, value: any) =>
    typeof value === 'string' && (value.length > BOOKINGS_CACHE_MAX_TEXT || value.startsWith('data:')) ? undefined : value;
  let keep = Math.min(bookings.length, 60);
  let json = JSON.stringify(bookings.slice(0, keep), slim);
  while (json.length > BOOKINGS_CACHE_MAX_CHARS && keep > 1) {
    keep = Math.floor(keep / 2);
    json = JSON.stringify(bookings.slice(0, keep), slim);
  }
  return json.length > BOOKINGS_CACHE_MAX_CHARS ? '[]' : json;
};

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

// Apartment & Community is now a fully normal, admin-managed category (real
// subcategories with real UUIDs, e.g. its current Standard/Silver/Gold/
// Platinum Package tiers) — it no longer needs remapping to other
// categories' subcategories. The apt-* entries this used to carry are
// gone: several pointed at ids that were never actually seeded
// (adult_care, car_cleaning, sweeping_mopping, security_guard), and the
// mapping chain (e.g. apt-maid -> maid -> utensils) silently booked the
// wrong service for others. What's left here is unrelated: real-but-still-
// client-injected stub subcategories for skilled-professionals/
// daily-workers (see loadSubcategories/loadAllSubcategories below) whose
// ids also aren't real DB rows.
const SUBCAT_MAPPING: Record<string, string> = {
  'pest_control_skilled': 'electrician',
  'pest_control_daily': 'construction_labor',
  'lift_maintenance': 'electrician'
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
      name: workerObj.name || 'Helper',
      avatar: workerObj.avatar || '👨‍🔧',
      rating: workerObj.rating || 5,
      reviewsCount: workerObj.reviews || workerObj.reviewsCount || 0,
      pricePerDay: workerObj.pricePerDay || (workerObj.subcategories?.[0]?.price) || 1000,
      pricePerHour: workerObj.pricePerHour || Math.round((workerObj.subcategories?.[0]?.price || 1000) / 8),
      // From the booking's address to the partner's last known position.
      // Was a fixed '2.1 km away' on every booking, wherever the partner
      // was; with either position unknown nothing is shown.
      distance: workerObj.distance || (b.lat != null && b.lng != null && workerObj.lat != null && workerObj.lng != null
        ? formatWorkerDistance({ latitude: b.lat, longitude: b.lng }, workerObj.lat, workerObj.lng)
        : ''),
      availability: workerObj.availability || 'Available',
      experienceYears: workerObj.experienceYears || 3,
      jobsCompleted: workerObj.jobsCompleted || workerObj.completedJobs || 0,
      memberSince: workerObj.memberSince || '2023',
      about: workerObj.about || 'Professional helper.',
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
      about: 'Searching for helper...',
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
    dropAddress: b.dropAddress,
    dropLat: b.dropLat,
    dropLng: b.dropLng,
    notes: b.notes,
    quantity: b.quantity,
    durationHours: b.durationHours || 8,
    amount: b.totalAmount !== undefined ? b.totalAmount : (b.amount || 0),
    baseAmount: b.baseAmount || 0,
    gstAmount: b.gstAmount || 0,
    convenienceFee: b.convenienceFee || 0,
    insuranceFee: b.insuranceFee || 0,
    platformFee: b.platformFee || 0,
    visitationFee: b.visitationFee || 0,
    discountAmount: b.discountAmount || 0,
    couponCode: b.couponCode,
    coinsUsed: b.coinsUsed || 0,
    chargesType: b.chargesType || 'Inclusive',
    priorityFee: b.priorityFee || 0,
    codFee: b.codFee || 0,
    paymentFee: b.paymentFee || 0,
    walletDiscount: b.walletDiscount || 0,
    paymentMethod: b.paymentMethod || 'UPI',
    paymentStatus: b.paymentStatus,
    advanceAmount: b.advanceAmount || 0,
    payAfterService: b.payAfterService,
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
    propertyId: b.propertyId,
    propertyOwnerId: b.propertyOwnerId,
  };
};


interface AppState {
  // Auth
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  user: any | null;
  checkAuth: () => Promise<void>;
  login: (data?: any) => Promise<any>;
  register: (data: any) => Promise<void>;
  // Persists an already-issued token/user (e.g. from a verify-otp response
  // that came back "this account already exists" — that response already
  // includes a valid token, no separate login call needed) without making
  // another network request.
  hydrateSession: (token: string, user: any) => Promise<void>;
  updateUser: (data: { name?: string; email?: string; phone?: string; avatar?: string }) => Promise<void>;
  // Changing the mobile number: a code by SMS to the new number, then that
  // code. The server changes the number only once the code is right.
  sendPhoneChangeOtp: (phone: string) => Promise<string>;
  confirmPhoneChange: (phone: string, otp: string) => Promise<void>;
  logout: () => Promise<void>;
  // Language
  language: Language;
  setLanguage: (lang: Language) => void;
  isLanguageSelected: boolean;
  setIsLanguageSelected: (selected: boolean) => void;
  // Admin-entered content (category/subcategory names, descriptions, etc.)
  // translated on demand via the backend's MyMemory-backed cache — this is
  // a client-side cache on top of that, keyed by "lang:text", so a screen
  // re-render or revisit never re-requests a string already seen this
  // session.
  dynamicTranslations: Record<string, string>;
  translateTexts: (texts: string[]) => Promise<string[]>;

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
  recommendedServices: Subcategory[];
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

  // Favorites — Rentals property favorites, persisted server-side
  favoritePropertyIds: string[];
  loadFavorites: () => Promise<void>;
  toggleFavorite: (propertyId: string) => Promise<void>;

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
  // Credits the wallet from a verified online payment — the server re-reads
  // the actual amount paid from the payment gateway rather than trusting a
  // client-supplied number. Returns true on success so the caller can show
  // the right confirmation/error.
  addWalletFunds: (proof: { orderId: string; paymentId: string; signature: string }) => Promise<boolean>;
  // Returns the id of the locally-recorded debit transaction on success (or
  // null if the balance was insufficient), so a caller whose subsequent
  // booking-creation call fails can revert this optimistic local change via
  // revertWalletDeduction — this was previously permanent even on failure,
  // silently leaving the user's shown balance wrong until their next full
  // refresh even though the server never actually touched their real
  // balance in that case.
  deductWalletFunds: (amount: number) => string | null;
  revertWalletDeduction: (amount: number, txId: string) => void;

  // Coupons
  coupons: any[];
  loadCoupons: () => Promise<void>;
  validateCoupon: (code: string, cartTotal: number, categoryId?: string, subcategoryId?: string) => Promise<any>;

  // Async API Actions
  loadCategories: () => Promise<void>;
  loadSubcategories: (categoryId: string) => Promise<void>;
  loadAllSubcategories: () => Promise<void>;
  loadTrendingServices: () => Promise<void>;
  loadRecommendedServices: () => Promise<void>;
  loadWorkers: (subcategoryId?: string) => Promise<Worker[]>;
  loadBookings: () => Promise<void>;
  fetchTransactions: () => Promise<void>;
  
  // Properties
  properties: any[];
  loadProperties: () => Promise<void>;
  addProperty: (propertyData: any) => Promise<any>;
  updateProperty: (id: string, updatedData: any) => Promise<any>;
  deleteProperty: (id: string) => Promise<any>;
  getMyProperties: () => any[];

  // Tab Bar Visibility
  isTabBarVisible: boolean;
  setTabBarVisible: (visible: boolean) => void;

  // Platform & Payment Settings
  codFee: number;
  // Admin's charge for each payment method (Settings > Payments); COD's is codFee.
  paymentCharges: PaymentCharges;
  // Admin's time-based pricing periods (Settings > Time-Based Pricing)
  timePricingRules: TimePricingRule[];
  codEnabled: boolean;
  // Discounts for paying by wallet (admin: Settings > Wallet).
  walletOffers: WalletOffer[];
  loadPlatformSettings: () => Promise<void>;
}

// "Active" switches in admin. A category that is switched off takes its
// services with it; both simply stop being listed (the admin panel reads the
// same endpoints and still needs to see them, so the filtering is done here).
let inactiveCategoryIds = new Set<string>();
const isVisibleService = (s: any) => s.active !== false && !inactiveCategoryIds.has(s.categoryId);

const processSubcategories = (subcats: any[]) => {  let list = subcats.map((item: any) => {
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

  return list.filter(isVisibleService);
};

// Admin can flag a sub-service (not just a service) as trending/recommended.
// Each flagged one becomes a card of its own: the parent service's data with
// the sub-service's name, image, time and pricing on top. `subcategoryId` +
// `selectedOption` are what the screens' tap handlers use to open it.
const flaggedSubServiceCards = async (flag: 'isTrending' | 'isRecommended', loadedServices: any[]) => {
  try {
    const rows = (await loadSubServiceRows()).filter((r) => r[flag]);
    if (rows.length === 0) return [];
    const parents = loadedServices.length > 0
      ? loadedServices
      : processSubcategories((await apiClient.get('/categories/subcategories/all')).data);
    return rows.flatMap((row) => {
      const parent = parents.find((p: any) => p.id === row.subcategoryId);
      if (!parent) return [];
      const image = resolveImageUrl(row.imageUrl);
      return [{
        ...resolveEffectivePricing(row, parent),
        id: `${parent.id}::${row.id}`,
        name: row.name,
        estimatedTime: row.estimatedTime || parent.estimatedTime,
        // Its own rating, not the parent service's.
        displayRating: row.displayRating ?? null,
        displayReviews: row.displayReviews ?? null,
        imageKey: image || parent.imageKey,
        images: image ? [image] : parent.images,
        subcategoryId: parent.id,
        selectedOption: row.name,
      }];
    });
  } catch (err: any) {
    console.warn('Failed to load flagged sub-services:', err?.message);
    return [];
  }
};

export const useStore = create<AppState>((set, get) => ({  // Auth initial state
  isAuthenticated: false,
  isAuthLoading: true,
  user: null,
  checkAuth: async () => {
    try {
      // Was 6 sequential AsyncStorage.getItem calls — each one its own
      // native bridge round trip — all gating the splash screen's reveal
      // (see AnimatedAppSplash.tsx's isAuthLoading gate). One multiGet
      // batches them into a single round trip.
      const entries = await AsyncStorage.multiGet([
        'appLanguage',
        'appIsLanguageSelected',
        'appPushNotifications',
        'userLoggedIn',
        'user',
        'token',
      ]);
      const values = Object.fromEntries(entries) as Record<string, string | null>;
      const savedLang = values.appLanguage;
      const savedIsLangSelected = values.appIsLanguageSelected;
      const savedPushPref = values.appPushNotifications;
      const auth = values.userLoggedIn;
      const userStr = values.user;
      const token = values.token;

      if (savedLang) {
        set({ language: savedLang as Language });
      }
      if (savedIsLangSelected === 'true') {
        set({ isLanguageSelected: true });
      }
      if (savedPushPref !== null) {
        set({ pushNotifications: savedPushPref === 'true' });
      }

      if (token) {
        setAuthToken(token);
      }

      // Reveal the app immediately off the cached user (stale-while-
      // revalidate) instead of blocking isAuthLoading on the /auth/me
      // network round trip below — that network call now only refreshes
      // the store in the background once it lands.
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
        get().loadFavorites();
      }
      // Kick off as early as possible (in parallel with the rest of app
      // boot, well before HomeScreen ever mounts) instead of only starting
      // once the Home screen's own effect runs — by the time Home actually
      // renders, this has usually already hydrated from cache (or even
      // finished the real fetch), so the "Top Services" grid doesn't show
      // one image then swap to a different one moments later.
      get().loadCategories();
      get().loadPlatformSettings();

      if (token) {
        // Fetch fresh user data from backend, in the background — not
        // awaited, so a slow/offline network never delays app startup.
        apiClient.get('/auth/me').then(async (res) => {
          if (res.data) {
            await queuedCacheWrite('user', JSON.stringify(res.data));
            set({
              user: res.data,
              walletBalance: res.data?.walletBalance || 0,
              rewardCoins: res.data?.rewardCoins || 0,
            });
          }
        }).catch(async (meError: any) => {
          if (meError.response?.status === 401 || meError.response?.status === 403 || meError.response?.status === 404) {
            // Token is invalid/expired (401/403), or points at a user that
            // no longer exists in whichever database this build is talking
            // to (404 — e.g. a session saved against one environment's DB
            // while now pointed at a different one) — either way, log out
            // cleanly instead of leaving the app believing it's signed in
            // as a user the backend can't find.
            await AsyncStorage.removeItem('token');
            await AsyncStorage.removeItem('userLoggedIn');
            await AsyncStorage.removeItem('user');
            setAuthToken(null);
            set({ isAuthenticated: false, user: null, walletBalance: 0 });
            return;
          }
          console.warn('Failed to fetch fresh user profile', meError);
        });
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
    get().loadFavorites();
    return res.data;
  },
  hydrateSession: async (token: string, user: any) => {
    await AsyncStorage.setItem('token', token);
    await AsyncStorage.setItem('userLoggedIn', 'true');
    await AsyncStorage.setItem('user', JSON.stringify(user));
    setAuthToken(token);
    set({ isAuthenticated: true, user, walletBalance: user?.walletBalance || 0, rewardCoins: user?.rewardCoins || 0 });
    get().loadCart();
    get().loadFavorites();
  },
  register: async (data: any) => {
    const res = await apiClient.post('/auth/register', data);
    await AsyncStorage.setItem('token', res.data.token);
    await AsyncStorage.setItem('userLoggedIn', 'true');
    await AsyncStorage.setItem('user', JSON.stringify(res.data.user));
    setAuthToken(res.data.token);
    set({ isAuthenticated: true, user: res.data.user, walletBalance: res.data.user.walletBalance || 0, rewardCoins: res.data.user.rewardCoins || 0 });
    get().loadCart();
    get().loadFavorites();
  },
  // Errors reach the caller (Edit Profile shows them). They used to be
  // swallowed here, so a refused change still said "Profile updated".
  updateUser: async (data: { name?: string; email?: string; phone?: string; avatar?: string }) => {
    const res = await apiClient.put('/auth/me', data);
    const updatedUser = res.data;
    await AsyncStorage.setItem('user', JSON.stringify(updatedUser));
    set({ user: updatedUser, walletBalance: updatedUser.walletBalance || 0, rewardCoins: updatedUser.rewardCoins || 0 });
  },
  sendPhoneChangeOtp: async (phone: string) => {
    const res = await apiClient.post('/auth/phone-change/send-otp', { phone });
    return res.data?.message || '';
  },
  confirmPhoneChange: async (phone: string, otp: string) => {
    const res = await apiClient.post('/auth/phone-change/verify', { phone, otp });
    const updatedUser = res.data;
    await AsyncStorage.setItem('user', JSON.stringify(updatedUser));
    set({ user: updatedUser });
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

  dynamicTranslations: {},
  translateTexts: async (texts) => {
    const state = get();
    const lang = state.language;
    if (lang === 'en' || texts.length === 0) return texts;

    const cache = state.dynamicTranslations;
    const results: string[] = new Array(texts.length);
    const missing: { index: number; text: string }[] = [];

    texts.forEach((text, i) => {
      if (!text || !text.trim()) {
        results[i] = text;
        return;
      }
      const key = `${lang}:${text}`;
      if (cache[key] !== undefined) {
        results[i] = cache[key];
      } else {
        missing.push({ index: i, text });
      }
    });

    if (missing.length === 0) return results;

    try {
      const res = await apiClient.post('/translate', {
        texts: missing.map((m) => m.text),
        targetLang: lang,
      });
      const translated: string[] = res.data?.translations || [];
      const newCacheEntries: Record<string, string> = {};
      missing.forEach(({ index, text }, i) => {
        const value = translated[i] || text;
        results[index] = value;
        newCacheEntries[`${lang}:${text}`] = value;
      });
      set((s) => ({ dynamicTranslations: { ...s.dynamicTranslations, ...newCacheEntries } }));
    } catch (err) {
      // Translation is a nice-to-have here — fall back to the original text
      // for whatever couldn't be translated rather than breaking the screen.
      missing.forEach(({ index, text }) => { results[index] = text; });
    }

    return results;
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
  location: 'Select Location',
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
  recommendedServices: [],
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
    // Cart ids are "<serviceId>-<option>"; service ids have hyphens too, so
    // the longest known service id the cart id starts with is the service
    // (same rule as CartScreen's getOriginalSubcategoryId).
    const cartId = String(item.id);
    const serviceId = (state.subcategories || [])
      .map((s: any) => String(s.id || s._id || ''))
      .filter((id: string) => id && (cartId === id || cartId.startsWith(`${id}-`)))
      .sort((a: string, b: string) => b.length - a.length)[0] || cartId;
    track('add_to_cart', item.name || cartId, { subcategoryId: serviceId });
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

  favoritePropertyIds: [],
  loadFavorites: async () => {
    try {
      const res = await apiClient.get('/favorites');
      set({ favoritePropertyIds: Array.isArray(res.data) ? res.data : [] });
    } catch (err: any) {
      console.warn('Failed to load favorites:', err.message);
    }
  },
  toggleFavorite: async (propertyId) => {
    const previous = get().favoritePropertyIds;
    const isFavorited = previous.includes(propertyId);
    set({
      favoritePropertyIds: isFavorited
        ? previous.filter((id) => id !== propertyId)
        : [...previous, propertyId]
    });
    try {
      if (isFavorited) {
        await apiClient.delete(`/favorites/${encodeURIComponent(propertyId)}`);
      } else {
        await apiClient.post(`/favorites/${encodeURIComponent(propertyId)}`);
      }
    } catch (err: any) {
      console.warn('Failed to sync favorite, reloading from server:', err.message);
      await get().loadFavorites();
    }
  },

  // Async API Actions
  loadCategories: async () => {
    // categories (and their admin-uploaded images) only ever came from the
    // network call below, so the Home screen's "Top Services" grid always
    // rendered its bundled fallback icon first and only swapped to the
    // real admin image once this resolved — visible as a flash on every
    // single app open, not just the first. A cached copy from the last
    // successful fetch renders instantly instead of waiting on the network.
    if (get().categories.length === 0) {
      try {
        const cached = await AsyncStorage.getItem('cached_categories');
        if (cached) {
          const parsedCache = JSON.parse(cached);
          if (Array.isArray(parsedCache) && parsedCache.length > 0) {
            set({ categories: parsedCache });
          }
        }
      } catch (cacheErr) {
        console.warn('Failed to read cached categories:', cacheErr);
      }
    }
    set({ isLoading: true, error: null });
    try {
      const res = await apiClient.get('/categories');
      // Map MongoDB _id or id to id to match frontend types
      const all = res.data.map((item: any) => ({ ...item, id: item.id || item._id || item.id }));
      inactiveCategoryIds = new Set(all.filter((c: any) => c.active === false).map((c: any) => c.id));
      const mapped = all.filter((c: any) => c.active !== false);
      // Services may have loaded before this did, so re-apply the switch to them.
      set((state) => ({
        categories: mapped,
        subcategories: state.subcategories.filter(isVisibleService),
        trendingServices: state.trendingServices.filter(isVisibleService),
        recommendedServices: state.recommendedServices.filter(isVisibleService),
        isLoading: false,
      }));
      queuedCacheWrite('cached_categories', JSON.stringify(mapped)).catch((cacheErr) => {
        console.warn('Failed to cache categories:', cacheErr);
      });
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
    // Same stale-while-revalidate pattern as loadCategories — a cached copy
    // from the last successful fetch renders instantly (Home's category
    // tiles, banner carousel matching, etc. all read from this) instead of
    // every visit showing empty until a fresh round-trip completes, which
    // is especially slow against a cold-started backend.
    if (get().subcategories.length === 0) {
      try {
        const cached = await AsyncStorage.getItem('cached_subcategories');
        if (cached) {
          const parsedCache = JSON.parse(cached);
          if (Array.isArray(parsedCache) && parsedCache.length > 0) {
            set({ subcategories: parsedCache });
          }
        }
      } catch (cacheErr) {
        console.warn('Failed to read cached subcategories:', cacheErr);
      }
    }
    set({ isLoading: true, error: null });
    try {
      const res = await apiClient.get(`/categories/subcategories/all`);
      let mapped = res.data.map((item: any) => ({ ...item, id: item.id || item._id || item.id }));

      const processed = processSubcategories(mapped);
      set({ subcategories: processed, isLoading: false });
      queuedCacheWrite('cached_subcategories', JSON.stringify(processed)).catch((cacheErr) => {
        console.warn('Failed to cache subcategories:', cacheErr);
      });
    } catch (err: any) {
      console.warn('Backend all subcategories failed:', err.message);
      // Keep whatever cached data is already in state instead of wiping it
      // out on a failed/timed-out refresh — an empty array here is what
      // made Home's sections go blank on a cold-start timeout.
      set({ isLoading: false, error: err.message });
    }
  },

  loadTrendingServices: async () => {
    if (get().trendingServices.length === 0) {
      try {
        const cached = await AsyncStorage.getItem('cached_trending_services');
        if (cached) {
          const parsedCache = JSON.parse(cached);
          if (Array.isArray(parsedCache) && parsedCache.length > 0) {
            set({ trendingServices: parsedCache });
          }
        }
      } catch (cacheErr) {
        console.warn('Failed to read cached trending services:', cacheErr);
      }
    }
    set({ isLoading: true, error: null });
    try {
      const res = await apiClient.get('/categories/subcategories/trending');
      const mapped = [
        ...res.data.map((item: any) => ({ ...item, id: item.id || item._id || item.id })).filter(isVisibleService),
        ...(await flaggedSubServiceCards('isTrending', get().subcategories)),
      ];
      set({ trendingServices: mapped, isLoading: false });
      queuedCacheWrite('cached_trending_services', JSON.stringify(mapped)).catch((cacheErr) => {
        console.warn('Failed to cache trending services:', cacheErr);
      });
    } catch (err: any) {
      console.warn('Backend trending subcategories failed:', err.message);
      set({ isLoading: false, error: err.message });
    }
  },

  loadRecommendedServices: async () => {
    if (get().recommendedServices.length === 0) {
      try {
        const cached = await AsyncStorage.getItem('cached_recommended_services');
        if (cached) {
          const parsedCache = JSON.parse(cached);
          if (Array.isArray(parsedCache) && parsedCache.length > 0) {
            set({ recommendedServices: parsedCache });
          }
        }
      } catch (cacheErr) {
        console.warn('Failed to read cached recommended services:', cacheErr);
      }
    }
    set({ isLoading: true, error: null });
    try {
      const res = await apiClient.get('/categories/subcategories/recommended');
      const mapped = [
        ...res.data.map((item: any) => ({ ...item, id: item.id || item._id || item.id })).filter(isVisibleService),
        ...(await flaggedSubServiceCards('isRecommended', get().subcategories)),
      ];
      set({ recommendedServices: mapped, isLoading: false });
      queuedCacheWrite('cached_recommended_services', JSON.stringify(mapped)).catch((cacheErr) => {
        console.warn('Failed to cache recommended services:', cacheErr);
      });
    } catch (err: any) {
      console.warn('Backend recommended subcategories failed:', err.message);
      set({ isLoading: false, error: err.message });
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
          about: item.about || 'Professional helper.',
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
    if (get().bookings.length === 0) {
      try {
        const cached = await AsyncStorage.getItem('cached_bookings');
        if (cached) {
          const parsedCache = JSON.parse(cached);
          if (Array.isArray(parsedCache) && parsedCache.length > 0) {
            set({ bookings: parsedCache });
          }
        }
      } catch (cacheErr) {
        console.warn('Failed to read cached bookings:', cacheErr);
        // A copy too big to read is no use; clear it so this does not
        // happen again on every launch. The server load below replaces it.
        AsyncStorage.removeItem('cached_bookings').catch(() => {});
      }
    }
    set({ isLoading: true });
    try {
      const res = await apiClient.get('/bookings');
      const data = Array.isArray(res.data) ? res.data : [];
      const mapped = data.map(mapBookingBackendToFrontend);
      set({ bookings: mapped, isLoading: false });
      queuedCacheWrite('cached_bookings', bookingsCacheJson(mapped)).catch((cacheErr) => {
        console.warn('Failed to cache bookings:', cacheErr);
      });
    } catch (err: any) {
      set({ error: err.message, isLoading: false });
    }
  },
  addBooking: async (bookingData) => {
    try {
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
      
      // Booking creation does real multi-step work server-side (wallet
      // deduction, price re-validation, owner/worker notification lookups)
      // — the shared 10s client default was firing "network error" on
      // requests that were actually still succeeding, leaving the customer
      // to retry (and get charged again) for what was really just a slow
      // response, not a failed one.
      // No answer at all (a slow or dropped connection) or "busy, try again"
      // (503) is sent again, unchanged, up to twice: an online payment may
      // already have been taken for it. The server returns the booking it
      // already made for the same checkout instead of making a second one,
      // so this is only done for bookings that carry a checkoutId.
      const canRetry = !!finalBookingData.checkoutId;
      let res;
      for (let attempt = 0; ; attempt++) {
        try {
          res = await apiClient.post('/bookings', finalBookingData, { timeout: 30000 });
          break;
        } catch (postErr: any) {
          const status = postErr?.response?.status;
          const retryable = !postErr?.response || status === 502 || status === 503 || status === 504;
          if (!canRetry || !retryable || attempt >= 2) throw postErr;
          await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
        }
      }
      const mapped = mapBookingBackendToFrontend(res.data);
      set((state) => ({
        bookings: [mapped, ...state.bookings]
      }));
      track('booking_placed', mapped.serviceName || 'Service', {
        subcategoryId: res.data?.subcategoryId || null,
        amount: Number(res.data?.totalAmount) || 0,
        payment: res.data?.paymentMethod || null,
      });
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
    // Previously swallowed the error here — the caller (BookingCompletedScreen)
    // had no way to know the PATCH failed, so it navigated away claiming
    // success while the booking's local rating/review silently never
    // updated. Rethrowing lets the screen actually show a failure and keep
    // the user on the rating screen to retry instead. The response itself
    // isn't remapped wholesale — the backend's PATCH /:id/review returns
    // the bare updated row with no worker/subcategory include, and
    // replacing the rich local booking with that would blank out the
    // worker name/profession already shown for it.
    await apiClient.patch(`/bookings/${bookingId}/review`, { rating, review });
    set((state) => ({
      bookings: state.bookings.map((b) =>
        b.id === bookingId
          ? { ...b, status: 'Completed', rating, review }
          : b
      )
    }));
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
  addWalletFunds: async (proof) => {
    try {
      const res = await apiClient.post('/wallet/add-funds', {
        razorpay_order_id: proof.orderId,
        razorpay_payment_id: proof.paymentId,
        razorpay_signature: proof.signature,
      });
      set((state) => ({
        walletBalance: res.data.walletBalance,
        transactions: [res.data.transaction, ...state.transactions]
      }));
      return true;
    } catch (err) {
      console.error(err);
      return false;
    }
  },
  deductWalletFunds: (amount) => {
    const state = get();
    if (state.walletBalance < amount) {
      return null;
    }
    // Optimistic local update, shown immediately — the real deduction
    // happens server-side inside the booking-creation transaction. If that
    // call then fails, the caller must call revertWalletDeduction with this
    // same id/amount, or the shown balance stays wrong.
    const txId = `tx-${Date.now()}`;
    const newTx: Transaction = {
      id: txId,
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
    return txId;
  },
  revertWalletDeduction: (amount, txId) => {
    set((state) => ({
      walletBalance: state.walletBalance + amount,
      transactions: state.transactions.filter((t) => t.id !== txId),
    }));
  },

  // Coupons
  coupons: [],
  loadCoupons: async () => {
    try {
      const res = await apiClient.get('/coupons');
      const list = Array.isArray(res.data) ? res.data : (Array.isArray(res.data?.coupons) ? res.data.coupons : []);
      set({ coupons: list });
    } catch (err: any) {
      console.error('Failed to load coupons', err);
      set({ coupons: [] });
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
    let isOffline = false;
    try {
      const res = await apiClient.post('/properties', propertyData);
      created = res.data;
    } catch (err: any) {
      // The server answered and said no (say, no plan chosen): the poster has
      // to fix that. Keeping a local copy is only for when it cannot be reached.
      if (err?.response) throw err;
      console.warn('Backend addProperty failed, storing local copy:', err.message);
      isOffline = true;
      // rating/noBrokerage used to be hardcoded here (5.0 and true), which —
      // since they come AFTER ...propertyData — silently overrode whatever
      // the poster actually entered (e.g. someone who explicitly turned "No
      // Brokerage" off still got noBrokerage: true locally) the moment the
      // real backend request failed and this offline fallback kicked in.
      // Removed; propertyData's real values (or their honest absence) win.
      created = {
        ...propertyData,
        id: 'prop-' + Date.now(),
        isLocalOwner: true,
        verified: false,
        rejected: false,
        createdAt: new Date().toISOString(),
      };
    }

    if (created) {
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
    // isOffline tells the caller this never actually reached the real
    // backend — it's saved only on this device (e.g. AsyncStorage cache),
    // so admin will never see it and it can't be verified until the user
    // retries with a working connection.
    return { property: created, isOffline };
  },
  updateProperty: async (id: string, updatedData: any) => {
    let updated: any = null;
    try {
      const res = await apiClient.put(`/properties/${id}`, updatedData);
      updated = res.data;
    } catch (err: any) {
      // Same reasoning as deleteProperty: a 403 means the backend
      // explicitly refused a real listing — applying the edit locally
      // anyway would show it as saved until the next reload silently
      // reverts it. A 404 means this is a local-only phantom that never
      // had a real backend row (or was deleted elsewhere) — nothing to
      // refuse, so fall through to the local-only update below instead
      // of getting permanently stuck unable to edit or dismiss it.
      if (err?.response && err.response.status !== 404) {
        console.warn('Backend rejected updateProperty:', err.response.status, err.response.data?.error);
        return { success: false, error: err.response.data?.error || 'Failed to update property.' };
      }
      console.warn('updateProperty: backend unreachable or already gone, updating locally:', err.message);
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
    return { success: true, property: updated };
  },
  deleteProperty: async (id: string) => {
    try {
      await apiClient.delete(`/properties/${id}`);
    } catch (err: any) {
      // A 403 means the property still exists and the backend explicitly
      // refused — keep it visible with an error rather than pretend it's
      // gone (it would just silently reappear on the next reload). A 404
      // means there's nothing there to protect: either it's a phantom
      // that was only ever saved to this device's local cache (created
      // back when the backend POST was failing) and never had a real row
      // to begin with, or it's already been deleted elsewhere — either
      // way, removing it locally is the correct outcome, not a failure.
      if (err?.response && err.response.status !== 404) {
        console.warn('Backend rejected deleteProperty:', err.response.status, err.response.data?.error);
        return { success: false, error: err.response.data?.error || 'Failed to delete property.' };
      }
      console.warn('deleteProperty: treating as already gone, removing locally:', err.message);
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
    return { success: true };
  },
  getMyProperties: () => {
    const user = get().user;
    const all = get().properties || [];
    if (!user) {
      // isLocalOwner-only — 'owner_user'/'default_owner' were legacy
      // placeholder ownerIds from before the backend started deriving
      // ownerId from the authenticated token server-side. Treating that
      // literal string as "mine" would show ANY property left over with
      // that placeholder (or created by a bug) as belonging to every
      // logged-out viewer.
      return all.filter((p: any) => p.isLocalOwner);
    }
    // postedByAgent listings are excluded even though ownerId matches —
    // an agent posts these on the platform's behalf, not as a personal
    // listing, so they belong in admin's dedicated agent-listings section
    // instead of cluttering the agent's own "My Properties".
    return all.filter((p: any) =>
      !p.postedByAgent && (
        p.isLocalOwner ||
        p.ownerId === user.id ||
        p.ownerId === user._id ||
        (user.phone && (p.owner?.phone === user.phone || p.owner?.phoneNumber === user.phone)) ||
        (user.phoneNumber && (p.owner?.phone === user.phoneNumber || p.owner?.phoneNumber === user.phoneNumber))
      )
    );
  },
  loadProperties: async () => {
    let remoteProps: any[] = [];
    let remoteFetchSucceeded = false;
    try {
      const res = await apiClient.get('/properties?includeUnverified=true');
      if (Array.isArray(res.data)) {
        remoteProps = res.data;
        // A genuinely empty result (e.g. everything got deleted) is still
        // a successful fetch — it must not fall through to stale cached
        // data below, or a fully-emptied backend would look unchanged.
        remoteFetchSucceeded = true;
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

    let combined: any[];
    if (remoteFetchSucceeded) {
      // The backend is the source of truth whenever we can reach it — a
      // cached local copy must never shadow fresher remote data (admin
      // verifying/rejecting a listing, or it being deleted by the owner
      // from another session or by admin, previously kept showing the
      // stale local copy forever since it matched by id and won). Local
      // entries are only kept when the backend genuinely doesn't have
      // them yet — i.e. created while offline and not yet synced.
      const remoteIds = new Set(remoteProps.map((p: any) => p.id || p._id));
      const unsyncedLocal = localProps.filter((p: any) => !remoteIds.has(p.id || p._id));
      combined = [...remoteProps, ...unsyncedLocal];

      try {
        await AsyncStorage.setItem('@needs2u_my_properties', JSON.stringify(unsyncedLocal));
      } catch (e) {
        console.warn('Failed to prune cached properties:', e);
      }
    } else {
      // Couldn't reach the backend at all — fall back to whatever's cached.
      combined = localProps;
    }

    set({ properties: combined, isLoading: false });
  },

  // Platform & Payment Settings
  codFee: 20,
  paymentCharges: DEFAULT_PAYMENT_CHARGES,
  codEnabled: true,
  timePricingRules: [],
  walletOffers: [],
  loadPlatformSettings: async () => {
    try {
      const res = await apiClient.get('/settings');
      if (Array.isArray(res.data)) {
        const codFeeSetting = res.data.find((s: any) => s.key === 'COD_FEE');
        const codEnabledSetting = res.data.find((s: any) => s.key === 'COD_ENABLED');
        set({
          codFee: codFeeSetting && !isNaN(Number(codFeeSetting.value)) ? Number(codFeeSetting.value) : 20,
          codEnabled: codEnabledSetting ? codEnabledSetting.value !== 'false' : true,
          paymentCharges: parsePaymentCharges(res.data),
          walletOffers: parseWalletOffers(res.data.find((s: any) => s.key === 'WALLET_OFFERS')?.value),
          timePricingRules: parseTimePricingRules(res.data.find((s: any) => s.key === TIME_PRICING_KEY)?.value),
        });
      }
    } catch (e) {
      // Default fallback: ₹20 and enabled
    }
  }
}));
