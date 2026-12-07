import type { Prisma } from '@prisma/client';
import prisma from '../prismaClient';
import { notifyUser } from './b2b';
import { PG_PLAN_PAYMENT, lockOrder } from './razorpayOrders';
import { razorpayConfigured } from './onlinePayments';
import { rentalGstPercent, withGst } from './rentalCosts';

// PG Management plans: what a PG owner pays Needs2U to use PG Management for
// one PG (routes/pgPlans.ts; admin panel: Properties → PG Management).
//
// The owner switches PG Management on for a PG themselves, in the app: by
// starting its free trial (once per PG; Settings: trial days and optional
// trial limits) or by paying for a plan. Payment is only in the app. Admin can
// also switch a PG on (it then starts its trial), give a plan directly, or
// switch a PG off. A plan runs for its number of days
// and sets how many tenants, rooms and beds the PG can have and which parts of
// PG Management are on. Admin can assign a plan with this PG's own days,
// limits, features and price.
//
// When neither a plan nor the trial is running, the PG is read-only: the owner
// and tenants still see everything, nothing can be added or changed until it
// is renewed, and nothing is ever deleted.
//
// Settings → "Plans required" off: every PG has everything with no limit (as
// before plans existed).

const DAY_MS = 24 * 60 * 60 * 1000;

// Parts of PG Management a plan can switch off. Floors, rooms, tenants and
// rent are always on: they are what PG Management is.
export const PG_FEATURES = [
  { key: 'tenantApp', label: 'Tenant app (My PG)', hint: 'Tenants see their stay, rent, receipts and more in the app' },
  { key: 'attendance', label: 'Attendance', hint: 'Daily attendance and leave' },
  { key: 'expenses', label: 'Expenses', hint: 'The PG’s spending' },
  { key: 'complaints', label: 'Complaints', hint: 'Tenants’ complaints and their status' },
  { key: 'visitors', label: 'Visitors', hint: 'Visitor log and guest beds' },
  { key: 'ledger', label: 'Cash book & reports', hint: 'The PG’s cash book and monthly reports (each tenant’s own rent ledger is always on)' },
  { key: 'agreements', label: 'Rental agreements', hint: 'Agreements signed in the app' },
  { key: 'terms', label: 'Terms & conditions', hint: 'Terms tenants read and sign' },
  { key: 'notifications', label: 'Notifications', hint: 'Owner and tenants are notified of every change' },
] as const;
export type PgFeature = (typeof PG_FEATURES)[number]['key'];
export type PgFeatures = Record<PgFeature, boolean>;

export const featureLabel = (key: PgFeature) => PG_FEATURES.find((f) => f.key === key)?.label ?? key;

// Every known feature, on unless switched off (false).
export const cleanFeatures = (value: unknown): PgFeatures => {
  const src = value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  return Object.fromEntries(PG_FEATURES.map((f) => [f.key, src[f.key] !== false])) as PgFeatures;
};

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

const SETTING_KEY = 'pg_plan_settings';

export type PgPlanSettings = {
  // Off: plans are not needed, every PG has everything.
  required: boolean;
  trialDays: number;
  trialMaxTenants: number | null;
  trialMaxRooms: number | null;
  trialMaxBeds: number | null;
  // The owner is reminded this many days before a plan or trial ends.
  reminderDays: number;
};

export const DEFAULT_PG_PLAN_SETTINGS: PgPlanSettings = {
  required: true, trialDays: 30, trialMaxTenants: null, trialMaxRooms: null, trialMaxBeds: null, reminderDays: 3,
};

const limitOrNull = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);

