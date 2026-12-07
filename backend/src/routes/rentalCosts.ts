import { Router, Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P } from '../lib/adminPages';
import { rateLimit } from '../lib/rateLimit';
import { notifyUser } from '../lib/b2b';
import { dateText } from '../lib/b2bPlans';
import { confirmOnlinePayment } from '../lib/onlinePayments';
import { paymentFields, paymentStatus, shortText } from '../lib/manualPayment';
import {
  COST_BANDS, GST_SETTING, PLAN_TYPES, bandLabel, cleanOccupancy, occupancyTotals, planFits, planIsPaidInApp, planOut, quoteListing,
  rentalCharge, rentalGstPercent, settleRentalPayment, withGst,
} from '../lib/rentalCosts';

// What owners pay to list a rental (see lib/rentalCosts.ts): what the app shows,
// a request for an apartment plan, confirming a payment, an owner's vacancy
// control, and admin's costs, plans, requests and subscriptions.

const router = Router();
const auth = authenticateToken as RequestHandler;
const adminOnly = requirePermission(P.properties) as RequestHandler;
const DAY_MS = 24 * 60 * 60 * 1000;
const OPEN_REQUESTS = ['New', 'Contacted'];

const subscriptionOut = (sub: any) => ({
  ...sub,
  paymentStatus: paymentStatus(sub),
  status: sub.cancelledAt ? 'Cancelled' : sub.endsAt <= new Date() ? 'Expired' : 'Active',
});

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

// Every cost and plan, for the app to show.
router.get('/', async (_req: Request, res: Response) => {
  try {
    const [gstPercent, costs, plans] = await Promise.all([
      rentalGstPercent(),
      prisma.rentalCost.findMany(),
      prisma.rentalPlan.findMany({ where: { active: true, archivedAt: null }, orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }] }),
    ]);
    res.json({
      gstPercent,
      costs: Object.entries(COST_BANDS).map(([propertyType, bands]) => ({
        propertyType,
        bands: bands.map((band) => {
          const row = costs.find((c) => c.propertyType === propertyType && c.band === band);
          return { band, label: bandLabel(band), price: row?.price || 0, minimum: row?.minimum || 0, charges: withGst(row?.price || 0, gstPercent) };
        }),
      })),
      plans: plans.map((plan) => planOut(plan, gstPercent)),
    });
  } catch (error: any) {
    console.error('Error fetching rental costs:', error);
    res.status(500).json({ message: 'Error fetching costs' });
  }
});

// What this listing would cost the person posting it.
router.post('/quote', auth, async (req: AuthRequest, res: Response) => {
  try {
    res.json(await quoteListing(req.body || {}, req.user?.id));
  } catch (error: any) {
    console.error('Error quoting a rental listing:', error);
    res.status(500).json({ message: 'Error working out the cost' });
  }
});

// What a listing owes now. One whose plan ended may come straight back instead,
// if it costs nothing on its own or another of the owner's plans has room.
router.get('/due/:propertyId', auth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const planId = typeof req.query.planId === 'string' ? req.query.planId : null;
    const charge = await rentalCharge(req.user!.id, req.params.propertyId as string, planId);
    if ('error' in charge) {
      if (charge.restored) res.json({ restored: true, message: charge.error });
      else res.status(charge.status || 400).json({ message: charge.error });
      return;
    }
    res.json({ total: charge.total, planId: charge.planId });
  } catch (error: any) {
    console.error('Error working out what a rental listing owes:', error);
    res.status(500).json({ message: 'Error working out the cost' });
  }
});

