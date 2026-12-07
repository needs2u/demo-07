import { Router, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES } from '../lib/adminPages';
import { rateLimit } from '../lib/rateLimit';
import { confirmOnlinePayment, razorpayConfigured } from '../lib/onlinePayments';
import { paymentStatus, shortText } from '../lib/manualPayment';
import { rentalGstPercent, withGst } from '../lib/rentalCosts';
import {
  DEFAULT_PG_PLAN_SETTINGS, PG_FEATURES, PgLimits, accessOut, cleanFeatures, createPgSubscription, dateWordsIn, pgAccess, pgPlanSettings,
  localTestPayments, pgPlanCharge, planFitsPg, savePgPlanSettings, settlePgPlanPayment, tellOwnerAboutPlan,
} from '../lib/pgPlans';
import { randomUUID } from 'crypto';
import { CURRENT, HttpError, fail, h, text } from './pgManagement';

// PG Management plans (see lib/pgPlans.ts), at /api/pg-plans:
//   owner: GET /pg/:pgId (status, usage, plans to buy, history), POST
//          /pg/:pgId/start-trial, POST /confirm (after paying in the app);
//   admin: /admin… plans, settings, subscriptions (give a plan, edit,
//          cancel) and a PG's trial.
// Owners pay only in the app (Razorpay, routes/pay.ts).

const router = Router();
router.use(authenticateToken as RequestHandler);
const adminOnly = requirePermission(ADMIN_PAGES.properties) as RequestHandler;
const DAY_MS = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

const limit = (value: unknown, label: string): number | null => {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 100_000) fail(400, `${label} must be a whole number from 1, or empty for no limit.`);
  return n;
};
const wholeIn = (value: unknown, min: number, max: number, label: string): number => {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) fail(400, `${label} must be a whole number from ${min} to ${max}.`);
  return n;
};
const amount = (value: unknown, label: string): number => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 10_000_000) fail(400, `Please enter ${label} (₹0 or more).`);
  return Math.round(n * 100) / 100;
};
const limitsFrom = (b: any): PgLimits => ({
  maxTenants: limit(b?.maxTenants, 'Tenants'),
  maxRooms: limit(b?.maxRooms, 'Rooms'),
  maxBeds: limit(b?.maxBeds, 'Beds'),
});

const planOut = (plan: any, gstPercent: number) => ({
  id: plan.id,
  name: plan.name,
  description: plan.description,
  price: plan.price,
  durationDays: plan.durationDays,
  maxTenants: plan.maxTenants,
  maxRooms: plan.maxRooms,
  maxBeds: plan.maxBeds,
  features: cleanFeatures(plan.features),
  color: plan.color,
  sortOrder: plan.sortOrder,
  active: plan.active,
  charges: withGst(plan.price, gstPercent),
});

const subscriptionStatus = (s: { cancelledAt: Date | null; startsAt: Date; endsAt: Date }, now = new Date()) =>
  s.cancelledAt ? 'Cancelled' : s.endsAt <= now ? 'Ended' : s.startsAt > now ? 'Upcoming' : 'Active';

const subscriptionOut = (s: any) => ({
  id: s.id,
  pgId: s.pgId,
  planId: s.planId,
  planName: s.planName,
  maxTenants: s.maxTenants,
  maxRooms: s.maxRooms,
  maxBeds: s.maxBeds,
  features: cleanFeatures(s.features),
  startsAt: s.startsAt,
  endsAt: s.endsAt,
  days: Math.round((s.endsAt.getTime() - s.startsAt.getTime()) / DAY_MS),
  amountDue: s.amountDue,
  amountPaid: s.amountPaid,
  gstAmount: s.gstAmount,
  paymentMethod: s.paymentMethod,
  paymentReference: s.paymentReference,
  paidAt: s.paidAt,
  paymentStatus: paymentStatus(s),
  source: s.source,
  cancelledAt: s.cancelledAt,
  note: s.note,
  createdAt: s.createdAt,
  status: subscriptionStatus(s),
});

const usageOf = async (pgId: string) => {
  const [tenants, rooms, beds] = await Promise.all([
    prisma.pgTenant.count({ where: { pgId, status: { in: CURRENT } } }),
    prisma.pgRoom.count({ where: { pgId } }),
    prisma.pgBed.count({ where: { pgId } }),
  ]);
  return { tenants, rooms, beds };
};

