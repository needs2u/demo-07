import axios from 'axios';
import { Platform } from 'react-native';
import { File } from 'expo-file-system';
import * as Location from 'expo-location';
import { supabase } from './supabase';

// Local dev (`expo start`) reads .env; swap it for .env.testing/.env.production
// (or set EXPO_PUBLIC_API_URL directly) to point at a different backend.
// Production builds are pinned via eas.json's build-profile env either way.
const getBaseURL = () => {
  return process.env.EXPO_PUBLIC_API_URL || 'https://backend-production-e4c3.up.railway.app';
};

export const BASE_URL = getBaseURL();
export const API_URL = BASE_URL;
export const SOCKET_URL = BASE_URL;

export const resolveImageUrl = (url: string | null | undefined) => {
  if (!url) return '';
  let resolved = String(url).trim().replace(/\\/g, '/');
  if (!resolved || resolved === 'null' || resolved === 'undefined') return '';

  if (resolved.startsWith('data:') || resolved.startsWith('file:') || resolved.startsWith('content:')) {
    return resolved;
  }

  // Already a fully-qualified URL pointing at a different host entirely
  // (e.g. Supabase Storage) — leave it alone. The "uploads/" rewrite below
  // exists only for legacy paths that point back at this backend's own
  // /uploads route; blindly applying it to ANY url containing that
  // substring corrupted real external URLs whose bucket/object path also
  // happens to contain "uploads/" (which Supabase's does, since the
  // storage bucket itself is named "uploads").
  const backendHost = BASE_URL.replace(/^https?:\/\//, '');
  if (/^https?:\/\//.test(resolved) && !resolved.includes(backendHost)) {
    return resolved;
  }

  if (resolved.includes('uploads/')) {
    const relativePath = resolved.substring(resolved.indexOf('uploads/'));
    return `${BASE_URL}/${relativePath}`;
  }

  if (!resolved.startsWith('http://') && !resolved.startsWith('https://')) {
    const cleanPath = resolved.startsWith('/') ? resolved : `/${resolved}`;
    return `${BASE_URL}${cleanPath}`;
  }

  if (resolved.includes('localhost') || resolved.includes('127.0.0.1') || resolved.includes('10.0.2.2')) {
    resolved = resolved.replace(/http:\/\/[^/]+/g, BASE_URL);
  }

  if (BASE_URL.startsWith('https://') && resolved.startsWith('http://') && !resolved.includes('192.168.')) {
    resolved = resolved.replace('http://', 'https://');
  }

  return resolved;
};

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000, // 10 second timeout to prevent endless hanging
});

// Worker auth token — kept as plain module state (not imported from
// workerStore.ts) to avoid a circular import, since workerStore.ts already
// imports from this file. workerStore.ts calls setAuthToken() whenever the
// token changes (login/register/verify-otp/logout) and once on rehydration
// from persisted storage at app start, so every request this module makes
// picks it up automatically.
let authToken: string | null = null;
const tokenListeners = new Set<() => void>();
export const setAuthToken = (token: string | null) => {
  const changed = token !== authToken;
  authToken = token;
  if (changed) tokenListeners.forEach((listener) => listener());
};

// For io(..., { auth: socketAuth }): the server checks every live-tracking
// and chat event against the partner's token. Read again on every reconnect.
export const socketAuth = (cb: (data: object) => void) => cb({ token: authToken });

// Lets the shared socket (lib/socket.ts) reconnect when the partner signs in
// or out.
export const onAuthTokenChange = (listener: () => void) => {
  tokenListeners.add(listener);
  return () => { tokenListeners.delete(listener); };
};

api.interceptors.request.use((config) => {
  if (authToken) {
    config.headers = config.headers || {};
    (config.headers as any).Authorization = `Bearer ${authToken}`;
  }
  return config;
});

// Called when the backend rejects the token as invalid or expired (it answers
// 403 "Invalid token."), so the app returns to login instead of showing a
// dashboard where every request fails. workerStore registers its logout here.
let onInvalidToken: (() => void) | null = null;
export const setInvalidTokenHandler = (handler: (() => void) | null) => {
  onInvalidToken = handler;
};

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 403 && error.response.data?.message === 'Invalid token.' && onInvalidToken) {
      onInvalidToken();
    }
    return Promise.reject(error);
  }
);

