import { create } from 'zustand';
import { Category, Subcategory, Worker, Booking, Transaction } from '../types';
import { Language } from '../constants/translations';
import apiClient, { setAuthToken } from '../api/client';
import AsyncStorage from '@react-native-async-storage/async-storage';

const mapBookingBackendToFrontend = (b: any): Booking => {
  const workerObj = b.worker || b.workerId;
  const subcategoryObj = b.subcategory || b.subcategoryId;
  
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
      memberSince: workerObj.memberSince || '₹2023',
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
      memberSince: '₹2026',
      about: 'Searching for worker...',
      profession: subcategoryObj?.name || b.serviceName || 'Expert',
      skills: [],
      phoneNumber: '',
    };
  }

  return {
    id: b.id || b._id,
    serviceName: subcategoryObj?.name || b.serviceName || 'Service',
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
    beforeImage: b.beforeImage,
    afterImage: b.afterImage,
    createdAt: b.createdAt,
    lat: b.lat,
    lng: b.lng,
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

  // Location
  location: string;
  userCoordinates: { latitude: number, longitude: number } | null;
  setLocation: (loc: string) => void;
  setUserCoordinates: (coords: { latitude: number, longitude: number } | null) => void;

  // Categories & Subcategories
  categories: Category[];
  subcategories: Subcategory[];
  selectedCategory: Category | null;
  selectedSubcategory: Subcategory | null;
  selectedWorker: Worker | null;
  setSelectedCategory: (category: Category | null) => void;
  setSelectedSubcategory: (subcat: Subcategory | null) => void;
  setSelectedWorker: (worker: Worker | null) => void;

  // Cart
  cart: Subcategory[];
  isMiniCartOpen: boolean;
  lastAddedItemId: string | null;
  openMiniCart: () => void;
  closeMiniCart: () => void;
  addToCart: (item: any) => void;
  removeFromCart: (itemId: string) => void;
  updateCartQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;

  // Services Cart
  serviceCart: any[];
  addServiceToCart: (item: any) => void;
  removeServiceFromCart: (itemId: string) => void;
  updateServiceCartQuantity: (itemId: string, quantity: number) => void;
  clearServiceCart: () => void;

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
  loadWorkers: (subcategoryId?: string) => Promise<Worker[]>;
  loadBookings: () => Promise<void>;
  fetchTransactions: () => Promise<void>;
  
  // Properties
  properties: any[];
  loadProperties: () => Promise<void>;
  addProperty: (property: any) => void;

  // Tab Bar Visibility
  isTabBarVisible: boolean;
  setTabBarVisible: (visible: boolean) => void;

  // B2B Active Tab
  b2bSelectedTab: string;
  setB2bSelectedTab: (tab: string) => void;

  // Saved Items (Wishlist)
  savedItems: any[];
  isSavedOpen: boolean;
  setSavedOpen: (open: boolean) => void;
  toggleSavedItem: (item: any) => void;

  // B2B Orders (Buy Again)
  b2bOrders: any[];
  isBuyAgainOpen: boolean;
  setBuyAgainOpen: (open: boolean) => void;
  addB2BOrder: (items: any[]) => void;
  reorderB2BOrder: (orderId: string) => void;
}

// ---------------------------------------------------------------------------
// Cart item normalizer — strips nested API objects down to safe scalar fields
// so React never receives an object as a JSX child.
// ---------------------------------------------------------------------------
function normalizeCartItem(item: any): any {
  const rawName = item.name;
  const safeName =
    typeof rawName === 'string'
      ? rawName
      : typeof rawName === 'object' && rawName !== null
      ? String(rawName.name || rawName.title || item.title || item.id || 'Product')
      : String(rawName || item.title || item.id || 'Product');
  const rawPrice = item.price;
  const safePrice =
    typeof rawPrice === 'number'
      ? rawPrice
      : parseFloat(String(rawPrice).replace(/[^\d.]/g, '')) || 0;
  return {
    id: String(item.id || ''),
    title: String(item.title || safeName),
    name: safeName,
    subtitle: String(item.subtitle || item.description || item.categoryId || ''),
    brand: String(item.brand || ''),
    price: safePrice,
    originalPrice:
      typeof item.originalPrice === 'number' ? item.originalPrice : safePrice,
    discount: typeof item.discount === 'string' ? item.discount : '',
    image:
      typeof item.image === 'string'
        ? item.image
        : typeof item.imageKey === 'string'
        ? item.imageKey
        : null,
    quantity: item.quantity || 1,
  };
}

