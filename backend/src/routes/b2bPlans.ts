import { Router, Request, Response, RequestHandler } from 'express';
import multer from 'multer';
import prisma from '../prismaClient';
import { authenticateToken, adminHasPage, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P } from '../lib/adminPages';
import { notifyUser } from '../lib/b2b';
import { rateLimit } from '../lib/rateLimit';
import {
  featureKeyFor, isKnownFeature, limitHintFor, limitLabelFor, noPackagePlan, parseFeatures, planCharges, planForBusiness,
  businessCategory, businessInsights, givePackage, subscriptionStatus, runningWhere, forgetEntitlements, dayList, validityDays,
  dateText, positionTaken,
} from '../lib/b2bPlans';
import { paymentFields, paymentStatus, shortText } from '../lib/manualPayment';
import { PackagesFileError, applyPackages, parsePackages, previewPackages, readWorkbook } from '../lib/b2bPackagesSheet';

// B2B packages (see lib/b2bPlans.ts; they are set from the packages Excel, see
// lib/b2bPackagesSheet.ts): what the app shows, an owner's request for one and
// their insights, and admin's requests, plans, features, subscriptions and
// overview. Nothing is paid here: admin takes the payment outside the app and
// records it on the subscription.
// Mounted at /api/b2b-plans, apart from /api/b2b, so none of these paths
// can be read as a business id there.

const router = Router();
const auth = authenticateToken as RequestHandler;
const adminOnly = requirePermission(P.b2b) as RequestHandler;
const DAY_MS = 24 * 60 * 60 * 1000;

const planOut = (plan: any) => ({
  id: plan.id,
  kind: plan.kind,
  rank: plan.rank,
  name: plan.name,
  description: plan.description,
  targetCustomer: plan.targetCustomer,
  price: plan.price,
  platformFee: plan.platformFee,
  gstPercent: plan.gstPercent,
  charges: planCharges(plan),
  durationDays: plan.durationDays,
  bonusDays: plan.bonusDays,
  validityDays: plan.isFree ? 0 : validityDays(plan),
  color: plan.color,
  sortOrder: plan.sortOrder,
  isFree: plan.isFree,
  active: plan.active,
  features: parseFeatures(plan.features),
});

const subscriptionOut = (sub: any) => ({ ...sub, status: subscriptionStatus(sub), paymentStatus: paymentStatus(sub) });

const featureList = async () => {
  const rows = await prisma.b2BFeature.findMany({ orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }] });
  return rows.map((f) => ({ key: f.key, label: f.label, limitLabel: f.limitLabel, limitHint: f.limitHint, doesSomething: isKnownFeature(f.key) }));
};

// The business, if the caller owns it or is an admin with the B2B page.
const businessFor = async (req: AuthRequest, businessId: string) => {
  const business = await prisma.b2BBusiness.findUnique({
    where: { id: businessId },
    select: { id: true, name: true, userId: true, archivedAt: true, isVerified: true, freeListing: true, category: true, subCategory: true },
  });
  if (!business || business.archivedAt) return null;
  if (req.user?.role === 'admin') return (await adminHasPage(req, [P.b2b])) ? business : null;
  return business.userId && business.userId === req.user?.id ? business : null;
};

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

// The plans on offer (and the no-package row, to compare with), and the features.
router.get('/', async (_req: Request, res: Response) => {
  try {
    await noPackagePlan();
    const [plans, features] = await Promise.all([
      prisma.b2BPlan.findMany({ where: { archivedAt: null, active: true, kind: 'plan' }, orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }] }),
      featureList(),
    ]);
    res.json({ features, plans: plans.map(planOut) });
  } catch (error: any) {
    console.error('Error fetching B2B plans:', error);
    res.status(500).json({ message: 'Error fetching plans' });
  }
});

