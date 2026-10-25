// Advance payment. Admin can make a service need an advance (Catalog), off
// for every service unless turned on. Paying online or by wallet pays the
// whole bill while booking, which covers it. Cash on Delivery pays the
// advance online while booking and the rest to the partner after the
// service. Once per service on a booking, never more than the booking's
// total. Kept in step with backend/src/lib/advancePayment.ts.
export const ADVANCE_PAID = 'Advance Paid';

// The advance one service needs, from its resolved pricing
// (resolveEffectivePricing in subServiceCatalog.ts). 0 = none.
export const resolveAdvanceAmount = (pricing: any): number => {
  if (!pricing?.advanceRequired) return 0;
  const amount = Number(pricing.advanceAmount);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) / 100 : 0;
};

// For a booking already made: the advance paid online, and what is paid to
// the partner after the service. Both 0 for a booking without an advance.
export const bookingAdvance = (booking: any): { advance: number; afterService: number } => {
  if (booking?.paymentStatus !== ADVANCE_PAID) return { advance: 0, afterService: 0 };
  const advance = Number(booking.advanceAmount) || 0;
  const afterService = booking.payAfterService != null
    ? Number(booking.payAfterService) || 0
    : Math.max(0, (Number(booking.totalAmount ?? booking.amount) || 0) - advance);
  return { advance, afterService };
};
