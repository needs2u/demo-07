import prisma from '../prismaClient';
import { ADVANCE_PAID } from './advancePayment';
import { amountAppliedToOrder, BOOKING_PAYMENT, lockOrder } from './razorpayOrders';

// A finished booking's bill, paid online from the app (Live Tracking's
// "Pay through app"). Any valid payment used to mark any booking Paid,
// whatever was paid: one ₹1 payment could clear a cash bill of any size, so
// the partner never collected it. Now the order must have paid what the
// booking still owes, and not have been used for anything else.
//
// `paidRupees` is what the gateway says the order paid (null: it could not
// be asked). `payerId`, when given, must be the booking's customer.
export const payBookingBill = async (
  bookingId: string,
  orderId: string,
  paymentId: string,
  paidRupees: number | null,
  payerId?: string,
): Promise<string> => {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { id: true, userId: true, paymentStatus: true, totalAmount: true, advanceAmount: true, razorpayOrderId: true },
  });
  if (!booking) return 'no such booking';
  if (payerId && booking.userId !== payerId) return 'paid by someone else';
  if (booking.paymentStatus === 'Paid') return 'already paid';
  if (paidRupees === null) return 'could not check the paid amount with the payment gateway';
  const due = booking.paymentStatus === ADVANCE_PAID
    ? Math.max(0, booking.totalAmount - (booking.advanceAmount || 0))
    : booking.totalAmount;
  if (paidRupees + 1 < due) return `order paid ${paidRupees}, booking owes ${due}`;

  return prisma.$transaction(async (tx) => {
    await lockOrder(tx, orderId);
    if ((await amountAppliedToOrder(tx, orderId)) > 0) return 'this payment was already used';
    const marked = await tx.booking.updateMany({
      where: { id: booking.id, paymentStatus: booking.paymentStatus },
      data: booking.razorpayOrderId
        ? { paymentStatus: 'Paid' }
        : { paymentStatus: 'Paid', razorpayOrderId: orderId, razorpayPaymentId: paymentId },
    });
    if (marked.count === 0) return 'already paid';
    // The booking keeps the advance's order, so this one is recorded
    // separately, or it could be used again.
    if (booking.razorpayOrderId) {
      await tx.transaction.create({
        data: {
          userId: booking.userId,
          bookingId: booking.id,
          title: `Online payment for booking #${booking.id.slice(-6)}`,
          amount: paidRupees,
          type: BOOKING_PAYMENT,
          status: 'Success',
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
        },
      });
    }
    return 'paid';
  });
};