// The Top positions by length; for a business, which are free in its category.
const topPackagesOut = async (business?: { id: string; category?: string | null; subCategory?: string | null }) => {
  const category = business ? await businessCategory(business) : null;
  const now = new Date();
  const [packages, holders] = await Promise.all([
    prisma.b2BPlan.findMany({ where: { kind: 'top', active: true, archivedAt: null }, orderBy: [{ durationDays: 'desc' }, { rank: 'asc' }] }),
    business && category
      ? prisma.b2BSubscription.findMany({
          where: { categoryName: { equals: category, mode: 'insensitive' }, cancelledAt: null, endsAt: { gt: now } },
          select: { rank: true, b2bBusinessId: true, endsAt: true },
        })
      : [],
  ]);
  const durations = new Map<number, any[]>();
  for (const plan of packages) {
    const holding = holders.filter((h) => h.rank === plan.rank);
    const mine = holding.filter((h) => h.b2bBusinessId === business?.id);
    const others = holding.filter((h) => h.b2bBusinessId !== business?.id);
    const until = (rows: typeof holding) => rows.reduce<Date | null>((latest, h) => (!latest || h.endsAt > latest ? h.endsAt : latest), null);
    durations.set(plan.durationDays, [...(durations.get(plan.durationDays) || []), {
      ...planOut(plan),
      // Nothing about who has it: only that it is taken, and until when.
      status: others.length > 0 ? 'taken' : mine.length > 0 ? 'yours' : 'available',
      until: until(others.length > 0 ? others : mine),
    }]);
  }
  return { category, durations: [...durations.entries()].map(([days, list]) => ({ days, packages: list })) };
};

router.get('/top', async (_req: Request, res: Response) => {
  try {
    res.json(await topPackagesOut());
  } catch (error: any) {
    console.error('Error fetching B2B Top packages:', error);
    res.status(500).json({ message: 'Error fetching Top packages' });
  }
});

router.get('/top/:businessId', auth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const business = await businessFor(req, req.params.businessId as string);
    if (!business) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    res.json(await topPackagesOut(business));
  } catch (error: any) {
    console.error('Error fetching B2B Top packages:', error);
    res.status(500).json({ message: 'Error fetching Top packages' });
  }
});

router.get('/business/:businessId', auth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const business = await businessFor(req, req.params.businessId as string);
    if (!business) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    const [{ plan, subscription, top, features, listed }, history] = await Promise.all([
      planForBusiness(business.id),
      prisma.b2BSubscription.findMany({
        where: { b2bBusinessId: business.id },
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: { plan: { select: { name: true, color: true, kind: true } } },
      }),
    ]);
    res.json({
      business: { id: business.id, name: business.name, isVerified: business.isVerified },
      plan: plan ? planOut(plan) : null,
      subscription: subscription ? subscriptionOut({ ...subscription, plan: undefined }) : null,
      top: top ? { planId: top.planId, rank: top.rank, categoryName: top.categoryName, endsAt: top.endsAt, name: top.plan.name } : null,
      features,
      // Whether buyers can see it. Not while it is waiting for approval either.
      listed: listed && business.isVerified,
      freeListing: business.freeListing,
      history: history.map(subscriptionOut),
    });
  } catch (error: any) {
    console.error('Error fetching business plan:', error);
    res.status(500).json({ message: 'Error fetching plan' });
  }
});

const OPEN_REQUESTS = ['New', 'Contacted'];

