import axios from 'axios';

import { File } from 'expo-file-system';
import { supabase } from '../lib/supabase';

// Local dev (`expo start`) reads .env; swap it for .env.testing/.env.production
// (or set EXPO_PUBLIC_API_URL directly) to point at a different backend.
// Production builds are pinned via eas.json's build-profile env either way.
const getBaseURL = () => {
  return process.env.EXPO_PUBLIC_API_URL || 'https://backend-production-e4c3.up.railway.app';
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
  // "localhost" (an upload made from the admin panel on a PC) means the
  // phone itself on a phone: point it at this app's backend instead.
  if (/^https?:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)(:\d+)?\//.test(resolved)) {
    resolved = resolved.replace(/^https?:\/\/[^/]+/, SOCKET_URL);
  }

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
export const resolveThumbnailUrl = (url?: string | null, width = 200, height = width, fit: 'cover' | 'contain' = 'cover') => {
  const resolved = resolveImageUrl(url);
  if (!resolved) return null;
  const marker = '/storage/v1/object/public/';
  if (!resolved.includes(marker)) return resolved;
  const transformed = resolved.replace(marker, '/storage/v1/render/image/public/');
  const separator = transformed.includes('?') ? '&' : '?';
  return `${transformed}${separator}width=${width}&height=${height}&resize=${fit}&quality=75`;
};

const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 10000, // 10 seconds timeout
  headers: {
    'Content-Type': 'application/json',
  },
});

export const googleLogin = async (accessToken: string) => {
  const response = await apiClient.post('/auth/google-login', { accessToken });
  return response.data;
};

// The signed-in customer's token, also sent when a socket connects: the
// server checks every live-tracking and chat event against it.
let currentToken: string | null = null;

// Sending an OTP waits on the SMS gateway (up to 15 s on the server, then an
// email fallback), so the usual 10 s gave up while the text was still on its
// way: the app said "could not send" and the SMS arrived anyway.
export const OTP_SEND_TIMEOUT_MS = 30000;

// No reply at all (timed out or offline), as opposed to the server saying
// no. For a code request that means it may still have been sent.
export const isNoReplyError = (err: any) => !!err && !err.response;

// For io(SOCKET_URL, { auth: socketAuth }). Read again on every reconnect.
export const socketAuth = (cb: (data: object) => void) => cb({ token: currentToken });

export const setAuthToken = (token: string | null) => {
  currentToken = token;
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

  const filename = uri.split('/').pop()?.split('?')[0] || `upload-${Date.now()}.jpg`;
  const extMatch = /\.(\w+)$/.exec(filename);
  const ext = extMatch ? extMatch[1] : 'jpg';
  // Documents (a business brochure, a file attached to a quote request) go
  // through here too; labelling a PDF "image/pdf" made it open as a broken
  // image instead of a document.
  const DOCUMENT_TYPES: Record<string, string> = {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };
  const contentType = DOCUMENT_TYPES[ext.toLowerCase()] || `image/${ext === 'jpg' ? 'jpeg' : ext}`;

  // Local development only (customerapp/.env): files go to the local
  // backend's own uploads folder instead of the live storage bucket. Release
  // builds never set this, so they always use Supabase as described below.
  if (process.env.EXPO_PUBLIC_LOCAL_UPLOADS === 'true') {
    const form = new FormData();
    form.append('image', { uri, name: filename, type: contentType } as any);
    const { data } = await apiClient.post('/upload', form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60000 });
    return data.url;
  }

  // Upload directly to Supabase Storage — the same bucket the admin panel
  // already uploads to — so images survive backend redeploys. There is
  // deliberately NO fallback to the backend's own /api/upload disk storage:
  // Railway wipes that local disk on every redeploy, so a "successful" disk
  // upload still silently dies later (confirmed: several existing
  // properties had dead railway.app/uploads/... URLs that displayed fine on
  // the uploader's own device from image cache, then 404'd as a broken/mock
  // image for every other viewer once the next deploy wiped the disk).
  // A real Supabase failure must surface as a thrown error so callers treat
  // the photo as failed, not as silently downgraded to a doomed URL.
  //
  // Uses expo-file-system's File.arrayBuffer() rather than
  // fetch(uri).then(r => r.blob()) — React Native's Blob polyfill from
  // fetch() is known to produce blobs Supabase's upload() silently
  // mishandles (uploads succeed but land empty/corrupt, or the whole call
  // rejects).
  const file = new File(uri);
  const arrayBuffer = await file.arrayBuffer();
  const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await supabase.storage.from('images').upload(path, arrayBuffer, { contentType });
  if (error) throw error;
  const { data } = supabase.storage.from('images').getPublicUrl(path);
  return data.publicUrl;
};

export default apiClient;