export const pgPlanSettings = async (): Promise<PgPlanSettings> => {
  const row = await prisma.setting.findUnique({ where: { key: SETTING_KEY } });
  let saved: any = {};
  try { saved = row ? JSON.parse(row.value) : {}; } catch { saved = {}; }
  const d = DEFAULT_PG_PLAN_SETTINGS;
  const days = (v: unknown, fallback: number, max: number) => (Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= max ? Number(v) : fallback);
  return {
    required: typeof saved.required === 'boolean' ? saved.required : d.required,
    trialDays: days(saved.trialDays, d.trialDays, 3650),
    trialMaxTenants: limitOrNull(saved.trialMaxTenants),
    trialMaxRooms: limitOrNull(saved.trialMaxRooms),
    trialMaxBeds: limitOrNull(saved.trialMaxBeds),
    reminderDays: days(saved.reminderDays, d.reminderDays, 60),
  };
};

export const savePgPlanSettings = async (settings: PgPlanSettings) => {
  await prisma.setting.upsert({
    where: { key: SETTING_KEY },
    update: { value: JSON.stringify(settings) },
    create: { key: SETTING_KEY, value: JSON.stringify(settings), description: 'PG Management plans: required, free trial and reminders' },
  });
};

// ---------------------------------------------------------------------------
// What a PG has now
// ---------------------------------------------------------------------------

export type PgLimits = { maxTenants: number | null; maxRooms: number | null; maxBeds: number | null };

export type PgAccess = {
  // free: plans not required · plan · trial · expired (read-only) · pending (trial starts on approval)
  state: 'free' | 'plan' | 'trial' | 'expired' | 'pending';
  planName: string | null;
  subscriptionId: string | null;
  endsAt: Date | null;
  daysLeft: number | null;
  readOnly: boolean;
  limits: PgLimits;
  features: PgFeatures;
  // A plan bought or assigned to start after this one.
  next: { planName: string; startsAt: Date; endsAt: Date } | null;
};

const NO_LIMITS: PgLimits = { maxTenants: null, maxRooms: null, maxBeds: null };
const daysUntil = (d: Date, now: Date) => Math.max(0, Math.ceil((d.getTime() - now.getTime()) / DAY_MS));

type PgForAccess = { id: string; approvalStatus: string; trialEndsAt: Date | null };

export const pgAccess = async (pg: PgForAccess, given?: PgPlanSettings): Promise<PgAccess> => {
  const settings = given ?? (await pgPlanSettings());
  const allOn = cleanFeatures({});
  if (!settings.required) {
    return { state: 'free', planName: null, subscriptionId: null, endsAt: null, daysLeft: null, readOnly: false, limits: NO_LIMITS, features: allOn, next: null };
  }
  const now = new Date();
  const subs = await prisma.pgSubscription.findMany({ where: { pgId: pg.id, cancelledAt: null, endsAt: { gt: now } }, orderBy: { startsAt: 'asc' } });
  const running = subs.filter((s) => s.startsAt <= now);
  const current = running[running.length - 1];
  const upcoming = subs.find((s) => s.startsAt > now);
  const next = upcoming ? { planName: upcoming.planName, startsAt: upcoming.startsAt, endsAt: upcoming.endsAt } : null;
  if (current) {
    return {
      state: 'plan', planName: current.planName, subscriptionId: current.id, endsAt: current.endsAt, daysLeft: daysUntil(current.endsAt, now), readOnly: false,
      limits: { maxTenants: current.maxTenants, maxRooms: current.maxRooms, maxBeds: current.maxBeds }, features: cleanFeatures(current.features), next,
    };
  }
  const trialLimits = { maxTenants: settings.trialMaxTenants, maxRooms: settings.trialMaxRooms, maxBeds: settings.trialMaxBeds };
  if (pg.approvalStatus !== 'approved' && !pg.trialEndsAt) {
    return { state: 'pending', planName: null, subscriptionId: null, endsAt: null, daysLeft: settings.trialDays, readOnly: false, limits: trialLimits, features: allOn, next };
  }
  let trialEndsAt = pg.trialEndsAt;
  if (!trialEndsAt) {
    // Approved before trials existed (or the migration missed it).
    trialEndsAt = await startTrial(pg.id, settings);
  }
  if (trialEndsAt > now) {
    return { state: 'trial', planName: null, subscriptionId: null, endsAt: trialEndsAt, daysLeft: daysUntil(trialEndsAt, now), readOnly: false, limits: trialLimits, features: allOn, next };
  }
  const last = await prisma.pgSubscription.findFirst({ where: { pgId: pg.id, startsAt: { lte: now } }, orderBy: { endsAt: 'desc' } });
  const ended = last && (last.cancelledAt ?? last.endsAt) > trialEndsAt ? (last.cancelledAt && last.cancelledAt < last.endsAt ? last.cancelledAt : last.endsAt) : trialEndsAt;
  return {
    state: 'expired', planName: last?.planName ?? null, subscriptionId: null, endsAt: ended, daysLeft: 0, readOnly: true,
    limits: NO_LIMITS, features: allOn, next,
  };
};

