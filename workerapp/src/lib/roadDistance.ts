import { useEffect, useState } from 'react';
import { api } from './api';

// The driving distance from the partner to a customer, in km.
//
// It comes from our own server (GET /api/maps/road-distance), which asks
// Google and keeps Google's key there. Every answer from Google is billed,
// so answers are remembered here for as long as the app is open, and the
// partner's own position is rounded to about 100 m: moving a few steps does
// not ask again.
//
// When there is no road distance (no signal, Google has no route, the
// server's key is not set) the caller keeps the direct distance it already
// had; nothing here throws.

export interface Point {
  lat: number;
  lng: number;
}

const answers = new Map<string, number | null>();
const inFlight = new Map<string, Promise<number | null>>();

const isPoint = (p: Partial<Point> | null | undefined): p is Point =>
  !!p && typeof p.lat === 'number' && typeof p.lng === 'number' && Number.isFinite(p.lat) && Number.isFinite(p.lng);

const keyOf = (from: Point, to: Point) =>
  `${from.lat.toFixed(3)},${from.lng.toFixed(3)}>${to.lat.toFixed(4)},${to.lng.toFixed(4)}`;

export const fetchRoadDistanceKm = (from: Point, to: Point): Promise<number | null> => {
  const key = keyOf(from, to);
  if (answers.has(key)) return Promise.resolve(answers.get(key) ?? null);
  const running = inFlight.get(key);
  if (running) return running;

  const request = api
    .get('/api/maps/road-distance', { params: { fromLat: from.lat, fromLng: from.lng, toLat: to.lat, toLng: to.lng }, timeout: 10000 })
    .then((res) => {
      const km = Number(res.data?.distanceKm);
      const answer = Number.isFinite(km) && km >= 0 ? km : null;
      // "No route" is remembered too; a failed request (below) is not, so
      // it is tried again next time.
      answers.set(key, answer);
      return answer;
    })
    .catch(() => null)
    .finally(() => {
      inFlight.delete(key);
    });
  inFlight.set(key, request);
  return request;
};

export interface RoadRoute {
  points: Array<{ latitude: number; longitude: number }>;
  distanceKm: number | null;
  durationSeconds: number | null;
}

// Google's "encoded polyline" format: a compact string of the route's points.
const decodePolyline = (encoded: string): RoadRoute['points'] => {
  const points: RoadRoute['points'] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    for (const axis of ['lat', 'lng'] as const) {
      let shift = 0;
      let result = 0;
      let byte = 0;
      do {
        byte = encoded.charCodeAt(index++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20 && index < encoded.length);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (axis === 'lat') lat += delta;
      else lng += delta;
    }
    points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return points;
};

const routes = new Map<string, RoadRoute>();

// The way by road to a place, for drawing on the map. null when the server
// has none to give; the caller then draws no line rather than a straight one.
export const fetchRoadRoute = async (from: Point, to: Point): Promise<RoadRoute | null> => {
  const key = keyOf(from, to);
  const known = routes.get(key);
  if (known) return known;
  try {
    const res = await api.get('/api/maps/road-distance', { params: { fromLat: from.lat, fromLng: from.lng, toLat: to.lat, toLng: to.lng, path: 1 }, timeout: 10000 });
    const encoded = typeof res.data?.polyline === 'string' ? res.data.polyline : '';
    const points = encoded ? decodePolyline(encoded) : [];
    if (points.length < 2) return null;
    const km = Number(res.data?.distanceKm);
    const seconds = Number(res.data?.durationSeconds);
    const route: RoadRoute = { points, distanceKm: km > 0 ? km : null, durationSeconds: seconds > 0 ? seconds : null };
    routes.set(key, route);
    return route;
  } catch {
    return null;
  }
};

// Road distance to one place. null until it is known (or when there is none).
export const useRoadDistanceKm = (from: Partial<Point> | null | undefined, to: Partial<Point> | null | undefined): number | null => {
  const key = isPoint(from) && isPoint(to) ? keyOf(from, to) : '';
  const [km, setKm] = useState<number | null>(key ? answers.get(key) ?? null : null);

  useEffect(() => {
    if (!key || !isPoint(from) || !isPoint(to)) {
      setKm(null);
      return;
    }
    let cancelled = false;
    setKm(answers.get(key) ?? null);
    fetchRoadDistanceKm(from, to).then((answer) => {
      if (!cancelled) setKm(answer);
    });
    return () => {
      cancelled = true;
    };
    // `key` stands for both points.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return km;
};

// Road distances to several places at once (the Jobs list), by id. Only the
// first `limit` are asked for, so a long list cannot run up a bill.
export const useRoadDistances = (
  from: Partial<Point> | null | undefined,
  places: Array<{ id: string; lat?: number | null; lng?: number | null }>,
  limit = 15,
): Record<string, number> => {
  const wanted = isPoint(from)
    ? places.filter((p) => isPoint(p as Partial<Point>)).slice(0, limit).map((p) => ({ id: p.id, to: { lat: p.lat as number, lng: p.lng as number } }))
    : [];
  const signature = isPoint(from) ? wanted.map((w) => `${w.id}:${keyOf(from, w.to)}`).join('|') : '';
  const [byId, setById] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!signature || !isPoint(from)) {
      setById({});
      return;
    }
    let cancelled = false;
    Promise.all(wanted.map((w) => fetchRoadDistanceKm(from, w.to).then((km) => [w.id, km] as const))).then((rows) => {
      if (cancelled) return;
      const next: Record<string, number> = {};
      rows.forEach(([id, km]) => {
        if (km !== null) next[id] = km;
      });
      setById(next);
    });
    return () => {
      cancelled = true;
    };
    // `signature` stands for the partner's position and every place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  return byId;
};