// After paying in the app: confirms the payment with the gateway. The payment
// return page usually has already; then this just answers.
router.post('/confirm', auth, rateLimit('rental-confirm', 20, 10 * 60 * 1000), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { propertyId, planId, orderId, paymentId, signature } = req.body || {};
    if (typeof propertyId !== 'string') {
      res.status(400).json({ message: 'Choose a listing.' });
      return;
    }
    const payment = await confirmOnlinePayment({ orderId, paymentId, signature }, req.user!.id);
    if ('error' in payment) {
      res.status(payment.status || 400).json({ message: payment.error });
      return;
    }
    const outcome = await settleRentalPayment({
      propertyId, planId: typeof planId === 'string' ? planId : null, orderId: payment.orderId, paymentId: payment.paymentId, paidRupees: payment.paidRupees, ownerId: req.user!.id,
    });
    if ('error' in outcome) {
      res.status(400).json({ message: outcome.error });
      return;
    }
    res.json({ done: true });
  } catch (error: any) {
    console.error('Error confirming a rental payment:', error);
    res.status(500).json({ message: 'Could not confirm your payment. If you were charged, please contact support.' });
  }
});

// The owner's plans, and the requests they have sent.
router.get('/mine', auth, async (req: AuthRequest, res: Response) => {
  try {
    const gstPercent = await rentalGstPercent();
    const [subs, requests] = await Promise.all([
      prisma.rentalSubscription.findMany({
        where: { ownerId: req.user!.id, cancelledAt: null, endsAt: { gt: new Date() } },
        orderBy: { endsAt: 'asc' },
        include: { plan: true, _count: { select: { properties: { where: { rejected: false } } } } },
      }),
      prisma.rentalPlanRequest.findMany({
        where: { userId: req.user!.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: { id: true, planId: true, planName: true, planTotal: true, status: true, createdAt: true },
      }),
    ]);
    res.json({
      subscriptions: subs.map((s) => ({
        id: s.id, endsAt: s.endsAt, propertyId: s.propertyId, plan: planOut(s.plan, gstPercent), flatsUsed: s._count.properties,
      })),
      requests,
    });
  } catch (error: any) {
    console.error('Error fetching rental plans:', error);
    res.status(500).json({ message: 'Error fetching your plans' });
  }
});

// An owner asks for an apartment plan. Admin contacts them, takes the payment
// outside the app, and assigns it.
router.post('/requests', auth, rateLimit('rental-plan-request', 10, 10 * 60 * 1000), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { planId } = req.body || {};
    const plan = typeof planId === 'string' ? await prisma.rentalPlan.findUnique({ where: { id: planId } }) : null;
    if (!plan || !plan.active || plan.archivedAt || planIsPaidInApp(plan.propertyType)) {
      res.status(400).json({ message: 'This plan is not available any more.' });
      return;
    }
    const contactName = shortText(req.body.contactName, 80);
    const contactPhone = shortText(req.body.contactPhone, 20);
    const contactEmail = shortText(req.body.contactEmail, 120);
    if (!contactName || contactName.length < 2) {
      res.status(400).json({ message: 'Please enter your name.' });
      return;
    }
    if (!contactPhone || !/^\+?[0-9 -]{10,20}$/.test(contactPhone)) {
      res.status(400).json({ message: 'Please enter a phone number we can call you on.' });
      return;
    }
    if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      res.status(400).json({ message: 'Please check the email address.' });
      return;
    }
    if (await prisma.rentalPlanRequest.findFirst({ where: { userId: req.user!.id, planId: plan.id, status: { in: OPEN_REQUESTS } }, select: { id: true } })) {
      res.status(409).json({ message: 'You have already sent a request for this plan. Our team will contact you soon.' });
      return;
    }
    const flats = Math.floor(Number(req.body.flats));
    const request = await prisma.rentalPlanRequest.create({
      data: {
        planId: plan.id,
        planName: plan.name,
        planTotal: withGst(plan.price, await rentalGstPercent()).total,
        userId: req.user!.id,
        contactName,
        contactPhone,
        contactEmail,
        flats: Number.isFinite(flats) && flats > 0 ? flats : null,
        message: shortText(req.body.message, 1000),
      },
    });
    res.status(201).json({ id: request.id, status: request.status });
  } catch (error: any) {
    console.error('Error saving a rental plan request:', error);
    res.status(500).json({ message: 'Could not send your request. Please try again.' });
  }
});

