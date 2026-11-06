import crypto from 'crypto';
import fetch from 'node-fetch';
import { jwtSecret } from './jwtSecret';
import { orderPaidRupees } from './razorpayOrders';

// Online payments go through HDFC SmartGateway (run by Juspay), in place of
// Razorpay:
//
//   1. The app asks POST /api/pay/session (routes/pay.ts) for a payment page
//      for an amount. The order made there carries the payer's id.
//   2. The app opens that page in a WebView. When the customer is done, HDFC
//      sends them to /api/pay/return, which reads the order's status from
//      HDFC itself and tells the app how it went.
//   3. The app then makes the booking (or wallet top-up) with the order's id,
//      and that call asks HDFC again: paid in full, by this payer, and how
//      much (confirmOnlinePayment below). Nothing the app says about the
//      payment is taken on trust.
//
// Settings (Railway variables), from the config.json the SmartGateway
// dashboard gives under Payments > Settings > Security > Create New API Key:
//   HDFC_API_KEY                  API_KEY
//   HDFC_MERCHANT_ID              MERCHANT_ID
//   HDFC_PAYMENT_PAGE_CLIENT_ID   PAYMENT_PAGE_CLIENT_ID
//   HDFC_RESPONSE_KEY             RESPONSE_KEY
//   HDFC_BASE_URL                 BASE_URL: https://smartgateway.hdfcuat.bank.in
//                                 to test, https://smartgateway.hdfc.bank.in live

type HdfcConfig = { apiKey: string; merchantId: string; clientId: string; baseUrl: string };

const hdfcConfig = (): HdfcConfig | null => {
  const apiKey = process.env.HDFC_API_KEY;
  const merchantId = process.env.HDFC_MERCHANT_ID;
  const clientId = process.env.HDFC_PAYMENT_PAGE_CLIENT_ID;
  const baseUrl = process.env.HDFC_BASE_URL;
  if (!apiKey || !merchantId || !clientId || !baseUrl) return null;
  return { apiKey, merchantId, clientId, baseUrl: baseUrl.replace(/\/+$/, '') };
};

export const hdfcConfigured = (): boolean => hdfcConfig() !== null;

