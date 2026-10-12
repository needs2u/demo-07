import express, { Response } from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { getRoadDistanceKm, isValidLatLng } from '../lib/routeDistance';

const router = express.Router();

// GET /api/maps/road-distance?fromLat=..&fromLng=..&toLat=..&toLng=..
//
// The driving distance between a pickup and a drop, for the delivery fare.
// Asked through the server so Google's key (GOOGLE_ROUTES_API_KEY) stays
// here. Signed-in users only: every answer from Google is billed.
//
// Always answers 200 with { distanceKm } or { distanceKm: null, reason }:
// the app falls back to the direct distance when there is no road distance,
// so "none available" is an ordinary answer, not an error.
router.get('/road-distance', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  const origin = { latitude: Number(req.query.fromLat), longitude: Number(req.query.fromLng) };
  const destination = { latitude: Number(req.query.toLat), longitude: Number(req.query.toLng) };
  if (!isValidLatLng(origin) || !isValidLatLng(destination)) {
    res.status(400).json({ message: 'fromLat, fromLng, toLat and toLng are required.' });
    return;
  }

  const result = await getRoadDistanceKm(origin, destination);
  if (result.ok) {
    // ?path=1 also returns the route itself, for drawing it on a map. It is
    // left out otherwise: the fare only needs the distance.
    res.json(req.query.path === '1'
      ? { distanceKm: result.distanceKm, durationSeconds: result.durationSeconds, polyline: result.polyline }
      : { distanceKm: result.distanceKm });
    return;
  }
  res.json({ distanceKm: null, reason: result.reason });
});

export default router;
