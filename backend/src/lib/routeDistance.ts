import fetch from 'node-fetch';

// Driving distance by road between two points, from Google's Routes API.
//
// The key is the server's own: GOOGLE_ROUTES_API_KEY (a Railway variable).
// It never goes to the phone, and it is separate from the Android Maps key
// in the app, which stays restricted to drawing maps.
export const GOOGLE_ROUTES_API_KEY_NAME = 'GOOGLE_ROUTES_API_KEY';

const ROUTES_URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';
const TIMEOUT_MS = 8000;

export interface LatLng {
  latitude: number;
  longitude: number;
}

export type RoadDistanceResult =
  // `polyline` is the route itself (Google's encoded form), for drawing it.
  | { ok: true; distanceKm: number; cached: boolean; polyline: string | null; durationSeconds: number | null }
  // `reason` is for logs and for the caller to tell "not set up" from "Google said no".
  | { ok: false; reason: 'not_configured' | 'refused' | 'no_route' | 'unreachable'; detail?: string };

export const isValidLatLng = (point: Partial<LatLng> | null | undefined): point is LatLng =>
  !!point &&
  Number.isFinite(point.latitude) && Number.isFinite(point.longitude) &&
  Math.abs(point.latitude as number) <= 90 && Math.abs(point.longitude as number) <= 180;

// The same pickup/drop pair is asked for several times while a customer
// moves through the delivery steps, and each answer from Google is billed.
// Answers are kept for a while, keyed by the points rounded to about 11 m.
const CACHE_TTL_MS = 30 * 60 * 1000;
const CACHE_MAX = 2000;
const cache = new Map<string, { distanceKm: number; polyline: string | null; durationSeconds: number | null; at: number }>();
const cacheKey = (a: LatLng, b: LatLng) =>
  [a.latitude, a.longitude, b.latitude, b.longitude].map((n) => n.toFixed(4)).join(',');

type FetchLike = (url: string, init: any) => Promise<{ ok: boolean; status: number; json: () => Promise<any>; text: () => Promise<string> }>;

export const getRoadDistanceKm = async (
  origin: LatLng,
  destination: LatLng,
  // Replaceable in tests; the real one in normal use.
  fetchImpl: FetchLike = fetch as unknown as FetchLike,
): Promise<RoadDistanceResult> => {
  const apiKey = (process.env[GOOGLE_ROUTES_API_KEY_NAME] || '').trim();
  if (!apiKey) return { ok: false, reason: 'not_configured' };

  const key = cacheKey(origin, destination);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return { ok: true, distanceKm: hit.distanceKm, polyline: hit.polyline, durationSeconds: hit.durationSeconds, cached: true };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(ROUTES_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline',
      },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: origin.latitude, longitude: origin.longitude } } },
        destination: { location: { latLng: { latitude: destination.latitude, longitude: destination.longitude } } },
        travelMode: 'DRIVE',
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      // Google's own words, without the key: why it said no.
      const detail = `HTTP ${res.status} ${body.slice(0, 300).replace(/\s+/g, ' ')}`;
      console.warn('Google Routes API refused the road distance request:', detail);
      return { ok: false, reason: 'refused', detail };
    }
    const data = await res.json();
    const meters = Number(data?.routes?.[0]?.distanceMeters);
    if (!(meters > 0)) return { ok: false, reason: 'no_route' };

    // One decimal, and never under 1 km: the same rounding the app uses.
    const distanceKm = Math.max(1, Math.round(meters / 100) / 10);
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
    const encoded = data?.routes?.[0]?.polyline?.encodedPolyline;
    const polyline = typeof encoded === 'string' && encoded ? encoded : null;
    // Google gives the time as "123s".
    const seconds = parseInt(String(data?.routes?.[0]?.duration || ''), 10);
    const durationSeconds = Number.isFinite(seconds) && seconds > 0 ? seconds : null;
    cache.set(key, { distanceKm, polyline, durationSeconds, at: Date.now() });
    return { ok: true, distanceKm, polyline, durationSeconds, cached: false };
  } catch (err: any) {
    console.warn('Google Routes API could not be reached:', err?.message || err);
    return { ok: false, reason: 'unreachable', detail: String(err?.message || err) };
  } finally {
    clearTimeout(timer);
  }
};