export const sendOtp = async (phone: string) => {
  const response = await api.post('/api/workers/send-otp', { phone });
  return response.data;
};

export const verifyOtp = async (phone: string, otp: string) => {
  const response = await api.post('/api/workers/verify-otp', { phone, otp });
  return response.data;
};

export const googleLogin = async (accessToken: string) => {
  const response = await api.post('/api/workers/google-login', { accessToken });
  return response.data;
};


export const registerWorker = async (data: any) => {
  const response = await api.post('/api/workers/register', data);
  return response.data;
};

// Partner sign-up: texts a code to the number being registered.
// `required: false` means the server has no SMS set up, so there is nothing
// to confirm.
export const sendPartnerPhoneOtp = async (phone: string): Promise<{ required: boolean }> => {
  const response = await api.post('/api/workers/send-phone-otp', { phone });
  return response.data;
};

// Returns the proof to send along with registerWorker().
export const verifyPartnerPhoneOtp = async (phone: string, otp: string): Promise<{ phoneToken: string }> => {
  const response = await api.post('/api/workers/verify-phone-otp', { phone, otp });
  return response.data;
};

export const checkWorkerExists = async (email: string, phone: string): Promise<{ emailExists: boolean; phoneExists: boolean }> => {
  const response = await api.get('/api/workers/check-exists', { params: { email, phone } });
  return response.data;
};

export const getWorkerById = async (id: string) => {
  const response = await api.get(`/api/workers/${id}`);
  return response.data;
};

export const getWorkerBookings = async (workerId: string) => {
  const response = await api.get(`/api/workers/${workerId}/bookings`);
  return response.data;
};

export interface ParcelDeclaration {
  noProhibitedItems: boolean;
  invoiceIncluded: boolean;
  matchesPhoto: boolean;
}

export const updateBookingStatus = async (workerId: string, bookingId: string, status: string, otp?: string, startedAt?: string, beforeImage?: string, afterImage?: string, customerRating?: number, additionalCharges?: number, additionalChargesNote?: string, parcelDeclaration?: ParcelDeclaration) => {
  const response = await api.patch(`/api/workers/${workerId}/bookings/${bookingId}/status`, { status, otp, startedAt, beforeImage, afterImage, customerRating, additionalCharges, additionalChargesNote, parcelDeclaration });
  return response.data;
};

export const cancelJob = async (workerId: string, bookingId: string, cancelReason: string) => {
  const response = await api.patch(`/api/workers/${workerId}/bookings/${bookingId}/status`, { status: 'Cancelled', cancelReason });
  return response.data;
};

export const updateWorkerAvailability = async (workerId: string, isAvailable: boolean, lat?: number, lng?: number) => {
  const response = await api.patch(`/api/workers/${workerId}/availability`, { isAvailable, onlineStatus: isAvailable, lat, lng });
  return response.data;
};