// The caller's PG (approved or not: the plan page explains either way).
const ownerPg = async (req: AuthRequest) => {
  const pg = await prisma.pgHostel.findUnique({ where: { id: String(req.params.pgId) } });
  if (!pg || pg.ownerId !== req.user?.id) throw new HttpError(404, 'PG not found.');
  return pg;
};

// ---------------------------------------------------------------------------
// Owner
// ---------------------------------------------------------------------------

// Everything the owner's Plan screen shows.
router.get('/pg/:pgId', h(async (req, res) => {
  const pg = await ownerPg(req);
  const [settings, gstPercent, usage, plans, subs] = await Promise.all([
    pgPlanSettings(),
    rentalGstPercent(),
    usageOf(pg.id),
    prisma.pgPlan.findMany({ where: { active: true, archivedAt: null }, orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }] }),
    prisma.pgSubscription.findMany({ where: { pgId: pg.id }, orderBy: { startsAt: 'desc' }, take: 30 }),
  ]);
  const access = await pgAccess(pg, settings);
  const fits = (p: PgLimits) =>
    (p.maxTenants != null && usage.tenants > p.maxTenants) || (p.maxRooms != null && usage.rooms > p.maxRooms) || (p.maxBeds != null && usage.beds > p.maxBeds)
      ? 'Too small for what your PG already has'
      : null;
  res.json({
    pg: { id: pg.id, name: pg.name, approvalStatus: pg.approvalStatus },
    required: settings.required,
    trialDays: settings.trialDays,
    // The owner can switch PG Management on with the free trial (once).
    trialAvailable: pg.approvalStatus !== 'revoked' && (settings.required ? !pg.trialEndsAt && settings.trialDays > 0 : pg.approvalStatus !== 'approved'),
    access: accessOut(access),
    usage,
    features: PG_FEATURES,
    gstPercent,
    onlinePayment: razorpayConfigured(),
    // Local development only (see localTestPayments).
    testPayment: localTestPayments(),
    plans: plans.map((p) => ({ ...planOut(p, gstPercent), tooSmall: fits(p) })),
    subscriptions: subs.map(subscriptionOut),
  });
}));

// Switches PG Management on with the PG's free trial (once per PG). With
// plans not required, it just switches it on.
router.post('/pg/:pgId/start-trial', h(async (req, res) => {
  const pg = await ownerPg(req);
  if (pg.approvalStatus === 'revoked') fail(403, 'PG Management for this PG has been switched off by Needs2U. Please contact support.');
  const settings = await pgPlanSettings();
  if (settings.required) {
    if (pg.trialEndsAt) fail(409, 'The free trial for this PG has already been used. Please choose a plan.');
    if (settings.trialDays <= 0) fail(400, 'There is no free trial right now. Please choose a plan.');
  }
  const now = new Date();
  const updated = await prisma.pgHostel.update({
    where: { id: pg.id },
    data: {
      approvalStatus: 'approved', reviewedAt: now, reviewNote: null,
      ...(settings.required ? { trialEndsAt: new Date(now.getTime() + settings.trialDays * DAY_MS), trialRemindedAt: null } : {}),
    },
  });
  res.json({ id: updated.id, approvalStatus: updated.approvalStatus, access: accessOut(await pgAccess(updated, settings)) });
}));

// Local development only: starts a plan as if paid (see localTestPayments).
// Not found anywhere else.
router.post('/pg/:pgId/test-pay', h(async (req, res) => {
  if (!localTestPayments()) throw new HttpError(404, 'Not found.');
  const pg = await ownerPg(req);
  const charge = await pgPlanCharge(pg.ownerId, pg.id, String(req.body?.planId ?? ''));
  if ('error' in charge) fail(charge.status ?? 400, charge.error);
  const id = randomUUID();
  const outcome = await settlePgPlanPayment({
    pgId: pg.id, planId: (charge as { planId: string }).planId, orderId: `test_order_${id}`, paymentId: `test_pay_${id}`,
    paidRupees: (charge as { total: number }).total, ownerId: pg.ownerId, test: true,
  });
  if ('error' in outcome) fail(400, outcome.error);
  const fresh = await prisma.pgHostel.findUniqueOrThrow({ where: { id: pg.id } });
  res.json({ done: true, approvalStatus: fresh.approvalStatus, access: accessOut(await pgAccess(fresh, await pgPlanSettings())) });
}));