// An owner asks for a package. Admin contacts them, takes the payment outside
// the app, and assigns it.
router.post('/requests', auth, rateLimit('b2b-plan-request', 10, 10 * 60 * 1000), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { businessId, planId } = req.body || {};
    const business = typeof businessId === 'string' ? await businessFor(req, businessId) : null;
    if (!business || business.userId !== req.user?.id) {
      res.status(404).json({ message: 'Choose one of your businesses.' });
      return;
    }
    const plan = typeof planId === 'string' ? await prisma.b2BPlan.findUnique({ where: { id: planId } }) : null;
    if (!plan || plan.isFree || !plan.active || plan.archivedAt) {
      res.status(400).json({ message: 'This package is not available any more.' });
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
    if (plan.kind === 'top' && plan.rank != null) {
      const category = await businessCategory(business);
      if (!category) {
        res.status(400).json({ message: 'Your business needs a category before it can have a Top position.' });
        return;
      }
      const holder = await positionTaken(category, plan.rank, business.id);
      if (holder) {
        res.status(409).json({ message: `${plan.name} in ${category} is taken until ${dateText(holder.endsAt)}. Please choose another position.` });
        return;
      }
    }
    if (await prisma.b2BPlanRequest.findFirst({ where: { b2bBusinessId: business.id, planId: plan.id, status: { in: OPEN_REQUESTS } }, select: { id: true } })) {
      res.status(409).json({ message: 'You have already sent a request for this package. Our team will contact you soon.' });
      return;
    }
    const request = await prisma.b2BPlanRequest.create({
      data: {
        b2bBusinessId: business.id,
        planId: plan.id,
        planName: plan.kind === 'top' ? `${plan.name} for ${plan.durationDays} days` : plan.name,
        planTotal: planCharges(plan).total,
        userId: req.user!.id,
        contactName,
        contactPhone,
        contactEmail,
        message: shortText(req.body.message, 1000),
      },
    });
    res.status(201).json({ id: request.id, status: request.status });
  } catch (error: any) {
    console.error('Error saving a B2B plan request:', error);
    res.status(500).json({ message: 'Could not send your request. Please try again.' });
  }
});

// The owner's own requests. Admin's note stays with admin.
router.get('/requests/mine', auth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await prisma.b2BPlanRequest.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: { id: true, b2bBusinessId: true, planId: true, planName: true, planTotal: true, status: true, createdAt: true, business: { select: { name: true } } },
    });
    res.json(rows);
  } catch (error: any) {
    console.error('Error fetching B2B plan requests:', error);
    res.status(500).json({ message: 'Error fetching your requests' });
  }
});

// Who viewed and searched, keywords and charts, as far as the plan allows.
router.get('/insights/:businessId', auth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const business = await businessFor(req, req.params.businessId as string);
    if (!business) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    res.json({ business: { id: business.id, name: business.name }, ...(await businessInsights(business.id, Number(req.query.days))) });
  } catch (error: any) {
    console.error('Error fetching B2B insights:', error);
    res.status(500).json({ message: 'Error fetching insights' });
  }
});

// ---------------------------------------------------------------------------
// Admin: the Excel
// ---------------------------------------------------------------------------

const takeSheet: RequestHandler = (req, res, next) => {
  multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } }).single('file')(req, res, (error: unknown) => {
    if (error) {
      res.status(400).json({ message: 'The file could not be read. It must be an Excel (.xlsx) file under 5 MB.' });
      return;
    }
    next();
  });
};

// Without ?apply=1 this only says what the file would do.
router.post('/admin/import', auth, adminOnly, takeSheet, async (req: Request, res: Response): Promise<void> => {
  try {
    const file = (req as any).file as { buffer?: Buffer } | undefined;
    if (!file?.buffer) {
      res.status(400).json({ message: 'Choose the packages Excel file.' });
      return;
    }
    const parsed = parsePackages(readWorkbook(file.buffer));
    const preview = await previewPackages(parsed);
    if (req.query.apply !== '1') {
      res.json({ applied: false, preview });
      return;
    }
    if (parsed.errors.length > 0) {
      res.status(400).json({ message: parsed.errors[0], preview });
      return;
    }
    res.json({ applied: true, preview, summary: await applyPackages(parsed) });
  } catch (error: any) {
    if (error instanceof PackagesFileError) {
      res.status(400).json({ message: error.message });
      return;
    }
    console.error('Error importing B2B packages:', error);
    res.status(500).json({ message: 'Error importing the file' });
  }
});

// ---------------------------------------------------------------------------
// Admin: features
// ---------------------------------------------------------------------------