// The free trial, from the day PG Management is first switched on (the owner
// taps Start free trial, or admin switches it on). Switching on
// again later (after a switch-off) does not give a new one.
export const startTrial = async (pgId: string, given?: PgPlanSettings): Promise<Date> => {
  const settings = given ?? (await pgPlanSettings());
  const endsAt = new Date(Date.now() + settings.trialDays * DAY_MS);
  await prisma.pgHostel.updateMany({ where: { id: pgId, trialEndsAt: null }, data: { trialEndsAt: endsAt } });
  const pg = await prisma.pgHostel.findUnique({ where: { id: pgId }, select: { trialEndsAt: true } });
  return pg?.trialEndsAt ?? endsAt;
};

export const accessOut = (a: PgAccess) => ({
  state: a.state,
  planName: a.planName,
  endsAt: a.endsAt,
  daysLeft: a.daysLeft,
  readOnly: a.readOnly,
  limits: a.limits,
  features: a.features,
  next: a.next,
});

const STATE_WORDS = (a: PgAccess) =>
  a.state === 'trial' ? 'free trial' : a.planName ? `${a.planName} plan` : 'plan';

// Why a change is refused while read-only.
export const readOnlyMessage = (a: PgAccess, who: 'owner' | 'tenant' = 'owner') => {
  const when = a.endsAt ? ` on ${a.endsAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}` : '';
  return who === 'owner'
    ? `Your PG Management ${STATE_WORDS(a)} ended${when}. You can still see everything, but to add or change anything please renew from PG Dashboard → Plan. Nothing has been deleted.`
    : 'Your PG’s PG Management plan has ended, so this cannot be changed right now. Please ask your PG owner.';
};

export const featureOffMessage = (a: PgAccess, feature: PgFeature, who: 'owner' | 'tenant' = 'owner') =>
  who === 'owner'
    ? `${featureLabel(feature)} is not in your ${STATE_WORDS(a)}. Choose a plan with it from PG Dashboard → Plan.`
    : `${featureLabel(feature)} is not available for your PG right now. Please ask your PG owner.`;

export const limitMessage = (a: PgAccess, what: 'tenants' | 'rooms' | 'beds', max: number, wanted: number) =>
  `Your ${STATE_WORDS(a)} allows up to ${max} ${what}${wanted > max ? `, and this would make ${wanted}` : ''}. Choose a bigger plan from PG Dashboard → Plan.`;

// ---------------------------------------------------------------------------
// Starting a subscription (paid online or assigned by admin)
// ---------------------------------------------------------------------------

type Tx = Prisma.TransactionClient;

export type NewSubscription = {
  pgId: string;
  planId: string | null;
  planName: string;
  days: number;
  limits: PgLimits;
  features: PgFeatures;
  // now: replaces what is running · after: starts when what is running ends.
  // Default: after, for the same plan (a renewal); now, for another plan.
  start?: 'now' | 'after';
  startsAt?: Date;
  amountDue?: number | null;
  amountPaid?: number;
  gstAmount?: number | null;
  paymentMethod?: string | null;
  paymentReference?: string | null;
  paidAt?: Date | null;
  source: 'online' | 'admin';
  paymentOrderId?: string | null;
  paymentId?: string | null;
  note?: string | null;
};