// Vacancy control, which comes with a PG or coliving plan.
router.put('/vacancy/:propertyId', auth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const property = await prisma.property.findUnique({ where: { id: req.params.propertyId as string }, include: { subscription: { include: { plan: true } } } });
    if (!property || property.ownerId !== req.user?.id) {
      res.status(404).json({ message: 'Listing not found.' });
      return;
    }
    const sub = property.subscription;
    if (!sub || sub.cancelledAt || sub.endsAt <= new Date() || !planIsPaidInApp(sub.plan.propertyType)) {
      res.status(403).json({ message: 'Vacancy control comes with a plan. Please choose a plan for this property.' });
      return;
    }
    // Once rooms are set up in PG Management, vacant beds follow its real
    // beds and tenants (routes/pgManagement.ts), so they are not typed here.
    if (await prisma.pgRoom.count({ where: { pg: { propertyId: property.id } } })) {
      res.status(409).json({ message: 'Your vacant beds now update from PG Management as tenants join and leave.' });
      return;
    }
    const occupancy = cleanOccupancy(req.body?.occupancy);
    const totals = occupancyTotals(occupancy);
    if (totals.rooms === 0) {
      res.status(400).json({ message: 'Please enter at least one room.' });
      return;
    }
    if (!planFits(sub.plan, totals)) {
      res.status(400).json({ message: `Your ${sub.plan.name} plan allows ${sub.plan.maxRooms ?? 'any number of'} rooms and ${sub.plan.maxBeds ?? 'any number of'} beds. For ${totals.rooms} rooms and ${totals.beds} beds, please choose a bigger plan.` });
      return;
    }
    const updated = await prisma.property.update({
      where: { id: property.id },
      data: { occupancy, sharing: occupancy.map((r) => String(r.sharing)) },
    });
    res.json({ id: updated.id, occupancy: updated.occupancy, sharing: updated.sharing, ...totals });
  } catch (error: any) {
    console.error('Error updating vacancy:', error);
    res.status(500).json({ message: 'Could not save. Please try again.' });
  }
});

// ---------------------------------------------------------------------------
// Admin: costs and plans
// ---------------------------------------------------------------------------

router.get('/admin', auth, adminOnly, async (_req: Request, res: Response) => {
  try {
    const [gstPercent, costs, plans, running, totals, listingMoney, dues, openRequests] = await Promise.all([
      rentalGstPercent(),
      prisma.rentalCost.findMany(),
      prisma.rentalPlan.findMany({ where: { archivedAt: null }, orderBy: [{ propertyType: 'asc' }, { sortOrder: 'asc' }, { price: 'asc' }] }),
      prisma.rentalSubscription.groupBy({ by: ['planId'], where: { cancelledAt: null, endsAt: { gt: new Date() } }, _count: { _all: true } }),
      prisma.rentalSubscription.groupBy({ by: ['planId'], _sum: { amountPaid: true }, _count: { _all: true } }),
      prisma.property.aggregate({ where: { listingPayment: 'Paid', rentalSubscriptionId: null }, _sum: { listingAmount: true }, _count: { _all: true } }),
      prisma.rentalSubscription.findMany({ where: { cancelledAt: null }, select: { amountDue: true, amountPaid: true } }),
      prisma.rentalPlanRequest.count({ where: { status: { in: OPEN_REQUESTS } } }),
    ]);
    const runningBy = new Map(running.map((r) => [r.planId, r._count._all]));
    const totalsBy = new Map(totals.map((r) => [r.planId, r]));
    const planMoney = totals.reduce((sum, r) => sum + (r._sum.amountPaid || 0), 0);
    res.json({
      gstPercent,
      costs: Object.entries(COST_BANDS).map(([propertyType, bands]) => ({
        propertyType,
        bands: bands.map((band) => {
          const row = costs.find((c) => c.propertyType === propertyType && c.band === band);
          return { band, label: bandLabel(band), price: row?.price || 0, minimum: row?.minimum || 0 };
        }),
      })),
      planTypes: PLAN_TYPES.map((type) => ({ type, paidInApp: planIsPaidInApp(type) })),
      plans: plans.map((plan) => ({
        ...planOut(plan, gstPercent),
        activeSubscribers: runningBy.get(plan.id) || 0,
        purchases: totalsBy.get(plan.id)?._count._all || 0,
        received: totalsBy.get(plan.id)?._sum.amountPaid || 0,
      })),
      kpis: {
        listingsPaid: listingMoney._count._all,
        listingMoney: listingMoney._sum.listingAmount || 0,
        planMoney,
        toCollect: Math.round(dues.reduce((sum, d) => sum + Math.max(0, (d.amountDue || 0) - d.amountPaid), 0) * 100) / 100,
        openRequests,
      },
    });
  } catch (error: any) {
    console.error('Error fetching rental costs for admin:', error);
    res.status(500).json({ message: 'Error fetching costs' });
  }
});