export const getWorkerEarnings = async (workerId: string) => {
  // Previously merged in a "disbursed payouts" list read from
  // localStorage — a browser-only API that doesn't exist in React
  // Native, so this call always threw (even its own catch block hit the
  // same illegal call) and silently discarded the real backend response,
  // leaving the transactions list permanently empty on every device.
  const response = await api.get(`/api/workers/${workerId}/earnings`);
  const data = response.data || {};

  // Transactions saved before the payment company's name was taken out of
  // the wording still carry it; it is not shown.
  const plain = (text: string) => String(text || '')
    .replace(/\s*(via|by|at)\s+razorpay(\s*x)?/gi, '')
    .replace(/razorpay(\s*x)?\s*/gi, '')
    .trim();
  const transactions = (data.transactions || []).map((tx: any) => {
    const isDebit = /debit|payout|withdraw/i.test(tx.type || '');
    return {
      id: tx.id,
      type: plain(tx.title || tx.type || 'Transaction') || 'Transaction',
      amount: `${isDebit ? '-' : '+'}₹${Number(tx.amount || 0).toFixed(2)}`,
      status: plain(tx.status || 'Completed') || 'Completed',
      // Kept as well as the formatted date, so the list can be filtered by date.
      createdAt: tx.createdAt,
      date: tx.createdAt
        ? new Date(tx.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
        : '',
    };
  });

  return { ...data, transactions };
};

// An HDFC SmartGateway payment page for topping up this partner's wallet
// (amount in paise). The server knows who is paying from the sign-in; when
// the partner is done, the page posts payment.success / payment.failed /
// payment.cancelled to the WebView (see backend routes/pay.ts).
export const createWalletPayment = async (amountPaise: number): Promise<{ orderId: string; paymentUrl: string }> => {
  const response = await api.post('/api/pay/session', { amount: Math.round(amountPaise), purpose: 'wallet' });
  return response.data;
};

export const addWorkerWalletFunds = async (workerId: string, proof: { orderId: string; paymentId: string; signature: string }) => {
  const response = await api.post(`/api/workers/${workerId}/wallet/add-funds`, {
    razorpay_order_id: proof.orderId,
    razorpay_payment_id: proof.paymentId,
    razorpay_signature: proof.signature,
  });
  return response.data;
};

export const requestWorkerWithdrawal = async (data: { workerId: string; amount: number; payoutMethod: 'bank' | 'upi'; destination?: string }) => {
  // Previously persisted a "disbursed payouts" record to localStorage on
  // both success AND failure (even the catch block reported success back
  // to the caller regardless of what the actual payout API did) — on top
  // of localStorage not existing in React Native at all, this meant a
  // real payout failure was always reported to the UI as a success. Let
  // the real API response (and any real error) speak for itself.
  const response = await api.post('/api/payouts/disburse', {
    workerId: data.workerId,
    amount: data.amount,
    payoutMethod: data.payoutMethod,
  });
  const resData = response.data || {};
  const utr = resData.utr || resData.payoutId || `RZP${Date.now()}`;
  return { success: true, utr, amount: data.amount };
};

// Where the phone is now, for the server's 5 km job rule: the last fix the
// phone already has (no wait for GPS), if it is under 10 minutes old.
// Nothing when location is off; the server then uses the last saved one.
const currentPosition = async (): Promise<{ lat?: number; lng?: number }> => {
  try {
    if ((await Location.getForegroundPermissionsAsync()).status !== 'granted') return {};
    const fix = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 });
    return fix ? { lat: fix.coords.latitude, lng: fix.coords.longitude } : {};
  } catch {
    return {};
  }
};

// Jobs within 5 km of the partner (the server decides, from this position).
export const getAvailableJobs = async (workerId: string) => {
  const response = await api.get(`/api/workers/${workerId}/jobs/available`, { params: await currentPosition() });
  return response.data;
};

// Changing the partner's mobile number: a code by SMS to the new number,
// then that code. The server changes the number only once the code is right.
export const sendWorkerPhoneChangeOtp = async (workerId: string, phone: string) => {
  const response = await api.post(`/api/workers/${workerId}/phone-change/send-otp`, { phone });
  return response.data;
};

export const confirmWorkerPhoneChange = async (workerId: string, phone: string, otp: string) => {
  const response = await api.post(`/api/workers/${workerId}/phone-change/verify`, { phone, otp });
  return response.data;
};

export const acceptJob = async (workerId: string, bookingId: string) => {
  const response = await api.post(`/api/workers/${workerId}/jobs/${bookingId}/accept`, await currentPosition());
  return response.data;
};

export const getWorkerVehicles = async (workerId: string) => {
  const response = await api.get(`/api/workers/${workerId}/vehicles`);
  return response.data;
};

export const addWorkerVehicle = async (workerId: string, vehicleData: any) => {
  const response = await api.post(`/api/workers/${workerId}/vehicles`, vehicleData);
  return response.data;
};

export const getWorkerNotifications = async (workerId: string) => {
  const response = await api.get(`/api/notifications/worker/${workerId}`);
  return response.data;
};

export const markAllWorkerNotificationsRead = async (workerId: string) => {
  const response = await api.patch(`/api/notifications/worker/${workerId}/read-all`);
  return response.data;
};

export const getWorkerTickets = async (workerId: string) => {
  const response = await api.get(`/api/tickets/worker/${workerId}`);
  return response.data;
};

export const createWorkerTicket = async (ticketData: any) => {
  const response = await api.post(`/api/tickets`, ticketData);
  return response.data;
};

// KYC APIs
export const getWorkerKyc = async (workerId: string) => {
  const response = await api.get(`/api/workers/${workerId}/kyc`);
  return response.data;
};

