import { getDistanceFromLatLonInKm } from '../utils/geo';

// Partners are offered, shown and allowed to take only jobs within this
// distance of where they are: the new-job alert (routes/bookings.ts), the
// Available Jobs list and accepting a job (routes/workers.ts) all use it.
// A job or a partner whose position is not known is never matched, as it
// could be anywhere. Admin assigning a partner by hand is not limited.
export const JOB_RADIUS_KM = 5;

type Point = { lat?: unknown; lng?: unknown };

// A usable coordinate, from a number or a numeric string; null otherwise.
export const coordinate = (value: unknown): number | null => {
  const n = typeof value === 'string' && value.trim() ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};

// Both coordinates, in range, and not 0,0 (an empty value sent as zeros).
const position = (p: Point | null | undefined): { lat: number; lng: number } | null => {
  const lat = coordinate(p?.lat);
  const lng = coordinate(p?.lng);
  if (lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
  return { lat, lng };
};

export const hasPosition = (p: Point | null | undefined) => position(p) !== null;

// Kilometres between a job and a partner, to one decimal; null if either
// position is not known.
export const jobDistanceKm = (job: Point | null | undefined, partner: Point | null | undefined): number | null => {
  const a = position(job);
  const b = position(partner);
  if (!a || !b) return null;
  return Math.round(getDistanceFromLatLonInKm(a.lat, a.lng, b.lat, b.lng) * 10) / 10;
};

export const withinJobRadius = (job: Point | null | undefined, partner: Point | null | undefined) => {
  const km = jobDistanceKm(job, partner);
  return km !== null && km <= JOB_RADIUS_KM;
};

// Where a partner is: the position the app sent with this request if it
// sent one, otherwise the last one saved.
export const partnerPosition = (sent: Point, saved: Point): { lat: number; lng: number } | null =>
  position(sent) || position(saved);
