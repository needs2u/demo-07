import * as Location from 'expo-location';

// Where the phone is right now. Callers must already hold the location
// permission.
//
// Every screen used to do this in three steps: a fix from the last minute,
// else ANY remembered fix however old, and only if the phone remembered
// nothing at all, a new reading — at "balanced" accuracy, which is
// network-based and can be hundreds of metres off. In practice the second
// step almost always answered, so "current location" was wherever the phone
// last happened to be seen, sometimes hours earlier and far away.
//
// Now: a recent, accurate fix is used if there is one (instant); otherwise a
// new GPS reading is taken. An old remembered fix is only a last resort when
// no new reading can be had in time (indoors with no signal, GPS off).

// How long to wait for a new reading before settling for less.
const FRESH_FIX_TIMEOUT_MS = 12000;
// A remembered fix this recent and this precise is as good as a new one.
const RECENT_FIX_MAX_AGE_MS = 30000;
const RECENT_FIX_MAX_ERROR_M = 50;

const withTimeout = <T,>(promise: Promise<T>, ms: number): Promise<T | null> =>
  Promise.race([
    promise.catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);

// Rejects when the phone cannot say where it is at all, the same way
// Location.getCurrentPositionAsync does, so callers' existing error handling
// ("could not determine your address") still applies.
export const getDeviceLocation = async (): Promise<Location.LocationObject> => {
  try {
    const recent = await Location.getLastKnownPositionAsync({
      maxAge: RECENT_FIX_MAX_AGE_MS,
      requiredAccuracy: RECENT_FIX_MAX_ERROR_M,
    });
    if (recent) return recent;
  } catch {
    // Fall through to a new reading.
  }

  // GPS-grade first; if that cannot lock in time (indoors), a network-based
  // reading is still today's position rather than a remembered one.
  const precise = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), FRESH_FIX_TIMEOUT_MS);
  if (precise) return precise;
  const coarse = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 6000);
  if (coarse) return coarse;

  const remembered = await Location.getLastKnownPositionAsync({}).catch(() => null);
  if (remembered) return remembered;
  throw new Error('Location unavailable');
};
