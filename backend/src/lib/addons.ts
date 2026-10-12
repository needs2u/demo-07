import prisma from '../prismaClient';
import { notifyUser } from './b2b';

// Add-ons: more services the customer asks for while a booking is already
// under way, done by the same partner on the same visit.
//
//   Requested  the customer asked; the partner has not answered yet. If it
//              is paid from the wallet, the money is taken now and held.
//   Accepted   the partner agreed. Its amounts are added to the booking's
//              own totals, so the invoice, the partner's earnings and the
//              platform's fees all include it without anything else
//              needing to know about add-ons.
//   Declined   the partner said no (or the job ended before they answered).
//   Cancelled  the customer withdrew it, or the booking was cancelled.
//
// A wallet payment that was held is returned the moment an add-on is
// declined or cancelled.
//
// A service this partner is not registered for is not an add-on: the app
// books it as a separate booking, which goes to a partner who does it.
export const ADDON_OPEN_BOOKING_STATUSES = ['Accepted', 'Arrived', 'OnTheWay', 'InProgress'];

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

// The booking fields an add-on's amounts are added to (and taken off again
// when an accepted add-on is undone).
const bookingAmounts = (addOn: { totalAmount: number; baseAmount: number; gstAmount: number; convenienceFee: number; insuranceFee: number; platformFee: number }, sign: 1 | -1) => ({
  totalAmount: { increment: sign * addOn.totalAmount },
  baseAmount: { increment: sign * addOn.baseAmount },
  gstAmount: { increment: sign * addOn.gstAmount },
  convenienceFee: { increment: sign * addOn.convenienceFee },
  insuranceFee: { increment: sign * addOn.insuranceFee },
  platformFee: { increment: sign * addOn.platformFee },
});

// Gives a held wallet payment back. Called inside the same database
// transaction as the status change that causes it.
const returnWalletPayment = async (tx: any, addOn: any, userId: string) => {
  if (addOn.paymentMethod !== 'Wallet' || !(addOn.totalAmount > 0)) return;
  await tx.user.update({ where: { id: userId }, data: { walletBalance: { increment: addOn.totalAmount } } });
  await tx.transaction.create({
    data: {
      userId,
      title: `Refund: add-on not done — ${addOn.name}`,
      amount: addOn.totalAmount,
      type: 'credit',
      status: 'Refunded',
      category: 'refund',
      bookingId: addOn.bookingId,
      settledAt: new Date(),
      details: { method: 'wallet', paidWith: 'Wallet', addOnId: addOn.id },
    },
  });
};

// Ends one add-on that is Requested (-> Declined or Cancelled) or Accepted
// (-> Cancelled, taking its amounts back off the booking). Returns false
// when it had already been dealt with.
export const closeAddOn = async (addOnId: string, to: 'Declined' | 'Cancelled', note?: string): Promise<boolean> => {
  return prisma.$transaction(async (tx) => {
    const addOn = await tx.bookingAddOn.findUnique({ where: { id: addOnId }, include: { booking: { select: { userId: true, finalAmount: true } } } });
    if (!addOn || !['Requested', 'Accepted'].includes(addOn.status)) return false;
    // Guarded on the status it was read with, so two answers arriving at
    // once cannot both act on it (and refund twice).
    const flipped = await tx.bookingAddOn.updateMany({
      where: { id: addOn.id, status: addOn.status },
      data: { status: to, respondedAt: new Date(), ...(note ? { note } : {}) },
    });
    if (flipped.count === 0) return false;
    if (addOn.status === 'Accepted') {
      await tx.booking.update({
        where: { id: addOn.bookingId },
        data: { ...bookingAmounts(addOn, -1), ...(addOn.booking.finalAmount != null ? { finalAmount: { increment: -addOn.totalAmount } } : {}) },
      });
    }
    await returnWalletPayment(tx, addOn, addOn.booking.userId);
    return true;
  });
};

// The partner agrees: the add-on joins the booking's bill.
export const acceptAddOn = async (addOnId: string): Promise<boolean> => {
  return prisma.$transaction(async (tx) => {
    const addOn = await tx.bookingAddOn.findUnique({ where: { id: addOnId }, include: { booking: { select: { finalAmount: true } } } });
    if (!addOn || addOn.status !== 'Requested') return false;
    const flipped = await tx.bookingAddOn.updateMany({ where: { id: addOn.id, status: 'Requested' }, data: { status: 'Accepted', respondedAt: new Date() } });
    if (flipped.count === 0) return false;
    await tx.booking.update({
      where: { id: addOn.bookingId },
      data: { ...bookingAmounts(addOn, 1), ...(addOn.booking.finalAmount != null ? { finalAmount: { increment: addOn.totalAmount } } : {}) },
    });
    return true;
  });
};

// When the job is finished: anything the partner never answered is closed
// (and its held payment returned). What was accepted stays on the bill.
export const closeUnansweredAddOns = async (bookingId: string): Promise<void> => {
  const open = await prisma.bookingAddOn.findMany({ where: { bookingId, status: 'Requested' } });
  for (const addOn of open) {
    const closed = await closeAddOn(addOn.id, 'Declined', 'The job ended before this was answered');
    if (closed) {
      const booking = await prisma.booking.findUnique({ where: { id: bookingId }, select: { userId: true } });
      await notifyUser(booking?.userId, 'Add-on not done', `${addOn.name} was not added to your booking.${addOn.paymentMethod === 'Wallet' ? ` ₹${addOn.totalAmount.toFixed(2)} is back in your wallet.` : ''}`, { type: 'addon', bookingId });
    }
  }
};

// When the booking itself is cancelled: every add-on goes with it, accepted
// ones included, so the booking's total is back to what was originally
// booked before the booking's own refund is worked out.
export const cancelAllAddOns = async (bookingId: string): Promise<void> => {
  const live = await prisma.bookingAddOn.findMany({ where: { bookingId, status: { in: ['Requested', 'Accepted'] } } });
  for (const addOn of live) await closeAddOn(addOn.id, 'Cancelled', 'The booking was cancelled');
};

// What an add-on costs, from the same catalog prices and rates a normal
// booking of that service is charged at.
export const priceAddOn = (pricing: any, unitPrice: number, quantity: number, fee: (rate: any, type: any, base: number) => number) => {
  const base = round2(unitPrice * quantity);
  const convenienceFee = round2(fee(pricing.convenienceRate, pricing.convenienceType, base));
  const platformFee = round2(fee(pricing.platformFee, pricing.platformFeeType, base));
  const insuranceFee = round2(fee(pricing.insuranceFee, pricing.insuranceType, base));
  // GST is charged on the base and every fee, as on a normal booking. (A
  // visit charge is not repeated: the partner is already there.)
  const gstAmount = round2(fee(pricing.gstRate, pricing.gstType, base + convenienceFee + platformFee + insuranceFee));
  return { baseAmount: base, convenienceFee, platformFee, insuranceFee, gstAmount, totalAmount: round2(base + convenienceFee + platformFee + insuranceFee + gstAmount) };
};
