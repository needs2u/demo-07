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
  let resolved = url;
  if (url.includes('localhost') || url.includes('127.0.0.1')) {
    const host = BASE_URL.replace('http://', '').replace('https://', '').split(':')[0];
    resolved = url.replace('localhost', host).replace('127.0.0.1', host);
  } else if (url.includes('/uploads/')) {
    const filename = url.substring(url.lastIndexOf('/uploads/'));
    resolved = `${BASE_URL}${filename}`;
  }
  if (BASE_URL.startsWith('https://') && resolved.startsWith('http://')) {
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
  const response = await api.get(`/api/workers/${workerId}/earnings`);
  return response.data;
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

export const getWorkerProfile = async (workerId: string) => {
  const response = await api.get(`/api/workers/${workerId}`);
  return response.data;
};

// Profile Update API
export const updateWorkerProfile = async (workerId: string, profileData: any) => {
  // Use fetch to bypass Axios interceptor bug on errors
  const res = await fetch(`${API_URL}/api/workers/${workerId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(profileData)
  });
  if (!res.ok) throw new Error('Failed to update profile');
  return res.json();
};

// Generic Image Upload Helper
export const uploadImage = async (uri: string): Promise<string> => {
  if (!uri) return '';
  if (uri.startsWith('http://') || uri.startsWith('https://')) {
    return uri;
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
    return data.url;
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
      return data.url;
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
