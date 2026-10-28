// Worker records carry a passwordHash field (see routes/workers.ts) that must
// never be echoed back in an API response. Every handler that serializes a
// Worker — directly or nested under booking.worker / booking.workerId — must
// route it through one of these before calling res.json().

export function sanitizeWorker<T extends { passwordHash?: string | null } | null | undefined>(
  worker: T
): Omit<NonNullable<T>, 'passwordHash'> | null | undefined {
  if (!worker) return worker as null | undefined;
  const { passwordHash, ...rest } = worker as NonNullable<T>;
  return rest;
}

export function sanitizeBookingWorker<T extends { worker?: any }>(booking: T): T {
  if (!booking || !('worker' in booking) || !booking.worker) return booking;
  return { ...booking, worker: sanitizeWorker(booking.worker) };
}

// A partner's details that only the partner themselves and admins may see.
// The booking's customer still gets the partner's name, photo, phone (to
// call them) and location; GET /workers and GET /workers/:id are public and
// get none of the contact details (see publicWorker).
const CUSTOMER_HIDDEN_FIELDS = ['passwordHash', 'walletBalance', 'address', 'dob', 'expoPushToken', 'deliveryPlanName', 'deliveryPlanExpiresAt', 'isDeleted', 'deletedAt', 'permanentDeleteAt'] as const;
const PUBLIC_HIDDEN_FIELDS = [...CUSTOMER_HIDDEN_FIELDS, 'email', 'phone', 'qrCode'] as const;

const without = (worker: Record<string, any>, fields: readonly string[]) => {
  const rest: Record<string, any> = { ...worker };
  for (const field of fields) delete rest[field];
  return rest;
};

// For the customer of a booking.
export function customerFacingWorker<T extends Record<string, any> | null | undefined>(worker: T): Omit<NonNullable<T>, typeof CUSTOMER_HIDDEN_FIELDS[number]> | null | undefined {
  if (!worker) return worker as null | undefined;
  return without(worker, CUSTOMER_HIDDEN_FIELDS) as any;
}

// Rounded to 2 decimal places (about 1 km): enough for the "x km away" the
// customer app shows, without giving away where a partner is or lives.
const roughCoordinate = (value: unknown) => (typeof value === 'number' ? Math.round(value * 100) / 100 : value);

// For anyone, signed in or not (the customer app's partner lists).
export function publicWorker<T extends Record<string, any>>(worker: T): Omit<T, typeof PUBLIC_HIDDEN_FIELDS[number]> {
  const rest = without(worker, PUBLIC_HIDDEN_FIELDS);
  if ('lat' in rest) rest.lat = roughCoordinate(rest.lat);
  if ('lng' in rest) rest.lng = roughCoordinate(rest.lng);
  return rest as any;
}

// What a live status update says about the partner. These go out over the
// socket and used to carry the whole partner record, password hash included.
export const workerSummary = (worker: { id: string; name?: string | null; avatar?: string | null; rating?: number | null } | null | undefined) =>
  worker ? { id: worker.id, _id: worker.id, name: worker.name, avatar: worker.avatar, rating: worker.rating } : null;