// After paying in the app: confirms the payment with Razorpay and starts the
// plan. The payment return page usually has already; then this just answers.
router.post('/confirm', rateLimit('pg-plan-confirm', 20, 10 * 60 * 1000), h(async (req, res) => {
  const { pgId, planId, orderId, paymentId, signature } = req.body ?? {};
  if (typeof pgId !== 'string' || typeof planId !== 'string') fail(400, 'Choose a PG and a plan.');
  const payment = await confirmOnlinePayment({ orderId, paymentId, signature }, String(req.user?.id));
  if ('error' in payment) fail(payment.status || 400, payment.error);
  const ok = payment as { orderId: string; paymentId: string; paidRupees: number };
  const outcome = await settlePgPlanPayment({ pgId, planId, orderId: ok.orderId, paymentId: ok.paymentId, paidRupees: ok.paidRupees, ownerId: String(req.user?.id) });
  if ('error' in outcome) fail(400, outcome.error);
  res.json({ done: true });
}));

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

router.get('/admin', adminOnly, h(async (_req, res) => {
  const [settings, gstPercent, plans] = await Promise.all([
    pgPlanSettings(),
    rentalGstPercent(),
    prisma.pgPlan.findMany({ where: { archivedAt: null }, orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }] }),
  ]);
  const now = new Date();
  const [running, received] = await Promise.all([
    prisma.pgSubscription.groupBy({ by: ['planId'], where: { cancelledAt: null, startsAt: { lte: now }, endsAt: { gt: now } }, _count: { _all: true } }),
    prisma.pgSubscription.groupBy({ by: ['planId'], _sum: { amountPaid: true } }),
  ]);
  res.json({
    settings,
    defaults: DEFAULT_PG_PLAN_SETTINGS,
    gstPercent,
    features: PG_FEATURES,
    plans: plans.map((p) => ({
      ...planOut(p, gstPercent),
      running: running.find((r) => r.planId === p.id)?._count._all ?? 0,
      received: received.find((r) => r.planId === p.id)?._sum.amountPaid ?? 0,
    })),
  });
}));

const planData = (b: any) => ({
  name: text(b?.name, 60) ?? fail(400, 'Please give the plan a name.'),
  description: text(b?.description, 500),
  price: amount(b?.price, 'the price'),
  durationDays: wholeIn(b?.durationDays, 1, 3650, 'Days'),
  ...limitsFrom(b),
  features: cleanFeatures(b?.features),
  color: text(b?.color, 20) ?? '#1D4ED8',
  sortOrder: b?.sortOrder === undefined || b?.sortOrder === '' ? 0 : wholeIn(b.sortOrder, -1000, 1000, 'Order'),
  active: b?.active !== false,
});

router.post('/admin/plans', adminOnly, h(async (req, res) => {
  const plan = await prisma.pgPlan.create({ data: planData(req.body) });
  res.status(201).json(planOut(plan, await rentalGstPercent()));
}));

// Running subscriptions keep what they started with.
router.put('/admin/plans/:id', adminOnly, h(async (req, res) => {
  const existing = await prisma.pgPlan.findUnique({ where: { id: String(req.params.id) } });
  if (!existing || existing.archivedAt) throw new HttpError(404, 'Plan not found.');
  const plan = await prisma.pgPlan.update({ where: { id: existing.id }, data: planData(req.body) });
  res.json(planOut(plan, await rentalGstPercent()));
}));

// A plan someone has had is hidden instead, so their history keeps it.
router.delete('/admin/plans/:id', adminOnly, h(async (req, res) => {
  const plan = await prisma.pgPlan.findUnique({ where: { id: String(req.params.id) }, include: { _count: { select: { subscriptions: true } } } });
  if (!plan) throw new HttpError(404, 'Plan not found.');
  if (plan._count.subscriptions > 0) {
    await prisma.pgPlan.update({ where: { id: plan.id }, data: { archivedAt: new Date(), active: false } });
    res.json({ archived: true });
    return;
  }
  await prisma.pgPlan.delete({ where: { id: plan.id } });
  res.json({ deleted: true });
}));