// Saves the price table and the GST. A price of 0 means that listing is free.
router.put('/admin/costs', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const { gstPercent, costs } = req.body || {};
    if (gstPercent !== undefined) {
      const gst = Number(gstPercent);
      if (!Number.isFinite(gst) || gst < 0 || gst > 100) {
        res.status(400).json({ message: 'GST must be between 0 and 100.' });
        return;
      }
      await prisma.setting.upsert({
        where: { key: GST_SETTING },
        update: { value: String(gst) },
        create: { key: GST_SETTING, value: String(gst), description: 'GST % added to rental listing costs and plans.' },
      });
    }
    if (costs !== undefined && !Array.isArray(costs)) {
      res.status(400).json({ message: 'Please send the price table.' });
      return;
    }
    for (const row of costs || []) {
      const bands = COST_BANDS[row?.propertyType];
      const price = Number(row?.price ?? 0);
      const minimum = Number(row?.minimum ?? 0);
      if (!bands || !bands.includes(row?.band)) {
        res.status(400).json({ message: `Unknown cost: ${row?.propertyType} ${row?.band}.` });
        return;
      }
      if (!Number.isFinite(price) || price < 0 || !Number.isFinite(minimum) || minimum < 0) {
        res.status(400).json({ message: `${row.propertyType} ${bandLabel(row.band)}: prices must be a number, zero or more.` });
        return;
      }
    }
    for (const row of costs || []) {
      const data = { price: Number(row.price ?? 0), minimum: row.band === 'sqft' ? Number(row.minimum ?? 0) : 0 };
      await prisma.rentalCost.upsert({
        where: { propertyType_band: { propertyType: row.propertyType, band: row.band } },
        update: data,
        create: { propertyType: row.propertyType, band: row.band, ...data },
      });
    }
    res.json({ success: true });
  } catch (error: any) {
    console.error('Error saving rental costs:', error);
    res.status(500).json({ message: 'Error saving costs' });
  }
});

