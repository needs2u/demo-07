import express, { Request, Response, RequestHandler } from 'express';
import Razorpay from 'razorpay';
import crypto from 'crypto';
import { orderPaidRupees } from '../lib/razorpayOrders';
import { payBookingBill } from '../lib/bookingBill';

// Razorpay, for app versions from before HDFC SmartGateway (see
// lib/onlinePayments.ts and routes/pay.ts): their hosted checkout
// (public/checkout.html) still creates and verifies Razorpay orders here.
// It works while the RAZORPAY_* variables are set; remove them, and this
// file, once everyone has the new app.
const router = express.Router();

const createOrder: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const key_id = process.env.RAZORPAY_KEY_ID;
    const key_secret = process.env.RAZORPAY_KEY_SECRET;
    
    if (!key_id || !key_secret) {
      res.status(500).json({ message: 'Payment is not configured. Please contact support.' });
      return;
    }

    const rzp = new Razorpay({ key_id, key_secret });

    const { amount, currency, receipt } = req.body;

    if (!amount || amount < 100) {
      res.status(400).json({ message: 'Amount must be at least 100 paise' });
      return;
    }

    // Razorpay rejects receipts longer than 40 characters. The partner app's
    // wallet top-up reference was 64, so every top-up failed here; keep the
    // readable start and a unique tail instead of rejecting the order.
    const rawReceipt = String(receipt || `receipt_${Date.now()}`);
    const safeReceipt = rawReceipt.length <= 40 ? rawReceipt : `${rawReceipt.slice(0, 26)}_${Date.now()}`;

    const options = {
      amount: amount, // amount in the smallest currency unit
      currency: currency || 'INR',
      receipt: safeReceipt,
    };

    console.log(`[Razorpay Order Creation] Initiating order creation: amount=${options.amount} paise, currency=${options.currency}, receipt=${options.receipt}`);

    const order = await rzp.orders.create(options);
    console.log(`[Razorpay Order Created Successfully] Order ID: ${order.id}, Amount: ${order.amount} paise, Currency: ${order.currency}`);
    res.status(200).json(order);
  } catch (error: any) {
    console.error(`[Razorpay Order Creation Failed] Error Code: ${error.code || 'N/A'}, Description: ${error.description || error.message}`);
    if (error.statusCode === 401) {
      console.error('Razorpay Auth Failed with Key ID:', process.env.RAZORPAY_KEY_ID);
      res.status(401).json({ message: 'Payment could not be started. Please try again.' });
      return;
    }
    // Razorpay SDK errors carry the reason in error.error.description, not error.message
    res.status(500).json({ message: 'Failed to create order', error: error.error?.description || error.description || error.message });
  }
};

// Signatures compared in constant time.
const signaturesMatch = (expected: string, given: unknown): boolean =>
  typeof given === 'string' && given.length === expected.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));

const verifyPayment: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, bookingId } = req.body;

    console.log(`[Razorpay Payment Verification] Request received: razorpay_order_id=${razorpay_order_id}, razorpay_payment_id=${razorpay_payment_id}, bookingId=${bookingId || 'none'}`);

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      console.error('[Razorpay Payment Verification Failed] Missing signature fields');
      res.status(400).json({ message: 'Missing required signature fields' });
      return;
    }

    const secret = process.env.RAZORPAY_KEY_SECRET || '';

    // Create signature payload
    const body = razorpay_order_id + '|' + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(body.toString())
      .digest('hex');

    if (!signaturesMatch(expectedSignature, razorpay_signature)) {
      console.error(`[Razorpay Payment Verification Failed] Invalid signature match for order_id: ${razorpay_order_id}`);
      res.status(400).json({ success: false, message: 'Invalid payment signature' });
      return;
    }

    console.log(`[Razorpay Payment Verified Successfully] Signature match for order_id: ${razorpay_order_id}`);

    // Signature is valid. Persist it against the booking — without this, a
    // booking created with paymentMethod UPI/Card looked "paid" to the worker
    // app purely from that field, whether or not the customer ever completed
    // (or even started) the actual Razorpay checkout.
    if (bookingId) {
      try {
        // A finished booking's bill (see lib/bookingBill.ts).
        const outcome = await payBookingBill(String(bookingId), String(razorpay_order_id), String(razorpay_payment_id), await orderPaidRupees(String(razorpay_order_id)));
        if (outcome === 'paid') console.log(`[Database Updated] Booking ${bookingId} paymentStatus updated to Paid`);
        else console.warn(`[Razorpay] Booking ${bookingId} not marked Paid: ${outcome}`);
      } catch (dbError) {
        // Signature is genuinely valid even if we can't find/update the
        // booking (e.g. bad id) — don't tell the customer their payment
        // failed, but do make the gap visible in logs.
        console.error(`[Database Update Failed] Payment verified but failed to update booking ${bookingId}:`, dbError);
      }
    } else {
      console.warn('[Razorpay payment verified without a bookingId — nothing recorded against a booking.');
    }

    res.status(200).json({ success: true, message: 'Payment verified successfully' });
  } catch (error: any) {
    console.error('[Razorpay Payment Verification Error]', error);
    res.status(500).json({ message: 'Failed to verify payment', error: error.message });
  }
};

router.post('/create-order', createOrder);
router.post('/verify-payment', verifyPayment);

const getRazorpayKey: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  res.status(200).json({ keyId: process.env.RAZORPAY_KEY_ID || '' });
};
router.get('/key', getRazorpayKey);

export default router;
