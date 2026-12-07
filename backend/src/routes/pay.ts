import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { rateLimit } from '../lib/rateLimit';
import { ADVANCE_PAID } from '../lib/advancePayment';
import { payBookingBill } from '../lib/bookingBill';
import { rentalCharge, settleRentalPayment } from '../lib/rentalCosts';
import { pgPlanCharge, settlePgPlanPayment } from '../lib/pgPlans';
import {
  RAZORPAY_ORDER_ID, RAZORPAY_PAYMENT_ID, PaymentNotConfigured, PaymentPurpose, RazorpayPayment,
  checkoutToken, checkoutTokenValid, createRazorpayOrder, fetchRazorpayOrder, fetchRazorpayPayment,
  razorpayConfigured, razorpayKeyId, razorpaySignatureValid,
} from '../lib/onlinePayments';

// Online payment through Razorpay (see lib/onlinePayments.ts).
const router = express.Router();

// This server's own address, for the checkout page and Razorpay's callback.
const publicBaseUrl = (req: Request): string => {
  const configured = process.env.PUBLIC_BASE_URL
    || (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : '');
  return (configured || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
};

const MAX_PAISE = 10_00_000 * 100;

// POST /api/pay/session { amount (paise), purpose?: 'booking' | 'wallet', billBookingId?, rentalPropertyId?, rentalPlanId?, pgId?, pgPlanId? }
// → { orderId, paymentUrl, amount (rupees) }
// paymentUrl is this server's checkout page for the Razorpay order, opened
// by the app in a WebView.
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
    if (!razorpayConfigured()) {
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
    // A PG Management plan: what the plan costs, not what the app sends.
    const pgId = typeof req.body?.pgId === 'string' && req.body.pgId ? req.body.pgId : null;
    const pgPlanId = typeof req.body?.pgPlanId === 'string' && req.body.pgPlanId ? req.body.pgPlanId : null;
    let pgDescription = '';
    if (pgId && pgPlanId && !billBookingId && !rentalPropertyId) {
      const charge = user.role === 'customer' ? await pgPlanCharge(user.id, pgId, pgPlanId) : { error: 'PG not found.', status: 404 };
      if ('error' in charge) {
        res.status(charge.status || 400).json({ message: charge.error });
        return;
      }
      paise = Math.round(charge.total * 100);
      purpose = 'pgplan';
      pgDescription = charge.description;
    }
    if (!Number.isFinite(paise) || paise < 100 || paise > MAX_PAISE) {
      res.status(400).json({ message: 'The amount to pay must be at least ₹1.' });
      return;
    }

    const payerExists = user.role === 'worker'
      ? await prisma.worker.count({ where: { id: user.id } })
      : await prisma.user.count({ where: { id: user.id } });
    if (!payerExists) {
      res.status(404).json({ message: 'Account not found.' });
      return;
    }
    const order = await createRazorpayOrder({
      amountPaise: paise,
      payerId: user.id,
      payerRole: user.role === 'worker' ? 'worker' : 'customer',
      purpose,
      billBookingId,
      rentalPropertyId: purpose === 'rental' ? rentalPropertyId : null,
      rentalPlanId: purpose === 'rental' ? rentalPlanId : null,
      pgId: purpose === 'pgplan' ? pgId : null,
      pgPlanId: purpose === 'pgplan' ? pgPlanId : null,
      description: purpose === 'pgplan' ? pgDescription
        : purpose === 'rental' ? rentalDescription
        : purpose === 'wallet' ? 'Needs2U wallet top-up'
        : purpose === 'bill' ? `Needs2U booking #${billBookingId!.slice(-6)}`
        : 'Needs2U booking',
    });
    const paymentUrl = `${publicBaseUrl(req)}/api/pay/checkout/${encodeURIComponent(order.orderId)}?t=${checkoutToken(order.orderId)}`;
    res.status(200).json({ orderId: order.orderId, paymentUrl, amount: paise / 100 });
  } catch (error) {
    if (error instanceof PaymentNotConfigured) {
      res.status(503).json({ message: 'Online payment is not available right now. Please choose another payment method, or contact support.' });
      return;
    }
    console.error('[Razorpay] Could not start a payment:', error);
    res.status(502).json({ message: 'Could not start the payment. Please try again.' });
  }
};


const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// For a value written into a <script>: no "</script>" can end it early.
const scriptJson = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

const PAGE_STYLE = `
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #f8fafc;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    .box { text-align: center; padding: 24px; max-width: 360px; }
    h1 { color: #1e293b; font-size: 20px; margin: 0 0 8px; }
    p { color: #64748b; font-size: 15px; margin: 0; line-height: 1.45; }
    button { margin-top: 20px; background: #083281; color: #fff; border: 0; border-radius: 12px; padding: 12px 28px;
      font-size: 15px; font-weight: 700; }
    button[hidden] { display: none; }`;

