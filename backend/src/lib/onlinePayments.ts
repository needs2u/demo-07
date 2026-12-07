import crypto from 'crypto';
import fetch from 'node-fetch';
import { jwtSecret } from './jwtSecret';

// Online payments go through Razorpay:
//
//   1. The app asks POST /api/pay/session (routes/pay.ts) for a payment page
//      for an amount. The Razorpay order made there carries the payer's id
//      and what the payment is for in its notes.
//   2. The app opens that page (/api/pay/checkout/:orderId) in a WebView. It
//      runs Razorpay Checkout; when the customer has paid, Razorpay posts the
//      payment to /api/pay/return, which checks it with Razorpay and tells
//      the app how it went.
//   3. The app then makes the booking (or wallet top-up) with the order id,
//      payment id and Razorpay's signature, and that call checks again: the
//      signature, and with Razorpay itself that the payment was captured, by
//      this payer, and how much (confirmOnlinePayment below). Nothing the app
//      says about the payment is taken on trust.
//
// Settings (Railway variables), from the Razorpay dashboard under
// Account & Settings > API Keys:
//   RAZORPAY_KEY_ID      key id (rzp_test_… to test, rzp_live_… live)
//   RAZORPAY_KEY_SECRET  key secret
// RAZORPAY_KEY / RAZORPAY_SECRET are accepted as older names for the same.

const RAZORPAY_API = 'https://api.razorpay.com/v1';

type RazorpayConfig = { keyId: string; keySecret: string };

const razorpayConfig = (): RazorpayConfig | null => {
  const keyId = process.env.RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY;
  const keySecret = process.env.RAZORPAY_KEY_SECRET || process.env.RAZORPAY_SECRET;
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
};

export const razorpayConfigured = (): boolean => razorpayConfig() !== null;
export const razorpayKeyId = (): string | null => razorpayConfig()?.keyId || null;

