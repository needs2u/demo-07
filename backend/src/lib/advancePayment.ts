import prisma from '../prismaClient';

// Advance payment.
//
// Admin can make a service (Catalog > service, or one of its sub-services)
// need an advance: a set amount paid online when it is booked. It is off for
// every service until admin turns it on.
//
//   Paying online or by wallet   the whole bill is paid while booking, which
//                                already covers the advance. Nothing changes.
//   Cash on Delivery             the advance is paid online while booking and
//                                the rest is paid to the partner after the
//                                service. The booking keeps what was paid in
//                                advanceAmount, and its paymentStatus is
//                                'Advance Paid'.
//
// It is charged once for each service on a booking, not per unit of
// quantity: a cart booking that bundles several sub-services needs each
// one's advance. It is never more than the booking's own total.
export const ADVANCE_PAID = 'Advance Paid';

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

// The advance one service needs, from its resolved pricing (see
// resolveEffectivePricing in routes/bookings.ts, which applies a
// sub-service's own setting over its parent's). 0 = none.
export const resolveAdvanceAmount = (pricing: { advanceRequired?: boolean | null; advanceAmount?: number | null } | null | undefined): number => {
  if (!pricing?.advanceRequired) return 0;
  const amount = Number(pricing.advanceAmount);
  return Number.isFinite(amount) && amount > 0 ? round2(amount) : 0;
};

type AdvanceBooking = { id: string; paymentStatus?: string | null; totalAmount?: number | null; advanceAmount?: number | null };

// What the customer pays the partner after the service, for a booking whose
// advance was paid online. Add-ons accepted during the job are left out:
// they are paid for on their own (see lib/addons.ts) and the apps list them
// separately.
export const payAfterServiceFor = (booking: AdvanceBooking, addOnsTotal = 0): number =>
  booking.paymentStatus === ADVANCE_PAID
    ? round2(Math.max(0, Number(booking.totalAmount || 0) - addOnsTotal - Number(booking.advanceAmount || 0)))
    : 0;

// Adds payAfterService to each booking: 0 unless its advance was paid online.
export const withPayAfterService = async <T extends AdvanceBooking>(bookings: T[]): Promise<(T & { payAfterService: number })[]> => {
  const advanceIds = bookings.filter((b) => b.paymentStatus === ADVANCE_PAID).map((b) => b.id);
  const addOnTotals = new Map<string, number>();
  if (advanceIds.length > 0) {
    const sums = await prisma.bookingAddOn.groupBy({
      by: ['bookingId'],
      where: { bookingId: { in: advanceIds }, status: 'Accepted' },
      _sum: { totalAmount: true },
    });
    sums.forEach((row) => addOnTotals.set(row.bookingId, row._sum.totalAmount || 0));
  }
  return bookings.map((b) => ({ ...b, payAfterService: payAfterServiceFor(b, addOnTotals.get(b.id) || 0) }));
};
