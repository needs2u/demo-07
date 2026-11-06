import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { rateLimit } from '../lib/rateLimit';
import { ADVANCE_PAID } from '../lib/advancePayment';
import { payBookingBill } from '../lib/bookingBill';
import { rentalCharge, settleRentalPayment } from '../lib/rentalCosts';
import {
  HDFC_ORDER_ID, PAYMENT_PENDING, PaymentNotConfigured, PaymentPurpose,
  createHdfcSession, hdfcConfigured, hdfcOrderStatus, newOrderId, paymentProofSignature, returnSignatureValid,
} from '../lib/onlinePayments';

// Online payment through HDFC SmartGateway (see lib/onlinePayments.ts).
const router = express.Router();

// This server's own address, for HDFC to send the customer back to.
const publicBaseUrl = (req: Request): string => {
  const configured = process.env.PUBLIC_BASE_URL
    || (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : '');
  return (configured || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
};

const MAX_PAISE = 10_00_000 * 100;

// POST /api/pay/session { amount (paise), purpose?: 'booking' | 'wallet', billBookingId?, rentalPropertyId?, rentalPlanId? }
// → { orderId, paymentUrl, amount (rupees) }
// A customer paying for a booking, their wallet, a finished booking's bill
// (billBookingId: the amount is then what the booking still owes, not what
// the app sends) or a rental listing (what it costs, not what the app sends);
// a partner topping up their wallet.
const createSession: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user;
    if (!user?.id || (user.role !== 'customer' && user.role !== 'worker')) {
      res.status(403).json({ message: 'Access denied.' });
      return;
    }
    // B2B packages are not paid for in the app: owners send a request and admin
    // assigns them (routes/b2bPlans.ts). An older app that still asks must not
    // be charged as if this were a booking.
    if (req.body?.b2bPlanId) {
      res.status(410).json({ message: 'Packages are not paid for in the app. Please send a request from Profile > Subscriptions.' });
      return;
    }
    if (!hdfcConfigured()) {
      res.status(503).json({ message: 'Online payment is not available right now. Please choose another payment method, or contact support.' });
      return;
    }
    let paise = Math.round(Number(req.body?.amount));
    let purpose: PaymentPurpose = user.role === 'worker' || req.body?.purpose === 'wallet' ? 'wallet' : 'booking';
    const billBookingId = typeof req.body?.billBookingId === 'string' && req.body.billBookingId ? req.body.billBookingId : null;
    if (billBookingId) {
      const booking = user.role === 'customer'
        ? await prisma.booking.findUnique({ where: { id: billBookingId }, select: { userId: true, paymentStatus: true, totalAmount: true, advanceAmount: true } })
        : null;
      if (!booking || booking.userId !== user.id) {
        res.status(404).json({ message: 'Booking not found.' });
        return;
      }
      if (booking.paymentStatus === 'Paid') {
        res.status(400).json({ message: 'This booking is already paid.' });
        return;
      }
      const due = booking.paymentStatus === ADVANCE_PAID
        ? Math.max(0, booking.totalAmount - (booking.advanceAmount || 0))
        : booking.totalAmount;
      paise = Math.round(due * 100);
      purpose = 'bill';
    }
    const rentalPropertyId = typeof req.body?.rentalPropertyId === 'string' && req.body.rentalPropertyId ? req.body.rentalPropertyId : null;
    let rentalPlanId: string | null = null;
    let rentalDescription = '';
    if (rentalPropertyId && !billBookingId) {
      const charge = user.role === 'customer'
        ? await rentalCharge(user.id, rentalPropertyId, typeof req.body?.rentalPlanId === 'string' ? req.body.rentalPlanId : null)
        : { error: 'Listing not found.', status: 404 };
      if ('error' in charge) {
        res.status(charge.status || 400).json({ message: charge.error });
        return;
      }
      paise = Math.round(charge.total * 100);
      purpose = 'rental';
      rentalPlanId = charge.planId;
      rentalDescription = charge.description;
    }
    if (!Number.isFinite(paise) || paise < 100 || paise > MAX_PAISE) {
      res.status(400).json({ message: 'The amount to pay must be at least ₹1.' });
      return;
    }

    const select = { name: true, email: true, phone: true } as const;
    const payer = user.role === 'worker'
      ? await prisma.worker.findUnique({ where: { id: user.id }, select })
      : await prisma.user.findUnique({ where: { id: user.id }, select });
    if (!payer) {
      res.status(404).json({ message: 'Account not found.' });
      return;
    }
    const orderId = newOrderId();
    const session = await createHdfcSession({
      orderId,
      amountRupees: paise / 100,
      payer: { id: user.id, ...payer },
      purpose,
      billBookingId,
      rentalPropertyId: purpose === 'rental' ? rentalPropertyId : null,
      rentalPlanId: purpose === 'rental' ? rentalPlanId : null,
      returnUrl: `${publicBaseUrl(req)}/api/pay/return`,
      description: purpose === 'rental' ? rentalDescription
        : purpose === 'wallet' ? 'Needs2U wallet top-up'
        : purpose === 'bill' ? `Needs2U booking #${billBookingId!.slice(-6)}`
        : 'Needs2U booking',
    });
    res.status(200).json({ orderId: session.orderId, paymentUrl: session.paymentUrl, amount: paise / 100 });
  } catch (error) {
    if (error instanceof PaymentNotConfigured) {
      res.status(503).json({ message: 'Online payment is not available right now. Please choose another payment method, or contact support.' });
      return;
    }
    console.error('[HDFC] Could not start a payment:', error);
    res.status(502).json({ message: 'Could not start the payment. Please try again.' });
  }
};

