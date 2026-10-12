import { useEffect, useState } from 'react';
import apiClient from '../api/client';

// The route by road between two points, for drawing on a map.
//
// It comes from our own server (GET /maps/road-distance?path=1), which asks
// Google and keeps Google's key there. Each answer from Google is billed, so
// answers are remembered while the app is open, and a moving start point
// (a partner on the way) is rounded to about 100 m so the route is not asked
// for again on every small movement.
//
// When there is no route (no signal, Google has none, an older server) the
// result is null and the map draws no line. A straight line between the two
// points is never drawn in its place: it would show a way that does not exist.

export interface MapPoint {
  latitude: number;
  longitude: number;
}

export interface RoadRoute {
  points: MapPoint[];
  distanceKm: number | null;
  durationSeconds: number | null;
}

// Google's "encoded polyline" format: a compact string of the route's points.
export const decodePolyline = (encoded: string): MapPoint[] => {
  const points: MapPoint[] = [];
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

const isPoint = (p: Partial<MapPoint> | null | undefined): p is MapPoint =>
  !!p && typeof p.latitude === 'number' && typeof p.longitude === 'number' && Number.isFinite(p.latitude) && Number.isFinite(p.longitude);

const answers = new Map<string, RoadRoute | null>();
const inFlight = new Map<string, Promise<RoadRoute | null>>();

const fetchRoadRoute = (from: MapPoint, to: MapPoint, key: string): Promise<RoadRoute | null> => {
  if (answers.has(key)) return Promise.resolve(answers.get(key) ?? null);
  const running = inFlight.get(key);
  if (running) return running;

  const request = apiClient
    .get('/maps/road-distance', { params: { fromLat: from.latitude, fromLng: from.longitude, toLat: to.latitude, toLng: to.longitude, path: 1 } })
    .then((res) => {
      const encoded = typeof res.data?.polyline === 'string' ? res.data.polyline : '';
      const points = encoded ? decodePolyline(encoded) : [];
      const km = Number(res.data?.distanceKm);
      const seconds = Number(res.data?.durationSeconds);
      const route: RoadRoute | null = points.length >= 2
        ? { points, distanceKm: km > 0 ? km : null, durationSeconds: seconds > 0 ? seconds : null }
        : null;
      // "No route" is remembered too; a failed request (below) is not, so it
      // is tried again next time.
      answers.set(key, route);
      return route;
    })
    .catch(() => null)
    .finally(() => {
      inFlight.delete(key);
    });
  inFlight.set(key, request);
  return request;
};

// `fromDecimals`: how finely the start point is told apart. 3 (about 100 m)
// for a start that moves, 4 (about 10 m) for one that does not.
export const useRoadRoute = (
  from: Partial<MapPoint> | null | undefined,
  to: Partial<MapPoint> | null | undefined,
  fromDecimals = 4,
): RoadRoute | null => {
  const key = isPoint(from) && isPoint(to)
    ? `${from.latitude.toFixed(fromDecimals)},${from.longitude.toFixed(fromDecimals)}>${to.latitude.toFixed(4)},${to.longitude.toFixed(4)}`
    : '';
  const [route, setRoute] = useState<RoadRoute | null>(key ? answers.get(key) ?? null : null);

  useEffect(() => {
    if (!key || !isPoint(from) || !isPoint(to)) {
      setRoute(null);
      return;
    }
    let cancelled = false;
    // While the next stretch loads, the route already on screen stays.
    if (answers.has(key)) setRoute(answers.get(key) ?? null);
    fetchRoadRoute(from, to, key).then((answer) => {
      if (!cancelled && answer) setRoute(answer);
      else if (!cancelled && answers.has(key)) setRoute(null);
    });
    return () => {
      cancelled = true;
    };
    // `key` stands for both points.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return route;
};