const hdfcRequest = async (cfg: HdfcConfig, method: 'GET' | 'POST', path: string, { body, customerId }: { body?: object; customerId?: string } = {}) => {
  // Basic authentication with the API key as the user name and no password.
  const user = cfg.apiKey.endsWith(':') ? cfg.apiKey : `${cfg.apiKey}:`;
  const res = await fetch(`${cfg.baseUrl}${path}`, {
    method,
    headers: {
      Authorization: `Basic ${Buffer.from(user).toString('base64')}`,
      'x-merchantid': cfg.merchantId,
      ...(customerId && { 'x-customerid': customerId }),
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body ? JSON.stringify(body) : undefined,
    timeout: 20_000,
  });
  const data: any = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
};

// Order ids HDFC accepts: letters and digits, fewer than 18 characters.
// Never "order_…" (Razorpay's), which is how the two are told apart.
export const HDFC_ORDER_ID = /^N2U[A-Z0-9]{5,14}$/;
export const newOrderId = (): string => `N2U${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`.toUpperCase();

// What the payment is for, kept on the HDFC order (udf1). A bill and a rental
// listing are settled by the return page itself (see routes/pay.ts); the
// others are made by the app afterwards.
export type PaymentPurpose = 'booking' | 'wallet' | 'bill' | 'rental';

export class PaymentNotConfigured extends Error {}

export const createHdfcSession = async (opts: {
  orderId: string;
  amountRupees: number;
  payer: { id: string; name?: string | null; email?: string | null; phone?: string | null };
  purpose: PaymentPurpose;
  billBookingId?: string | null;
  // A rental listing, and the plan if it is paying for one.
  rentalPropertyId?: string | null;
  rentalPlanId?: string | null;
  returnUrl: string;
  description: string;
}): Promise<{ orderId: string; paymentUrl: string }> => {
  const cfg = hdfcConfig();
  if (!cfg) throw new PaymentNotConfigured();
  // HDFC asks for a 10-digit mobile number without the country code.
  const phone = String(opts.payer.phone || '').replace(/\D/g, '').slice(-10);
  const email = String(opts.payer.email || '').trim();
  const { ok, status, data } = await hdfcRequest(cfg, 'POST', '/session', {
    customerId: opts.payer.id,
    body: {
      order_id: opts.orderId,
      amount: opts.amountRupees.toFixed(2),
      customer_id: opts.payer.id,
      ...(/^\S+@\S+\.\S+$/.test(email) && { customer_email: email }),
      ...(phone.length === 10 && { customer_phone: phone }),
      ...(opts.payer.name && { first_name: String(opts.payer.name).slice(0, 50) }),
      payment_page_client_id: cfg.clientId,
      action: 'paymentPage',
      return_url: opts.returnUrl,
      description: opts.description,
      udf1: opts.purpose,
      // udf6 onwards may hold the hyphens of a booking id.
      udf6: opts.billBookingId || '',
      udf7: opts.rentalPropertyId || '',
      udf8: opts.rentalPlanId || '',
    },
  });
  const paymentUrl = data?.payment_links?.web;
  if (!ok || typeof paymentUrl !== 'string') {
    console.error(`[HDFC] Session for ${opts.orderId} failed: HTTP ${status} ${data?.error_info?.developer_message || data?.error_message || data?.status || ''}`);
    throw new Error('Could not start the payment');
  }
  return { orderId: opts.orderId, paymentUrl };
};

export type HdfcOrder = {
  orderId: string;
  status: string;
  // Paid and not refunded, in rupees.
  paidRupees: number;
  customerId: string;
  txnId: string | null;
  purpose: string;
  billBookingId: string | null;
  rentalPropertyId: string | null;
  rentalPlanId: string | null;
};

// Statuses of a payment that may still go through.
export const PAYMENT_PENDING = new Set(['PENDING', 'PENDING_VBV', 'AUTHORIZING', 'STARTED']);

// The order as HDFC has it; null if HDFC could not be asked (not set up,
// network, or an answer that makes no sense).
export const hdfcOrderStatus = async (orderId: string, customerId?: string): Promise<HdfcOrder | null> => {
  const cfg = hdfcConfig();
  if (!cfg) return null;
  try {
    const { ok, status, data } = await hdfcRequest(cfg, 'GET', `/orders/${encodeURIComponent(orderId)}`, { customerId });
    if (data?.status === 'NOT_FOUND') {
      return { orderId, status: 'NOT_FOUND', paidRupees: 0, customerId: '', txnId: null, purpose: '', billBookingId: null, rentalPropertyId: null, rentalPlanId: null };
    }
    if (!ok || typeof data?.status !== 'string' || data.order_id !== orderId) {
      console.error(`[HDFC] Status of ${orderId}: HTTP ${status} ${data?.error_info?.developer_message || ''}`);
      return null;
    }
    const amount = Number(data.amount) || 0;
    const refunded = Number(data.amount_refunded) || 0;
    return {
      orderId,
      status: data.status,
      paidRupees: data.status === 'CHARGED' ? Math.max(0, Math.round((amount - refunded) * 100) / 100) : 0,
      customerId: String(data.customer_id || ''),
      txnId: data.txn_id ? String(data.txn_id) : null,
      purpose: String(data.udf1 || ''),
      billBookingId: data.udf6 ? String(data.udf6) : null,
      rentalPropertyId: data.udf7 ? String(data.udf7) : null,
      rentalPlanId: data.udf8 ? String(data.udf8) : null,
    };
  } catch (error) {
    console.error(`[HDFC] Status of ${orderId} could not be read:`, error);
    return null;
  }
};

// HDFC signs the parameters it sends the customer back with: every one but
// signature and signature_algorithm, sorted by name, written name=value and
// joined with &, URL-encoded as a whole, HMAC-SHA256 with the response key,
// base64. null when there is nothing to check (no key set, or no signature).
export const returnSignatureValid = (params: Record<string, unknown>): boolean | null => {
  const key = process.env.HDFC_RESPONSE_KEY;
  const { signature, signature_algorithm: algorithm, ...rest } = params;
  if (!key || typeof signature !== 'string' || !signature) return null;
  if (algorithm && String(algorithm).toUpperCase() !== 'HMAC-SHA256') return false;
  const signed = Object.keys(rest).sort().map((name) => `${name}=${rest[name]}`).join('&');
  const expected = crypto.createHmac('sha256', key).update(encodeURIComponent(signed)).digest('base64');
  let given = signature;
  try { given = decodeURIComponent(signature); } catch { /* sent as is */ }
  return given.length === expected.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
};

// The return page hands the app, with the order's id, this server's own
// signature over what HDFC said was paid. If HDFC cannot be asked when the
// booking is then made, the signature stands in for its answer (as
// Razorpay's own signature used to).
const proofKey = () => `${jwtSecret()}:payment-proof`;
const proofHmac = (orderId: string, paise: number, payerId: string, paymentId: string) =>
  crypto.createHmac('sha256', proofKey()).update(`${orderId}|${paise}|${payerId}|${paymentId}`).digest('hex');

export const paymentProofSignature = (order: HdfcOrder): string => {
  const paise = Math.round(order.paidRupees * 100);
  return `v1.${paise}.${proofHmac(order.orderId, paise, order.customerId, order.txnId || order.orderId)}`;
};

const paidFromProofSignature = (signature: unknown, orderId: string, payerId: string, paymentId: unknown): number | null => {
  if (typeof signature !== 'string' || typeof paymentId !== 'string') return null;
  const match = /^v1\.(\d{1,12})\.([0-9a-f]{64})$/.exec(signature);
  if (!match) return null;
  const paise = Number(match[1]);
  const expected = proofHmac(orderId, paise, payerId, paymentId);
  return crypto.timingSafeEqual(Buffer.from(match[2]), Buffer.from(expected)) && paise > 0 ? paise / 100 : null;
};

// Razorpay, for app versions from before HDFC: their checkout still hands
// over a Razorpay payment. Accepted while RAZORPAY_KEY_SECRET is set; remove
// the Razorpay variables once everyone has the new app.
const isRazorpayProof = (orderId: string, paymentId: unknown) =>
  orderId.startsWith('order_') && typeof paymentId === 'string' && paymentId.startsWith('pay_');

export const OLD_APP_PAYMENT = 'Payments from this version of the app can no longer be accepted. Please update the Needs2U app and try again.';

export type PaymentConfirmation =
  | { error: string; status?: number }
  // paidRupees null: Razorpay could not be asked how much (its signature
  // still proves the payment is real).
  | { orderId: string; paymentId: string; paidRupees: number | null };

const confirmRazorpayPayment = async (orderId: string, paymentId: string, signature: unknown): Promise<PaymentConfirmation> => {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return { error: OLD_APP_PAYMENT };
  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  if (typeof signature !== 'string' || signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    return { error: 'Payment verification failed.' };
  }
  return { orderId, paymentId, paidRupees: await orderPaidRupees(orderId) };
};

// Whether the payment the app names was really made, by `payerId` (the
// customer, or the partner topping up), and how much of it was paid.
export const confirmOnlinePayment = async (
  proof: { orderId?: unknown; paymentId?: unknown; signature?: unknown },
  payerId: string,
): Promise<PaymentConfirmation> => {
  const orderId = typeof proof.orderId === 'string' ? proof.orderId : '';
  if (!orderId) return { error: 'Missing payment verification details.' };
  if (isRazorpayProof(orderId, proof.paymentId)) return confirmRazorpayPayment(orderId, proof.paymentId as string, proof.signature);
  if (!HDFC_ORDER_ID.test(orderId)) return { error: 'Payment verification failed.' };

  const order = await hdfcOrderStatus(orderId, payerId);
  if (!order) {
    const paid = paidFromProofSignature(proof.signature, orderId, payerId, proof.paymentId);
    if (paid === null) return { error: 'We could not confirm your payment just now. Please try again in a minute.', status: 503 };
    return { orderId, paymentId: proof.paymentId as string, paidRupees: paid };
  }
  if (order.status === 'NOT_FOUND') return { error: 'Payment verification failed.' };
  if (order.customerId !== payerId) return { error: 'This payment was not made from your account.' };
  if (PAYMENT_PENDING.has(order.status)) return { error: 'Your payment is still being processed. Please try again in a minute.', status: 503 };
  if (order.status !== 'CHARGED' || order.paidRupees <= 0) return { error: 'This payment was not completed.' };
  return { orderId, paymentId: order.txnId || orderId, paidRupees: order.paidRupees };
};
