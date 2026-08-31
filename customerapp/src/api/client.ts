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

// Requests a resized/compressed rendition from Supabase Storage's image
// transformation endpoint instead of downloading the full original (some of
// which run 200-350KB for a thumbnail-sized list item). Falls back to the
// plain resolved URL for any host/path that isn't a Supabase storage object
// (backend-hosted /uploads images, local assets, etc. have no transform
// endpoint available).
export const resolveThumbnailUrl = (url?: string | null, size = 200) => {
  const resolved = resolveImageUrl(url);
  if (!resolved) return null;
  const marker = '/storage/v1/object/public/';
  if (!resolved.includes(marker)) return resolved;
  const transformed = resolved.replace(marker, '/storage/v1/render/image/public/');
  const separator = transformed.includes('?') ? '&' : '?';
  return `${transformed}${separator}width=${size}&height=${size}&resize=cover&quality=75`;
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
      uri: uri,
      name: filename,
      type,
    });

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
