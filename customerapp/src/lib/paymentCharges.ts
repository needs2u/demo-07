// Charges admin sets for each way of paying (Settings > Payments): a flat
// ₹ amount or a % of the bill, added on top of it. None unless admin sets
// one, except Cash on Delivery's, which is the COD fee it has always had
// (default ₹20).
//
// A % is worked out on the bill before coupons, coins and wallet offers. A
// cart pays a flat charge once (on its first booking) and a % on each
// booking's own bill. A booking keeps Cash on Delivery's charge in codFee
// and the others' in paymentFee. Property visits and add-ons have none.
export type PaymentChargeMethod = 'Wallet' | 'UPI' | 'CARD' | 'COD';

export interface PaymentCharge {
  value: number;
  type: 'flat' | 'percent';
}

export type PaymentCharges = Record<PaymentChargeMethod, PaymentCharge>;

// The Setting keys: <KEY> holds the amount, <KEY>_TYPE 'flat' or 'percent'.
export const PAYMENT_CHARGE_KEYS: Record<PaymentChargeMethod, string> = {
  Wallet: 'WALLET_FEE',
  UPI: 'UPI_FEE',
  CARD: 'CARD_FEE',
  COD: 'COD_FEE',
};

export const DEFAULT_PAYMENT_CHARGES: PaymentCharges = {
  Wallet: { value: 0, type: 'flat' },
  UPI: { value: 0, type: 'flat' },
  CARD: { value: 0, type: 'flat' },
  COD: { value: 20, type: 'flat' },
};

const round2 = (n: number) => Math.round(n * 100) / 100;

// Read defensively: the settings endpoint stores whatever text it is given.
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

// 'wallet' / 'Wallet', 'upi', 'card' / 'CARD', 'cod' / 'COD' — the screens
// spell the methods differently.
const methodOf = (method: string | null | undefined): PaymentChargeMethod | null => {
  const m = String(method || '').toUpperCase();
  if (m === 'WALLET') return 'Wallet';
  if (m === 'UPI') return 'UPI';
  if (m === 'CARD') return 'CARD';
  if (m === 'COD') return 'COD';
  return null;
};

// The charge for paying `bill` this way. 0 = none.
export const paymentChargeFor = (charges: PaymentCharges | null | undefined, method: string | null | undefined, bill: number): number => {
  const m = methodOf(method);
  const charge = m ? charges?.[m] : undefined;
  if (!charge || !(charge.value > 0)) return 0;
  return charge.type === 'percent' ? round2((Math.max(0, Number(bill) || 0) * charge.value) / 100) : round2(charge.value);
};

export const paymentChargeIsFlat = (charges: PaymentCharges | null | undefined, method: string | null | undefined): boolean => {
  const m = methodOf(method);
  return !m || charges?.[m]?.type !== 'percent';
};

// "+₹20" or "+2%", for the payment options. null when there is no charge.
export const paymentChargeBadge = (charges: PaymentCharges | null | undefined, method: string | null | undefined): string | null => {
  const m = methodOf(method);
  const charge = m ? charges?.[m] : undefined;
  if (!charge || !(charge.value > 0)) return null;
  return charge.type === 'percent' ? `+${charge.value}%` : `+₹${Number(charge.value).toFixed(2)}`;
};

// What a booking's charge is called on bills and receipts.
export const paymentChargeLabel = (method: string | null | undefined): string => {
  const m = methodOf(method);
  if (m === 'COD') return 'Cash on Delivery Fee';
  if (m === 'Wallet') return 'Wallet Payment Charges';
  if (m === 'CARD') return 'Card Payment Charges';
  return 'Online Payment Charges';
};
