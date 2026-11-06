import express, { Request, Response, RequestHandler } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import fetch from 'node-fetch';
import prisma from '../prismaClient';
import { Prisma, type Transaction } from '@prisma/client';
import { sendTwilioOTP, verifyTwilioOTP, sendPhoneCheckOTP, verifyPhoneCheckOTP, phoneCheckOTPSentAt, sendPhoneChangeOTP, verifyPhoneChangeOTP, OtpTooSoon } from '../lib/twilioVerify';
import { isSmsConfigured, toIndianMobile } from '../lib/sms';
import { rateLimit, tooOften, clearLimit } from '../lib/rateLimit';
import { allowOldAppBuilds } from '../lib/appCompat';
import { sendInvoiceToCustomer, sendEarningStatementToWorker } from '../utils/emailService';
import { sendKycEmail } from '../utils/email';
import { sanitizeWorker, sanitizeBookingWorker, publicWorker, workerSummary } from '../utils/sanitizeWorker';
import { partnerFacingBooking } from '../utils/partnerView';
import { lockOrder, walletTopUpBlocked } from '../lib/razorpayOrders';
import { confirmOnlinePayment } from '../lib/onlinePayments';
import { sendExpoPushNotification } from '../utils/push';
import { authenticateToken, requirePermission, requireSelfOrPermission, adminHasPage, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P, BOOKING_PAGES } from '../lib/adminPages';
import { verifySupabaseAccessToken } from '../lib/verifySupabaseUser';
import { purgeWorkerAccount } from '../utils/accountPurge';
import { logAudit } from '../utils/auditLog';
import { getPartnerMinWalletBalance } from '../lib/walletSettings';
import { closeUnansweredAddOns, cancelAllAddOns } from '../lib/addons';
import { refundCancelledBooking } from '../lib/refunds';
import { withPayAfterService } from '../lib/advancePayment';
import { loadDeliveryPlans, purchaseDeliveryPlan, deliveryPlanStatus, hasActiveDeliveryPlan, isDeliveryServiceName } from '../lib/deliveryPlans';
import { jwtSecret } from '../lib/jwtSecret';
import { JOB_RADIUS_KM, hasPosition, jobDistanceKm, partnerPosition, withinJobRadius } from '../lib/jobRadius';

const router = express.Router();

const signWorkerToken = (workerId: string) =>
  jwt.sign({ id: workerId, role: 'worker' }, jwtSecret(), { expiresIn: '30d' });

// Proof, handed to /register, that a new partner confirmed their mobile
// number by SMS code during onboarding. Signed with its own secret so it can
// never pass as a sign-in token. A day leaves room to finish the remaining
// onboarding steps (documents, bank details) without confirming again.
const phoneTokenSecret = () => `${jwtSecret()}:partner-phone`;
const signPartnerPhoneToken = (mobile: string) =>
  jwt.sign({ phone: mobile }, phoneTokenSecret(), { expiresIn: '1d' });
const partnerPhoneTokenMatches = (token: unknown, mobile: string): boolean => {
  if (typeof token !== 'string') return false;
  try {
    return (jwt.verify(token, phoneTokenSecret()) as { phone?: string }).phone === mobile;
  } catch {
    return false;
  }
};

// GET / and GET /:id are public (customerapp browses workers with no
// token), but Prisma's `include` on those handlers pulls in KYC documents
// (Aadhaar/PAN/DL images + numbers) and bank account details — customerapp
// never reads any of that (confirmed: no `.kyc`/`.bankInfo`/`.vehicles`
// usage anywhere in it), so a public caller was getting every worker's ID
// documents and bank info in plain JSON for free. Only an authenticated
// admin gets the full objects back for any worker; a worker's own token
// still gets its own full record too (workerStore.refreshWorker() hits
// this exact GET /:id route to show the worker their own KYC/bank/vehicle
// status) — everyone else gets a document-free worker record.
function canSeeFullWorkerRecord(req: Request, workerId?: string): boolean {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return false;
    const decoded = jwt.verify(token, jwtSecret()) as { id?: string; role?: string };
    return decoded.role === 'admin' || (!!workerId && decoded.id === workerId);
  } catch {
    return false;
  }
}

function sanitizePublicWorker<T extends { kyc?: any; bankInfo?: any; vehicles?: any[]; transactions?: any[] }>(w: T) {
  const { kyc, bankInfo, transactions, vehicles, ...rest } = w;
  return {
    // No phone, email, address, date of birth, wallet balance or push
    // token, and only a rough location: these routes are public.
    ...publicWorker(rest),
    vehicles: (vehicles || []).map((v: any) => ({
      id: v.id, type: v.type, model: v.model, capacity: v.capacity, status: v.status
    })),
  };
}

// A worker acting on their own resource, or an admin acting on anyone's —
// every route below that reads/writes a specific worker's data (KYC, bank
// info, bookings, availability, vehicles, profile) previously had no auth
// at all: any caller who knew or guessed a worker's id could read or
// overwrite it.
//
// This composes authenticateToken + the ownership check into a *single*
// middleware function rather than passing two separate ones to each
// router.get/post/etc call. Passing multiple separately-typed middleware
// functions in one route's handler array made Express's overload
// resolution fall back to its least-specific overload for the whole
// chain, which widened every `req.params.id` in the actual route handler
// from `string` to `string | string[]` and cascaded into several Prisma
// calls losing their `include`-based relation typing — a pure
// type-checking artifact (routes worked fine at runtime either way), but
// wrapping it as one `RequestHandler` avoids it entirely, matching the
// single-middleware shape already used cleanly elsewhere (e.g. b2b.ts).
function requireSelfOrAdmin(req: Request, res: Response, next: () => void) {
  authenticateToken(req, res, () => {
    const authedReq = req as AuthRequest;
    if (authedReq.user?.role === 'admin' || authedReq.user?.id === req.params.id) {
      next();
      return;
    }
    res.status(403).json({ message: 'Forbidden: not your account.' });
  });
}

// Loan & Insurance page (loan / insurance application lists).
function requireAdminAuth(req: Request, res: Response, next: () => void) {
  authenticateToken(req, res, () => requirePermission(P.loans)(req as AuthRequest, res, next));
}

// Approving/rejecting KYC is its own permission key ('workers.kyc') in
// admin/src/routes/roles.tsx's PERMISSION_GROUPS — narrower than generic
// admin auth, so an admin scoped to e.g. only bookings can't flip a
// worker's verification status.
function requireKycPermission(req: Request, res: Response, next: () => void) {
  authenticateToken(req, res, () => requirePermission(P.partners)(req as AuthRequest, res, next));
}

// The Roles & Access matrix defines 'workers.read'/'workers.write', but
// nothing ever checked them — every admin token only ever carried a blanket
// requireAdminAuth check here, so unchecking these for a role had zero
// effect (same gap KYC's own requireKycPermission above already closed).
function requireWorkersReadPermission(req: Request, res: Response, next: () => void) {
  authenticateToken(req, res, () => requirePermission(P.partners, ...BOOKING_PAGES)(req as AuthRequest, res, next));
}
// PUT /:id is shared by a worker editing their own profile (no permission
// needed, same as requireSelfOrAdmin) and admin1's own worker-edit feature
// (which does need 'workers.write') — requireSelfOrPermission is the
// self-or-permission composition of those two cases.
function requireSelfOrWorkersWrite(req: Request, res: Response, next: () => void) {
  authenticateToken(req, res, () => requireSelfOrPermission(P.partners)(req as AuthRequest, res, next));
}
// Own dedicated permission ('workers.delete'), not folded into
// 'workers.write' — this is irreversible where an edit isn't.
function requireWorkersDeletePermission(req: Request, res: Response, next: () => void) {
  authenticateToken(req, res, () => requirePermission(P.partners)(req as AuthRequest, res, next));
}

