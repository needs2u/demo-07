import express, { Request, Response, RequestHandler } from 'express';
import Razorpay from 'razorpay';
import crypto from 'crypto';
import prisma from '../prismaClient';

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
      res.status(401).json({ message: 'Payment could not be started. Please try again.', error: error.message });
      return;
    }
    // Razorpay SDK errors carry the reason in error.error.description, not error.message
    res.status(500).json({ message: 'Failed to create order', error: error.error?.description || error.description || error.message });
  }
};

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

    if (expectedSignature !== razorpay_signature) {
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
        await prisma.booking.update({
          where: { id: bookingId },
          data: {
            paymentStatus: 'Paid',
            razorpayOrderId: razorpay_order_id,
            razorpayPaymentId: razorpay_payment_id,
          },
        });
        console.log(`[Database Updated] Booking ${bookingId} paymentStatus updated to Paid`);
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

const getRazorpayClient = (): Razorpay | null => {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) return null;
  return new Razorpay({ key_id, key_secret });
};

// Creates a real, single-use Razorpay UPI QR code for a fixed amount, scannable
// by any UPI app (GPay/PhonePe/Paytm/BHIM). Used by the worker app's cash-
// collection flow — replaces a previous placeholder that encoded a made-up UPI
// ID into a third-party QR image generator and was never a real payment.
const createQrCode: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const rzp = getRazorpayClient();
    if (!rzp) {
      res.status(500).json({ message: 'Payment is not configured. Please contact support.' });
      return;
    }

    const { amount, bookingId, description } = req.body;
    if (!amount || amount <= 0) {
      res.status(400).json({ message: 'A positive amount (in rupees) is required' });
      return;
    }

    const qrCode = await rzp.qrCode.create({
      type: 'upi_qr',
      usage: 'single_use',
      fixed_amount: true,
      payment_amount: Math.round(amount * 100), // rupees -> paise
      description: description || `Needs2U booking ${bookingId || ''}`.trim(),
      close_by: Math.floor(Date.now() / 1000) + 30 * 60, // must be >= 15 min out
      notes: bookingId ? { bookingId } : undefined,
    });

    res.status(201).json({
      id: qrCode.id,
      image_url: qrCode.image_url,
      status: qrCode.status,
      amount,
    });
  } catch (error: any) {
    console.error('Error creating Razorpay QR code:', error);
    res.status(500).json({ message: 'Failed to create QR code', error: error.message || error.error?.description });
  }
};

// Lets the worker app confirm a QR was actually paid (via Razorpay) instead of
// just trusting the worker's own "yes, I got paid" tap.
const getQrCodeStatus: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const rzp = getRazorpayClient();
    if (!rzp) {
      res.status(500).json({ message: 'Payment is not configured. Please contact support.' });
      return;
    }

    const qrCode = await rzp.qrCode.fetch(req.params.qrId as string);
    const isPaid = qrCode.status === 'closed' && qrCode.close_reason === 'paid' && qrCode.payments_amount_received > 0;

    res.json({
      id: qrCode.id,
      status: qrCode.status,
      isPaid,
      amountReceived: qrCode.payments_amount_received / 100,
      paymentsCount: qrCode.payments_count_received,
    });
  } catch (error: any) {
    console.error('Error fetching Razorpay QR code status:', error);
    res.status(500).json({ message: 'Failed to fetch QR code status', error: error.message || error.error?.description });
  }
};

router.post('/create-order', createOrder);
router.post('/verify-payment', verifyPayment);
router.post('/create-qr', createQrCode);
router.get('/qr-status/:qrId', getQrCodeStatus);

const getRazorpayKey: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  res.status(200).json({ keyId: process.env.RAZORPAY_KEY_ID || '' });
};
router.get('/key', getRazorpayKey);

export default router;