export const createPgSubscription = async (tx: Tx, input: NewSubscription) => {
  const now = new Date();
  const live = await tx.pgSubscription.findMany({ where: { pgId: input.pgId, cancelledAt: null, endsAt: { gt: now } }, orderBy: { endsAt: 'desc' } });
  const current = live.find((s) => s.startsAt <= now) ?? null;
  const lastEnd = live[0]?.endsAt ?? null;
  const sameAsLast = !!live[0] && !!input.planId && live[0].planId === input.planId;
  const start = input.start ?? (sameAsLast || !current ? 'after' : 'now');
  let startsAt: Date;
  if (input.startsAt) {
    startsAt = input.startsAt;
  } else if (start === 'after' && lastEnd) {
    startsAt = lastEnd;
  } else {
    startsAt = now;
    // Another plan takes over now: what was running (and anything queued
    // after it) stops.
    for (const s of live) {
      await tx.pgSubscription.update({ where: { id: s.id }, data: { cancelledAt: now, note: [s.note, `Replaced by ${input.planName}`].filter(Boolean).join(' · ') } });
    }
  }
  return tx.pgSubscription.create({
    data: {
      pgId: input.pgId,
      planId: input.planId,
      planName: input.planName,
      maxTenants: input.limits.maxTenants,
      maxRooms: input.limits.maxRooms,
      maxBeds: input.limits.maxBeds,
      features: input.features,
      startsAt,
      endsAt: new Date(startsAt.getTime() + input.days * DAY_MS),
      amountDue: input.amountDue ?? null,
      amountPaid: input.amountPaid ?? 0,
      gstAmount: input.gstAmount ?? null,
      paymentMethod: input.paymentMethod ?? null,
      paymentReference: input.paymentReference ?? null,
      paidAt: input.paidAt ?? null,
      source: input.source,
      paymentOrderId: input.paymentOrderId ?? null,
      paymentId: input.paymentId ?? null,
      note: input.note ?? null,
    },
  });
};

export const dateWordsIn = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

export const tellOwnerAboutPlan = (ownerId: string, pg: { id: string; name: string }, title: string, message: string) =>
  notifyUser(ownerId, title, message, { type: 'pg', audience: 'owner', screen: 'PgPlan', params: { pgId: pg.id } }).catch(() => undefined);

// ---------------------------------------------------------------------------
// Paying in the app
// ---------------------------------------------------------------------------

export const planPrice = async (plan: { price: number }) => withGst(plan.price, await rentalGstPercent());

// What the owner pays for a plan for one of their PGs.
export const pgPlanCharge = async (ownerId: string, pgId: string, planId: string): Promise<
  { error: string; status?: number } | { total: number; description: string; planId: string; pgId: string }
> => {
  const pg = await prisma.pgHostel.findUnique({ where: { id: pgId }, select: { id: true, name: true, ownerId: true, approvalStatus: true } });
  if (!pg || pg.ownerId !== ownerId) return { error: 'PG not found.', status: 404 };
  if (pg.approvalStatus === 'revoked') return { error: 'PG Management for this PG has been switched off by Needs2U. Please contact support.' };
  const plan = await prisma.pgPlan.findUnique({ where: { id: planId } });
  if (!plan || !plan.active || plan.archivedAt) return { error: 'This plan is not available any more. Please choose another.' };
  if (plan.price <= 0) return { error: 'This plan has no price set. Please choose another, or contact support.' };
  const fit = await planFitsPg(plan, pg.id);
  if (fit) return { error: fit };
  const charges = await planPrice(plan);
  return { total: charges.total, description: `Needs2U PG Management: ${plan.name} for ${pg.name}`.slice(0, 250), planId: plan.id, pgId: pg.id };
};

