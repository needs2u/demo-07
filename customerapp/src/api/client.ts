import axios from 'axios';
import { Platform } from 'react-native';

import Constants from 'expo-constants';

const getBaseURL = () => {
  return 'https://backend-production-e4c3.up.railway.app';
};

export const SOCKET_URL = getBaseURL();
const BASE_URL = `${SOCKET_URL}/api`;

export const resolveImageUrl = (url?: string | null) => {
  if (!url || url.startsWith('blob:')) {
    return 'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=600';
  }
  let resolved = url;
  if (url.includes('localhost')) {
    const host = SOCKET_URL.replace('http://', '').split(':')[0];
    resolved = url.replace('localhost', host);
  }

  // Already a fully-qualified URL pointing at a different host entirely
  // (e.g. Supabase Storage) — leave it alone. The "uploads/" rewrite below
  // exists only for legacy paths that point back at this backend's own
  // /uploads route; blindly applying it to ANY url containing that
  // substring corrupted real external URLs whose bucket/object path also
  // happens to contain "uploads/" (which Supabase's does, since the
  // storage bucket itself is named "uploads").
  const backendHost = SOCKET_URL.replace(/^https?:\/\//, '');
  if (/^https?:\/\//.test(resolved) && !resolved.includes(backendHost)) {
    return resolved;
  }

  if (resolved.includes('uploads/')) {
    const relativePath = resolved.substring(resolved.indexOf('uploads/'));
    return `${SOCKET_URL}/${relativePath}`;
  }
  if (SOCKET_URL.startsWith('https://') && resolved.startsWith('http://')) {
    resolved = resolved.replace('http://', 'https://');
  }
  return resolved;
};

const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 10000, // 10 seconds timeout
  headers: {
    'Content-Type': 'application/json',
  },
});

// Response interceptor to catch invalid/expired tokens and auto-logout
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response && (error.response.status === 401 || error.response.status === 403)) {
      console.warn('[API Interceptor] Token is invalid or expired. Triggering auto-logout...');
      try {
        const { useStore } = require('../store/useStore');
        useStore.getState().logout();
      } catch (e) {
        console.error('Failed to execute auto-logout in interceptor:', e);
      }
    }
    return Promise.reject(error);
  }
);

export const setAuthToken = (token: string | null) => {
  if (token) {
    apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    delete apiClient.defaults.headers.common['Authorization'];
  }
};

export const uploadImage = async (uri: string): Promise<string> => {
  if (!uri) return '';
  if (uri.startsWith('http://') || uri.startsWith('https://')) {
    return uri;
  }

  try {
    const formData = new FormData();
    const filename = uri.split('/').pop() || 'upload.jpg';
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1]}` : 'image/jpeg';

    if (Platform.OS === 'web') {
      const response = await fetch(uri);
      const blob = await response.blob();
      const file = new File([blob], filename, { type });
      formData.append('image', file);
    } else {
      // @ts-ignore
      formData.append('image', {
        uri: Platform.OS === 'android' ? uri : uri.replace('file://', ''),
        name: filename,
        type,
      });
    }

    const res = await fetch(`${SOCKET_URL}/api/upload`, {
      method: 'POST',
      body: formData,
    });

    if (!res.ok) {
      throw new Error(`Upload failed with status ${res.status}`);
    }

    const data = await res.json();
    return data.url;
  } catch (e: any) {
    console.error("fetch FormData upload failed:", e?.message);
    throw e;
  }
};

export default apiClient;