export const updateWorkerKyc = async (workerId: string, kycData: any) => {
  const response = await api.post(`/api/workers/${workerId}/kyc`, kycData);
  return response.data;
};

// Bank Info APIs
export const getWorkerBankInfo = async (workerId: string) => {
  const response = await api.get(`/api/workers/${workerId}/bank`);
  return response.data;
};

export const updateWorkerBankInfo = async (workerId: string, bankData: any) => {
  const response = await api.post(`/api/workers/${workerId}/bank`, bankData);
  return response.data;
};

// Loan Facilitation APIs — Needs2U is a lead-generation bridge only, see
// constants/loanInsurancePolicy.ts for the full Privacy Policy & T&C shown
// to the Partner before they can submit.
export const getLoanApplication = async (workerId: string) => {
  const response = await api.get(`/api/workers/${workerId}/loan-application`);
  return response.data;
};

export const submitLoanApplication = async (workerId: string, data: any) => {
  const response = await api.post(`/api/workers/${workerId}/loan-application`, data);
  return response.data;
};

// Insurance Facilitation APIs — intent-registration only until an Insurance
// Partner is onboarded (no per-booking deduction or data sharing happens
// from this submission alone; see the policy Section 2.2(c)).
export const getInsuranceApplication = async (workerId: string) => {
  const response = await api.get(`/api/workers/${workerId}/insurance-application`);
  return response.data;
};

export const submitInsuranceApplication = async (workerId: string, data: any) => {
  const response = await api.post(`/api/workers/${workerId}/insurance-application`, data);
  return response.data;
};

// New workers are seeded with this emoji as a placeholder "no photo yet" avatar
// (see backend workers.ts register route) — it's display text, not a file path.
const DEFAULT_WORKER_AVATAR = '👨‍🔧';

// resolveImageUrl doesn't know the difference between a real path and the emoji
// placeholder, so passing the emoji straight through it fabricates a bogus URL
// like "https://.../👨‍🔧". Detect that (including an already-corrupted value that
// got persisted back to the DB by an earlier save) and normalize back to the
// plain emoji so it renders as text instead of a broken image.
const normalizeAvatar = (raw: string): string => {
  if (!raw) return '';
  if (raw.includes(DEFAULT_WORKER_AVATAR)) return DEFAULT_WORKER_AVATAR;
  return raw.length > 5 ? (resolveImageUrl(raw) || raw) : raw;
};

export const getWorkerProfile = async (workerId: string) => {
  const response = await api.get(`/api/workers/${workerId}`);
  const resData = response.data;
  const workerObj = resData?.worker || resData?.data || resData || {};
  return {
    ...workerObj,
    _id: workerObj._id || workerObj.id || workerId,
    avatar: normalizeAvatar(workerObj.avatar || ''),
  };
};

// Defensive against missing/malformed rate data (e.g. a subcategory with no
// gstRate/convenienceRate configured in admin — this has actually happened
// for whole categories like Delivery & Logistics, whose admin form had no
// UI to set them at all). A single non-finite term here used to poison the
// entire running total via Array.reduce, silently zeroing out or breaking
// Today/Week/Month/Lifetime earnings for every booking in that bucket, not
// just the one with bad data. Every intermediate value is sanitized to a
// finite number, and the final result falls back to crediting the worker
// the raw gross amount rather than propagating NaN/garbage if the fee math
// ever produces something non-finite.
export const toFiniteNumber = (val: any, fallback = 0): number => {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
};

// ---- Delivery & Logistics recharge plans ----------------------------------
// Admin creates the plans (Settings > Delivery Plans); a partner buys one
// from the wallet. While it runs, delivery jobs are paid out whole.
export interface DeliveryPlan {
  id: string;
  name: string;
  days: number;
  price: number;
}

export interface DeliveryPlanStatus {
  active: boolean;
  name: string | null;
  expiresAt: string | null;
}

// When this partner's plan ends (0 = no plan). Kept here so the payout
// shown on every job card can take it into account without each screen
// passing it down. Set whenever the plan is loaded or bought.
let deliveryPlanActiveUntil = 0;
const rememberDeliveryPlan = (current: DeliveryPlanStatus | null | undefined) => {
  const until = current?.active && current.expiresAt ? new Date(current.expiresAt).getTime() : 0;
  deliveryPlanActiveUntil = Number.isFinite(until) ? until : 0;
};