// Why a plan is too small for what the PG already has, or null.
export const planFitsPg = async (limits: PgLimits & { name?: string }, pgId: string): Promise<string | null> => {
  const [tenants, rooms, beds] = await Promise.all([
    prisma.pgTenant.count({ where: { pgId, status: { in: ['active', 'notice'] } } }),
    prisma.pgRoom.count({ where: { pgId } }),
    prisma.pgBed.count({ where: { pgId } }),
  ]);
  const over = [
    limits.maxTenants != null && tenants > limits.maxTenants ? `${tenants} tenants (plan: ${limits.maxTenants})` : null,
    limits.maxRooms != null && rooms > limits.maxRooms ? `${rooms} rooms (plan: ${limits.maxRooms})` : null,
    limits.maxBeds != null && beds > limits.maxBeds ? `${beds} beds (plan: ${limits.maxBeds})` : null,
  ].filter(Boolean);
  return over.length ? `${limits.name ? `The ${limits.name} plan` : 'This plan'} is too small: your PG has ${over.join(', ')}.` : null;
};

type Settled = { done: true; already?: boolean } | { error: string };

// Local development only: with LOCAL_DEV_TEST_PAYMENTS=true in backend/.env,
// and Razorpay not set up, owners get a "Test payment" button that starts a
// plan as if paid, to test everything after payment. Never on a real server:
// off in production, on Railway, and whenever Razorpay keys are set.
export const localTestPayments = (): boolean =>
  process.env.LOCAL_DEV_TEST_PAYMENTS === 'true'
  && process.env.NODE_ENV !== 'production'
  && !Object.keys(process.env).some((k) => k.startsWith('RAILWAY_'))
  && !razorpayConfigured();

// Starts the plan for a payment, from the payment return page and from the
// app (whichever comes first; the second finds it done). An order is used once.
export const settlePgPlanPayment = async (opts: {
  pgId: string; planId: string; orderId: string; paymentId: string; paidRupees: number | null; ownerId: string;
  test?: boolean; // a local test payment (localTestPayments), no money moved
}): Promise<Settled> => {
  const { pgId, planId, orderId, paymentId, paidRupees, ownerId, test } = opts;
  if (paidRupees === null) return { error: 'We could not confirm the amount paid. Please contact support.' };
  let told: { pg: { id: string; name: string }; title: string; message: string } | null = null;

  const outcome = await prisma.$transaction(async (tx): Promise<Settled> => {
    await lockOrder(tx, orderId);
    const earlier = await tx.transaction.findFirst({ where: { razorpayOrderId: orderId } });
    if (earlier) return earlier.type === PG_PLAN_PAYMENT ? { done: true, already: true } : { error: 'This payment was already used.' };
    if (await tx.booking.count({ where: { razorpayOrderId: orderId } })) return { error: 'This payment was already used.' };

    const pg = await tx.pgHostel.findUnique({ where: { id: pgId }, select: { id: true, name: true, ownerId: true, approvalStatus: true, trialEndsAt: true } });
    const plan = await tx.pgPlan.findUnique({ where: { id: planId } });
    if (!pg || pg.ownerId !== ownerId || !plan) {
      await tx.transaction.create({
        data: {
          userId: ownerId, title: 'Refund: PG Management plan could not be started', amount: paidRupees, type: 'refund', status: 'Pending', category: 'refund',
          razorpayOrderId: orderId, razorpayPaymentId: paymentId, details: { method: 'source', paidWith: 'Online', paymentId, orderId },
        },
      });
      return { error: `This PG or plan no longer exists. Your payment of ₹${paidRupees} will be refunded.` };
    }
    const charges = withGst(plan.price, await rentalGstPercent());
    if (paidRupees + 1 < charges.total) return { error: `The payment (₹${paidRupees}) is less than the plan's price (₹${charges.total}). Please contact support.` };
    const sub = await createPgSubscription(tx, {
      pgId: pg.id, planId: plan.id, planName: plan.name, days: plan.durationDays,
      limits: { maxTenants: plan.maxTenants, maxRooms: plan.maxRooms, maxBeds: plan.maxBeds }, features: cleanFeatures(plan.features),
      amountDue: charges.total, amountPaid: paidRupees, gstAmount: charges.gstAmount, paymentMethod: test ? 'Test payment (local)' : 'Online', paidAt: new Date(), source: 'online',
      paymentOrderId: orderId, paymentId,
    });
    // Paying switches PG Management on for the PG (unless Needs2U switched it
    // off). Paying before trying the free trial uses it up.
    if (pg.approvalStatus !== 'approved' && pg.approvalStatus !== 'revoked') {
      await tx.pgHostel.update({ where: { id: pg.id }, data: { approvalStatus: 'approved', reviewedAt: new Date(), reviewNote: null, trialEndsAt: pg.trialEndsAt ?? new Date() } });
    } else if (!pg.trialEndsAt) {
      await tx.pgHostel.update({ where: { id: pg.id }, data: { trialEndsAt: new Date() } });
    }
    await tx.transaction.create({
      data: { userId: ownerId, title: `${test ? '[Test] ' : ''}PG Management: ${plan.name} plan for ${pg.name}`, amount: paidRupees, type: PG_PLAN_PAYMENT, status: 'Success', razorpayOrderId: orderId, razorpayPaymentId: paymentId },
    });
    told = {
      pg,
      title: 'Payment received',
      message: `${plan.name} plan for ${pg.name}: ${sub.startsAt > new Date() ? `starts ${dateWordsIn(sub.startsAt)} and ` : ''}runs till ${dateWordsIn(sub.endsAt)}. Thank you.`,
    };
    return { done: true };
  });

  if (told) {
    const t = told as { pg: { id: string; name: string }; title: string; message: string };
    await tellOwnerAboutPlan(ownerId, t.pg, t.title, t.message);
  }
  return outcome;
};

