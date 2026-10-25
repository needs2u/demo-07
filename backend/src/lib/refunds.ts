import prisma from '../prismaClient';
import { notifyUser } from './b2b';
import { ADVANCE_PAID } from './advancePayment';

// Refunds.
//
// A refund is a Transaction with category 'refund', for one booking.
//
//   Paid from the wallet    the money goes straight back to the wallet, at
//                           once, and the row is 'Refunded' from the start.
//                           (type 'credit', so it shows as money in on the
//                           customer's wallet page.)
//   Paid online             the money has to go back the way it came, which
//                           is done by hand. The row waits as 'Pending'
//                           (type 'refund', which the wallet page does not
//                           list) until admin marks it refunded, or chooses
//                           to put it in the customer's wallet instead.
//
// A booking paid in cash, or not paid at all, has nothing to refund. One
// paid by cash with an advance paid online gets the advance back, the same
// way as any online payment (see lib/advancePayment.ts).
export const REFUND_STATUSES = ['Pending', 'Processing', 'Refunded', 'Rejected'];

// Called when a booking is cancelled. Safe to call more than once for the
// same booking: the second call finds the refund already there.
export const refundCancelledBooking = async (bookingId: string): Promise<void> => {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.status !== 'Cancelled') return;
  const advanceOnly = booking.paymentStatus === ADVANCE_PAID;
  if (booking.paymentStatus !== 'Paid' && !advanceOnly) return;
  const amount = Math.round(Number((advanceOnly ? booking.advanceAmount : booking.totalAmount) || 0) * 100) / 100;
  if (!(amount > 0)) return;

  const ref = `#${booking.id.slice(-6).toUpperCase()}`;
  const paidFromWallet = String(booking.paymentMethod || '').toLowerCase() === 'wallet';

  const created = await prisma.$transaction(async (tx) => {
    // The booking's own refund, if it has one already. Refunds of add-ons
    // on the same booking (they carry an addOnId) are separate and do not count.
    const earlier = await tx.transaction.findMany({ where: { category: 'refund', bookingId: booking.id } });
    if (earlier.some((row) => !(row.details as any)?.addOnId)) return null;

    if (paidFromWallet) {
      await tx.user.update({ where: { id: booking.userId }, data: { walletBalance: { increment: amount } } });
      return tx.transaction.create({
        data: {
          userId: booking.userId,
          title: `Refund for cancelled booking ${ref}`,
          amount,
          type: 'credit',
          status: 'Refunded',
          category: 'refund',
          bookingId: booking.id,
          settledAt: new Date(),
          details: { method: 'wallet', paidWith: 'Wallet' },
        },
      });
    }

    return tx.transaction.create({
      data: {
        userId: booking.userId,
        title: advanceOnly ? `Refund of advance for cancelled booking ${ref}` : `Refund for cancelled booking ${ref}`,
        amount,
        type: 'refund',
        status: 'Pending',
        category: 'refund',
        bookingId: booking.id,
        details: { method: 'source', paidWith: booking.paymentMethod || 'Online', paymentId: booking.razorpayPaymentId || null, orderId: booking.razorpayOrderId || null },
      },
    });
  });

  if (!created) return;
  if (paidFromWallet) {
    await notifyUser(booking.userId, 'Refund added to your wallet', `₹${amount.toFixed(2)} for your cancelled booking ${ref} is back in your wallet.`, { type: 'refund', bookingId: booking.id });
  } else {
    await notifyUser(booking.userId, 'Refund started', `₹${amount.toFixed(2)} for your cancelled booking ${ref} will be returned to your original payment method.`, { type: 'refund', bookingId: booking.id });
  }
};