const planData = (body: any, existing?: any): { error: string } | { data: any } => {
  const propertyType = existing?.propertyType ?? body?.propertyType;
  if (!PLAN_TYPES.includes(propertyType)) return { error: `A plan must be for ${PLAN_TYPES.join(', ')}.` };
  const name = shortText(body?.name ?? existing?.name, 60);
  if (!name) return { error: 'Please enter a name.' };
  const price = Number(body?.price ?? existing?.price);
  if (!Number.isFinite(price) || price <= 0) return { error: 'The price must be more than 0.' };
  const durationDays = Math.floor(Number(body?.durationDays ?? existing?.durationDays));
  if (!(durationDays >= 1 && durationDays <= 3650)) return { error: 'The length must be between 1 and 3650 days.' };
  const limit = (value: unknown, current: number | null | undefined, label: string): { error: string } | number | null => {
    if (value === undefined) return current ?? null;
    if (value === null || value === '') return null;
    const n = Math.floor(Number(value));
    return n >= 1 ? n : { error: `${label} must be 1 or more, or blank for no limit.` };
  };
  const inApp = planIsPaidInApp(propertyType);
  const maxRooms = inApp ? limit(body?.maxRooms, existing?.maxRooms, 'Rooms') : null;
  const maxBeds = inApp ? limit(body?.maxBeds, existing?.maxBeds, 'Beds') : null;
  const maxFlats = inApp ? null : limit(body?.maxFlats, existing?.maxFlats, 'Flats');
  for (const value of [maxRooms, maxBeds, maxFlats]) if (value && typeof value === 'object') return value;
  return {
    data: {
      propertyType, name, description: shortText(body?.description ?? existing?.description, 500), price: Math.round(price * 100) / 100, durationDays,
      maxRooms, maxBeds, maxFlats, color: shortText(body?.color ?? existing?.color, 20) || '#1D4ED8',
      sortOrder: Math.floor(Number(body?.sortOrder ?? existing?.sortOrder ?? 0)) || 0,
      active: typeof body?.active === 'boolean' ? body.active : existing?.active ?? true,
    },
  };
};

router.post('/admin/plans', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = planData(req.body);
    if ('error' in parsed) {
      res.status(400).json({ message: parsed.error });
      return;
    }
    const plan = await prisma.rentalPlan.create({ data: parsed.data });
    res.status(201).json(planOut(plan, await rentalGstPercent()));
  } catch (error: any) {
    console.error('Error creating a rental plan:', error);
    res.status(500).json({ message: 'Error creating plan' });
  }
});

router.put('/admin/plans/:id', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const existing = await prisma.rentalPlan.findUnique({ where: { id: req.params.id as string } });
    if (!existing || existing.archivedAt) {
      res.status(404).json({ message: 'Plan not found' });
      return;
    }
    const parsed = planData(req.body, existing);
    if ('error' in parsed) {
      res.status(400).json({ message: parsed.error });
      return;
    }
    const plan = await prisma.rentalPlan.update({ where: { id: existing.id }, data: parsed.data });
    res.json(planOut(plan, await rentalGstPercent()));
  } catch (error: any) {
    console.error('Error updating a rental plan:', error);
    res.status(500).json({ message: 'Error updating plan' });
  }
});

// A plan anyone has had is hidden rather than deleted, so its subscriptions and
// payments keep their plan. Those running keep it until they end.
router.delete('/admin/plans/:id', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const plan = await prisma.rentalPlan.findUnique({ where: { id: req.params.id as string } });
    if (!plan || plan.archivedAt) {
      res.status(404).json({ message: 'Plan not found' });
      return;
    }
    if (await prisma.rentalSubscription.count({ where: { planId: plan.id } })) {
      await prisma.rentalPlan.update({ where: { id: plan.id }, data: { archivedAt: new Date(), active: false } });
      res.json({ success: true, archived: true });
      return;
    }
    await prisma.rentalPlan.delete({ where: { id: plan.id } });
    res.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting a rental plan:', error);
    res.status(500).json({ message: 'Error deleting plan' });
  }
});

// ---------------------------------------------------------------------------
// Admin: requests from owners
// ---------------------------------------------------------------------------

router.get('/admin/requests', auth, adminOnly, async (_req: Request, res: Response) => {
  try {
    const rows = await prisma.rentalPlanRequest.findMany({
      orderBy: { createdAt: 'desc' },
      take: 1000,
      include: {
        plan: { select: { id: true, name: true, propertyType: true, active: true, archivedAt: true } },
        user: { select: { id: true, name: true, phone: true, email: true } },
      },
    });
    res.json(rows);
  } catch (error: any) {
    console.error('Error fetching rental plan requests:', error);
    res.status(500).json({ message: 'Error fetching requests' });
  }
});