router.post('/admin/features', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const label = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
    if (!label || label.length > 80) {
      res.status(400).json({ message: 'Give the feature a name of up to 80 characters.' });
      return;
    }
    const key = featureKeyFor(label);
    if (await prisma.b2BFeature.findUnique({ where: { key } })) {
      res.status(400).json({ message: 'This feature is already in the list.' });
      return;
    }
    const last = await prisma.b2BFeature.aggregate({ _max: { sortOrder: true } });
    await prisma.b2BFeature.create({
      data: { key, label, limitLabel: limitLabelFor(key), limitHint: limitHintFor(key), sortOrder: (last._max.sortOrder ?? -1) + 1 },
    });
    res.status(201).json(await featureList());
  } catch (error: any) {
    console.error('Error adding B2B feature:', error);
    res.status(500).json({ message: 'Error adding the feature' });
  }
});

// Only its name: what it does in the app stays with its key.
router.put('/admin/features/:key', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const label = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
    if (!label || label.length > 80) {
      res.status(400).json({ message: 'Give the feature a name of up to 80 characters.' });
      return;
    }
    await prisma.b2BFeature.update({ where: { key: req.params.key as string }, data: { label } });
    res.json(await featureList());
  } catch (error: any) {
    if (error?.code === 'P2025') {
      res.status(404).json({ message: 'Feature not found' });
      return;
    }
    console.error('Error renaming B2B feature:', error);
    res.status(500).json({ message: 'Error renaming the feature' });
  }
});

// Also taken off every plan, so it stops working as well as stops showing.
router.delete('/admin/features/:key', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const key = req.params.key as string;
    const plans = await prisma.b2BPlan.findMany({ select: { id: true, features: true } });
    await prisma.$transaction(async (tx) => {
      await tx.b2BFeature.deleteMany({ where: { key } });
      for (const plan of plans) {
        const { [key]: _gone, ...rest } = parseFeatures(plan.features);
        await tx.b2BPlan.update({ where: { id: plan.id }, data: { features: rest } });
      }
    }, { timeout: 30_000 });
    forgetEntitlements();
    res.json(await featureList());
  } catch (error: any) {
    console.error('Error removing B2B feature:', error);
    res.status(500).json({ message: 'Error removing the feature' });
  }
});

// ---------------------------------------------------------------------------
// Admin: plans and Top packages
// ---------------------------------------------------------------------------

const HEX = /^#[0-9a-fA-F]{6}$/;
const whole = (value: unknown, fallback: number) => (Number.isFinite(Number(value)) ? Math.floor(Number(value)) : fallback);