router.put('/admin/settings', adminOnly, h(async (req, res) => {
  const b = req.body ?? {};
  const current = await pgPlanSettings();
  const settings = {
    required: typeof b.required === 'boolean' ? b.required : current.required,
    trialDays: b.trialDays === undefined ? current.trialDays : wholeIn(b.trialDays, 0, 3650, 'Free trial days'),
    trialMaxTenants: b.trialMaxTenants === undefined ? current.trialMaxTenants : limit(b.trialMaxTenants, 'Trial tenants'),
    trialMaxRooms: b.trialMaxRooms === undefined ? current.trialMaxRooms : limit(b.trialMaxRooms, 'Trial rooms'),
    trialMaxBeds: b.trialMaxBeds === undefined ? current.trialMaxBeds : limit(b.trialMaxBeds, 'Trial beds'),
    reminderDays: b.reminderDays === undefined ? current.reminderDays : wholeIn(b.reminderDays, 0, 60, 'Reminder days'),
  };
  await savePgPlanSettings(settings);
  res.json(settings);
}));

// Every PG with what it is on now, for Subscriptions.
router.get('/admin/pgs', adminOnly, h(async (_req, res) => {
  const settings = await pgPlanSettings();
  const pgs = await prisma.pgHostel.findMany({
    where: { approvalStatus: { in: ['approved', 'revoked'] } },
    include: { owner: { select: { id: true, name: true, phone: true } } },
    orderBy: { name: 'asc' },
  });
  const out = [];
  for (const pg of pgs) {
    const [access, usage] = await Promise.all([pgAccess(pg, settings), usageOf(pg.id)]);
    out.push({ id: pg.id, name: pg.name, address: pg.address, approvalStatus: pg.approvalStatus, trialEndsAt: pg.trialEndsAt, owner: pg.owner, usage, access: accessOut(access) });
  }
  res.json(out);
}));

// Change a PG's free trial: { trialEndsAt } (a date; past ends it now).
router.put('/admin/pgs/:pgId/trial', adminOnly, h(async (req, res) => {
  const pg = await prisma.pgHostel.findUnique({ where: { id: String(req.params.pgId) }, select: { id: true, name: true, ownerId: true } });
  if (!pg) throw new HttpError(404, 'PG not found.');
  const when = new Date(String(req.body?.trialEndsAt ?? ''));
  if (Number.isNaN(when.getTime())) fail(400, 'Please choose the day the trial ends.');
  const updated = await prisma.pgHostel.update({ where: { id: pg.id }, data: { trialEndsAt: when, trialRemindedAt: null } });
  if (when > new Date()) await tellOwnerAboutPlan(pg.ownerId, pg, `Free trial: ${pg.name}`, `Your PG Management free trial now runs till ${dateWordsIn(when)}.`);
  res.json({ id: updated.id, trialEndsAt: updated.trialEndsAt });
}));

router.get('/admin/subscriptions', adminOnly, h(async (_req, res) => {
  const subs = await prisma.pgSubscription.findMany({
    include: { pg: { select: { id: true, name: true, address: true, owner: { select: { id: true, name: true, phone: true } } } } },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });
  res.json(subs.map((s) => ({ ...subscriptionOut(s), pg: s.pg })));
}));

