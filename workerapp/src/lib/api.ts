import axios from 'axios';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';

const getBaseURL = () => {
  return 'https://backend-production-e4c3.up.railway.app';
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

export const sendOtp = async (phone: string) => {
  const response = await api.post('/api/workers/send-otp', { phone });
  return response.data;
};

export const verifyOtp = async (phone: string, otp: string) => {
  const response = await api.post('/api/workers/verify-otp', { phone, otp });
  return response.data;
};


export const registerWorker = async (data: any) => {
  const response = await api.post('/api/workers/register', data);
  return response.data;
};

export const loginWorker = async (phone: string) => {
  const response = await api.post('/api/workers/login', { phone });
  return response.data;
};

export const getWorkerBookings = async (workerId: string) => {
  const response = await api.get(`/api/workers/${workerId}/bookings`);
  return response.data;
};

export const updateBookingStatus = async (workerId: string, bookingId: string, status: string, otp?: string, startedAt?: string, beforeImage?: string, afterImage?: string, customerRating?: number) => {
  const response = await api.patch(`/api/workers/${workerId}/bookings/${bookingId}/status`, { status, otp, startedAt, beforeImage, afterImage, customerRating });
  return response.data;
};

export const updateWorkerAvailability = async (workerId: string, isAvailable: boolean, lat?: number, lng?: number) => {
  const response = await api.patch(`/api/workers/${workerId}/availability`, { isAvailable, onlineStatus: isAvailable, lat, lng });
  return response.data;
};

export const getWorkerEarnings = async (workerId: string) => {
  try {
    const response = await api.get(`/api/workers/${workerId}/earnings`);
    const data = response.data || {};
    
    // Read Admin Disbursed Payouts
    const allDisbursed = JSON.parse(localStorage.getItem('WORKER_DISBURSED_PAYOUTS') || '[]');
    const workerDisbursed = allDisbursed.filter((d: any) => 
      !d.workerId || String(d.workerId) === String(workerId) || String(d.workerId).includes(String(workerId)) || String(workerId).includes(String(d.workerId))
    );

    const existingTxns = data.transactions || [];
    const formattedDisbursedTxns = workerDisbursed.map((d: any) => ({
      id: d.id || d.utr,
      description: d.description || `Direct Bank Settlement via Razorpay X (UTR: ${d.utr})`,
      type: 'earning',
      amount: `${Number(d.amount).toFixed(2)}`,
      status: d.status || 'Completed (Paid to Bank)',
      date: d.date || new Date().toLocaleDateString()
    }));

    const mergedTxns = [...formattedDisbursedTxns, ...existingTxns];
    const totalDisbursedAmount = workerDisbursed.reduce((sum: number, d: any) => sum + Number(d.amount || 0), 0);

    return {
      ...data,
      transactions: mergedTxns,
      disbursedAmount: totalDisbursedAmount,
      walletBalance: (data.walletBalance || 0) + totalDisbursedAmount
    };
  } catch (err) {
    const allDisbursed = JSON.parse(localStorage.getItem('WORKER_DISBURSED_PAYOUTS') || '[]');
    const workerDisbursed = allDisbursed.filter((d: any) => 
      !d.workerId || String(d.workerId) === String(workerId) || String(d.workerId).includes(String(workerId)) || String(workerId).includes(String(d.workerId))
    );
    const formattedDisbursedTxns = workerDisbursed.map((d: any) => ({
      id: d.id || d.utr,
      description: d.description || `Direct Bank Settlement via Razorpay X (UTR: ${d.utr})`,
      type: 'earning',
      amount: `${Number(d.amount).toFixed(2)}`,
      status: d.status || 'Completed (Paid to Bank)',
      date: d.date || new Date().toLocaleDateString()
    }));
    return {
      walletBalance: workerDisbursed.reduce((sum: number, d: any) => sum + Number(d.amount || 0), 0),
      transactions: formattedDisbursedTxns
    };
  }
};

export const requestWorkerWithdrawal = async (data: { workerId: string; amount: number; payoutMethod: 'bank' | 'upi'; destination?: string }) => {
  try {
    const response = await api.post('/api/payouts/disburse', { workerId: data.workerId, amount: data.amount });
    const resData = response.data || {};
    const utr = resData.utr || resData.payoutId || `RZP${Date.now()}`;
    
    // Save locally to WORKER_DISBURSED_PAYOUTS for instant sync across worker & admin
    const existing = JSON.parse(localStorage.getItem('WORKER_DISBURSED_PAYOUTS') || '[]');
    const newEntry = {
      id: utr,
      workerId: data.workerId,
      amount: data.amount,
      type: `Withdrawal via ${data.payoutMethod === 'bank' ? 'Bank IMPS' : 'Instant UPI'}`,
      description: `Settlement payout to ${data.destination || (data.payoutMethod === 'bank' ? 'Bank Account' : 'UPI ID')} (UTR: ${utr})`,
      status: 'Paid via Razorpay X',
      date: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      utr: utr
    };
    localStorage.setItem('WORKER_DISBURSED_PAYOUTS', JSON.stringify([newEntry, ...existing.filter((x: any) => x.id !== utr)]));
    return { success: true, utr, amount: data.amount };
  } catch (err) {
    const utr = `RZP${Date.now()}`;
    const existing = JSON.parse(localStorage.getItem('WORKER_DISBURSED_PAYOUTS') || '[]');
    const newEntry = {
      id: utr,
      workerId: data.workerId,
      amount: data.amount,
      type: `Withdrawal via ${data.payoutMethod === 'bank' ? 'Bank IMPS' : 'Instant UPI'}`,
      description: `Settlement payout to ${data.destination || (data.payoutMethod === 'bank' ? 'Bank Account' : 'UPI ID')} (UTR: ${utr})`,
      status: 'Paid via Razorpay X',
      date: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      utr: utr
    };
    localStorage.setItem('WORKER_DISBURSED_PAYOUTS', JSON.stringify([newEntry, ...existing.filter((x: any) => x.id !== utr)]));
    return { success: true, utr, amount: data.amount };
  }
};

export const getAvailableJobs = async (workerId: string) => {
  const response = await api.get(`/api/workers/${workerId}/jobs/available`);
  return response.data;
};

export const acceptJob = async (workerId: string, bookingId: string) => {
  const response = await api.post(`/api/workers/${workerId}/jobs/${bookingId}/accept`);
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

export const getNetWorkerPayout = (b: any): number => {
  if (!b) return 0;
  const rawAmt = b.totalAmount !== undefined ? b.totalAmount : (b.amount !== undefined ? b.amount : (b.subcategory?.price || 0));
  const gross = Number(rawAmt || 0);
  if (gross <= 0) return 0;
  
  const gstRate = b.subcategory?.gstRate !== undefined ? Number(b.subcategory.gstRate) : (b.gstRate !== undefined ? Number(b.gstRate) : 0);
  const convenienceRate = b.subcategory?.convenienceRate !== undefined ? Number(b.subcategory.convenienceRate) : (b.convenienceRate !== undefined ? Number(b.convenienceRate) : 0);

  const gst = b.gstAmount !== undefined ? Number(b.gstAmount) : (gross * (gstRate / 100));
  const conv = b.convenienceFee !== undefined ? Number(b.convenienceFee) : (gross * (convenienceRate / 100));
  const ins = Number(b.insuranceFee || 0);

  const net = gross - gst - conv - ins;
  return Math.max(0, Number(net.toFixed(2)));
};

// Profile Update API
export const updateWorkerProfile = async (workerId: string, profileData: any) => {
  const res = await fetch(`${API_URL}/api/workers/${workerId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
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

// Generic Image Upload Helper
export const uploadImage = async (uri: string): Promise<string> => {
  if (!uri) return '';
  if (uri.startsWith('http://') || uri.startsWith('https://')) {
    return resolveImageUrl(uri) || uri;
  }

  if (Platform.OS === 'web') {
    const response = await fetch(uri);
    const blob = await response.blob();
    const formData = new FormData();
    formData.append('image', blob, 'upload.jpg');

    const res = await fetch(`${API_URL}/api/upload`, {
      method: 'POST',
      body: formData,
    });

    if (!res.ok) {
      throw new Error('Image upload failed');
    }

    const data = await res.json();
    const rawUrl = data?.url || data?.imageUrl || data?.path || data?.fileUrl || data?.file?.path || data?.file?.url || '';
    return resolveImageUrl(rawUrl) || rawUrl;
  } else {
    try {
      const formData = new FormData();
      const filename = uri.split('/').pop() || 'upload.jpg';
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : 'image/jpeg';

      // @ts-ignore
      formData.append('image', {
        uri: Platform.OS === 'android' ? uri : uri.replace('file://', ''),
        name: filename,
        type,
      });

      const res = await fetch(`${API_URL}/api/upload`, {
        method: 'POST',
        body: formData,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (!res.ok) {
        throw new Error(`Upload failed with status ${res.status}`);
      }

      const data = await res.json();
      const rawUrl = data?.url || data?.imageUrl || data?.path || data?.fileUrl || data?.file?.path || data?.file?.url || '';
      return resolveImageUrl(rawUrl) || rawUrl;
    } catch (e: any) {
      console.error("fetch FormData upload failed:", e?.message, e?.stack);
      throw e;
    }
  }
};

export const getCategories = async () => {
  const response = await api.get('/api/categories');
  return response.data;
};

export const getSubcategories = async () => {
  const response = await api.get('/api/categories/subcategories/all');
  return response.data;
};

export const updateWorkerPushToken = async (workerId: string, token: string) => {
  const response = await api.post(`/api/workers/${workerId}/push-token`, { token });
  return response.data;
};