export const getDeliveryPlans = async (workerId: string): Promise<{ plans: DeliveryPlan[]; current: DeliveryPlanStatus; walletBalance: number }> => {
  const response = await api.get(`/api/workers/${workerId}/delivery-plan`);
  const data = response.data || {};
  const current: DeliveryPlanStatus = data.current || { active: false, name: null, expiresAt: null };
  rememberDeliveryPlan(current);
  return {
    plans: (Array.isArray(data.plans) ? data.plans : []).map((p: any) => ({ id: String(p.id), name: String(p.name), days: Number(p.days) || 0, price: Number(p.price) || 0 })),
    current,
    walletBalance: Number(data.walletBalance) || 0,
  };
};

export const purchaseDeliveryPlan = async (workerId: string, planId: string): Promise<{ walletBalance: number; current: DeliveryPlanStatus }> => {
  const response = await api.post(`/api/workers/${workerId}/delivery-plan/purchase`, { planId });
  rememberDeliveryPlan(response.data?.current);
  return { walletBalance: Number(response.data?.walletBalance) || 0, current: response.data.current };
};

// The delivery vehicles, by service name: the same list the server uses to
// decide which jobs a plan covers.
const DELIVERY_SERVICE_NAMES = ['2 wheeler', '3 wheeler', 'mini truck', 'truck', '14ft truck (pro)', '20ft container (max)'];
const isDeliveryJob = (b: any): boolean => {
  const name = String(b?.subcategory?.name || b?.subcategoryId?.name || b?.serviceName || '').trim().toLowerCase();
  return DELIVERY_SERVICE_NAMES.includes(name);
};

// Any parcel delivery booking: one of the delivery vehicles, or anything
// under the Delivery & Logistics category.
export const isParcelDelivery = (b: any): boolean =>
  isDeliveryJob(b) || b?.subcategory?.categoryId === 'delivery-logistics';

// What the customer pays for the booking — the same price the customer app
// shows. Partner screens show this next to getNetWorkerPayout (what the
// partner receives) so both apps agree on the job's price.
export const getCustomerTotal = (b: any): number => {
  if (!b) return 0;
  const raw = b.totalAmount !== undefined ? b.totalAmount : (b.amount !== undefined ? b.amount : (b.subcategory?.price || 0));
  return Math.max(0, Number(toFiniteNumber(raw, 0).toFixed(2)));
};

export const getNetWorkerPayout = (b: any): number => {
  if (!b) return 0;
  // A delivery job on a recharge plan pays the whole fare. A finished job
  // says so itself (the server marks it); one still open is covered when
  // the plan is running now.
  const onPlan = b.zeroCommission === true ||
    (b.status !== 'Completed' && b.status !== 'Cancelled' && isDeliveryJob(b) && deliveryPlanActiveUntil > Date.now());
  // The charge for the customer's payment method (admin: Settings >
  // Payments) is on top of the price and stays with Needs2U, as the server
  // pays out (backend/src/routes/workers.ts).
  const paymentCharge = toFiniteNumber(b.paymentFee, 0);
  if (onPlan) {
    const fare = toFiniteNumber(b.totalAmount !== undefined ? b.totalAmount : b.amount, 0) - paymentCharge;
    return Math.max(0, Number(fare.toFixed(2)));
  }
  const rawAmt = b.totalAmount !== undefined ? b.totalAmount : (b.amount !== undefined ? b.amount : (b.subcategory?.price || 0));
  const gross = toFiniteNumber(rawAmt, 0);
  if (gross <= 0) return 0;

  const gstRate = toFiniteNumber(b.subcategory?.gstRate !== undefined ? b.subcategory.gstRate : b.gstRate, 0);
  const convenienceRate = toFiniteNumber(b.subcategory?.convenienceRate !== undefined ? b.subcategory.convenienceRate : b.convenienceRate, 0);
  const platformFeeRate = toFiniteNumber(b.subcategory?.platformFee !== undefined ? b.subcategory.platformFee : b.platformFee, 0);

  const gst = toFiniteNumber(b.gstAmount !== undefined ? b.gstAmount : gross * (gstRate / 100), 0);
  const conv = toFiniteNumber(b.convenienceFee !== undefined ? b.convenienceFee : gross * (convenienceRate / 100), 0);
  const ins = toFiniteNumber(b.insuranceFee, 0);
  const platform = toFiniteNumber(b.platformFee !== undefined ? b.platformFee : gross * (platformFeeRate / 100), 0);
  // priorityFee is deliberately NOT added here — verified against
  // customerapp/src/screens/BookingScreen.tsx's own totals math
  // (`finalAmount = baseAmount + ... + priorityFee`), which is exactly what
  // gets sent as `totalAmount` and stored as-is for a regular booking (see
  // backend/src/routes/bookings.ts — `finalTotalAmount` only gets
  // recalculated, dropping priorityFee, for the much narrower property-
  // visit path). So `gross` here already includes the tip for the common
  // case; adding it again would double-count it and overpay the worker.
  // additionalCharges (material costs entered at job completion) is NOT
  // added either: the backend adds it into totalAmount when the job is
  // completed, and credits the wallet with totalAmount minus fees (see
  // backend/src/routes/workers.ts). Adding it here again overstated every
  // finished job that had material charges.
  const net = gross - gst - conv - ins - platform - paymentCharge;
  const safeNet = Number.isFinite(net) ? net : gross;
  return Math.max(0, Number(safeNet.toFixed(2)));
};

