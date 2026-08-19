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