// The page the app's WebView lands on when the customer is done: it tells
// the app (payment.success / payment.failed / payment.cancelled, as the old
// Razorpay checkout page did) and says so on screen. Must answer 200: HDFC
// does not allow a return URL that redirects.
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const sendReturnPage = (res: Response, message: Record<string, unknown>, title: string, detail: string) => {
  const json = JSON.stringify(message).replace(/</g, '\\u003c');
  res.status(200).set('Cache-Control', 'no-store').type('html').send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Needs2U payment</title>
  <style>
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #f8fafc;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    .box { text-align: center; padding: 24px; max-width: 360px; }
    h1 { color: #1e293b; font-size: 20px; margin: 0 0 8px; }
    p { color: #64748b; font-size: 15px; margin: 0; line-height: 1.45; }
  </style>
</head>
<body>
  <div class="box"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(detail)}</p></div>
  <script>
    (function () {
      var message = ${json};
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(message));
    })();
  </script>
</body>
</html>`);
};

const FAILED_REASON: Record<string, string> = {
  AUTHENTICATION_FAILED: 'The payment could not be authenticated.',
  AUTHORIZATION_FAILED: 'Your bank declined the payment.',
  JUSPAY_DECLINED: 'The payment was declined.',
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// GET or POST /api/pay/return (order_id, status, signature, … from HDFC).
// What HDFC sends with the customer is only a hint: the order's status is
// read from HDFC itself.
const paymentReturn: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  const params: Record<string, unknown> = {};
  for (const source of [req.query, req.body]) {
    if (!source || typeof source !== 'object') continue;
    for (const [name, value] of Object.entries(source)) if (typeof value === 'string') params[name] = value;
  }
  const orderId = String(params.order_id || params.orderId || '');
  if (!HDFC_ORDER_ID.test(orderId)) {
    sendReturnPage(res, { event: 'payment.failed', error: 'The payment details are missing.' }, 'Payment not completed', 'Please go back to the Needs2U app and try again.');
    return;
  }
  if (returnSignatureValid(params) === false) {
    console.warn(`[HDFC] Return for ${orderId}: the signature did not match. Going by the order's status from HDFC.`);
  }

  try {
    // A payment still going through (UPI, say) usually settles in seconds.
    let order = await hdfcOrderStatus(orderId);
    for (let i = 0; order && PAYMENT_PENDING.has(order.status) && i < 4; i++) {
      await sleep(2500);
      order = await hdfcOrderStatus(orderId);
    }

    if (order && order.status === 'CHARGED' && order.paidRupees > 0) {
      const paymentId = order.txnId || orderId;
      if (order.purpose === 'bill' && order.billBookingId) {
        const outcome = await payBookingBill(order.billBookingId, orderId, paymentId, order.paidRupees, order.customerId);
        if (outcome !== 'paid') console.warn(`[HDFC] Bill for booking ${order.billBookingId} (order ${orderId}) not marked Paid: ${outcome}`);
      }
      if (order.purpose === 'rental' && order.rentalPropertyId) {
        const outcome = await settleRentalPayment({
          propertyId: order.rentalPropertyId, planId: order.rentalPlanId, orderId, paymentId, paidRupees: order.paidRupees, ownerId: order.customerId,
        });
        if ('error' in outcome) console.warn(`[HDFC] Rental listing ${order.rentalPropertyId} (order ${orderId}) not marked paid: ${outcome.error}`);
      }
      sendReturnPage(res, { event: 'payment.success', orderId, paymentId, signature: paymentProofSignature(order) },
        'Payment successful', 'Taking you back to the Needs2U app…');
      return;
    }
    if (!order || PAYMENT_PENDING.has(order.status)) {
      // Not known yet: the app goes on, and the booking (or top-up) asks
      // HDFC again, and is refused if the payment did not go through.
      sendReturnPage(res, { event: 'payment.success', orderId, paymentId: orderId },
        'Payment processing', 'Taking you back to the Needs2U app…');
      return;
    }
    if (order.status === 'NEW') {
      sendReturnPage(res, { event: 'payment.cancelled', error: 'Payment cancelled' }, 'Payment cancelled', 'No money was taken. You can go back to the Needs2U app.');
      return;
    }
    const reason = FAILED_REASON[order.status] || 'The payment did not go through.';
    sendReturnPage(res, { event: 'payment.failed', error: reason }, 'Payment failed', `${reason} If money was taken from your account, your bank will return it.`);
  } catch (error) {
    console.error(`[HDFC] Return for ${orderId} failed:`, error);
    sendReturnPage(res, { event: 'payment.success', orderId, paymentId: orderId }, 'Payment processing', 'Taking you back to the Needs2U app…');
  }
};

router.post('/session', authenticateToken as RequestHandler, rateLimit('pay-session', 30, 10 * 60 * 1000), createSession as RequestHandler);
const returnLimit = rateLimit('pay-return', 60, 10 * 60 * 1000);
router.get('/return', returnLimit, paymentReturn);
router.post('/return', returnLimit, paymentReturn);

export default router;