// The fields of a package from admin's form, or a message for the first problem.
const planData = (body: any, existing?: { isFree: boolean; kind: string; rank: number | null }): { error: string } | { data: any } => {
  const isFree = !!existing?.isFree;
  const kind = existing?.kind || (body?.kind === 'top' ? 'top' : 'plan');
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 40) return { error: 'Give the package a name of up to 40 characters.' };
  const price = Number(body?.price);
  const platformFee = body?.platformFee === undefined || body?.platformFee === '' ? 0 : Number(body.platformFee);
  const gstPercent = body?.gstPercent === undefined || body?.gstPercent === '' ? 0 : Number(body.gstPercent);
  const durationDays = whole(body?.durationDays, NaN);
  const bonusDays = whole(body?.bonusDays, 0);
  const rank = kind === 'top' ? whole(body?.rank ?? existing?.rank, NaN) : null;
  if (!isFree) {
    if (!Number.isFinite(price) || price < 1 || price > 1000000) return { error: 'The listing price must be between ₹1 and ₹10,00,000.' };
    if (!Number.isFinite(platformFee) || platformFee < 0 || platformFee > 100000) return { error: 'The platform fee must be between ₹0 and ₹1,00,000.' };
    if (!Number.isFinite(gstPercent) || gstPercent < 0 || gstPercent > 50) return { error: 'The GST rate must be between 0 and 50%.' };
    if (!Number.isFinite(durationDays) || durationDays < 1 || durationDays > 3650) return { error: 'The length must be between 1 and 3650 days.' };
    if (bonusDays < 0 || bonusDays > 3650) return { error: 'The bonus days must be between 0 and 3650.' };
    if (kind === 'top' && (!Number.isFinite(rank) || rank! < 1 || rank! > 1000)) return { error: 'Give the Top position as a number from 1.' };
  }
  const round2 = (n: number) => Math.round(n * 100) / 100;
  return {
    data: {
      kind,
      rank,
      name,
      description: typeof body?.description === 'string' ? body.description.trim().slice(0, 500) || null : null,
      targetCustomer: typeof body?.targetCustomer === 'string' ? body.targetCustomer.trim().slice(0, 200) || null : null,
      price: isFree ? 0 : round2(price),
      platformFee: isFree ? 0 : round2(platformFee),
      gstPercent: isFree ? 0 : gstPercent,
      durationDays: isFree ? 0 : durationDays,
      bonusDays: isFree ? 0 : bonusDays,
      color: HEX.test(String(body?.color)) ? String(body.color) : '#1D4ED8',
      sortOrder: kind === 'top' ? 1000 + (rank || 0) : whole(body?.sortOrder, 0),
      // The no-package row is what everyone falls back on: always on.
      active: isFree ? true : body?.active !== false,
      features: kind === 'top' ? {} : parseFeatures(body?.features),
    },
  };
};

router.get('/admin/plans', auth, adminOnly, async (_req: Request, res: Response) => {
  try {
    await noPackagePlan();
    const [plans, features, running, totals] = await Promise.all([
      prisma.b2BPlan.findMany({ where: { archivedAt: null }, orderBy: [{ sortOrder: 'asc' }, { durationDays: 'desc' }, { price: 'asc' }] }),
      featureList(),
      prisma.b2BSubscription.groupBy({ by: ['planId'], where: runningWhere(), _count: { _all: true } }),
      prisma.b2BSubscription.groupBy({ by: ['planId'], _sum: { amountPaid: true }, _count: { _all: true } }),
    ]);
    const runningBy = new Map(running.map((r) => [r.planId, r._count._all]));
    const totalsBy = new Map(totals.map((r) => [r.planId, r]));
    const rows = plans.map((plan) => ({
      ...planOut(plan),
      activeSubscribers: runningBy.get(plan.id) || 0,
      purchases: totalsBy.get(plan.id)?._count._all || 0,
      revenue: totalsBy.get(plan.id)?._sum.amountPaid || 0,
    }));
    res.json({ features, plans: rows.filter((p) => p.kind !== 'top'), topPackages: rows.filter((p) => p.kind === 'top') });
  } catch (error: any) {
    console.error('Error fetching B2B plans for admin:', error);
    res.status(500).json({ message: 'Error fetching plans' });
  }
});

router.post('/admin/plans', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = planData(req.body);
    if ('error' in parsed) {
      res.status(400).json({ message: parsed.error });
      return;
    }
    const plan = await prisma.b2BPlan.create({ data: parsed.data });
    forgetEntitlements();
    res.status(201).json(planOut(plan));
  } catch (error: any) {
    console.error('Error creating B2B plan:', error);
    res.status(500).json({ message: 'Error creating plan' });
  }
});

// Changes apply to every business on the plan at once, including features;
// what someone already paid is not changed.
router.put('/admin/plans/:id', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const existing = await prisma.b2BPlan.findUnique({ where: { id: req.params.id as string } });
    if (!existing || existing.archivedAt) {
      res.status(404).json({ message: 'Plan not found' });
      return;
    }
    const parsed = planData(req.body, existing);
    if ('error' in parsed) {
      res.status(400).json({ message: parsed.error });
      return;
    }
    const plan = await prisma.b2BPlan.update({ where: { id: existing.id }, data: parsed.data });
    forgetEntitlements();
    res.json(planOut(plan));
  } catch (error: any) {
    console.error('Error updating B2B plan:', error);
    res.status(500).json({ message: 'Error updating plan' });
  }
});

