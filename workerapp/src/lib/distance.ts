// Was duplicated identically in JobScreens.tsx and IncomingJobModal.tsx,
// and missing entirely from DashboardScreen.tsx/ActiveJobsScreen.tsx (which
// used hardcoded '15 mins' / '3.2 km' for every job instead) — one shared
// implementation so every screen computes real distance/ETA the same way.
export const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371; // Radius of the earth in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // Distance in km
};

// Assumes an average city driving speed of ~20 km/h (matches the estimate
// JobScreens.tsx's own dynamicJobs list already uses for pending jobs) —
// same formula, just shared so Dashboard/ActiveJobs stop hardcoding a
// fixed ETA regardless of actual distance.
export const estimateEtaMinutes = (distanceKm: number): number => {
  return Math.max(1, Math.round((distanceKm / 20) * 60));
};