// The page the app's WebView lands on when the customer is done: it tells
// the app (payment.success / payment.failed / payment.cancelled) and says so
// on screen.
const sendReturnPage = (res: Response, message: Record<string, unknown>, title: string, detail: string) => {
  res.status(200).set('Cache-Control', 'no-store').type('html').send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Needs2U payment</title>
  <style>${PAGE_STYLE}</style>
</head>
<body>
  <div class="box"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(detail)}</p></div>
  <script>
    (function () {
      var message = ${scriptJson(message)};
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(message));
    })();
  </script>
</body>
</html>`);
};

// GET /api/pay/checkout/:orderId?t=…
// Opens Razorpay Checkout for the order. When the customer has paid,
// Razorpay posts the payment to /api/pay/return (redirect mode, which also
// works for UPI apps opened from the WebView). Closing the checkout tells the
// app the payment was cancelled.
const checkoutPage: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  const orderId = String(req.params.orderId || '');
  const keyId = razorpayKeyId();
  if (!RAZORPAY_ORDER_ID.test(orderId) || !checkoutTokenValid(orderId, req.query.t)) {
    sendReturnPage(res, { event: 'payment.failed', error: 'This payment link is not valid.' }, 'Payment not started', 'Please go back to the Needs2U app and try again.');
    return;
  }
  if (!keyId) {
    sendReturnPage(res, { event: 'payment.failed', error: 'Online payment is not available right now.' }, 'Payment not available', 'Please go back to the Needs2U app and choose another payment method.');
    return;
  }
  const order = await fetchRazorpayOrder(orderId);
  if (!order) {
    sendReturnPage(res, { event: 'payment.failed', error: 'Could not start the payment. Please try again.' }, 'Payment not started', 'Please go back to the Needs2U app and try again.');
    return;
  }
  if (order.status === 'paid') {
    sendReturnPage(res, { event: 'payment.failed', error: 'This payment has already been made.' }, 'Already paid', 'Please go back to the Needs2U app.');
    return;
  }

  const select = { name: true, email: true, phone: true } as const;
  const payer = order.payerRole === 'worker'
    ? await prisma.worker.findUnique({ where: { id: order.payerId }, select }).catch(() => null)
    : await prisma.user.findUnique({ where: { id: order.payerId }, select }).catch(() => null);
  const phone = String(payer?.phone || '').replace(/\D/g, '').slice(-10);
  const email = String(payer?.email || '').trim();

  const options = {
    key: keyId,
    order_id: orderId,
    amount: order.amountPaise,
    currency: 'INR',
    name: 'Needs2U',
    description: order.description || 'Needs2U payment',
    prefill: {
      ...(payer?.name && { name: String(payer.name).slice(0, 50) }),
      ...(/^\S+@\S+\.\S+$/.test(email) && { email }),
      ...(phone.length === 10 && { contact: phone }),
    },
    callback_url: `${publicBaseUrl(req)}/api/pay/return`,
    redirect: true,
    theme: { color: '#083281' },
  };

  res.status(200).set('Cache-Control', 'no-store').type('html').send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Needs2U payment</title>
  <style>${PAGE_STYLE}</style>
</head>
<body>
  <div class="box">
    <h1 id="title">Opening secure checkout…</h1>
    <p id="detail">Powered by Razorpay</p>
    <button id="pay" hidden>Pay ₹${escapeHtml((order.amountPaise / 100).toFixed(2))}</button>
  </div>
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
  <script>
    (function () {
      function tell(message) {
        if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(message));
      }
      var button = document.getElementById('pay');
      if (typeof Razorpay !== 'function') {
        document.getElementById('title').textContent = 'Could not open the checkout';
        document.getElementById('detail').textContent = 'Please check your connection and try again.';
        tell({ event: 'payment.failed', error: 'Could not open the payment page. Please check your connection and try again.' });
        return;
      }
      var options = ${scriptJson(options)};
      options.modal = {
        ondismiss: function () { tell({ event: 'payment.cancelled', error: 'Payment cancelled' }); }
      };
      var checkout = new Razorpay(options);
      function open() {
        document.getElementById('title').textContent = 'Secure checkout';
        button.hidden = false;
        checkout.open();
      }
      button.addEventListener('click', open);
      open();
    })();
  </script>
</body>
</html>`);
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Razorpay's failure fields come as error[code], error[description], … which
// the form parser makes into an object; the metadata is JSON.
const readCallbackError = (body: any): { description: string; reason: string } | null => {
  const error = body?.error;
  if (!error) return null;
  if (typeof error === 'object') {
    return { description: String(error.description || 'The payment did not go through.'), reason: String(error.reason || '') };
  }
  return { description: 'The payment did not go through.', reason: '' };
};