// A package anyone has had is hidden (and taken off sale) rather than deleted,
// so its subscriptions and payments keep their package. Running subscriptions
// keep their features until they end.
router.delete('/admin/plans/:id', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const plan = await prisma.b2BPlan.findUnique({ where: { id: req.params.id as string } });
    if (!plan || plan.archivedAt) {
      res.status(404).json({ message: 'Plan not found' });
      return;
    }
    if (plan.isFree) {
      res.status(400).json({ message: 'This row is what businesses without a package get, so it cannot be deleted. Change its features instead.' });
      return;
    }
    if (await prisma.b2BSubscription.count({ where: { planId: plan.id } })) {
      await prisma.b2BPlan.update({ where: { id: plan.id }, data: { archivedAt: new Date(), active: false } });
      forgetEntitlements();
      res.json({ success: true, archived: true });
      return;
    }
    await prisma.b2BPlan.delete({ where: { id: plan.id } });
    forgetEntitlements();
    res.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting B2B plan:', error);
    res.status(500).json({ message: 'Error deleting plan' });
  }
});

// ---------------------------------------------------------------------------
// Admin: requests from owners
// ---------------------------------------------------------------------------

router.get('/admin/requests', auth, adminOnly, async (_req: Request, res: Response) => {
  try {
    const rows = await prisma.b2BPlanRequest.findMany({
      orderBy: { createdAt: 'desc' },
      take: 1000,
      include: {
        plan: { select: { id: true, name: true, kind: true, active: true, archivedAt: true } },
        business: { select: { id: true, name: true, location: true, category: true, isVerified: true, archivedAt: true } },
      },
    });
    res.json(rows);
  } catch (error: any) {
    console.error('Error fetching B2B plan requests for admin:', error);
    res.status(500).json({ message: 'Error fetching requests' });
  }
});

// Mark a request Contacted or Declined, and keep a note. It becomes Assigned
// by assigning the package (POST /admin/subscriptions with its requestId).
router.put('/admin/requests/:id', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const request = await prisma.b2BPlanRequest.findUnique({ where: { id: req.params.id as string }, include: { business: { select: { name: true } } } });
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
    const updated = await prisma.b2BPlanRequest.update({ where: { id: request.id }, data });
    if (status === 'Declined' && request.status !== 'Declined') {
      notifyUser(
        request.userId,
        'About your package request',
        `We could not go ahead with ${request.planName} for ${request.business.name}. Please contact support if you have questions.`,
        { type: 'b2b_plan', businessId: request.b2bBusinessId },
      );
    }
    res.json(updated);
  } catch (error: any) {
    console.error('Error updating a B2B plan request:', error);
    res.status(500).json({ message: 'Error updating the request' });
  }
});

// ---------------------------------------------------------------------------
// Admin: subscriptions, and the payments recorded on them
// ---------------------------------------------------------------------------

router.get('/admin/subscriptions', auth, adminOnly, async (_req: Request, res: Response) => {
  try {
    const subs = await prisma.b2BSubscription.findMany({
      orderBy: { createdAt: 'desc' },
      take: 1000,
      include: {
        plan: { select: { id: true, name: true, color: true, kind: true, rank: true } },
        business: { select: { id: true, name: true, location: true, userId: true, user: { select: { name: true, phone: true } } } },
      },
    });
    res.json(subs.map(subscriptionOut));
  } catch (error: any) {
    console.error('Error fetching B2B subscriptions:', error);
    res.status(500).json({ message: 'Error fetching subscriptions' });
  }
});

