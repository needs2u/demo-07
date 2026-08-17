import axios from 'axios';
import { Platform } from 'react-native';

import Constants from 'expo-constants';

const getBaseURL = () => {
  return 'https://backend-production-e4c3.up.railway.app';
};

export const SOCKET_URL = getBaseURL();
const BASE_URL = `${SOCKET_URL}/api`;

export const resolveImageUrl = (url?: string | null) => {
  if (!url) return null;
  let resolved = String(url).trim().replace(/\\/g, '/');
  if (!resolved || resolved === 'null' || resolved === 'undefined') return null;

  if (resolved.startsWith('data:') || resolved.startsWith('file:') || resolved.startsWith('content:')) {
    return resolved;
  }

  if (resolved.includes('uploads/')) {
    const relativePath = resolved.substring(resolved.indexOf('uploads/'));
    return `${SOCKET_URL}/${relativePath}`;
  }

  if (!resolved.startsWith('http://') && !resolved.startsWith('https://')) {
    const cleanPath = resolved.startsWith('/') ? resolved : `/${resolved}`;
    return `${SOCKET_URL}${cleanPath}`;
  }

  if (resolved.includes('localhost') || resolved.includes('127.0.0.1') || resolved.includes('10.0.2.2')) {
    resolved = resolved.replace(/http:\/\/[^/]+/g, SOCKET_URL);
  }

  if (SOCKET_URL.startsWith('https://') && resolved.startsWith('http://') && !resolved.includes('192.168.')) {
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

    // @ts-ignore
    formData.append('image', {
      uri: Platform.OS === 'android' ? uri : uri.replace('file://', ''),
      name: filename,
      type,
    });

    const res = await fetch(`${SOCKET_URL}/api/upload`, {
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
    console.error("fetch FormData upload failed:", e?.message);
    throw e;
  }
};

export default apiClient;
