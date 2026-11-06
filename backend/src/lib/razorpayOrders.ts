import fetch from 'node-fetch';
import type { Prisma } from '@prisma/client';
import { ADVANCE_PAID } from './advancePayment';

// The money of one Razorpay order can be used once: for bookings (up to what
// was paid), for a wallet top-up, or for paying a finished booking's bill.
// Each of these used to check only its own kind, so one payment could top up
// a wallet and also pay for a booking, or pay for a booking and then be
// added to the customer's or a partner's wallet.
//
// Every check and write for an order runs inside a transaction holding
// pg_advisory_xact_lock(hashtext(orderId)), the same lock booking creation
// takes, so two requests with the same payment cannot both get through.

type Db = Pick<Prisma.TransactionClient, 'booking' | 'transaction'>;

// A finished booking's bill paid online, when the booking already holds
// another order (the advance's) that must stay recorded against it. Not a
// wallet movement: left out of the wallet and Payments lists.
export const BOOKING_PAYMENT = 'booking-payment';
// A B2B package paid for online, before packages moved to admin assigning them
// by hand. None are made now; old rows still must not count as wallet money.
export const B2B_PLAN_PAYMENT = 'b2b-plan';
// A rental listing or plan paid for in the app (lib/rentalCosts.ts). Not a
// wallet movement either.
export const RENTAL_PAYMENT = 'rental-listing';

export const lockOrder = (tx: Prisma.TransactionClient, orderId: string) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${orderId}))`;

// What has already been taken from this order's payment.
export const amountAppliedToOrder = async (db: Db, orderId: string): Promise<number> => {
  const [paidAgg, advanceAgg, recordedAgg] = await Promise.all([
    db.booking.aggregate({ where: { razorpayOrderId: orderId, paymentStatus: 'Paid' }, _sum: { totalAmount: true } }),
    db.booking.aggregate({ where: { razorpayOrderId: orderId, paymentStatus: ADVANCE_PAID }, _sum: { advanceAmount: true } }),
    // Wallet top-ups (customer or partner), bills and B2B plans paid from this order.
    db.transaction.aggregate({ where: { razorpayOrderId: orderId, type: { in: ['credit', BOOKING_PAYMENT, B2B_PLAN_PAYMENT, RENTAL_PAYMENT] } }, _sum: { amount: true } }),
  ]);
  return (paidAgg._sum.totalAmount || 0) + (advanceAgg._sum.advanceAmount || 0) + (recordedAgg._sum.amount || 0);
};

// Why this order cannot top up a wallet, or null when it can.
export const walletTopUpBlocked = async (db: Db, orderId: string): Promise<string | null> => {
  if (await db.booking.count({ where: { razorpayOrderId: orderId } })) return 'This payment was already used for a booking.';
  if (await db.transaction.count({ where: { razorpayOrderId: orderId } })) return 'This payment was already used.';
  return null;
};

// What Razorpay says was paid on this order, in rupees; null if it cannot
// be asked (keys missing, network).
export const orderPaidRupees = async (orderId: string): Promise<number | null> => {
  const keyId = process.env.RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY;
  const keySecret = process.env.RAZORPAY_KEY_SECRET || process.env.RAZORPAY_SECRET;
  if (!keyId || !keySecret) return null;
  try {
    const orderRes = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, {
      headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}` },
    });
    const orderData: any = await orderRes.json();
    if (!orderRes.ok || typeof orderData?.amount_paid !== 'number') return null;
    return orderData.amount_paid / 100;
  } catch (error) {
    console.error('Razorpay order lookup failed:', error);
    return null;
  }
};