// categoryId, when passed, is the CALLING ADMIN's own category scope (from
// their JWT) — not a query param a client can set. Restricts results to
// workers who have at least one subcategory in that category, so a
// category-scoped admin's "workers.read" only ever sees their own workers,
// same idea as bookings.ts's own category filter on getAllBookings.
//
// The partners and everything linked to them are read at the same time,
// each linked record picked by the same filter as the partners, and then
// their services. With `include`, each relation was its own round trip to
// the database, one after another, and "the last 10 transactions" took one
// more round trip for every partner. `full: false` (the public list) leaves out what that list never
// shows: bank details, transactions and all of the KYC but its status.
const fetchWorkerList = async (subcategoryId: unknown, categoryId?: string | null, { full = true } = {}) => {
  const conditions: Prisma.WorkerWhereInput[] = [];
  if (subcategoryId && typeof subcategoryId === 'string') {
    conditions.push({ subcategories: { some: { id: subcategoryId } } });
  }
  if (categoryId) {
    conditions.push({ subcategories: { some: { categoryId } } });
  }
  const scoped = conditions.length > 0;
  const query: Prisma.WorkerWhereInput = scoped ? { AND: conditions } : {};
  const [workers, links, vehicles, kycs, banks, transactions] = await Promise.all([
    prisma.worker.findMany({ where: query }),
    // Which partner offers which service: Prisma's own table behind
    // Worker.subcategories (A is the service, B the partner).
    prisma.$queryRaw<{ subcategoryId: string; workerId: string }[]>`SELECT "A" AS "subcategoryId", "B" AS "workerId" FROM "_SubcategoryToWorker"`,
    prisma.vehicle.findMany({ where: scoped ? { worker: query } : {} }),
    full
      ? prisma.workerKYC.findMany({ where: scoped ? { worker: query } : {} })
      : prisma.workerKYC.findMany({ where: scoped ? { worker: query } : {}, select: { workerId: true, status: true } }),
    full ? prisma.workerBankInfo.findMany({ where: scoped ? { worker: query } : {} }) : Promise.resolve([]),
    full ? latestTransactionsPerWorker(10) : Promise.resolve([]),
  ]);
  // Each partner's services, read and ordered as the include read them.
  const listed = new Set(workers.map((w) => w.id));
  const partnersOf = new Map<string, string[]>();
  for (const link of links) {
    if (!listed.has(link.workerId)) continue;
    const list = partnersOf.get(link.subcategoryId);
    if (list) list.push(link.workerId);
    else partnersOf.set(link.subcategoryId, [link.workerId]);
  }
  const subcategories = partnersOf.size
    ? await prisma.subcategory.findMany({ where: { id: { in: [...partnersOf.keys()] } } })
    : [];
  const servicesBy = new Map<string, typeof subcategories>();
  for (const service of subcategories) {
    for (const workerId of partnersOf.get(service.id) || []) {
      const list = servicesBy.get(workerId);
      if (list) list.push(service);
      else servicesBy.set(workerId, [service]);
    }
  }
  const group = <T extends { workerId: string | null }>(rows: T[]) => {
    const map = new Map<string, T[]>();
    for (const row of rows) {
      if (!row.workerId) continue;
      const list = map.get(row.workerId);
      if (list) list.push(row);
      else map.set(row.workerId, [row]);
    }
    return map;
  };
  const vehiclesBy = group(vehicles);
  const kycBy = new Map(kycs.map((k) => [k.workerId, k]));
  const bankBy = new Map(banks.map((b) => [b.workerId, b]));
  const transactionsBy = group(transactions);
  return workers.map((w) => ({
    ...w,
    subcategories: servicesBy.get(w.id) || [],
    vehicles: vehiclesBy.get(w.id) || [],
    kyc: kycBy.get(w.id) || null,
    bankInfo: bankBy.get(w.id) || null,
    transactions: transactionsBy.get(w.id) || [],
  }));
};

// Every partner's newest `limit` transactions, newest first, in one query
// (a window over all of them) instead of one query per partner. Columns are
// Prisma's own field list, so rows look exactly like findMany's.
const latestTransactionsPerWorker = async (limit: number): Promise<Transaction[]> => {
  const columns = Prisma.join(Object.values(Prisma.TransactionScalarFieldEnum).map((f) => Prisma.raw(`"${f}"`)));
  return prisma.$queryRaw<Transaction[]>`
    SELECT ${columns} FROM (
      SELECT *, ROW_NUMBER() OVER (PARTITION BY "workerId" ORDER BY "createdAt" DESC) AS "rowNumber"
      FROM "Transaction" WHERE "workerId" IS NOT NULL
    ) newest
    WHERE "rowNumber" <= ${limit}
    ORDER BY "workerId", "createdAt" DESC`;
};