// POST (or GET) /api/pay/return: razorpay_order_id, razorpay_payment_id and
// razorpay_signature from Razorpay Checkout, or error[…] when it failed. The
// signature shows Razorpay sent it; how much was paid is read from Razorpay.
const paymentReturn: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  const params: Record<string, string> = {};
  for (const source of [req.query, req.body]) {
    if (!source || typeof source !== 'object') continue;
    for (const [name, value] of Object.entries(source)) if (typeof value === 'string') params[name] = value;
  }
  const failure = readCallbackError(req.body) || readCallbackError(req.query);
  if (failure) {
    if (failure.reason === 'payment_cancelled') {
      sendReturnPage(res, { event: 'payment.cancelled', error: 'Payment cancelled' }, 'Payment cancelled', 'No money was taken. You can go back to the Needs2U app.');
      return;
    }
    sendReturnPage(res, { event: 'payment.failed', error: failure.description }, 'Payment failed',
      `${failure.description} If money was taken from your account, your bank will return it.`);
    return;
  }

  const orderId = params.razorpay_order_id || '';
  const paymentId = params.razorpay_payment_id || '';
  const signature = params.razorpay_signature || '';
  if (!RAZORPAY_ORDER_ID.test(orderId) || !RAZORPAY_PAYMENT_ID.test(paymentId)) {
    sendReturnPage(res, { event: 'payment.failed', error: 'The payment details are missing.' }, 'Payment not completed', 'Please go back to the Needs2U app and try again.');
    return;
  }
  if (!razorpaySignatureValid(orderId, paymentId, signature)) {
    console.warn(`[Razorpay] Return for ${orderId}: the signature did not match.`);
    sendReturnPage(res, { event: 'payment.failed', error: 'The payment could not be verified.' }, 'Payment not verified',
      'Please go back to the Needs2U app. If money was taken from your account, contact support.');
    return;
  }
  const success = { event: 'payment.success', orderId, paymentId, signature };

  try {
    // A payment still going through (UPI, say) usually settles in seconds.
    let payment: RazorpayPayment | null = await fetchRazorpayPayment(orderId, paymentId);
    for (let i = 0; payment && (payment.status === 'created' || payment.status === 'authorized') && i < 4; i++) {
      await sleep(2500);
      payment = await fetchRazorpayPayment(orderId, paymentId);
    }

    if (payment && payment.paidRupees > 0) {
      const { order } = payment;
      if (order.purpose === 'bill' && order.billBookingId) {
        const outcome = await payBookingBill(order.billBookingId, orderId, paymentId, payment.paidRupees, order.payerId);
        if (outcome !== 'paid') console.warn(`[Razorpay] Bill for booking ${order.billBookingId} (order ${orderId}) not marked Paid: ${outcome}`);
      }
      if (order.purpose === 'rental' && order.rentalPropertyId) {
        const outcome = await settleRentalPayment({
          propertyId: order.rentalPropertyId, planId: order.rentalPlanId, orderId, paymentId, paidRupees: payment.paidRupees, ownerId: order.payerId,
        });
        if ('error' in outcome) console.warn(`[Razorpay] Rental listing ${order.rentalPropertyId} (order ${orderId}) not marked paid: ${outcome.error}`);
      }
      if (order.purpose === 'pgplan' && order.pgId && order.pgPlanId) {
        const outcome = await settlePgPlanPayment({
          pgId: order.pgId, planId: order.pgPlanId, orderId, paymentId, paidRupees: payment.paidRupees, ownerId: order.payerId,
        });
        if ('error' in outcome) console.warn(`[Razorpay] PG plan for ${order.pgId} (order ${orderId}) not started: ${outcome.error}`);
      }
      sendReturnPage(res, success, 'Payment successful', 'Taking you back to the Needs2U app…');
      return;
    }
    if (!payment || payment.status === 'created' || payment.status === 'authorized') {
      // Not known yet: the app goes on, and the booking (or top-up) asks
      // Razorpay again, and is refused if the payment did not go through.
      sendReturnPage(res, success, 'Payment processing', 'Taking you back to the Needs2U app…');
      return;
    }
    const reason = payment.errorDescription || 'The payment did not go through.';
    sendReturnPage(res, { event: 'payment.failed', error: reason }, 'Payment failed', `${reason} If money was taken from your account, your bank will return it.`);
  } catch (error) {
    console.error(`[Razorpay] Return for ${orderId} failed:`, error);
    sendReturnPage(res, success, 'Payment processing', 'Taking you back to the Needs2U app…');
  }
};

router.post('/session', authenticateToken as RequestHandler, rateLimit('pay-session', 30, 10 * 60 * 1000), createSession as RequestHandler);
router.get('/checkout/:orderId', rateLimit('pay-checkout', 60, 10 * 60 * 1000), checkoutPage);
const returnLimit = rateLimit('pay-return', 60, 10 * 60 * 1000);
router.get('/return', returnLimit, paymentReturn);
router.post('/return', returnLimit, paymentReturn);

export default router;