// ---------------------------------------------------------------------------
// Reminders (server.ts runs this every few hours)
// ---------------------------------------------------------------------------

// Owners whose plan or trial ends within the reminder days are told once.
export const remindEndingPgPlans = async () => {
  const settings = await pgPlanSettings();
  if (!settings.required || settings.reminderDays <= 0) return;
  const now = new Date();
  const soon = new Date(now.getTime() + settings.reminderDays * DAY_MS);
  const ending = await prisma.pgSubscription.findMany({
    where: { cancelledAt: null, remindedAt: null, startsAt: { lte: now }, endsAt: { gt: now, lte: soon } },
    include: { pg: { select: { id: true, name: true, ownerId: true, approvalStatus: true } } },
  });
  for (const sub of ending) {
    await prisma.pgSubscription.update({ where: { id: sub.id }, data: { remindedAt: now } });
    if (sub.pg.approvalStatus !== 'approved') continue;
    // Already renewed: nothing to say.
    const renewed = await prisma.pgSubscription.count({ where: { pgId: sub.pgId, cancelledAt: null, startsAt: { gte: sub.endsAt } } });
    if (renewed) continue;
    await tellOwnerAboutPlan(sub.pg.ownerId, sub.pg, `Plan ending: ${sub.pg.name}`,
      `Your ${sub.planName} plan ends on ${dateWordsIn(sub.endsAt)}. Renew to keep adding tenants and recording rent. Nothing is deleted if it ends.`);
  }
  const trials = await prisma.pgHostel.findMany({
    where: { approvalStatus: 'approved', trialRemindedAt: null, trialEndsAt: { gt: now, lte: soon } },
    select: { id: true, name: true, ownerId: true, trialEndsAt: true },
  });
  for (const pg of trials) {
    await prisma.pgHostel.update({ where: { id: pg.id }, data: { trialRemindedAt: now } });
    const hasPlan = await prisma.pgSubscription.count({ where: { pgId: pg.id, cancelledAt: null, endsAt: { gt: now } } });
    if (hasPlan) continue;
    await tellOwnerAboutPlan(pg.ownerId, pg, `Free trial ending: ${pg.name}`,
      `Your PG Management free trial ends on ${dateWordsIn(pg.trialEndsAt!)}. Choose a plan to keep using it. Nothing is deleted if it ends.`);
  }
};