// Admin puts a business on a package (after an owner's request, a trial, …)
// and records what was agreed and received. The owner is told in the app.
router.post('/admin/subscriptions', auth, adminOnly, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { businessId, planId, days, note, requestId } = req.body || {};
    const [business, plan] = await Promise.all([
      typeof businessId === 'string' ? prisma.b2BBusiness.findUnique({ where: { id: businessId }, select: { id: true, name: true, userId: true, archivedAt: true, category: true, subCategory: true } }) : null,
      typeof planId === 'string' ? prisma.b2BPlan.findUnique({ where: { id: planId } }) : null,
    ]);
    if (!business || business.archivedAt) {
      res.status(400).json({ message: 'Choose a business.' });
      return;
    }
    if (!plan || plan.isFree || plan.archivedAt) {
      res.status(400).json({ message: 'Choose a package.' });
      return;
    }
    const length = days === undefined || days === null || days === '' ? null : Math.floor(Number(days));
    if (length !== null && !(length >= 1 && length <= 3650)) {
      res.status(400).json({ message: 'The number of days must be between 1 and 3650.' });
      return;
    }
    const payment = paymentFields(req.body);
    if ('error' in payment) {
      res.status(400).json({ message: payment.error });
      return;
    }
    const request = typeof requestId === 'string' && requestId ? await prisma.b2BPlanRequest.findUnique({ where: { id: requestId } }) : null;
    if (requestId && (!request || request.b2bBusinessId !== business.id)) {
      res.status(400).json({ message: 'That request is for another business.' });
      return;
    }
    if (request?.status === 'Assigned') {
      res.status(400).json({ message: 'This request has already been assigned.' });
      return;
    }
    const outcome = await givePackage({ business, plan, days: length, payment: payment.data, note: shortText(note, 300) });
    if ('error' in outcome) {
      res.status(400).json({ message: outcome.error });
      return;
    }
    if (request) {
      await prisma.b2BPlanRequest.update({ where: { id: request.id }, data: { status: 'Assigned', subscriptionId: outcome.subscription.id } });
    }
    const packageName = outcome.subscription.rank != null ? `${plan.name} in ${outcome.subscription.categoryName}` : `${plan.name} plan`;
    notifyUser(business.userId, `${packageName} is active`, `${business.name} is on ${packageName} until ${dateText(outcome.subscription.endsAt)}.`, { type: 'b2b_plan', businessId: business.id });
    res.status(201).json(subscriptionOut(outcome.subscription));
  } catch (error: any) {
    console.error('Error giving a B2B plan:', error);
    res.status(500).json({ message: 'Error giving the package' });
  }
});

// Change the end date, cancel (the plan stops at once), or record a payment.
router.put('/admin/subscriptions/:id', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const sub = await prisma.b2BSubscription.findUnique({ where: { id: req.params.id as string } });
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
    // More money came in and no date was given: it came in today.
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
    const updated = await prisma.b2BSubscription.update({ where: { id: sub.id }, data });
    forgetEntitlements();
    res.json(subscriptionOut(updated));
  } catch (error: any) {
    console.error('Error updating B2B subscription:', error);
    res.status(500).json({ message: 'Error updating subscription' });
  }
});

// Daily figures across every business, by Indian date.
const platformDaily = async (sql: string, since: Date): Promise<Map<string, { n: number; amount: number }>> => {
  const rows = await prisma.$queryRawUnsafe<{ day: string; n: number; amount: number }[]>(sql, since);
  return new Map(rows.map((r) => [r.day, { n: Number(r.n), amount: Number(r.amount) || 0 }]));
};
const dayOf = `to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD')`;
const paidDayOf = `to_char((coalesce("paidAt", "createdAt") AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD')`;