const razorpayRequest = async (cfg: RazorpayConfig, method: 'GET' | 'POST', path: string, body?: object) => {
  const res = await fetch(`${RAZORPAY_API}${path}`, {
    method,
    headers: {
      Authorization: `Basic ${Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString('base64')}`,
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body ? JSON.stringify(body) : undefined,
    timeout: 20_000,
  });
  const data: any = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
};

const describeError = (data: any) => data?.error?.description || data?.error?.code || '';

export const RAZORPAY_ORDER_ID = /^order_[A-Za-z0-9]{6,30}$/;
export const RAZORPAY_PAYMENT_ID = /^pay_[A-Za-z0-9]{6,30}$/;

// What the payment is for, kept on the order (notes.purpose). A bill and a
// rental listing are settled by the return page itself (see routes/pay.ts);
// the others are made by the app afterwards.
export type PaymentPurpose = 'booking' | 'wallet' | 'bill' | 'rental' | 'pgplan';
export type PayerRole = 'customer' | 'worker';

export class PaymentNotConfigured extends Error {}

export type RazorpayOrder = {
  orderId: string;
  // created | attempted | paid
  status: string;
  amountPaise: number;
  payerId: string;
  payerRole: PayerRole;
  purpose: string;
  description: string;
  billBookingId: string | null;
  rentalPropertyId: string | null;
  rentalPlanId: string | null;
  // A PG Management plan: the PG and the plan.
  pgId: string | null;
  pgPlanId: string | null;
};

const orderFromApi = (data: any): RazorpayOrder => {
  const notes = data?.notes && typeof data.notes === 'object' && !Array.isArray(data.notes) ? data.notes : {};
  return {
    orderId: String(data.id),
    status: String(data.status || ''),
    amountPaise: Number(data.amount) || 0,
    payerId: String(notes.payerId || ''),
    payerRole: notes.payerRole === 'worker' ? 'worker' : 'customer',
    purpose: String(notes.purpose || ''),
    description: String(notes.description || ''),
    billBookingId: notes.billBookingId ? String(notes.billBookingId) : null,
    rentalPropertyId: notes.rentalPropertyId ? String(notes.rentalPropertyId) : null,
    rentalPlanId: notes.rentalPlanId ? String(notes.rentalPlanId) : null,
    pgId: notes.pgId ? String(notes.pgId) : null,
    pgPlanId: notes.pgPlanId ? String(notes.pgPlanId) : null,
  };
};

export const createRazorpayOrder = async (opts: {
  amountPaise: number;
  payerId: string;
  payerRole: PayerRole;
  purpose: PaymentPurpose;
  billBookingId?: string | null;
  // A rental listing, and the plan if it is paying for one.
  rentalPropertyId?: string | null;
  rentalPlanId?: string | null;
  pgId?: string | null;
  pgPlanId?: string | null;
  description: string;
}): Promise<RazorpayOrder> => {
  const cfg = razorpayConfig();
  if (!cfg) throw new PaymentNotConfigured();
  // Razorpay allows receipts of up to 40 characters.
  const receipt = `n2u_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
  const { ok, status, data } = await razorpayRequest(cfg, 'POST', '/orders', {
    amount: opts.amountPaise,
    currency: 'INR',
    receipt,
    // Notes take up to 15 values of up to 256 characters each.
    notes: {
      payerId: opts.payerId,
      payerRole: opts.payerRole,
      purpose: opts.purpose,
      description: opts.description.slice(0, 250),
      billBookingId: opts.billBookingId || '',
      rentalPropertyId: opts.rentalPropertyId || '',
      rentalPlanId: opts.rentalPlanId || '',
      pgId: opts.pgId || '',
      pgPlanId: opts.pgPlanId || '',
    },
  });
  if (!ok || typeof data?.id !== 'string') {
    console.error(`[Razorpay] Order for ${opts.amountPaise} paise failed: HTTP ${status} ${describeError(data)}`);
    throw new Error('Could not start the payment');
  }
  return orderFromApi(data);
};

// The order as Razorpay has it; null if Razorpay could not be asked (not set
// up, network) or it does not know the order.
export const fetchRazorpayOrder = async (orderId: string): Promise<RazorpayOrder | null> => {
  const cfg = razorpayConfig();
  if (!cfg || !RAZORPAY_ORDER_ID.test(orderId)) return null;
  try {
    const { ok, status, data } = await razorpayRequest(cfg, 'GET', `/orders/${encodeURIComponent(orderId)}`);
    if (!ok || data?.id !== orderId) {
      console.error(`[Razorpay] Order ${orderId}: HTTP ${status} ${describeError(data)}`);
      return null;
    }
    return orderFromApi(data);
  } catch (error) {
    console.error(`[Razorpay] Order ${orderId} could not be read:`, error);
    return null;
  }
};

// Razorpay signs a successful checkout: HMAC-SHA256 of "order_id|payment_id"
// with the key secret, hex.
export const razorpaySignatureValid = (orderId: string, paymentId: string, signature: unknown): boolean => {
  const cfg = razorpayConfig();
  if (!cfg || typeof signature !== 'string') return false;
  const expected = crypto.createHmac('sha256', cfg.keySecret).update(`${orderId}|${paymentId}`).digest('hex');
  return signature.length === expected.length && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
};

export type RazorpayPayment = {
  orderId: string;
  paymentId: string;
  // created | authorized | captured | refunded | failed
  status: string;
  // Captured and not refunded, in rupees.
  paidRupees: number;
  errorDescription: string | null;
  order: RazorpayOrder;
};

// The payment, checked against its order. An authorized payment is captured
// here, so payments go through whether or not automatic capture is on in the
// Razorpay dashboard. null if Razorpay could not be asked.
export const fetchRazorpayPayment = async (orderId: string, paymentId: string): Promise<RazorpayPayment | null> => {
  const cfg = razorpayConfig();
  if (!cfg || !RAZORPAY_ORDER_ID.test(orderId) || !RAZORPAY_PAYMENT_ID.test(paymentId)) return null;
  try {
    const order = await fetchRazorpayOrder(orderId);
    if (!order) return null;
    let { ok, status, data } = await razorpayRequest(cfg, 'GET', `/payments/${encodeURIComponent(paymentId)}`);
    if (!ok || data?.id !== paymentId) {
      console.error(`[Razorpay] Payment ${paymentId}: HTTP ${status} ${describeError(data)}`);
      return null;
    }
    if (data.order_id !== orderId) {
      return { orderId, paymentId, status: 'mismatch', paidRupees: 0, errorDescription: 'This payment is for another order.', order };
    }
    if (data.status === 'authorized') {
      const captured = await razorpayRequest(cfg, 'POST', `/payments/${encodeURIComponent(paymentId)}/capture`, { amount: data.amount, currency: data.currency || 'INR' });
      if (captured.ok && captured.data?.id === paymentId) {
        data = captured.data;
      } else {
        // Captured meanwhile by Razorpay's own automatic capture, most likely.
        const again = await razorpayRequest(cfg, 'GET', `/payments/${encodeURIComponent(paymentId)}`);
        if (again.ok && again.data?.id === paymentId) data = again.data;
        else console.error(`[Razorpay] Capture of ${paymentId}: HTTP ${captured.status} ${describeError(captured.data)}`);
      }
    }
    const amount = Number(data.amount) || 0;
    const refunded = Number(data.amount_refunded) || 0;
    const paidPaise = data.status === 'captured' || data.status === 'refunded' ? Math.max(0, amount - refunded) : 0;
    return {
      orderId,
      paymentId,
      status: String(data.status || ''),
      paidRupees: Math.round(paidPaise) / 100,
      errorDescription: data.error_description ? String(data.error_description) : null,
      order,
    };
  } catch (error) {
    console.error(`[Razorpay] Payment ${paymentId} could not be read:`, error);
    return null;
  }
};

// The checkout page's address holds this, so only the app that asked for
// the payment can open it (it shows the payer's name, email and phone).
export const checkoutToken = (orderId: string): string =>
  crypto.createHmac('sha256', `${jwtSecret()}:razorpay-checkout`).update(orderId).digest('hex').slice(0, 32);

export const checkoutTokenValid = (orderId: string, token: unknown): boolean => {
  if (typeof token !== 'string') return false;
  const expected = checkoutToken(orderId);
  return token.length === expected.length && crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected));
};

export type PaymentConfirmation =
  | { error: string; status?: number }
  | { orderId: string; paymentId: string; paidRupees: number };

// Whether the payment the app names was really made, by `payerId` (the
// customer, or the partner topping up), and how much of it was paid.
export const confirmOnlinePayment = async (
  proof: { orderId?: unknown; paymentId?: unknown; signature?: unknown },
  payerId: string,
): Promise<PaymentConfirmation> => {
  const orderId = typeof proof.orderId === 'string' ? proof.orderId : '';
  const paymentId = typeof proof.paymentId === 'string' ? proof.paymentId : '';
  if (!orderId || !paymentId) return { error: 'Missing payment verification details.' };
  if (!razorpayConfigured()) return { error: 'Online payment is not available right now. Please contact support.', status: 503 };
  if (!RAZORPAY_ORDER_ID.test(orderId) || !RAZORPAY_PAYMENT_ID.test(paymentId)) {
    return { error: 'Payments from this version of the app can no longer be accepted. Please update the Needs2U app and try again.' };
  }
  if (!razorpaySignatureValid(orderId, paymentId, proof.signature)) return { error: 'Payment verification failed.' };

  const payment = await fetchRazorpayPayment(orderId, paymentId);
  if (!payment) return { error: 'We could not confirm your payment just now. Please try again in a minute.', status: 503 };
  if (payment.status === 'mismatch') return { error: 'Payment verification failed.' };
  if (payment.order.payerId !== payerId) return { error: 'This payment was not made from your account.' };
  if (payment.status === 'created' || payment.status === 'authorized') {
    return { error: 'Your payment is still being processed. Please try again in a minute.', status: 503 };
  }
  if (payment.paidRupees <= 0) return { error: 'This payment was not completed.' };
  return { orderId, paymentId, paidRupees: payment.paidRupees };
};
