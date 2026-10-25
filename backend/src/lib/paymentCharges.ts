import prisma from '../prismaClient';

// Payment method charges (admin: Settings > Payments). Each way of paying
// can carry a flat ₹ charge or a % of the bill, added on top of it. None
// unless admin sets one, except Cash on Delivery's, which is the COD fee it
// has always had (₹20 unless changed). A booking keeps Cash on Delivery's
// charge in codFee and the others' in paymentFee.
//
// The apps work the charge out (customerapp/src/lib/paymentCharges.ts) and
// this checks it against the settings, so it can be neither left out nor
// changed:
//   - A % is of the bill before coupons, coins and wallet offers.
//   - A flat charge is paid once per checkout: a cart's bookings share a
//     checkoutId, and only the first one booked carries it.
// Property visits are priced by the server and have none.
export type PaymentChargeMethod = 'Wallet' | 'UPI' | 'CARD' | 'COD';

export interface PaymentCharge {
  value: number;
  type: 'flat' | 'percent';
}

export type PaymentCharges = Record<PaymentChargeMethod, PaymentCharge>;

// <KEY> holds the amount, <KEY>_TYPE 'flat' or 'percent'.
export const PAYMENT_CHARGE_KEYS: Record<PaymentChargeMethod, string> = {
  Wallet: 'WALLET_FEE',
  UPI: 'UPI_FEE',
  CARD: 'CARD_FEE',
  COD: 'COD_FEE',
};

const DEFAULT_PAYMENT_CHARGES: PaymentCharges = {
  Wallet: { value: 0, type: 'flat' },
  UPI: { value: 0, type: 'flat' },
  CARD: { value: 0, type: 'flat' },
  COD: { value: 20, type: 'flat' },
};

// How long after a checkout's first booking the rest of its bookings can
// count on the flat charge that booking paid. A cart places them one after
// another within seconds.
export const CHECKOUT_WINDOW_MS = 30 * 60 * 1000;

const round2 = (n: number) => Math.round(n * 100) / 100;

// Read defensively: the settings endpoint stores whatever text it is given.
// Kept in step with the customer app's parsePaymentCharges.
export const parsePaymentCharges = (settings: { key: string; value: string }[]): PaymentCharges => {
  const byKey: Record<string, string> = {};
  settings.forEach((s) => { byKey[s.key] = s.value; });
  const charges = { ...DEFAULT_PAYMENT_CHARGES };
  (Object.keys(PAYMENT_CHARGE_KEYS) as PaymentChargeMethod[]).forEach((method) => {
    const key = PAYMENT_CHARGE_KEYS[method];
    const type = byKey[`${key}_TYPE`] === 'percent' ? 'percent' : 'flat';
    const raw = Number(byKey[key]);
    const value = byKey[key] !== undefined && Number.isFinite(raw) && raw >= 0
      ? (type === 'percent' ? Math.min(100, raw) : raw)
      : DEFAULT_PAYMENT_CHARGES[method].value;
    charges[method] = { value, type };
  });
  return charges;
};

export const loadPaymentCharges = async (): Promise<PaymentCharges> => {
  const keys = Object.values(PAYMENT_CHARGE_KEYS).flatMap((key) => [key, `${key}_TYPE`]);
  const rows = await prisma.setting.findMany({ where: { key: { in: keys } } });
  return parsePaymentCharges(rows);
};

// 'Wallet', 'UPI', 'CARD', 'COD' as the apps send them (any case).
export const paymentChargeMethod = (method: unknown): PaymentChargeMethod | null => {
  const m = String(method || '').toUpperCase();
  if (m === 'WALLET') return 'Wallet';
  if (m === 'UPI') return 'UPI';
  if (m === 'CARD') return 'CARD';
  if (m === 'COD') return 'COD';
  return null;
};

// The charge a booking should carry. `total` is the booking's total as
// sent, which already includes `claimed` (the charge the app added) and has
// the coupon, coins and wallet offer taken off — so the bill a % is worked
// out on is total - claimed + those discounts. `checkoutPaidFlat`: another
// booking of the same checkout already carries the flat charge.
export const expectedPaymentCharge = (
  charges: PaymentCharges,
  method: unknown,
  amounts: { total: number; claimed: number; discounts: number },
  checkoutPaidFlat: boolean,
): number => {
  const m = paymentChargeMethod(method);
  const charge = m ? charges[m] : null;
  if (!charge || !(charge.value > 0)) return 0;
  if (charge.type === 'percent') {
    const bill = Math.max(0, amounts.total - amounts.claimed + amounts.discounts);
    return round2((bill * charge.value) / 100);
  }
  return checkoutPaidFlat ? 0 : round2(charge.value);
};

// Whether the flat charge for this payment method could already have been
// paid by another booking of the checkout — only then is it worth looking.
export const isFlatPaymentCharge = (charges: PaymentCharges, method: unknown): boolean => {
  const m = paymentChargeMethod(method);
  const charge = m ? charges[m] : null;
  return !!charge && charge.value > 0 && charge.type === 'flat';
};
