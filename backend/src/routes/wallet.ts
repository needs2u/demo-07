import express, { Response, RequestHandler } from 'express';
import crypto from 'crypto';
import fetch from 'node-fetch';
import prisma from '../prismaClient';
import { authenticateToken, AuthRequest } from '../middleware/auth';


const router = express.Router();

const getTransactions: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }
    const transactions = await prisma.transaction.findMany({
      // A refund on its way back to a card or UPI is not a wallet movement.
      where: { userId: req.user.id, type: { not: 'refund' } },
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

// Credits the wallet from a real, verified Razorpay payment. Previously this
// endpoint just trusted a client-supplied `amount` and credited it directly —
// no payment was ever actually collected, so recharges were free money and
// nothing tied the credit back to money that actually reached the Razorpay
// account. This now requires the same signed proof a booking payment does,
// and reads the *paid* amount from Razorpay's own Orders API rather than
// trusting anything the client claims, so a tampered amount can't slip in.
const addFunds: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }
    const userId = req.user.id;

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      res.status(400).json({ message: 'Missing payment verification fields' });
      return;
    }

    const secret = process.env.RAZORPAY_KEY_SECRET || '';
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');
    if (expectedSignature !== razorpay_signature) {
      res.status(400).json({ message: 'Invalid payment signature' });
      return;
    }

    // Idempotent: if this exact payment was already credited (e.g. a retried
    // call after a dropped response), return the existing result instead of
    // crediting the wallet a second time.
    const existing = await prisma.transaction.findUnique({ where: { razorpayPaymentId: razorpay_payment_id } });
    if (existing) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      res.status(200).json({ transaction: { ...existing, _id: existing.id, date: existing.createdAt }, walletBalance: user?.walletBalance ?? 0 });
      return;
    }

    const keyId = process.env.RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY;
    const keySecret = process.env.RAZORPAY_KEY_SECRET || process.env.RAZORPAY_SECRET;
    if (!keyId || !keySecret) {
      res.status(500).json({ message: 'Payment verification is not configured' });
      return;
    }

    const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
    const orderRes = await fetch(`https://api.razorpay.com/v1/orders/${razorpay_order_id}`, {
      headers: { Authorization: authHeader },
    });
    const orderData: any = await orderRes.json();
    if (!orderRes.ok || typeof orderData?.amount_paid !== 'number' || orderData.amount_paid <= 0) {
      res.status(400).json({ message: 'Could not verify the payment' });
      return;
    }
    const amountPaid = orderData.amount_paid / 100; // paise -> rupees

    const [transaction, user] = await prisma.$transaction([
      prisma.transaction.create({
        data: {
          userId,
          title: 'Wallet Recharge',
          amount: amountPaid,
          type: 'credit',
          status: 'Success',
          razorpayOrderId: razorpay_order_id,
          razorpayPaymentId: razorpay_payment_id,
        }
      }),
      prisma.user.update({
        where: { id: userId },
        data: { walletBalance: { increment: amountPaid } }
      })
    ]);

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
