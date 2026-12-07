import express, { Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { B2B_PLAN_PAYMENT, BOOKING_PAYMENT, PG_PLAN_PAYMENT, RENTAL_PAYMENT, lockOrder, walletTopUpBlocked } from '../lib/razorpayOrders';
import { confirmOnlinePayment } from '../lib/onlinePayments';


const router = express.Router();

const getTransactions: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }
    const transactions = await prisma.transaction.findMany({
      // A refund on its way back to a card or UPI is not a wallet movement.
      where: { userId: req.user.id, type: { notIn: ['refund', BOOKING_PAYMENT, B2B_PLAN_PAYMENT, RENTAL_PAYMENT, PG_PLAN_PAYMENT] } },
      orderBy: { createdAt: 'desc' }
    });
    // The Transaction model only has createdAt, but the app's Transaction
    // type expects a `date` field (WalletScreen renders `new Date(item.date)`
    // directly) — every transaction fetched from here was rendering as
    // "Invalid Date" until this aliased it.
    res.json(transactions.map(t => ({ ...t, _id: t.id, date: t.createdAt })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// Credits the wallet from a real, verified online payment. Previously this
// endpoint just trusted a client-supplied `amount` and credited it directly —
// no payment was ever actually collected, so recharges were free money and
// nothing tied the credit back to money that actually reached the payment
// account. The payment is now confirmed with the gateway itself (made by
// this customer, and paid), and the *paid* amount is the gateway's, not
// anything the client claims, so a tampered amount can't slip in.
// The proof is Razorpay's (razorpay_order_id, razorpay_payment_id,
// razorpay_signature); see lib/onlinePayments.ts.
const addFunds: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }
    const userId = req.user.id;

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id) {
      res.status(400).json({ message: 'Missing payment verification fields' });
      return;
    }
    const payment = await confirmOnlinePayment({ orderId: razorpay_order_id, paymentId: razorpay_payment_id, signature: razorpay_signature }, userId);
    if ('error' in payment) {
      res.status(payment.status || 400).json({ message: payment.error });
      return;
    }

    // Idempotent: if this exact payment was already credited (e.g. a retried
    // call after a dropped response), return the existing result instead of
    // crediting the wallet a second time.
    const existing = await prisma.transaction.findUnique({ where: { razorpayPaymentId: payment.paymentId } });
    if (existing) {
      if (existing.userId !== userId || existing.type !== 'credit') {
        res.status(400).json({ message: 'This payment was already used.' });
        return;
      }
      const user = await prisma.user.findUnique({ where: { id: userId } });
      res.status(200).json({ transaction: { ...existing, _id: existing.id, date: existing.createdAt }, walletBalance: user?.walletBalance ?? 0 });
      return;
    }

    if (!payment.paidRupees || payment.paidRupees <= 0) {
      res.status(400).json({ message: 'Could not verify the payment' });
      return;
    }
    const amountPaid = payment.paidRupees;

    // Not if this payment already paid for a booking, or topped up a wallet
    // (see lib/razorpayOrders.ts).
    const outcome = await prisma.$transaction(async (tx) => {
      await lockOrder(tx, payment.orderId);
      const blocked = await walletTopUpBlocked(tx, payment.orderId);
      if (blocked) return { blocked };
      const transaction = await tx.transaction.create({
        data: {
          userId,
          title: 'Wallet Recharge',
          amount: amountPaid,
          type: 'credit',
          status: 'Success',
          razorpayOrderId: payment.orderId,
          razorpayPaymentId: payment.paymentId,
        }
      });
      const user = await tx.user.update({
        where: { id: userId },
        data: { walletBalance: { increment: amountPaid } }
      });
      return { transaction, user };
    });
    if ('blocked' in outcome) {
      res.status(400).json({ message: outcome.blocked });
      return;
    }
    const { transaction, user } = outcome;

    res.status(200).json({ transaction: { ...transaction, _id: transaction.id, date: transaction.createdAt }, walletBalance: user.walletBalance });
  } catch (error) {
    console.error('Wallet add-funds error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

router.use(authenticateToken as RequestHandler);
router.get('/transactions', getTransactions as RequestHandler);
router.post('/add-funds', addFunds as RequestHandler);

export default router;
