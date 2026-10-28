import { api } from "./api";

// The booking pages (Bookings, Category Bookings, Our Team Bookings) show
// every booking and re-read the list every 5 seconds. Fetching all of them
// each time made the server build a response of tens of MB every 5 s per
// open page, which could run it out of memory. Now the whole list is read
// on the first load and every few minutes (that also drops deleted bookings
// and picks up renamed customers or partners); in between, only the
// bookings changed since the last read are fetched and merged in. The pages
// get the same list either way.
const FULL_RELOAD_MS = 5 * 60 * 1000;
// Each poll also re-asks for the last 2 minutes before the newest change
// seen. The whole list is read in pages, so a booking made while it was
// being read can be missing from it while a later page holds a newer
// change; the overlap picks it up (and covers small clock differences
// between servers). Re-sent bookings just replace themselves.
const OVERLAP_MS = 2 * 60 * 1000;

type Booking = { id: string; createdAt: string; updatedAt: string; [key: string]: any };

let synced: { token: string | null; list: Booking[]; loadedAt: number; since: string } | null = null;

const newest = (list: Booking[], fallback = "") =>
  list.reduce((max, b) => (b.updatedAt > max ? b.updatedAt : max), fallback);

const currentToken = () => (typeof window !== "undefined" ? localStorage.getItem("admin_token") : null);

// Changed bookings are updated where they are; new ones go in by creation
// time, newest first (the server's order), so the list never reshuffles.
export const mergeChanges = (list: Booking[], changed: Booking[]): Booking[] => {
  const changedById = new Map(changed.map((b) => [b.id, b]));
  const merged = list.map((b) => changedById.get(b.id) ?? b);
  const known = new Set(list.map((b) => b.id));
  const added = changed.filter((b) => !known.has(b.id));
  for (const b of added) {
    const at = merged.findIndex((existing) => existing.createdAt < b.createdAt);
    merged.splice(at === -1 ? merged.length : at, 0, b);
  }
  return merged;
};

export const getBookingsSynced = async (): Promise<Booking[]> => {
  const token = currentToken();
  if (!synced || synced.token !== token || Date.now() - synced.loadedAt > FULL_RELOAD_MS || !synced.since) {
    const list: Booking[] = await api.getBookings();
    synced = { token, list, loadedAt: Date.now(), since: newest(list) };
    return list;
  }
  const changed: Booking[] = await api.getBookingsChangedSince(
    new Date(Date.parse(synced.since) - OVERLAP_MS).toISOString(),
  );
  if (changed.length === 0) return synced.list;
  const list = mergeChanges(synced.list, changed);
  synced = { ...synced, list, since: newest(changed, synced.since) };
  return list;
};