export const useStore = create<AppState>((set, get) => ({
  // Auth initial state
  isAuthenticated: false,
  isAuthLoading: true,
  user: null,
  rewardCoins: 0,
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

      const savedCart = await AsyncStorage.getItem('appCart');
      if (savedCart) {
        try {
          set({ cart: JSON.parse(savedCart) });
        } catch (e) {
          console.warn('Failed to parse saved cart', e);
        }
      }

      const token = await AsyncStorage.getItem('token');
      let userStr = await AsyncStorage.getItem('user');

      if (token && userStr) {
        try {
          const parsedUser = JSON.parse(userStr);
          setAuthToken(token);
          set({ 
            isAuthenticated: true, 
            user: parsedUser,
            isAuthLoading: false,
            walletBalance: parsedUser?.walletBalance || 0,
            rewardCoins: parsedUser?.rewardCoins || 0
          });
          return;
        } catch (parseErr) {
          console.warn('Failed to parse user string', parseErr);
        }
      }

      // If no valid session token exists, user is unauthenticated (start on Login/SignUp)
      setAuthToken(null);
      set({ isAuthenticated: false, user: null, isAuthLoading: false, walletBalance: 0, rewardCoins: 0 });
    } catch (e) {
      setAuthToken(null);
      set({ isAuthenticated: false, user: null, isAuthLoading: false, walletBalance: 0, rewardCoins: 0 });
    }
  },
  login: async (data?: any) => {
    try {
      const endpoint = data?.otp ? '/auth/verify-otp' : '/auth/login';
      const res = await apiClient.post(endpoint, data);
      
      if (res.data && res.data.exists === false) {
        return res.data;
      }

      await AsyncStorage.setItem('token', res.data.token);
      await AsyncStorage.setItem('userLoggedIn', 'true');
      await AsyncStorage.setItem('user', JSON.stringify(res.data.user));
      setAuthToken(res.data.token);
      set({ isAuthenticated: true, user: res.data.user, walletBalance: res.data.user.walletBalance || 0, rewardCoins: res.data.user.rewardCoins || 0 });
      return res.data;
    } catch (err: any) {
      console.error('Login failed:', err);
      throw err;
    }
  },
  register: async (data: any) => {
    try {
      const res = await apiClient.post('/auth/register', data);
      await AsyncStorage.setItem('token', res.data.token);
      await AsyncStorage.setItem('userLoggedIn', 'true');
      await AsyncStorage.setItem('user', JSON.stringify(res.data.user));
      setAuthToken(res.data.token);
      set({ isAuthenticated: true, user: res.data.user, walletBalance: res.data.user.walletBalance || 0, rewardCoins: res.data.user.rewardCoins || 0 });
    } catch (err: any) {
      console.error('Registration failed:', err);
      throw err;
    }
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
    set({ isAuthenticated: false, user: null, walletBalance: 0, rewardCoins: 0 });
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

  // Tab Bar Visibility
  isTabBarVisible: true,
  setTabBarVisible: (isTabBarVisible) => set({ isTabBarVisible }),

  // B2B Active Tab
  b2bSelectedTab: 'b2b-electronics',
  setB2bSelectedTab: (b2bSelectedTab) => set({ b2bSelectedTab }),

  // Saved Items implementation
  savedItems: [],
  isSavedOpen: false,
  setSavedOpen: (isSavedOpen) => set({ isSavedOpen }),
  toggleSavedItem: (item) => {
    set((state) => {
      const exists = state.savedItems.find((x) => x.id === item.id);
      let newSaved;
      if (exists) {
        newSaved = state.savedItems.filter((x) => x.id !== item.id);
      } else {
        newSaved = [...state.savedItems, item];
      }
      AsyncStorage.setItem('appSavedItems', JSON.stringify(newSaved)).catch((e) => console.warn(e));
      return { savedItems: newSaved };
    });
  },

  // B2B Orders (Buy Again) implementation
  b2bOrders: [],
  isBuyAgainOpen: false,
  setBuyAgainOpen: (isBuyAgainOpen) => set({ isBuyAgainOpen }),
  addB2BOrder: (items) => {
    set((state) => {
      const newOrder = {
        id: `ord-${Math.floor(100000 + Math.random() * 900000)}`,
        date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
        items: items.map((x) => ({ ...x })),
      };
      const newOrders = [newOrder, ...state.b2bOrders];
      AsyncStorage.setItem('appB2BOrders', JSON.stringify(newOrders)).catch((e) => console.warn(e));
      return { b2bOrders: newOrders };
    });
  },
  reorderB2BOrder: (orderId) => {
    set((prev) => {
      const order = prev.b2bOrders.find((x) => x.id === orderId);
      if (!order) return {};
      let newCart = [...prev.cart];
      order.items.forEach((item: any) => {
        const existing = newCart.find((x) => x.id === item.id);
        if (existing) {
          existing.quantity = (existing.quantity || 1) + (item.quantity || 1);
        } else {
          newCart.push({ ...item });
        }
      });
      AsyncStorage.setItem('appCart', JSON.stringify(newCart)).catch((e) => console.warn(e));
      return { cart: newCart, isMiniCartOpen: true };
    });
  },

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
  selectedCategory: null,
  selectedSubcategory: null,
  selectedWorker: null,
  setSelectedCategory: (selectedCategory) => set({ selectedCategory }),
  setSelectedSubcategory: (selectedSubcategory) => set({ selectedSubcategory }),
  setSelectedWorker: (selectedWorker) => set({ selectedWorker }),

  // Cart implementation
  cart: [],
  isMiniCartOpen: false,
  lastAddedItemId: null,
  openMiniCart: () => set({ isMiniCartOpen: true }),
  closeMiniCart: () => set({ isMiniCartOpen: false }),
  addToCart: (item) => {
    set((state) => {
      const normalizedItem = normalizeCartItem(item);
      const existing = state.cart.find((x) => x.id === normalizedItem.id);
      let newCart;
      if (existing) {
        newCart = state.cart.map((x) =>
          x.id === normalizedItem.id ? { ...x, quantity: (x.quantity || 1) + 1 } : x
        );
      } else {
        newCart = [...state.cart, normalizedItem];
      }
      AsyncStorage.setItem('appCart', JSON.stringify(newCart)).catch((e) => console.warn(e));
      return { cart: newCart, isMiniCartOpen: true, lastAddedItemId: normalizedItem.id };
    });
  },
  removeFromCart: (itemId) => {
    set((state) => {
      const newCart = state.cart.filter((x) => x.id !== itemId);
      AsyncStorage.setItem('appCart', JSON.stringify(newCart)).catch((e) => console.warn(e));
      return { cart: newCart };
    });
  },
  updateCartQuantity: (itemId, quantity) => {
    set((state) => {
      let newCart;
      if (quantity <= 0) {
        newCart = state.cart.filter((x) => x.id !== itemId);
      } else {
        newCart = state.cart.map((x) =>
          x.id === itemId ? { ...x, quantity } : x
        );
      }
      AsyncStorage.setItem('appCart', JSON.stringify(newCart)).catch((e) => console.warn(e));
      return { cart: newCart };
    });
  },
  clearCart: () => {
    AsyncStorage.removeItem('appCart').catch((e) => console.warn(e));
    set({ cart: [] });
  },
  
  serviceCart: [],
  addServiceToCart: (item) => {
    set((state) => {
      const normalizedItem = normalizeCartItem(item);
      const existing = state.serviceCart.find((x) => x.id === normalizedItem.id);
      let newCart;
      if (existing) {
        newCart = state.serviceCart.map((x) =>
          x.id === normalizedItem.id ? { ...x, quantity: (x.quantity || 1) + 1 } : x
        );
      } else {
        newCart = [...state.serviceCart, normalizedItem];
      }
      return { serviceCart: newCart };
    });
  },
  removeServiceFromCart: (itemId) => {
    set((state) => {
      const newCart = state.serviceCart.filter((x) => x.id !== itemId);
      return { serviceCart: newCart };
    });
  },
  updateServiceCartQuantity: (itemId, quantity) => {
    set((state) => {
      let newCart;
      if (quantity <= 0) {
        newCart = state.serviceCart.filter((x) => x.id !== itemId);
      } else {
        newCart = state.serviceCart.map((x) =>
          x.id === itemId ? { ...x, quantity } : x
        );
      }
      return { serviceCart: newCart };
    });
  },
  clearServiceCart: () => {
    set({ serviceCart: [] });
  },

  // Async API Actions
  loadCategories: async () => {
    set({ isLoading: true, error: null });
    try {
      const res = await apiClient.get('/categories');
      const mapped = res.data.map((item: any) => ({ ...item, id: item._id }));
      set({ categories: mapped, isLoading: false });
    } catch (err: any) {
      console.error('Error loading categories:', err);
      set({ isLoading: false, error: err.message });
    }
  },

  loadSubcategories: async (categoryId: string) => {
    set({ isLoading: true, error: null });
    try {
      const res = await apiClient.get(`/categories/${categoryId}/subcategories`);
      const mapped = res.data.map((item: any) => ({ ...item, id: item._id, price: 1 }));
      set((state) => ({ 
        subcategories: [
          ...state.subcategories.filter(s => s.categoryId !== categoryId),
          ...mapped
        ], 
        isLoading: false 
      }));
    } catch (err: any) {
      console.error('Error loading subcategories:', err);
      set({ isLoading: false, error: err.message });
    }
  },

  loadAllSubcategories: async () => {
    set({ isLoading: true, error: null });
    try {
      const res = await apiClient.get(`/categories/subcategories/all`);
      const mapped = res.data.map((item: any) => ({ ...item, id: item._id, price: 1 }));
      set({ subcategories: mapped, isLoading: false });
    } catch (err: any) {
      console.error('Error loading all subcategories:', err);
      set({ isLoading: false, error: err.message });
    }
  },

  loadWorkers: async (subcategoryId?: string) => {
    set({ isLoading: true, error: null });
    try {
      const url = subcategoryId ? `/workers?subcategoryId=${subcategoryId}` : '/workers';
      const res = await apiClient.get(url);
      const mapped = res.data.map((item: any) => {
        const subPrice = 1;
        const subName = item.subcategories?.[0]?.name || 'Expert';
        return {
          ...item,
          id: item._id,
          pricePerDay: 1,
          pricePerHour: 1,
          reviewsCount: item.reviews || 0,
          distance: '2.1 km away',
          experienceYears: 3,
          jobsCompleted: item.completedJobs || 0,
          memberSince: '2023',
          about: item.about || 'Professional worker.',
          profession: item.profession || subName,
          skills: item.skills || [],
        };
      });
      set({ isLoading: false });
      return mapped;
    } catch (err: any) {
      console.error('Error loading workers:', err);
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
    // 6. Add request logging during development
    const { serviceId, serviceName, categoryId, categoryName } = bookingData;
    console.log("BOOKING SERVICE:", {
      serviceId,
      serviceName,
      categoryId,
      categoryName
    });
    console.log("COMPLETE BOOKING PAYLOAD:", JSON.stringify(bookingData, null, 2));

    try {
      const res = await apiClient.post('/bookings', bookingData);
      
      // Extract the booking object in case it is nested
      const rawBooking = res.data?.booking || res.data?.data || res.data;
      
      // 7. Validate the API response
      const responseSubcategoryId = (rawBooking?.subcategoryId && typeof rawBooking.subcategoryId === 'object'
        ? (rawBooking.subcategoryId._id || rawBooking.subcategoryId.id)
        : rawBooking?.subcategoryId) || 
        (rawBooking?.subcategory && typeof rawBooking.subcategory === 'object' 
          ? (rawBooking.subcategory._id || rawBooking.subcategory.id) 
          : rawBooking?.subcategory);

      const submittedServiceId = serviceId || bookingData.subcategoryId;
      const isValidObjectId = (id: string) => /^[0-9a-fA-F]{24}$/.test(id);
      
      if (submittedServiceId && responseSubcategoryId && String(responseSubcategoryId) !== String(submittedServiceId)) {
        throw new Error(`Booking Validation: Service ID mismatch! Submitted: ${submittedServiceId}, Created: ${responseSubcategoryId}`);
      }

      const mapped = mapBookingBackendToFrontend(rawBooking);
      set((state) => ({
        bookings: [mapped, ...state.bookings]
      }));
      return mapped;
    } catch (err) {
      console.error("Booking API Error:", err);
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
  transactions: [],
  fetchTransactions: async () => {
    try {
      const res = await apiClient.get('/wallet/transactions');
      const data = Array.isArray(res.data) ? res.data : [];
      set({ transactions: data.map((t: any) => ({ ...t, id: t._id })) });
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
  loadProperties: async () => {
    set({ isLoading: true });
    try {
      const res = await apiClient.get('/properties');
      set({ properties: res.data, isLoading: false });
    } catch (err: any) {
      console.warn('Backend properties failed:', err.message);
      set({ properties: [], isLoading: false });
    }
  },
  addProperty: (property: any) => {
    set((state: any) => ({
      properties: [property, ...state.properties]
    }));
  }
}));

// Load persisted cart on store load — normalize each item to purge stale nested API objects
AsyncStorage.getItem('appCart').then((savedCart) => {
  if (savedCart) {
    try {
      const raw: any[] = JSON.parse(savedCart);
      const normalized = Array.isArray(raw) ? raw.map(normalizeCartItem) : [];
      // Persist the cleaned cart back so future loads are already clean
      AsyncStorage.setItem('appCart', JSON.stringify(normalized)).catch(() => {});
      useStore.setState({ cart: normalized });
    } catch (e) {
      console.warn('Failed to parse saved cart on load', e);
      // Wipe corrupted data so the crash does not repeat
      AsyncStorage.removeItem('appCart').catch(() => {});
    }
  }
}).catch((e) => console.warn('Failed to get appCart from storage', e));

// Load persisted saved items on store load
AsyncStorage.getItem('appSavedItems').then((savedItems) => {
  if (savedItems) {
    try {
      useStore.setState({ savedItems: JSON.parse(savedItems) });
    } catch (e) {
      console.warn('Failed to parse saved items on load', e);
    }
  }
}).catch((e) => console.warn('Failed to get appSavedItems from storage', e));

const MOCK_B2B_ORDERS = [
  {
    id: 'ord-100234',
    date: '10 Aug 2026',
    items: [
      {
        id: 'ear-1',
        brand: 'boAt',
        title: 'Airdopes 141 Pro',
        subtitle: 'TWS Earbuds',
        price: 999,
        originalPrice: 2990,
        discount: '67% OFF',
        image: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=500&auto=format&fit=crop&q=80',
        quantity: 2
      },
      {
        id: 'ear-3',
        brand: 'Realme',
        title: 'Buds T300',
        subtitle: 'TWS Earbuds',
        price: 1299,
        originalPrice: 2499,
        discount: '48% OFF',
        image: 'https://images.unsplash.com/photo-1613040809024-b4ef7ba99bc3?w=500&auto=format&fit=crop&q=80',
        quantity: 1
      }
    ]
  },
  {
    id: 'ord-100189',
    date: '05 Aug 2026',
    items: [
      {
        id: 'ear-4',
        brand: 'Noise',
        title: 'Buds VS104',
        subtitle: 'TWS Earbuds',
        price: 899,
        originalPrice: 1799,
        discount: '50% OFF',
        image: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=500&auto=format&fit=crop&q=80',
        quantity: 1
      }
    ]
  }
];

// Load persisted B2B orders on store load
AsyncStorage.getItem('appB2BOrders').then((savedB2BOrders) => {
  if (savedB2BOrders) {
    try {
      useStore.setState({ b2bOrders: JSON.parse(savedB2BOrders) });
    } catch (e) {
      console.warn('Failed to parse B2B orders on load', e);
    }
  } else {
    // Pre-populate with mock orders so user has items to test "Buy Again"
    useStore.setState({ b2bOrders: MOCK_B2B_ORDERS });
    AsyncStorage.setItem('appB2BOrders', JSON.stringify(MOCK_B2B_ORDERS)).catch((e) => console.warn(e));
  }
}).catch((e) => console.warn('Failed to get appB2BOrders from storage', e));