// Mark a request Contacted or Declined, and keep a note. It becomes Assigned by
// assigning the plan (POST /admin/subscriptions with its requestId).
router.put('/admin/requests/:id', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const request = await prisma.rentalPlanRequest.findUnique({ where: { id: req.params.id as string } });
    if (!request) {
      res.status(404).json({ message: 'Request not found' });
      return;
    }
    const { status, adminNote } = req.body || {};
    const data: any = {};
    if (status !== undefined) {
      if (!['New', 'Contacted', 'Declined'].includes(status)) {
        res.status(400).json({ message: 'Choose New, Contacted or Declined.' });
        return;
      }
      if (request.status === 'Assigned') {
        res.status(400).json({ message: 'This request has already been assigned.' });
        return;
      }
      data.status = status;
    }
    if (adminNote !== undefined) data.adminNote = shortText(adminNote, 500);
    const updated = await prisma.rentalPlanRequest.update({ where: { id: request.id }, data });
    if (status === 'Declined' && request.status !== 'Declined') {
      notifyUser(request.userId, 'About your plan request', `We could not go ahead with the ${request.planName} plan. Please contact support if you have questions.`, { type: 'rental_plan' });
    }
    res.json(updated);
  } catch (error: any) {
    console.error('Error updating a rental plan request:', error);
    res.status(500).json({ message: 'Error updating the request' });
  }
});

// ---------------------------------------------------------------------------
// Admin: subscriptions, and the payments recorded on them
// ---------------------------------------------------------------------------

router.get('/admin/subscriptions', auth, adminOnly, async (_req: Request, res: Response) => {
  try {
    const subs = await prisma.rentalSubscription.findMany({
      orderBy: { createdAt: 'desc' },
      take: 1000,
      include: {
        plan: { select: { id: true, name: true, color: true, propertyType: true, maxFlats: true } },
        owner: { select: { id: true, name: true, phone: true, email: true } },
        _count: { select: { properties: { where: { rejected: false } } } },
      },
    });
    res.json(subs.map(subscriptionOut));
  } catch (error: any) {
    console.error('Error fetching rental subscriptions:', error);
    res.status(500).json({ message: 'Error fetching subscriptions' });
  }
});