router.get('/admin/overview', auth, adminOnly, async (req: Request, res: Response) => {
  try {
    const days = Math.min(365, Math.max(7, Math.floor(Number(req.query.days)) || 30));
    const since = new Date(Date.now() - days * DAY_MS);
    const inPeriod = { createdAt: { gte: since } };
    // Money counts on the day it came in, which may be after the package started.
    const paidInPeriod = { OR: [{ paidAt: { gte: since } }, { paidAt: null, createdAt: { gte: since } }] };
    const [running, revenue, assigned, revenueAll, dues, openRequests, views, searches, listed, topQueries, topViewed, viewsDaily, searchesDaily, salesDaily] = await Promise.all([
      prisma.b2BSubscription.findMany({ where: runningWhere(), select: { b2bBusinessId: true, rank: true } }),
      prisma.b2BSubscription.aggregate({ where: paidInPeriod, _sum: { amountPaid: true } }),
      prisma.b2BSubscription.count({ where: inPeriod }),
      prisma.b2BSubscription.aggregate({ _sum: { amountPaid: true } }),
      prisma.b2BSubscription.findMany({ where: { amountDue: { not: null }, cancelledAt: null }, select: { amountDue: true, amountPaid: true } }),
      prisma.b2BPlanRequest.count({ where: { status: { in: OPEN_REQUESTS } } }),
      prisma.b2BProfileView.count({ where: inPeriod }),
      prisma.b2BSearchAppearance.count({ where: inPeriod }),
      prisma.b2BBusiness.count({ where: { archivedAt: null } }),
      prisma.b2BSearchAppearance.groupBy({ by: ['query'], where: inPeriod, _count: { _all: true }, orderBy: { _count: { query: 'desc' } }, take: 15 }),
      prisma.b2BProfileView.groupBy({ by: ['b2bBusinessId'], where: inPeriod, _count: { _all: true }, orderBy: { _count: { b2bBusinessId: 'desc' } }, take: 10 }),
      platformDaily(`SELECT ${dayOf} AS day, count(*)::int AS n, 0 AS amount FROM "B2BProfileView" WHERE "createdAt" >= $1 GROUP BY 1`, since),
      platformDaily(`SELECT ${dayOf} AS day, count(*)::int AS n, 0 AS amount FROM "B2BSearchAppearance" WHERE "createdAt" >= $1 GROUP BY 1`, since),
      platformDaily(`SELECT ${paidDayOf} AS day, count(*)::int AS n, coalesce(sum("amountPaid"), 0)::float AS amount FROM "B2BSubscription" WHERE coalesce("paidAt", "createdAt") >= $1 GROUP BY 1`, since),
    ]);
    const names = await prisma.b2BBusiness.findMany({ where: { id: { in: topViewed.map((t) => t.b2bBusinessId) } }, select: { id: true, name: true } });
    const nameOf = new Map(names.map((b) => [b.id, b.name]));
    res.json({
      days,
      kpis: {
        premiumBusinesses: new Set(running.map((r) => r.b2bBusinessId)).size,
        topPositions: running.filter((r) => r.rank != null).length,
        listedBusinesses: listed,
        revenue: revenue._sum.amountPaid || 0,
        purchases: assigned,
        revenueAllTime: revenueAll._sum.amountPaid || 0,
        toCollect: Math.round(dues.reduce((sum, d) => sum + Math.max(0, (d.amountDue || 0) - d.amountPaid), 0) * 100) / 100,
        openRequests,
        views,
        searches,
      },
      series: dayList(days).map((day) => ({
        day,
        views: viewsDaily.get(day)?.n || 0,
        searches: searchesDaily.get(day)?.n || 0,
        purchases: salesDaily.get(day)?.n || 0,
        revenue: salesDaily.get(day)?.amount || 0,
      })),
      topQueries: topQueries.map((q) => ({ query: q.query, count: (q._count as any)._all })),
      topViewed: topViewed.map((t) => ({ businessId: t.b2bBusinessId, name: nameOf.get(t.b2bBusinessId) || 'Removed business', views: (t._count as any)._all })),
    });
  } catch (error: any) {
    console.error('Error fetching B2B plans overview:', error);
    res.status(500).json({ message: 'Error fetching overview' });
  }
});

export default router;