const getWorkers: RequestHandler = async (req, res): Promise<void> => {
  try {
    const workers = await fetchWorkerList(req.query.subcategoryId, null, { full: false });
    // Public route (customerapp browses workers with no token) — always
    // sanitized. The admin panel does NOT use this route; it hits
    // GET /admin/all below instead, which is gated by the same
    // requireAdminAuth middleware already proven correct on the KYC/bank/
    // vehicle status routes, rather than re-deciding "is this an admin?"
    // per request here.
    // Each worker's services are sent without their long text/image fields:
    // the customer app only reads name and pricing from them, and those
    // fields made up ~95% of this list's size.
    res.json(workers.map(w => sanitizePublicWorker({
      ...sanitizeWorker(w),
      subcategories: (w.subcategories || []).map(({ description, features, images, whatsIncluded, whatsNotIncluded, whyChooseUs, trustSafety, ...s }: any) => s),
      _id: w.id,
      kycStatus: w.kyc?.status || 'Pending'
    })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// Admin-only — full worker records (KYC/bank/vehicle documents included)
// for the Partner Operations page and its Verification Queue. Must be
// registered before GET /:id or Express would match "admin" as an :id.
const getWorkersForAdmin: RequestHandler = async (req, res): Promise<void> => {
  try {
    const workers = await fetchWorkerList(req.query.subcategoryId, (req as AuthRequest).user?.categoryId);
    res.json(workers.map(w => ({
      ...sanitizeWorker(w),
      _id: w.id,
      kycStatus: w.kyc?.status || 'Pending'
    })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const getWorkerById: RequestHandler = async (req, res): Promise<void> => {
  try {
    const worker = await prisma.worker.findUnique({
      where: { id: req.params.id as string },
      include: { subcategories: true, vehicles: true, kyc: true, bankInfo: true }
    });
    if (!worker) {
      res.status(404).json({ message: 'Worker not found' });
      return;
    }
    // A still-valid JWT shouldn't keep working once the account is
    // soft-deleted mid-session — workerStore.refreshWorker() hits this
    // route on every Dashboard mount and already logs out on a 403/404,
    // same as the customer app's own getMe check in auth.ts.
    if (worker.isDeleted) {
      res.status(403).json({ message: 'This account has been deleted.' });
      return;
    }

    // Dynamically calculate actual completed jobs count
    const completedCount = await prisma.booking.count({
      where: { workerId: worker.id, status: 'Completed' }
    });

    const full = { ...sanitizeWorker(worker), _id: worker.id, completedJobs: completedCount };
    res.json(canSeeFullWorkerRecord(req, worker.id) ? full : sanitizePublicWorker(full));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const updateWorkerProfile: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { name, email, avatar, subcategories, phone, address, experienceYears, about, skills, qrCode, dob, gender, languages, prefArea } = req.body;
    const { id } = req.params;

    // The number is how a partner signs in, so their own change goes
    // through the code sent to the new number (/:id/phone-change/...). It
    // used to change here with no check. Admins (Partner Operations) can
    // still correct it here. Sending the current number again changes nothing.
    let newPhone: string | undefined;
    if (phone) {
      const current = await prisma.worker.findUnique({ where: { id: id as string }, select: { phone: true } });
      const same = String(phone).replace(/\D/g, '').slice(-10) === String(current?.phone || '').replace(/\D/g, '').slice(-10);
      if (!same && (req as AuthRequest).user?.role !== 'admin' && !allowOldAppBuilds()) {
        res.status(400).json({ message: 'Please verify your new mobile number with the OTP sent to it. If the app does not ask for one, update Needs2U Partner to the latest version.' });
        return;
      }
      if (!same) newPhone = String(phone);
    }

    let worker = await prisma.worker.update({
      where: { id: id as string },
      data: {
        name,
        email,
        avatar,
        phone: newPhone,
        address,
        experienceYears: experienceYears !== undefined ? parseInt(experienceYears) : undefined,
        about,
        skills,
        dob,
        gender,
        languages,
        prefArea,
        ...(qrCode !== undefined && { qrCode }),
      },
      include: { subcategories: true }
    });

    // Separate update — Prisma's `set` throws if any subcategory id doesn't
    // exist (e.g. a stale client-side id-remapping table, which really
    // happened — see App.tsx's SUBCAT_MAPPING comment). That used to be
    // bundled into the single update above, so one bad id silently wiped
    // out dob/gender/languages/prefArea/address/avatar/experienceYears too,
    // not just the subcategory selection. Now a bad id only fails this part.
    if (subcategories && Array.isArray(subcategories)) {
      try {
        worker = await prisma.worker.update({
          where: { id: id as string },
          data: { subcategories: { set: subcategories.map((subId: string) => ({ id: subId })) } },
          include: { subcategories: true }
        });
      } catch (subErr) {
        console.error('Failed to update worker subcategories (invalid id in list?):', subcategories, subErr);
      }
    }

    // Dynamically calculate actual completed jobs count
    const completedCount = await prisma.booking.count({
      where: { workerId: worker.id, status: 'Completed' }
    });

    res.json({ ...sanitizeWorker(worker), _id: worker.id, completedJobs: completedCount });
  } catch (error) {
    console.error('Error updating worker profile:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET / and GET /:id stay public — the customer app browses workers
// (HomeScreen, worker listings) without a worker-specific token.
router.get('/', getWorkers);

// Same reason /check-exists below is registered here rather than after
// GET /:id — Express matches route registration order, so /:id would
// otherwise swallow /admin/all as if "admin" were a worker id.
router.get('/admin/all', requireWorkersReadPermission, getWorkersForAdmin);

// Admin-wide lead listings for the Loan/Insurance Facilitation forms (see
// the per-worker GET/POST routes further down). Registered here, before
// `/:id`, for the same route-ordering reason as `/admin/all` above.
router.get('/admin/loan-applications', requireAdminAuth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const applications = await prisma.loanApplication.findMany({
      include: { worker: { select: { name: true, phone: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(applications);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/admin/insurance-applications', requireAdminAuth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const applications = await prisma.insuranceApplication.findMany({
      include: { worker: { select: { name: true, phone: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(applications);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Pre-registration duplicate check — the app has always called this
// (workerapp/src/lib/api.ts's checkWorkerExists), but the route never
// existed on this backend, so every call 404'd silently. Registered
// before the `/:id` route below — Express matches in registration order,
// so `/:id` would otherwise swallow `/check-exists` as if "check-exists"
// were an id.
router.get('/check-exists', rateLimit('partner-check-exists', 60, 15 * 60 * 1000), async (req, res): Promise<void> => {
  try {
    const { email, phone } = req.query;

    let phoneExists = false;
    if (typeof phone === 'string' && phone) {
      const cleanPhone = phone.replace(/\D/g, '').slice(-10);
      const existingByPhone = await prisma.worker.findFirst({
        where: {
          OR: [
            { phone: `+91${cleanPhone}` },
            { phone: cleanPhone },
            { phone: { endsWith: cleanPhone } }
          ]
        },
        select: { id: true }
      });
      phoneExists = !!existingByPhone;
    }

    let emailExists = false;
    if (typeof email === 'string' && email) {
      const existingByEmail = await prisma.worker.findFirst({
        where: { email },
        select: { id: true }
      });
      emailExists = !!existingByEmail;
    }

    res.json({ emailExists, phoneExists });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/:id', getWorkerById);
router.put('/:id', requireSelfOrWorkersWrite, updateWorkerProfile);

// Immediate, admin-triggered permanent deletion — separate from and doesn't
// require the worker's own 30-day soft-delete request flow
// (accountDeletion.ts). Reuses the exact same safety check the scheduled
// purge sweep uses (server.ts) — refuses rather than force-cascading away
// bookings/transactions still attached to the account.
router.delete('/:id', requireWorkersDeletePermission, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const worker = await prisma.worker.findUnique({ where: { id }, select: { name: true } });
    if (!worker) {
      res.status(404).json({ message: 'Worker not found' });
      return;
    }
    const result = await purgeWorkerAccount(id);
    if (!result.success) {
      res.status(409).json({
        message: `Cannot delete — this account still has ${result.blockers?.join(', ')}. Resolve those first.`
      });
      return;
    }
    logAudit(req, 'worker.deleted_permanently', 'Worker', id, worker.name);
    res.json({ success: true });
  } catch (err: any) {
    console.error('Error permanently deleting worker:', err);
    res.status(500).json({ message: err.message });
  }
});



// Send OTP — phone-only (SMS). Email is no longer accepted as identifier.
// Per address here; per number and per code in lib/twilioVerify.ts.
router.post('/send-otp', rateLimit('partner-send-otp', 30, 15 * 60 * 1000), async (req, res): Promise<void> => {
  try {
    const { phone } = req.body;
    if (!phone) {
      res.status(400).json({ message: 'Mobile number is required' });
      return;
    }

    // Reject email identifiers — login is phone-only now
    if (String(phone).includes('@')) {
      res.status(400).json({ message: 'Please enter your mobile number, not an email address' });
      return;
    }

    const phoneDigits = String(phone).replace(/\D/g, '').slice(-10);
    if (phoneDigits.length !== 10) {
      res.status(400).json({ message: 'Enter a valid 10-digit mobile number' });
      return;
    }

    // Existing partner → PARTNER_LOGIN template; new number → PARTNER_SIGNUP template
    const existingWorker = await prisma.worker.findFirst({
      where: { phone: { endsWith: phoneDigits } },
      select: { id: true },
    });
    const smsTemplate = existingWorker ? 'PARTNER_LOGIN' : 'PARTNER_SIGNUP';
    await sendTwilioOTP(phoneDigits, undefined, { smsTemplate, phone: phoneDigits });

    res.json({
      success: true,
      message: `OTP sent to +91 ${phoneDigits} via SMS.`
    });
  } catch (error: any) {
    if (error instanceof OtpTooSoon) {
      res.setHeader('Retry-After', String(error.retryAfterSeconds));
      res.status(429).json({ message: error.message });
      return;
    }
    console.error('Error in send-otp:', error);
    res.status(500).json({ message: error?.message || 'Failed to send OTP' });
  }
});

// Verify OTP — phone-only identifier
router.post('/verify-otp', rateLimit('partner-verify-otp', 60, 15 * 60 * 1000), async (req, res): Promise<void> => {
  try {
    const { phone, otp } = req.body;
    if (!phone || !otp) {
      res.status(400).json({ message: 'Mobile number and OTP are required' });
      return;
    }

    const phoneDigits = String(phone).replace(/\D/g, '').slice(-10);
    if (phoneDigits.length !== 10) {
      res.status(400).json({ message: 'Enter a valid 10-digit mobile number' });
      return;
    }

    const verification = await verifyTwilioOTP(phoneDigits, otp);
    if (verification.status !== 'approved') {
      res.status(400).json({ message: verification.message || 'Invalid OTP code' });
      return;
    }

    const worker = await prisma.worker.findFirst({
      where: {
        OR: [
          { phone: phoneDigits },
          { phone: `+91${phoneDigits}` },
          { phone: `+91 ${phoneDigits.substring(0, 5)} ${phoneDigits.substring(5)}` },
          { phone: { endsWith: phoneDigits } }
        ]
      },
      include: { subcategories: true }
    });

    if (worker?.isDeleted) {
      res.status(403).json({ message: 'This account has been deleted.' });
      return;
    }

    if (worker) {
      await prisma.worker.update({
        where: { id: worker.id },
        data: { onlineStatus: true, isAvailable: true }
      });
      res.json({
        success: true,
        exists: true,
        message: 'OTP verified. Worker logged in.',
        token: signWorkerToken(worker.id),
        worker: { ...sanitizeWorker(worker), _id: worker.id, onlineStatus: true, isAvailable: true }
      });
    } else {
      res.json({
        success: true,
        exists: false,
        message: 'OTP verified. Account not registered. Please complete onboarding.'
      });
    }
  } catch (error) {
    console.error('Error in verify-otp:', error);
    res.status(500).json({ message: 'Server error verifying OTP' });
  }
});

// Partner sign-up, first onboarding step: texts a code (PARTNER_SIGNUP
// template) to the mobile number the new partner is registering with, so
// /register only takes a number its owner has confirmed. While SMS isn't
// set up on the server there's no way to text it, so there is nothing to
// confirm: `required: false` tells the app to carry on.
router.post('/send-phone-otp', rateLimit('partner-phone-otp', 5, 15 * 60 * 1000), async (req, res): Promise<void> => {
  try {
    const mobile = toIndianMobile(req.body?.phone);
    if (!mobile) {
      res.status(400).json({ message: 'Please enter a valid 10-digit mobile number.' });
      return;
    }
    if (!isSmsConfigured('PARTNER_SIGNUP')) {
      res.json({ success: true, required: false });
      return;
    }

    const existing = await prisma.worker.findFirst({ where: { phone: { endsWith: mobile } }, select: { id: true } });
    if (existing) {
      res.status(400).json({ message: 'This phone number already has a partner account. Please log in instead.' });
      return;
    }

    // Per number, on top of the per-device limit above: every SMS costs.
    const sentAt = await phoneCheckOTPSentAt(mobile);
    if (sentAt && Date.now() - sentAt < 30 * 1000) {
      res.status(429).json({ message: 'A code was just sent. Please wait 30 seconds before asking for another.' });
      return;
    }

    await sendPhoneCheckOTP(mobile, 'PARTNER_SIGNUP');
    res.json({ success: true, required: true });
  } catch (error: any) {
    if (error instanceof OtpTooSoon) {
      res.setHeader('Retry-After', String(error.retryAfterSeconds));
      res.status(429).json({ message: error.message });
      return;
    }
    console.error('Error in send-phone-otp:', error?.message);
    res.status(502).json({ message: 'Could not send the code by SMS. Please try again in a moment.' });
  }
});

router.post('/verify-phone-otp', rateLimit('partner-phone-verify', 10, 15 * 60 * 1000), async (req, res): Promise<void> => {
  try {
    const mobile = toIndianMobile(req.body?.phone);
    const otp = String(req.body?.otp || '').trim();
    if (!mobile || !otp) {
      res.status(400).json({ message: 'Phone number and code are required.' });
      return;
    }

    const verification = await verifyPhoneCheckOTP(mobile, otp);
    if (verification.status !== 'approved') {
      res.status(400).json({ message: verification.message || 'Invalid code.' });
      return;
    }
    res.json({ success: true, phoneToken: signPartnerPhoneToken(mobile) });
  } catch (error) {
    console.error('Error in verify-phone-otp:', error);
    res.status(500).json({ message: 'Server error verifying the code' });
  }
});

// Google Sign-In — the client authenticates with Google via Supabase Auth
// directly (see workerapp/WA-copy's lib/supabase.ts) and sends us the
// resulting Supabase access token, which we verify against Supabase itself.
// Same "exists / doesn't exist" contract as verify-otp above, deliberately
// not auto-registering — a Google email alone isn't enough to create a
// Partner account (still needs KYC/onboarding), so an unmatched email is
// sent to onboarding instead, same as an unmatched OTP identifier.
router.post('/google-login', rateLimit('partner-google-login', 50, 15 * 60 * 1000), async (req, res): Promise<void> => {
  try {
    const { accessToken } = req.body;
    if (!accessToken) {
      res.status(400).json({ message: 'accessToken is required' });
      return;
    }

    const googleUser = await verifySupabaseAccessToken(accessToken);
    const worker = await prisma.worker.findFirst({
      where: { email: googleUser.email },
      include: { subcategories: true }
    });

    // Same isDeleted check as verify-otp above — see that one's comment.
    if (worker?.isDeleted) {
      res.status(403).json({ message: 'This account has been deleted.' });
      return;
    }

    if (worker) {
      await prisma.worker.update({
        where: { id: worker.id },
        data: { onlineStatus: true, isAvailable: true }
      });
      res.json({
        success: true,
        exists: true,
        token: signWorkerToken(worker.id),
        worker: { ...sanitizeWorker(worker), _id: worker.id, onlineStatus: true, isAvailable: true }
      });
    } else {
      res.json({
        success: true,
        exists: false,
        email: googleUser.email,
        name: googleUser.name,
        message: 'No partner account found for this Google email. Please register.'
      });
    }
  } catch (error: any) {
    console.error('Error in worker google-login:', error?.response?.data || error.message);
    res.status(401).json({ message: 'Google sign-in verification failed' });
  }
});

// Register via phone
router.post('/register', rateLimit('partner-register', 20, 60 * 60 * 1000), async (req, res): Promise<void> => {
  try {
    const { phone, name, email, password } = req.body;
    
    let registrationPhone = phone;
    let registrationEmail = email;
    let registrationName = name;

    if (!registrationPhone || !registrationName) {
      res.status(400).json({ message: 'Phone and name are required' });
      return;
    }
    
    const cleanPhone = registrationPhone.replace(/\D/g, '').slice(-10);
    const normalizedDbPhone = `+91${cleanPhone}`;

    // Once SMS is set up, the number must have been confirmed with the SMS
    // code during onboarding (send-phone-otp / verify-phone-otp above).
    // Older app versions don't have that step, hence the update hint.
    if (isSmsConfigured('PARTNER_SIGNUP') && !partnerPhoneTokenMatches(req.body.phoneToken, cleanPhone)) {
      res.status(400).json({
        message: 'Please verify your mobile number with the SMS code first. If the app does not ask for a code, update Needs2U Partner to the latest version.',
      });
      return;
    }

    const existing = await prisma.worker.findFirst({ 
      where: { 
        OR: [
          { phone: normalizedDbPhone },
          { phone: cleanPhone },
          { phone: { endsWith: cleanPhone } }
        ]
      } 
    });
    
    if (existing) {
      res.status(400).json({ message: 'Worker with this phone already exists' });
      return;
    }

    // email has a DB @unique constraint but was never checked here — a
    // duplicate email used to fall through to prisma.worker.create() below
    // and throw an unhandled unique-constraint error, caught generically
    // as a 500 ("Server error") instead of telling the user which field
    // was the problem.
    if (registrationEmail) {
      const existingByEmail = await prisma.worker.findFirst({ where: { email: registrationEmail } });
      if (existingByEmail) {
        res.status(400).json({ message: 'This email is already registered. Please use a different email.' });
        return;
      }
    }

    const hashedPassword = password ? await bcrypt.hash(password, await bcrypt.genSalt(10)) : '';

    const worker = await prisma.worker.create({
      data: {
        phone: normalizedDbPhone,
        name: registrationName,
        email: registrationEmail,
        passwordHash: hashedPassword,
        avatar: '👨‍🔧',
        isAvailable: true
      }
    });
    res.json({ ...sanitizeWorker(worker), _id: worker.id, token: signWorkerToken(worker.id) });
  } catch (error) {
    console.error('Error registering worker:', error);
    res.status(500).json({ message: 'Server error' });
  }
});




// Login via phone
// POST /login (bare phone/email, no password or OTP check) was removed —
// it accepted just a known phone or email and handed back a valid signed
// session for that worker with no identity verification at all. The real,
// verified login path is send-otp + verify-otp below; nothing in the app
// calls the old route anymore (workerapp's onboarding-finale re-fetch now
// uses the token already issued by /register instead).

// The partner app moves a job Accepted → Arrived → InProgress (with the
// customer's start code) → PaymentPending → Completed. A partner could jump
// straight to Completed, never entering the start code that shows they were
// there, and be paid for the job.
const PARTNER_STEPS: Record<string, string[]> = {
  Enroute: ['Accepted'],
  Arrived: ['Accepted', 'Enroute'],
  InProgress: ['Accepted', 'Enroute', 'Arrived'],
  PaymentPending: ['InProgress'],
  Completed: ['InProgress', 'PaymentPending'],
};

// Tries at a booking's start code. The code has 4 digits and nothing limited
// how many a partner could try: now 5 at once, then one every 3 minutes,
// counted for every server instance together (lib/rateLimit.ts).
const START_CODE_TRIES = 5;
const START_CODE_WINDOW_MS = 15 * 60 * 1000;

// Get assigned bookings
router.get('/:id/bookings', requireSelfOrAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // payAfterService: what to collect from the customer for a booking whose
    // advance was paid online (see lib/advancePayment.ts).
    const bookings = await withPayAfterService(await prisma.booking.findMany({
      where: { workerId: (req.params.id as string) },
      include: { user: true, subcategory: true },
      orderBy: { createdAt: 'desc' }
    }));
    res.json(bookings.map(b => ({ ...partnerFacingBooking(b), _id: b.id })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update booking status
router.patch('/:id/bookings/:bookingId/status', requireSelfOrAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, otp, startedAt, beforeImage, afterImage, customerRating, cancelReason, additionalCharges, additionalChargesNote, parcelDeclaration } = req.body;

    // requireSelfOrAdmin's admin branch only checks `role === 'admin'`, not
    // the admin's assigned Role permissions — an admin scoped to e.g.
    // read-only Workers/Bookings could otherwise still push any worker's job
    // through Accepted/InProgress/Completed on their behalf (same gap as
    // bookings.ts's updateBookingStatus).
    const isAdmin = req.user?.role === 'admin';
    if (isAdmin && !(await adminHasPage(req, [P.partners, ...BOOKING_PAGES]))) {
      res.status(403).json({ message: 'Access denied. Your role does not have access to this page.' });
      return;
    }

    const bookingRecord = await prisma.booking.findUnique({ where: { id: (req.params.bookingId as string) } });
    if (!bookingRecord) {
      res.status(404).json({ message: 'Booking not found' });
      return;
    }

    if (bookingRecord.workerId !== (req.params.id as string)) {
      res.status(403).json({ message: 'You are not assigned to this booking.' });
      return;
    }

    if (bookingRecord.status === 'Cancelled') {
      res.status(400).json({ message: 'Cannot update a cancelled booking' });
      return;
    }

    // A retried/duplicate "Completed" PATCH (network retry racing the
    // client's own isCompletingJob disable) previously had nothing stopping
    // it from running through this whole block a second time — re-crediting
    // the worker's wallet, re-incrementing completedJobs, and re-sending the
    // invoice/earnings-statement emails.
    if (status === 'Completed' && bookingRecord.status === 'Completed') {
      res.status(400).json({ message: 'This job is already marked completed.' });
      return;
    }

    if (!isAdmin && status !== 'Cancelled') {
      const from = PARTNER_STEPS[status];
      if (!from) {
        res.status(400).json({ message: 'This status cannot be set from the partner app.' });
        return;
      }
      if (!from.includes(bookingRecord.status) && bookingRecord.status !== status) {
        res.status(400).json({ message: `This job is ${bookingRecord.status}, so it cannot be marked ${status} yet.` });
        return;
      }
    }

    if (status === 'InProgress' && bookingRecord.startOtp) {
      // Each try is counted before the code is compared, so tries sent all
      // at once cannot get past the limit. The right code clears them.
      const triesKey = `start-code:${bookingRecord.id}`;
      const wait = await tooOften(triesKey, START_CODE_TRIES, START_CODE_WINDOW_MS);
      if (wait !== null) {
        res.setHeader('Retry-After', String(wait));
        res.status(429).json({ message: `Too many wrong codes. Please try again in ${Math.max(1, Math.ceil(wait / 60))} minute(s).` });
        return;
      }
      if (bookingRecord.startOtp !== String(otp ?? '').trim()) {
        res.status(400).json({ message: 'Invalid OTP' });
        return;
      }
      await clearLimit(triesKey);
    }

    // A worker can only back out before they've actually started the job —
    // the same cutoff the customer-facing cancel endpoint uses (see
    // updateBookingStatus in bookings.ts). Once InProgress/Completed/
    // PaymentPending, cancelling needs a real refund/dispute flow, not a
    // silent status flip.
    if (status === 'Cancelled' && ['InProgress', 'Completed', 'PaymentPending'].includes(bookingRecord.status)) {
      res.status(400).json({ message: `Cannot cancel a booking that is already ${bookingRecord.status}.` });
      return;
    }

    // Delivery pickup declaration (partner app's start step): the partner
    // confirms the parcel holds no illegal/prohibited items, the invoice is
    // with it, and it matches the pickup photo. Stored as given, stamped
    // with the server's time, only when the ride actually starts.
    const parsedParcelDeclaration = status === 'InProgress' && parcelDeclaration && typeof parcelDeclaration === 'object'
      ? {
          noProhibitedItems: parcelDeclaration.noProhibitedItems === true,
          invoiceIncluded: parcelDeclaration.invoiceIncluded === true,
          matchesPhoto: parcelDeclaration.matchesPhoto === true,
          confirmedAt: new Date().toISOString(),
        }
      : null;

    // Entered by the worker on the Complete-Job screen ("Additional Material
    // Charges") — previously computed into the invoice shown to the worker
    // but never actually sent to the backend, so it never affected the real
    // totalAmount, the customer's recorded invoice, or the worker's payout.
    const parsedAdditionalCharges = status === 'Completed'
      ? Math.max(0, Number(additionalCharges) || 0)
      : 0;

    // Add-ons the customer asked for during the job (see lib/addons.ts) are
    // settled before the booking's own status changes: ones never answered
    // are closed when the job is finished, and all of them go when the job
    // is cancelled, so the totals below are the right ones.
    if (status === 'Completed' || status === 'PaymentPending') await closeUnansweredAddOns(bookingRecord.id).catch((e) => console.error('Failed to close add-ons:', e));
    if (status === 'Cancelled') await cancelAllAddOns(bookingRecord.id).catch((e) => console.error('Failed to cancel add-ons:', e));

    const booking = await prisma.booking.update({
      where: { id: (req.params.bookingId as string) },
      data: {
        status,
        ...(startedAt && { startedAt }),
        ...(status === 'Completed' && { completedAt: new Date() }),
        ...(beforeImage && { beforeImage }),
        ...(parsedParcelDeclaration && { parcelDeclaration: parsedParcelDeclaration }),
        ...(afterImage && { afterImage }),
        ...(customerRating !== undefined && { customerRating }),
        ...(status === 'Cancelled' && { cancelReason: cancelReason || null }),
        ...(status === 'Completed' && parsedAdditionalCharges > 0 && {
          additionalCharges: parsedAdditionalCharges,
          additionalChargesNote: additionalChargesNote ? String(additionalChargesNote).trim().slice(0, 500) : null,
          // Material charges are real money owed on top of the original
          // fare — reflect that in the booking's own recorded total instead
          // of only ever showing up in the worker's own in-app math.
          totalAmount: { increment: parsedAdditionalCharges },
          finalAmount: bookingRecord.finalAmount != null ? { increment: parsedAdditionalCharges } : undefined,
        }),
      },
      include: { worker: true, user: true, subcategory: true }
    });

    // A partner backing out of a job that was already paid for: the
    // customer gets the money back, the same as when they cancel themselves.
    if (status === 'Cancelled') {
      await refundCancelledBooking(booking.id).catch((e) => console.error(`REFUND NOT RECORDED for cancelled booking ${booking.id}:`, e));
    }

    if (status === 'Completed') {
      sendInvoiceToCustomer(booking).catch(console.error);
      sendEarningStatementToWorker(booking).catch(console.error);

      if (booking.workerId) {
        // Mirrors workerapp's getNetWorkerPayout formula exactly (see
        // src/lib/api.ts) — gst/convenienceFee/insuranceFee/platformFee are
        // already-resolved stored amounts on the booking, not rates, so no
        // re-derivation needed. This was the missing other half of that
        // function: nothing anywhere credited the worker's actual
        // walletBalance on completion, so the Earnings screen's numbers
        // were a client-side-only estimate with no real ledger behind them.
        const gross = booking.totalAmount || 0;
        const gst = booking.gstAmount || 0;
        const conv = booking.convenienceFee || 0;
        const ins = booking.insuranceFee || 0;
        const platform = booking.platformFee || 0;
        // The charge for the customer's payment method (admin: Settings >
        // Payments) is on top of the price and stays with the platform.
        const paymentCharge = booking.paymentFee || 0;
        // A delivery job finished by a partner on a recharge plan (admin:
        // Settings > Delivery Plans) is paid out whole: nothing is taken
        // from the fare.
        const zeroCommission = isDeliveryServiceName(booking.subcategory?.name) && hasActiveDeliveryPlan(booking.worker);
        const netPayout = zeroCommission
          ? Math.max(0, Math.round((gross - paymentCharge) * 100) / 100)
          : Math.max(0, Math.round((gross - gst - conv - ins - platform - paymentCharge) * 100) / 100);
        if (zeroCommission) {
          // Kept on the booking so the partner app shows the same amount later,
          // after the plan has ended.
          await prisma.booking.update({ where: { id: booking.id }, data: { zeroCommission: true } })
            .catch((e) => console.error('Failed to mark zero-commission booking:', e));
        }

        await prisma.worker.update({
          where: { id: booking.workerId },
          data: {
            completedJobs: { increment: 1 },
            walletBalance: { increment: netPayout },
          }
        });

        if (netPayout > 0) {
          await prisma.transaction.create({
            data: {
              workerId: booking.workerId,
              amount: netPayout,
              title: `Job earnings — ${booking.subcategory?.name || 'Service'} (Booking #${booking.id.slice(-6)})${zeroCommission ? ' · 0% commission plan' : ''}`,
              type: 'earning',
              status: 'Completed',
            }
          }).catch((e) => console.error('Failed to log earning transaction:', e));
        }
      }
    }

    // Notify customer app
    const io = req.app.get('io');
    if (io) {
      // To the booking's own room, with no more about the partner than
      // their name and photo: this went to every connected socket with the
      // partner's whole record, password hash included.
      io.to(`tracking_${booking.id}`).emit(`booking_status_updated_${booking.id}`, {
        status: booking.status,
        startedAt: booking.startedAt,
        worker: workerSummary(booking.worker),
        ...(status === 'Cancelled' && { cancelledBy: 'Worker', cancelReason: booking.cancelReason })
      });
      io.to(`tracking_${booking.id}`).emit('update_booking_status', {
        bookingId: booking.id,
        status: booking.status,
        startedAt: booking.startedAt,
        worker: workerSummary(booking.worker)
      });
    }

    // Push notification so a backgrounded/closed customer app still finds
    // out — the socket event above only reaches an app that's currently
    // connected.
    if (status === 'Cancelled' && booking.user?.expoPushToken) {
      try {
        await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: {
            'Accept': 'application/json',
            'Accept-encoding': 'gzip, deflate',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify([{
            to: booking.user.expoPushToken,
            sound: 'default',
            title: 'Booking Cancelled',
            body: booking.cancelReason
              ? `Your assigned professional has cancelled the ${booking.subcategory?.name || 'service'} booking. Reason: ${booking.cancelReason}`
              : `Your assigned professional has cancelled the ${booking.subcategory?.name || 'service'} booking.`,
            data: { type: 'BOOKING_CANCELLED', bookingId: booking.id, cancelReason: booking.cancelReason || null },
          }]),
        });
      } catch (pushError) {
        console.error('Error sending worker-cancellation push notification:', pushError);
      }
    }

    res.json(sanitizeBookingWorker({ ...partnerFacingBooking(booking), _id: booking.id }));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update availability and location
router.patch('/:id/availability', requireSelfOrAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { isAvailable, onlineStatus, lat, lng } = req.body;
    const worker = await prisma.worker.update({
      where: { id: (req.params.id as string) },
      data: {
        ...(isAvailable !== undefined && { isAvailable }),
        ...(onlineStatus !== undefined && { onlineStatus }),
        ...(lat !== undefined && { lat }),
        ...(lng !== undefined && { lng })
      }
    });
    res.json({ ...sanitizeWorker(worker), _id: worker.id });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Vehicles
router.get('/:id/vehicles', requireSelfOrAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const vehicles = await prisma.vehicle.findMany({
      where: { workerId: (req.params.id as string) }
    });
    res.json(vehicles);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/:id/vehicles', requireSelfOrWorkersWrite, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { type, model, plate, capacity, rcImage, rcBackImage, vehicleImage } = req.body;

    // Check if worker already has a vehicle
    const existingVehicle = await prisma.vehicle.findFirst({
      where: { workerId: (req.params.id as string) }
    });

    let vehicle;
    if (existingVehicle) {
      vehicle = await prisma.vehicle.update({
        where: { id: existingVehicle.id },
        data: {
          type,
          model,
          plate,
          capacity,
          rcImage,
          rcBackImage,
          vehicleImage,
          status: 'Pending'
        }
      });
    } else {
      vehicle = await prisma.vehicle.create({
        data: {
          workerId: (req.params.id as string),
          type,
          model,
          plate,
          capacity,
          rcImage,
          rcBackImage,
          vehicleImage,
          rcStatus: 'Pending',
          insuranceStatus: 'Pending',
          status: 'Pending'
        }
      });
    }
    res.json(vehicle);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update Vehicle Status (Admin) — same 'workers.kyc' ("Approve KYC docs")
// permission as the actual KYC status route just above; the matrix has no
// separate key for vehicle/bank verification, and this is the same kind of
// action (approving a worker's submitted verification documents).
router.patch('/:id/vehicles/:vehicleId/status', requireKycPermission, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, reason } = req.body;
    const vehicleId = req.params.vehicleId as string;

    const vehicle = await prisma.vehicle.update({
      where: { id: vehicleId },
      data: {
        status,
        rcStatus: status === 'Approved' ? 'Verified' : 'Rejected',
        insuranceStatus: status === 'Approved' ? 'Active' : 'Expired',
        rejectionReason: status === 'Rejected' ? (reason || null) : null
      }
    });

    // Was completely silent — unlike KYC's status route below (which emails
    // the worker), approving/rejecting a vehicle never told the worker at
    // all; they'd only find out by opening the Vehicle screen themselves.
    if (status === 'Approved' || status === 'Rejected') {
      const message = status === 'Approved'
        ? `Your ${vehicle.type} (${vehicle.plate}) has been approved.`
        : `Your ${vehicle.type} (${vehicle.plate}) was rejected.${reason ? ` Reason: ${reason}` : ''}`;
      try {
        await prisma.notification.create({
          data: { workerId: vehicle.workerId, title: `Vehicle ${status}`, message, type: 'system' }
        });
      } catch (notifyErr) {
        console.error('Failed to create vehicle status notification:', notifyErr);
      }
      const worker = await prisma.worker.findUnique({ where: { id: vehicle.workerId }, select: { expoPushToken: true } });
      if (worker?.expoPushToken) {
        await sendExpoPushNotification(worker.expoPushToken, `Vehicle ${status}`, message, { type: 'VEHICLE_STATUS', status });
      }
    }

    res.json(vehicle);
  } catch (error) {
    res.status(500).json({ message: 'Server error updating vehicle status' });
  }
});

// Earnings / Wallet
router.get('/:id/earnings', requireSelfOrAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const worker = await prisma.worker.findUnique({
      where: { id: (req.params.id as string) },
      select: { walletBalance: true, completedJobs: true, deliveryPlanName: true, deliveryPlanExpiresAt: true, transactions: { orderBy: { createdAt: 'desc' } } }
    });
    // The balance admin requires partners to keep (Settings > Wallet), and
    // the partner's delivery recharge plan.
    res.json(worker ? { ...worker, minWalletBalance: await getPartnerMinWalletBalance(), deliveryPlan: deliveryPlanStatus(worker) } : worker);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Delivery & Logistics recharge plans: what is on sale, and what this
// partner has.
router.get('/:id/delivery-plan', requireSelfOrAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const worker = await prisma.worker.findUnique({
      where: { id: (req.params.id as string) },
      select: { walletBalance: true, deliveryPlanName: true, deliveryPlanExpiresAt: true }
    });
    if (!worker) {
      res.status(404).json({ message: 'Partner not found' });
      return;
    }
    const plans = (await loadDeliveryPlans()).filter((plan) => plan.active).sort((a, b) => a.days - b.days);
    res.json({ plans, current: deliveryPlanStatus(worker), walletBalance: worker.walletBalance });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Buys a plan from the partner's wallet balance (money already collected
// through Add Money), so there is nothing here to verify with a gateway.
router.post('/:id/delivery-plan/purchase', requireSelfOrAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const planId = String(req.body?.planId || '');
    if (!planId) {
      res.status(400).json({ message: 'Choose a plan.' });
      return;
    }
    const result = await purchaseDeliveryPlan(req.params.id as string, planId);
    if (!result.ok) {
      res.status(result.status).json({ message: result.message });
      return;
    }
    res.json({
      walletBalance: result.walletBalance,
      current: { active: true, name: result.plan.name, expiresAt: result.expiresAt },
    });
  } catch (error) {
    console.error('Delivery plan purchase error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Credits a worker's wallet from a real, verified online payment — mirrors
// the customer-side /api/wallet/add-funds route exactly (the payment is
// confirmed with the gateway: made by this partner, and paid; same
// idempotency via razorpayPaymentId's unique constraint). Replaces the
// app's previous "Add Money" flow, which was a pure client-side setTimeout
// that inflated the displayed balance with no payment ever collected and no
// backend call.
router.post('/:id/wallet/add-funds', requireSelfOrAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const workerId = req.params.id as string;
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id) {
      res.status(400).json({ message: 'Missing payment verification fields' });
      return;
    }
    const payment = await confirmOnlinePayment({ orderId: razorpay_order_id, paymentId: razorpay_payment_id, signature: razorpay_signature }, workerId);
    if ('error' in payment) {
      res.status(payment.status || 400).json({ message: payment.error });
      return;
    }

    const existing = await prisma.transaction.findUnique({ where: { razorpayPaymentId: payment.paymentId } });
    if (existing) {
      if (existing.workerId !== workerId || existing.type !== 'credit') {
        res.status(400).json({ message: 'This payment was already used.' });
        return;
      }
      const worker = await prisma.worker.findUnique({ where: { id: workerId } });
      res.status(200).json({ transaction: { ...existing, _id: existing.id, date: existing.createdAt }, walletBalance: worker?.walletBalance ?? 0 });
      return;
    }

    if (!payment.paidRupees || payment.paidRupees <= 0) {
      res.status(400).json({ message: 'Could not verify the payment' });
      return;
    }
    const amountPaid = payment.paidRupees;

    // Not if this payment already paid for a booking, or topped up a wallet
    // (see lib/razorpayOrders.ts).
    const outcome = await prisma.$transaction(async (tx) => {
      await lockOrder(tx, payment.orderId);
      const blocked = await walletTopUpBlocked(tx, payment.orderId);
      if (blocked) return { blocked };
      const transaction = await tx.transaction.create({
        data: {
          workerId,
          title: 'Wallet Recharge',
          amount: amountPaid,
          type: 'credit',
          status: 'Success',
          razorpayOrderId: payment.orderId,
          razorpayPaymentId: payment.paymentId,
        }
      });
      const worker = await tx.worker.update({
        where: { id: workerId },
        data: { walletBalance: { increment: amountPaid } }
      });
      return { transaction, worker };
    });
    if ('blocked' in outcome) {
      res.status(400).json({ message: outcome.blocked });
      return;
    }
    const { transaction, worker } = outcome;

    res.status(200).json({ transaction: { ...transaction, _id: transaction.id, date: transaction.createdAt }, walletBalance: worker.walletBalance });
  } catch (error) {
    console.error('Worker wallet add-funds error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Available Jobs
router.get('/:id/jobs/available', requireSelfOrAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const worker = await prisma.worker.findUnique({
      where: { id: (req.params.id as string) },
      include: { subcategories: true }
    });
    
    if (!worker) {
      res.status(404).json({ message: 'Worker not found' });
      return;
    }

    // Matches the same gate accept-job enforces — an unverified worker
    // couldn't act on any of these anyway, so don't show them a list of
    // jobs they'd just get a 403 trying to take.
    if (!worker.isVerified) {
      res.json([]);
      return;
    }

    // A partner with no services registered used to see every pending job.
    const subcategoryIds = worker.subcategories.map(s => s.id);
    if (subcategoryIds.length === 0) {
      res.json([]);
      return;
    }

    // Where the partner is: the app sends its position with this request;
    // older app versions don't, and the last saved one is used. A fresh
    // position is saved, so new-job alerts go by it too.
    const sent = { lat: req.query.lat, lng: req.query.lng };
    const here = partnerPosition(sent, worker);
    if (here && hasPosition(sent) && req.user?.role === 'worker') {
      prisma.worker.update({ where: { id: worker.id }, data: { lat: here.lat, lng: here.lng } }).catch(() => undefined);
    }

    // Pending jobs in the partner's services, open or booked with this
    // partner by name. Property-visit bookings (propertyId set) always route
    // to the property owner, not a worker — see bookings.ts.
    const bookings = await prisma.booking.findMany({
      where: {
        status: 'Pending',
        propertyId: null,
        subcategoryId: { in: subcategoryIds },
        OR: [
          { workerId: null },
          { workerId: worker.id }
        ]
      },
      include: { user: true, subcategory: true },
      orderBy: { createdAt: 'desc' }
    });

    // Open jobs only within JOB_RADIUS_KM (lib/jobRadius.ts); every pending
    // job anywhere used to be listed. A job booked with this partner by name
    // is shown wherever it is.
    const listed = bookings.filter((b) => b.workerId === worker.id || withinJobRadius(b, here));
    res.json(listed.map(b => ({ ...partnerFacingBooking(b), _id: b.id, distanceKm: jobDistanceKm(b, here) })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Accept Job
router.post('/:id/jobs/:bookingId/accept', requireSelfOrAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const bookingId = req.params.bookingId as string;
    const workerId = req.params.id as string;

    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });

    if (!booking || booking.status !== 'Pending') {
      res.status(400).json({ message: 'Booking not available' });
      return;
    }

    const worker = await prisma.worker.findUnique({
      where: { id: workerId },
      include: { subcategories: { select: { id: true } } }
    });

    // Admin's KYC approval was previously decorative for this exact
    // action — a worker who'd only just finished onboarding (isVerified
    // still false, documents still Pending) could accept a real, paying
    // job before anyone reviewed them.
    if (!worker?.isVerified) {
      res.status(403).json({ message: 'Your account is still pending verification. You can accept jobs once your documents are approved.' });
      return;
    }

    // The real-time job feed and push notifications are both scoped to a
    // worker's registered subcategories, but accepting itself never
    // verified that — any online worker who saw a job (via the earlier
    // unscoped broadcast, or by any other means) could accept work they
    // have no registered skill for. Enforced here too, not just by not
    // showing it to them.
    if (booking.subcategoryId && !worker?.subcategories.some(s => s.id === booking.subcategoryId)) {
      res.status(403).json({ message: 'You are not registered for this service category.' });
      return;
    }

    // Only a job within JOB_RADIUS_KM of the partner (lib/jobRadius.ts),
    // unless the customer booked this partner by name. The app sends its
    // position; older versions don't, and the last saved one is used.
    if (booking.workerId !== workerId) {
      const here = partnerPosition({ lat: req.body?.lat, lng: req.body?.lng }, worker);
      const km = jobDistanceKm(booking, here);
      if (km === null || km > JOB_RADIUS_KM) {
        res.status(403).json({
          message: !hasPosition(booking)
            ? 'This job has no location, so it cannot be taken from the app. Please contact support.'
            : km === null
              ? 'Turn on location so we can check this job is near you, then try again.'
              : `This job is ${km} km away. You can take jobs within ${JOB_RADIUS_KM} km of where you are.`,
        });
        return;
      }
    }

    // Conditional update, not a plain update — the status check above reads
    // the row, but nothing stops a customer's cancellation (or another
    // worker's accept) from landing in the gap between that read and this
    // write. Scoping the WHERE to status: 'Pending' makes the write itself
    // atomic: it only succeeds if the booking is still Pending at the moment
    // Postgres actually applies it, so a losing race here can never silently
    // resurrect a booking someone just cancelled.
    const acceptResult = await prisma.booking.updateMany({
      where: { id: bookingId, status: 'Pending' },
      data: {
        workerId,
        status: 'Accepted',
        workerStartLat: worker?.lat || null,
        workerStartLng: worker?.lng || null,
        workerStartAddress: 'Location Unknown'
      }
    });

    if (acceptResult.count === 0) {
      res.status(400).json({ message: 'Booking not available' });
      return;
    }

    // workerStartAddress is display-only (shown on invoice/history screens),
    // never used by any logic — so it must not block the accept response on
    // a synchronous call to a third-party geocoding API. Reverse-geocode
    // after responding and patch it in once it resolves.
    const updated = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { user: true, subcategory: true, worker: true }
    });
    if (!updated) {
      res.status(404).json({ message: 'Booking not found' });
      return;
    }

    // Notify customer app
    const io = req.app.get('io');
    if (io) {
      // Booking's own room, partner's name and photo only (see above).
      io.to(`tracking_${updated.id}`).emit(`booking_status_updated_${updated.id}`, {
        status: 'Accepted',
        worker: workerSummary(updated.worker)
      });
      io.to(`tracking_${updated.id}`).emit('update_booking_status', {
        bookingId: updated.id,
        status: 'Accepted',
        worker: workerSummary(updated.worker)
      });
      // Tell every other worker's app this job is gone, so a stale
      // "New Job Request" popup or Dashboard card doesn't sit there looking
      // acceptable until their next incidental refresh. With who took it:
      // that partner's own app removed the job too, so it never reached
      // their Service History.
      io.emit('job_taken', { bookingId: updated.id, workerId: updated.workerId });
    }

    if (worker?.lat && worker?.lng) {
      (async () => {
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 5000);
          const response = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${worker.lat}&lon=${worker.lng}&format=json`, {
            headers: { 'User-Agent': 'Needs2U App' },
            signal: controller.signal
          });
          clearTimeout(timeout);
          const data = await response.json();
          if (data && data.display_name) {
            await prisma.booking.update({
              where: { id: bookingId },
              data: { workerStartAddress: data.display_name }
            });
          }
        } catch (e) {
          console.error('Geocoding error:', e);
        }
      })();
    }
    
    res.json(sanitizeBookingWorker({ ...partnerFacingBooking(updated), _id: updated.id }));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update Push Token
// Changing the partner's mobile number from Edit Profile: a code by SMS to
// the new number, then that code (the customer version is in auth.ts). The
// partner themselves only.
const PARTNER_PHONE_CHANGE_SMS = 'PARTNER_SIGNUP';
function requireSelfPartner(req: Request, res: Response, next: () => void) {
  authenticateToken(req, res, () => {
    const user = (req as AuthRequest).user;
    if (user?.role === 'worker' && user.id === req.params.id) next();
    else res.status(403).json({ message: 'Forbidden: not your account.' });
  });
}
const partnerNumberTaken = async (mobile: string, workerId: string) =>
  !!(await prisma.worker.findFirst({ where: { phone: { endsWith: mobile }, NOT: { id: workerId } }, select: { id: true } }));

router.post('/:id/phone-change/send-otp', requireSelfPartner, rateLimit('partner-phone-change-send', 10, 60 * 60 * 1000), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const workerId = req.params.id as string;
    const worker = await prisma.worker.findUnique({ where: { id: workerId }, select: { phone: true } });
    if (!worker) {
      res.status(404).json({ message: 'Partner not found' });
      return;
    }
    const mobile = toIndianMobile(req.body?.phone);
    if (!mobile) {
      res.status(400).json({ message: 'Please enter a valid 10-digit mobile number.' });
      return;
    }
    if (mobile === String(worker.phone || '').replace(/\D/g, '').slice(-10)) {
      res.status(400).json({ message: 'This is already your mobile number.' });
      return;
    }
    if (await partnerNumberTaken(mobile, workerId)) {
      res.status(400).json({ message: 'This phone number already has a partner account.' });
      return;
    }
    if (!isSmsConfigured(PARTNER_PHONE_CHANGE_SMS)) {
      res.status(503).json({ message: 'A code cannot be sent by SMS right now, so the mobile number cannot be changed. Please try again later.' });
      return;
    }
    await sendPhoneChangeOTP(`worker:${workerId}`, mobile, PARTNER_PHONE_CHANGE_SMS);
    res.json({ success: true, message: `Code sent by SMS to +91 ${mobile}` });
  } catch (error: any) {
    if (error instanceof OtpTooSoon) {
      res.setHeader('Retry-After', String(error.retryAfterSeconds));
      res.status(429).json({ message: error.message });
      return;
    }
    console.error('Error sending partner phone change OTP:', error?.message || error);
    res.status(502).json({ message: 'Could not send the code by SMS. Please try again in a moment.' });
  }
});

router.post('/:id/phone-change/verify', requireSelfPartner, rateLimit('partner-phone-change-verify', 30, 15 * 60 * 1000), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const workerId = req.params.id as string;
    const mobile = toIndianMobile(req.body?.phone);
    const otp = String(req.body?.otp || '').trim();
    if (!mobile || !otp) {
      res.status(400).json({ message: 'The new mobile number and the code are required.' });
      return;
    }
    const verification = await verifyPhoneChangeOTP(`worker:${workerId}`, mobile, otp);
    if (verification.status !== 'approved') {
      res.status(400).json({ message: verification.message || 'Invalid code.' });
      return;
    }
    if (await partnerNumberTaken(mobile, workerId)) {
      res.status(400).json({ message: 'This phone number already has a partner account.' });
      return;
    }
    // Stored the way registration stores it.
    const worker = await prisma.worker.update({ where: { id: workerId }, data: { phone: `+91${mobile}` }, include: { subcategories: true } });
    res.json({ ...sanitizeWorker(worker), _id: worker.id });
  } catch (error) {
    console.error('Error verifying partner phone change OTP:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/:id/push-token', requireSelfOrAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { token } = req.body;
    await prisma.worker.update({
      where: { id: (req.params.id as string) },
      data: { expoPushToken: token }
    });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ message: 'Error updating push token' });
  }
});

// KYC Info
router.get('/:id/kyc', requireSelfOrAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const kyc = await prisma.workerKYC.findUnique({
      where: { workerId: (req.params.id as string) }
    });
    res.json(kyc || {});
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/:id/kyc', requireSelfOrWorkersWrite, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { aadhaarNumber, panNumber, aadhaarImage, aadhaarBackImage, panImage, panBackImage, drivingLicense, drivingLicenseBackImage } = req.body;

    // Only validate when a real value is actually being submitted (the
    // KYC edit screen sends both numbers; nothing should send a fake
    // placeholder like "PENDING" here any more — see the onboarding
    // submit handler, which used to hardcode exactly that).
    if (aadhaarNumber !== undefined && aadhaarNumber !== '' && !/^\d{12}$/.test(String(aadhaarNumber))) {
      res.status(400).json({ message: 'Aadhaar number must be exactly 12 digits' });
      return;
    }
    if (panNumber !== undefined && panNumber !== '' && !/^[A-Z]{5}\d{4}[A-Z]$/.test(String(panNumber).toUpperCase())) {
      res.status(400).json({ message: 'PAN number must be a valid 10-character PAN (e.g. ABCDE1234F)' });
      return;
    }

    const kyc = await prisma.workerKYC.upsert({
      where: { workerId: (req.params.id as string) },
      update: {
        aadhaarNumber,
        panNumber,
        aadhaarImage,
        aadhaarBackImage,
        panImage,
        panBackImage,
        drivingLicense,
        drivingLicenseBackImage,
        status: 'Pending'
      },
      create: {
        workerId: (req.params.id as string),
        aadhaarNumber,
        panNumber,
        aadhaarImage,
        aadhaarBackImage,
        panImage,
        panBackImage,
        drivingLicense,
        drivingLicenseBackImage,
        status: 'Pending'
      }
    });
    res.json(kyc);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Bank Info
router.get('/:id/bank', requireSelfOrAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const bank = await prisma.workerBankInfo.findUnique({
      where: { workerId: (req.params.id as string) }
    });
    res.json(bank || {});
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/:id/bank', requireSelfOrWorkersWrite, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // accountHolderName was collected by onboarding and required there,
    // but had nowhere to go — no column existed for it — so it was
    // silently discarded before ever reaching here.
    const { accountHolderName, bankName, accountNumber, ifscCode, upiId } = req.body;

    if (ifscCode !== undefined && ifscCode !== '' && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(ifscCode).toUpperCase())) {
      res.status(400).json({ message: 'IFSC code must be a valid 11-character code (e.g. HDFC0001234)' });
      return;
    }

    const bank = await prisma.workerBankInfo.upsert({
      where: { workerId: (req.params.id as string) },
      update: { accountHolderName, bankName, accountNumber, ifscCode, upiId, status: 'Pending' },
      create: {
        workerId: (req.params.id as string),
        accountHolderName,
        bankName,
        accountNumber,
        ifscCode,
        upiId,
        status: 'Pending'
      }
    });
    res.json(bank);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update KYC Status (Admin)
router.patch('/:id/kyc/status', requireKycPermission, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, reason } = req.body;
    const workerId = (req.params.id as string);

    const existingKyc = await prisma.workerKYC.findUnique({ where: { workerId }, select: { verifiedAt: true } });
    const kyc = await prisma.workerKYC.update({
      where: { workerId },
      // Was only ever emailed, never persisted — cleared on approval so a
      // stale reason from a previous rejection doesn't linger after the
      // worker fixes and resubmits.
      data: {
        status,
        rejectionReason: status === 'Rejected' ? (reason || null) : null,
        // Only set on the first-ever verification — see the field comment
        // on WorkerKYC.verifiedAt in schema.prisma.
        verifiedAt: status === 'Verified' && !existingKyc?.verifiedAt ? new Date() : undefined,
      }
    });

    if (status === 'Verified') {
      await prisma.worker.update({
        where: { id: workerId },
        data: { isVerified: true }
      });
    } else if (status === 'Rejected') {
      await prisma.worker.update({
        where: { id: workerId },
        data: { isVerified: false }
      });
    }

    // Email was the only notification here — worked, but a worker who
    // doesn't check that inbox promptly would have no idea their KYC was
    // decided. Push + in-app now match what booking-cancellation and other
    // worker-facing events already do elsewhere in this file.
    if (status === 'Verified' || status === 'Rejected') {
      try {
        const worker = await prisma.worker.findUnique({
          where: { id: workerId },
          select: { name: true, phone: true, email: true, expoPushToken: true }
        });

        const workerEmail = worker?.email || `${worker?.phone || workerId}@needs2u.com`;
        await sendKycEmail(workerEmail, status, worker?.name || 'Partner', reason);

        const message = status === 'Verified'
          ? 'Your KYC has been verified. Your profile is now fully active.'
          : `Your KYC was rejected.${reason ? ` Reason: ${reason}` : ''}`;
        await prisma.notification.create({
          data: { workerId, title: `KYC ${status}`, message, type: 'system' }
        });
        if (worker?.expoPushToken) {
          await sendExpoPushNotification(worker.expoPushToken, `KYC ${status}`, message, { type: 'KYC_STATUS', status });
        }
      } catch (notifyErr) {
        console.warn('Failed to send KYC status notification:', notifyErr);
      }
    }

    res.json(kyc);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update Bank Status (Admin) — same 'workers.kyc' permission as vehicle
// status above, for the same reason.
router.patch('/:id/bank/status', requireKycPermission, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, reason } = req.body;
    const workerId = req.params.id as string;
    const bank = await prisma.workerBankInfo.update({
      where: { workerId },
      data: {
        status,
        // Only meaningful on rejection — clear it on approval so a stale
        // reason from a previous rejection doesn't linger after the
        // worker fixes and resubmits. Nothing here previously accepted a
        // reason at all, unlike the equivalent KYC route.
        rejectionReason: status === 'Rejected' ? (reason || null) : null,
      }
    });

    // Was completely silent, unlike KYC — a worker only found out their
    // bank details were approved/rejected by opening the Bank screen.
    if (status === 'Verified' || status === 'Rejected') {
      const message = status === 'Verified'
        ? 'Your bank details have been verified.'
        : `Your bank details were rejected.${reason ? ` Reason: ${reason}` : ''}`;
      try {
        await prisma.notification.create({
          data: { workerId, title: `Bank Details ${status}`, message, type: 'system' }
        });
        const worker = await prisma.worker.findUnique({ where: { id: workerId }, select: { expoPushToken: true } });
        if (worker?.expoPushToken) {
          await sendExpoPushNotification(worker.expoPushToken, `Bank Details ${status}`, message, { type: 'BANK_STATUS', status });
        }
      } catch (notifyErr) {
        console.error('Failed to send bank status notification:', notifyErr);
      }
    }

    res.json(bank);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ── Loan Facilitation ────────────────────────────────────────────────────
// Needs2U is a lead-generation bridge only (see the Partner Loan & Insurance
// Facilitation Privacy Policy / T&C shown in-app before submission) — this
// just records the lead data, it does not process or guarantee any loan.

router.get('/:id/loan-application', requireSelfOrAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const workerId = req.params.id as string;
    const application = await prisma.loanApplication.findFirst({
      where: { workerId },
      orderBy: { createdAt: 'desc' },
    });
    res.json(application);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/:id/loan-application', requireSelfOrAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const workerId = req.params.id as string;
    const {
      loanType, desiredAmount, tenurePreferenceMonths, monthlyIncome, existingLoansEmi,
      bankAccountHolderName, bankName, accountNumber, ifscCode,
    } = req.body;

    if (!loanType || !desiredAmount) {
      res.status(400).json({ message: 'Loan type and desired amount are required' });
      return;
    }

    const application = await prisma.loanApplication.create({
      data: {
        workerId,
        loanType,
        desiredAmount: Number(desiredAmount),
        tenurePreferenceMonths: tenurePreferenceMonths ? Number(tenurePreferenceMonths) : null,
        monthlyIncome: monthlyIncome ? Number(monthlyIncome) : null,
        existingLoansEmi: existingLoansEmi ? Number(existingLoansEmi) : 0,
        bankAccountHolderName: bankAccountHolderName || null,
        bankName: bankName || null,
        accountNumber: accountNumber || null,
        ifscCode: ifscCode || null,
      }
    });
    res.json(application);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ── Insurance Facilitation ───────────────────────────────────────────────
// No Insurance Partner is onboarded yet (see policy Section 2.2(c)) — this
// is intent-registration only. No per-booking deduction or data sharing
// happens from this submission alone.

router.get('/:id/insurance-application', requireSelfOrAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const workerId = req.params.id as string;
    const application = await prisma.insuranceApplication.findFirst({
      where: { workerId },
      orderBy: { createdAt: 'desc' },
    });
    res.json(application);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/:id/insurance-application', requireSelfOrAdmin, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const workerId = req.params.id as string;
    const { insuranceType, nomineeName, nomineeRelation, nomineePhone, declarationNotes } = req.body;

    if (!insuranceType) {
      res.status(400).json({ message: 'Insurance type is required' });
      return;
    }

    const application = await prisma.insuranceApplication.create({
      data: {
        workerId,
        insuranceType,
        nomineeName: nomineeName || null,
        nomineeRelation: nomineeRelation || null,
        nomineePhone: nomineePhone || null,
        declarationNotes: declarationNotes || null,
      }
    });
    res.json(application);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
