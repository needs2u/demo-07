// A payment taken outside the app and recorded by admin, for B2B packages and
// rental plans that are assigned by hand. No money moves through these: they
// only keep track of what was agreed and what has come in.

export const shortText = (value: unknown, max: number) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null);

// How a plan can be paid for outside the app, for admin to record.
export const PAYMENT_METHODS = ['Cash', 'UPI', 'Bank transfer', 'Cheque', 'Other'];

// Where the money stands. A row with no amount due was paid in full online.
export const paymentStatus = (sub: { amountDue?: number | null; amountPaid: number }) => {
  const due = sub.amountDue ?? sub.amountPaid;
  if (due <= 0) return 'Free';
  if (sub.amountPaid + 0.005 >= due) return 'Paid';
  return sub.amountPaid > 0 ? 'Part paid' : 'Not paid';
};

export type PaymentFields = { amountDue?: number; amountPaid?: number; paymentMethod?: string | null; paymentReference?: string | null; paidAt?: Date | null };

// What admin may record about a payment. Only what was sent is in the result.
export const paymentFields = (body: any): { error: string } | { data: PaymentFields } => {
  const data: any = {};
  for (const field of ['amountDue', 'amountPaid']) {
    if (body?.[field] === undefined || body[field] === null || body[field] === '') continue;
    const amount = Number(body[field]);
    if (!Number.isFinite(amount) || amount < 0 || amount > 100_000_000) return { error: 'Amounts must be a number, zero or more.' };
    data[field] = Math.round(amount * 100) / 100;
  }
  if (body?.paymentMethod !== undefined) {
    if (body.paymentMethod && !PAYMENT_METHODS.includes(body.paymentMethod)) return { error: `How it was paid must be one of: ${PAYMENT_METHODS.join(', ')}.` };
    data.paymentMethod = body.paymentMethod || null;
  }
  if (body?.paymentReference !== undefined) data.paymentReference = shortText(body.paymentReference, 100);
  if (body?.paidAt !== undefined) {
    const paidAt = body.paidAt ? new Date(body.paidAt) : null;
    if (paidAt && Number.isNaN(paidAt.getTime())) return { error: 'Please check the payment date.' };
    data.paidAt = paidAt;
  }
  return { data };
};
