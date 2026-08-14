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
  let resolved = url.trim().replace(/\\/g, '/');
  if (resolved.startsWith('data:') || resolved.startsWith('file:') || resolved.startsWith('content:')) {
    return resolved;
  }
  if (resolved.startsWith('/')) {
    resolved = `${SOCKET_URL}${resolved}`;
  } else if (!resolved.startsWith('http://') && !resolved.startsWith('https://')) {
    resolved = `${SOCKET_URL}/${resolved}`;
  }
  if (resolved.includes('localhost')) {
    const host = SOCKET_URL.replace('http://', '').replace('https://', '').split(':')[0];
    resolved = resolved.replace('localhost', host);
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