// Admin assigns an apartment plan (after an owner's request, or on their own
// account) and records what was agreed and received. The same plan again adds
// its days to the one running; a different plan runs alongside it. Flats whose
// plan has ended go live again on the new one, as far as it has room.
router.post('/admin/subscriptions', auth, adminOnly, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { planId, days, note, requestId, ownerAccount } = req.body || {};
    const plan = typeof planId === 'string' ? await prisma.rentalPlan.findUnique({ where: { id: planId } }) : null;
    if (!plan || plan.archivedAt || planIsPaidInApp(plan.propertyType)) {
      res.status(400).json({ message: 'Choose an apartment plan. PG and coliving plans are paid for in the app.' });
      return;
    }
    const request = typeof requestId === 'string' && requestId ? await prisma.rentalPlanRequest.findUnique({ where: { id: requestId } }) : null;
    if (requestId && !request) {
      res.status(400).json({ message: 'That request no longer exists.' });
      return;
    }
    if (request?.status === 'Assigned') {
      res.status(400).json({ message: 'This request has already been assigned.' });
      return;
    }
    let ownerId = request?.userId || null;
    if (!ownerId) {
      const account = shortText(ownerAccount, 120);
      const owner = account ? await prisma.user.findFirst({ where: { OR: [{ email: account }, { phone: account }] }, select: { id: true } }) : null;
      if (!owner) {
        res.status(400).json({ message: 'No customer account was found with that email or phone number.' });
        return;
      }
      ownerId = owner.id;
    }
    const length = days === undefined || days === null || days === '' ? plan.durationDays : Math.floor(Number(days));
    if (!(length >= 1 && length <= 3650)) {
      res.status(400).json({ message: 'The number of days must be between 1 and 3650.' });
      return;
    }
    const payment = paymentFields(req.body);
    if ('error' in payment) {
      res.status(400).json({ message: payment.error });
      return;
    }
    const charges = withGst(plan.price, await rentalGstPercent());
    const now = new Date();
    const subscription = await prisma.$transaction(async (tx) => {
      const current = await tx.rentalSubscription.findFirst({ where: { ownerId: ownerId!, planId: plan.id, cancelledAt: null, endsAt: { gt: now } }, orderBy: { endsAt: 'desc' } });
      const from = current ? current.endsAt : now;
      const created = await tx.rentalSubscription.create({
        data: {
          planId: plan.id,
          ownerId: ownerId!,
          startsAt: now,
          endsAt: new Date(from.getTime() + length * DAY_MS),
          amountDue: payment.data.amountDue ?? charges.total,
          amountPaid: payment.data.amountPaid ?? 0,
          gstAmount: charges.gstAmount,
          paymentMethod: payment.data.paymentMethod ?? null,
          paymentReference: payment.data.paymentReference ?? null,
          paidAt: payment.data.paidAt ?? (payment.data.amountPaid ? now : null),
          source: 'admin',
          requestId: request?.id ?? null,
          note: shortText(note, 300),
        },
      });
      if (current) {
        await tx.rentalSubscription.update({ where: { id: current.id }, data: { cancelledAt: now, note: 'Renewed' } });
        await tx.property.updateMany({ where: { rentalSubscriptionId: current.id }, data: { rentalSubscriptionId: created.id } });
      }
      const used = await tx.property.count({ where: { rentalSubscriptionId: created.id, rejected: false } });
      const room = plan.maxFlats == null ? 1000 : Math.max(0, plan.maxFlats - used);
      if (room > 0) {
        const ended = await tx.property.findMany({
          where: { ownerId: ownerId!, rejected: false, subscription: { plan: { propertyType: 'Apartment' }, OR: [{ cancelledAt: { not: null } }, { endsAt: { lte: now } }] } },
          select: { id: true },
          take: room,
        });
        await tx.property.updateMany({ where: { id: { in: ended.map((p) => p.id) } }, data: { rentalSubscriptionId: created.id } });
      }
      if (request) await tx.rentalPlanRequest.update({ where: { id: request.id }, data: { status: 'Assigned', subscriptionId: created.id } });
      return created;
    });
    notifyUser(ownerId, `${plan.name} plan is active`, `You can post apartments on it until ${dateText(subscription.endsAt)}.`, { type: 'rental_plan' });
    res.status(201).json(subscriptionOut(subscription));
  } catch (error: any) {
    console.error('Error assigning a rental plan:', error);
    res.status(500).json({ message: 'Error assigning the plan' });
  }
});

// Change the end date, cancel, or record a payment.
router.put('/admin/subscriptions/:id', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const sub = await prisma.rentalSubscription.findUnique({ where: { id: req.params.id as string } });
    if (!sub) {
      res.status(404).json({ message: 'Subscription not found' });
      return;
    }
    const payment = paymentFields(req.body);
    if ('error' in payment) {
      res.status(400).json({ message: payment.error });
      return;
    }
    const data: any = { ...payment.data };
    if (data.amountPaid > sub.amountPaid && data.paidAt === undefined) data.paidAt = new Date();
    if (req.body?.cancel === true) {
      if (sub.cancelledAt) {
        res.status(400).json({ message: 'This subscription is already cancelled.' });
        return;
      }
      data.cancelledAt = new Date();
    }
    if (req.body?.endsAt !== undefined) {
      const endsAt = new Date(req.body.endsAt);
      if (Number.isNaN(endsAt.getTime()) || endsAt <= sub.startsAt) {
        res.status(400).json({ message: 'The end date must be after the start date.' });
        return;
      }
      data.endsAt = endsAt;
    }
    if (typeof req.body?.note === 'string') data.note = req.body.note.trim().slice(0, 300) || null;
    const updated = await prisma.rentalSubscription.update({ where: { id: sub.id }, data });
    res.json(subscriptionOut(updated));
  } catch (error: any) {
    console.error('Error updating a rental subscription:', error);
    res.status(500).json({ message: 'Error updating subscription' });
  }
});

export default router;