// Assign a plan to a PG: a listed one ({ planId }, whose days, limits and
// features are the defaults) and/or this PG's own ({ planName, days,
// maxTenants, maxRooms, maxBeds, features }). start: now (replaces what is
// running) or after (when it ends). Given free: owners pay only in the app.
router.post('/admin/subscriptions', adminOnly, h(async (req, res) => {
  const b = req.body ?? {};
  const pg = await prisma.pgHostel.findUnique({ where: { id: String(b.pgId ?? '') }, select: { id: true, name: true, ownerId: true } });
  if (!pg) fail(400, 'Choose a PG.');
  const plan = text(b.planId) ? await prisma.pgPlan.findUnique({ where: { id: String(b.planId) } }) : null;
  if (text(b.planId) && !plan) fail(400, 'That plan no longer exists.');
  const pick = (key: string, fallback: unknown) => (b[key] === undefined ? fallback : b[key]);
  const planName = text(b.planName, 60) ?? plan?.name ?? fail(400, 'Please give the plan a name.');
  const days = wholeIn(pick('days', plan?.durationDays), 1, 3650, 'Days');
  const limits = limitsFrom({ maxTenants: pick('maxTenants', plan?.maxTenants), maxRooms: pick('maxRooms', plan?.maxRooms), maxBeds: pick('maxBeds', plan?.maxBeds) });
  const features = cleanFeatures(pick('features', plan?.features));
  const start = b.start === 'now' || b.start === 'after' ? b.start : undefined;
  const startsAt = text(b.startsAt) ? new Date(String(b.startsAt)) : undefined;
  if (startsAt && Number.isNaN(startsAt.getTime())) fail(400, 'Please check the start date.');
  const tooSmall = await planFitsPg({ ...limits, name: planName }, pg!.id);
  if (tooSmall && !b.allowSmaller) fail(409, `${tooSmall} Raise the limits, or assign it anyway.`);

  const sub = await prisma.$transaction(async (tx) => {
    const created = await createPgSubscription(tx, {
      pgId: pg!.id, planId: plan?.id ?? null, planName, days, limits, features, start, startsAt,
      amountDue: null, amountPaid: 0, paymentMethod: null,
      paymentReference: null, paidAt: null, source: 'admin', note: text(b.note, 500),
    });
    // A PG given a plan is switched on (unless Needs2U switched it off).
    await tx.pgHostel.updateMany({ where: { id: pg!.id, approvalStatus: { in: ['pending', 'rejected'] } }, data: { approvalStatus: 'approved', reviewedAt: new Date(), reviewNote: null } });
    return created;
  });
  await tellOwnerAboutPlan(pg!.ownerId, pg!, `Plan active: ${pg!.name}`,
    `${planName} plan ${sub.startsAt > new Date() ? `starts ${dateWordsIn(sub.startsAt)} and ` : ''}runs till ${dateWordsIn(sub.endsAt)}.`);
  res.status(201).json(subscriptionOut(sub));
}));

// Edit a subscription: its end date, limits, features, note, or
// { cancel: true } to stop it now (the PG goes back to its trial or read-only).
router.put('/admin/subscriptions/:id', adminOnly, h(async (req, res) => {
  const b = req.body ?? {};
  const sub = await prisma.pgSubscription.findUnique({ where: { id: String(req.params.id) }, include: { pg: { select: { id: true, name: true, ownerId: true } } } });
  if (!sub) throw new HttpError(404, 'Subscription not found.');
  const data: any = {};
  if (b.cancel === true) {
    if (sub.cancelledAt) fail(400, 'It is already cancelled.');
    data.cancelledAt = new Date();
  }
  if (b.endsAt !== undefined) {
    const endsAt = new Date(String(b.endsAt));
    if (Number.isNaN(endsAt.getTime()) || endsAt <= sub.startsAt) fail(400, 'The end date must be after it starts.');
    data.endsAt = endsAt;
    data.remindedAt = null;
  }
  if (b.planName !== undefined) data.planName = text(b.planName, 60) ?? fail(400, 'Please give the plan a name.');
  for (const key of ['maxTenants', 'maxRooms', 'maxBeds'] as const) {
    if (b[key] !== undefined) data[key] = limit(b[key], key === 'maxTenants' ? 'Tenants' : key === 'maxRooms' ? 'Rooms' : 'Beds');
  }
  if (b.features !== undefined) data.features = cleanFeatures(b.features);
  if (b.note !== undefined) data.note = shortText(b.note, 500);
  const updated = await prisma.pgSubscription.update({ where: { id: sub.id }, data });
  if (data.cancelledAt) {
    await tellOwnerAboutPlan(sub.pg.ownerId, sub.pg, `Plan stopped: ${sub.pg.name}`, `Your ${sub.planName} plan was stopped by Needs2U. Nothing recorded in your PG is deleted.`);
  } else if (data.endsAt && data.endsAt.getTime() !== sub.endsAt.getTime() && data.endsAt > new Date()) {
    await tellOwnerAboutPlan(sub.pg.ownerId, sub.pg, `Plan updated: ${sub.pg.name}`, `Your ${updated.planName} plan now runs till ${dateWordsIn(data.endsAt)}.`);
  }
  res.json(subscriptionOut(updated));
}));

export default router;