// Profile Update API
export const updateWorkerProfile = async (workerId: string, profileData: any) => {
  // Plain fetch(), not the `api` axios instance — its Authorization
  // interceptor doesn't apply here, so this needs its own header now that
  // PUT /api/workers/:id requires auth.
  const res = await fetch(`${API_URL}/api/workers/${workerId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
    body: JSON.stringify(profileData)
  });
  if (!res.ok) throw new Error('Failed to update profile');
  const resData = await res.json();
  const workerObj = resData?.worker || resData?.data || resData || {};
  return {
    ...workerObj,
    _id: workerObj._id || workerObj.id || workerId,
    avatar: normalizeAvatar(workerObj.avatar || profileData.avatar || ''),
  };
};

// Generic Image Upload Helper — uploads directly to Supabase Storage, the
// same bucket customerapp/admin already use, so worker photos (avatar, KYC
// docs, job proof, vehicle/RC) survive backend redeploys. The backend's own
// /api/upload writes to local disk on Railway, which is wiped on every
// redeploy (see backend/src/server.ts's UPLOADS_DIR comment) — that endpoint
// is no longer used here for the same reason customerapp moved off it.
export const uploadImage = async (uri: string): Promise<string> => {
  if (!uri) return '';
  if (uri.startsWith('http://') || uri.startsWith('https://')) {
    return resolveImageUrl(uri) || uri;
  }

  const filename = uri.split('/').pop()?.split('?')[0] || `upload-${Date.now()}.jpg`;
  const extMatch = /\.(\w+)$/.exec(filename);
  const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
  // KYC document uploads (Aadhaar/PAN/license scans) can now be PDFs, not
  // just photos — this used to always assume `image/${ext}`, which mislabels
  // a PDF as "image/pdf" and can make some viewers refuse to render it.
  const contentType = ext === 'pdf' ? 'application/pdf' : `image/${ext === 'jpg' ? 'jpeg' : ext}`;
  const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  let uploadBody: ArrayBuffer | Blob;
  if (Platform.OS === 'web') {
    const response = await fetch(uri);
    uploadBody = await response.blob();
  } else {
    // expo-file-system's File.arrayBuffer(), not fetch(uri).then(r => r.blob())
    // — React Native's Blob polyfill from fetch() is known to produce blobs
    // Supabase's upload() silently mishandles (uploads succeed but land
    // empty/corrupt). See customerapp/src/api/client.ts for the same fix.
    const file = new File(uri);
    uploadBody = await file.arrayBuffer();
  }

  const { error } = await supabase.storage.from('images').upload(path, uploadBody, { contentType });
  if (error) throw error;
  const { data } = supabase.storage.from('images').getPublicUrl(path);
  return data.publicUrl;
};

export const getCategories = async () => {
  const response = await api.get('/api/categories');
  return response.data;
};

export const getSubcategories = async () => {
  const response = await api.get('/api/categories/subcategories/all');
  return response.data;
};

export const updateWorkerPushToken = async (workerId: string, token: string | null) => {
  const response = await api.post(`/api/workers/${workerId}/push-token`, { token });
  return response.data;
};
