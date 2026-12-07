import { Router, Response, RequestHandler } from 'express';
import crypto from 'crypto';
import { removePrivateFiles, savePrivateImage, sendPrivateFile, validPrivateKeys } from '../lib/pgFiles';
import { notifyUser } from '../lib/b2b';
import prisma from '../prismaClient';
import { authenticateToken, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES } from '../lib/adminPages';
import { planFits, rentalTypeOf } from '../lib/rentalCosts';
import { PgAccess, PgFeature, accessOut, featureOffMessage, limitMessage, pgAccess, pgPlanSettings, readOnlyMessage, startTrial } from '../lib/pgPlans';

// PG management: an owner running their own PG — floors, rooms and beds,
// tenants, attendance, rent, expenses, complaints and visitors. Each PG is a
// PgHostel row of its own; it may be linked to the owner's PG/Hostel listing
// but does not have to be. Every route checks the PG is the caller's.
//
// A bed is occupied while a tenant in it is 'active' or 'notice'. Whenever
// that can change, the linked listing's occupancy is rebuilt from the beds,
// so buyers see the real vacant beds without the owner typing them in.
//
// Dates without a time (join date, due date, payment date …) travel as
// YYYY-MM-DD and are stored at UTC midnight. "Today" is India's day.

const router = Router();
router.use(authenticateToken as RequestHandler);

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
export const fail = (status: number, message: string): never => {
  throw new HttpError(status, message);
};

type Handler = (req: AuthRequest, res: Response) => Promise<void>;
export const h = (fn: Handler): RequestHandler =>
  (async (req, res) => {
    try {
      await fn(req as AuthRequest, res);
    } catch (error: any) {
      if (error instanceof HttpError) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      if (error?.code === 'P2002') {
        res.status(409).json({ message: 'That already exists.' });
        return;
      }
      console.error(`[PG] ${req.method} ${req.originalUrl} failed:`, error);
      res.status(500).json({ message: 'Something went wrong. Please try again.' });
    }
  }) as RequestHandler;

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

export const text = (value: unknown, max = 200): string | null => {
  if (value === undefined || value === null) return null;
  const s = String(value).trim().slice(0, max);
  return s || null;
};
export const requireText = (value: unknown, label: string, max = 200): string => text(value, max) ?? fail(400, `Please enter ${label}.`);

// A signature drawn on the phone: SVG path data ("M12 40 L13 42 …") in a
// 600 x 240 box, with at least a few points so a tap is not a signature.
export const signature = (value: unknown, who: string): string => {
  const s = String(value ?? '').trim();
  if (!s) fail(400, `Please sign as the ${who}.`);
  if (s.length > 60000 || !/^[ML0-9. ]+$/.test(s) || !s.startsWith('M')) fail(400, 'The signature could not be read. Please sign again.');
  if ((s.match(/[ML]/g) ?? []).length < 6) fail(400, `Please sign properly as the ${who}.`);
  return s;
};
const money = (value: unknown, label: string): number => {
  const n = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(n) || n < 0 || n > 100_000_000) fail(400, `Please enter a valid ${label}.`);
  return Math.round(n * 100) / 100;
};
const intIn = (value: unknown, min: number, max: number, label: string): number => {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) fail(400, `${label} must be between ${min} and ${max}.`);
  return n;
};
const oneOf = <T extends string>(value: unknown, options: readonly T[], label: string): T => {
  const s = String(value ?? '') as T;
  if (!options.includes(s)) fail(400, `Please choose a valid ${label}.`);
  return s;
};

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;
export const dayText = (d: Date) => d.toISOString().slice(0, 10);
export const day = (value: unknown, label: string): Date => {
  const s = String(value ?? '');
  const d = new Date(`${s}T00:00:00.000Z`);
  if (!DAY_RE.test(s) || Number.isNaN(d.getTime()) || dayText(d) !== s) fail(400, `Please choose a valid ${label}.`);
  return d;
};
const optionalDay = (value: unknown, label: string): Date | null => (value === undefined || value === null || value === '' ? null : day(value, label));
// India is UTC+5:30 all year.
const IST_MS = 330 * 60_000;
export const today = () => new Date(Date.now() + IST_MS).toISOString().slice(0, 10);
export const monthOf = (dayString: string) => dayString.slice(0, 7);
export const monthParam = (value: unknown) => (MONTH_RE.test(String(value ?? '')) ? String(value) : monthOf(today()));
const dayParam = (value: unknown) => (DAY_RE.test(String(value ?? '')) ? String(value) : today());
const nextMonth = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`;
};
const monthRange = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return { gte: new Date(Date.UTC(y, mo - 1, 1)), lt: new Date(Date.UTC(y, mo, 1)) };
};
// One India day as an instant range, for timestamps such as a visitor's arrival.
const istDayRange = (d: string) => {
  const start = new Date(new Date(`${d}T00:00:00.000Z`).getTime() - IST_MS);
  return { gte: start, lt: new Date(start.getTime() + 24 * 3600_000) };
};
const dueDateFor = (m: string, dueDay: number) => {
  const [y, mo] = m.split('-').map(Number);
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return new Date(Date.UTC(y, mo - 1, Math.min(dueDay, last)));
};

// Indian mobile number, kept as its 10 digits.
const phone = (value: unknown, label = 'a valid 10-digit mobile number'): string => {
  const digits = String(value ?? '').replace(/\D/g, '').slice(-10);
  if (!/^[6-9]\d{9}$/.test(digits)) fail(400, `Please enter ${label}.`);
  return digits;
};
const optionalPhone = (value: unknown, label: string) => (text(value) ? phone(value, label) : null);
const photoUrl = (value: unknown) => {
  const s = text(value, 1000);
  if (s && !/^https?:\/\//i.test(s)) fail(400, 'The photo could not be saved. Please upload it again.');
  return s;
};

// Only the last 4 characters of an ID number are ever kept.
const ID_TYPES = ['Aadhaar', 'PAN', 'Driving Licence', 'Voter ID', 'Passport', 'Other'] as const;
const maskId = (idType: string, value: unknown): string | null => {
  const raw = String(value ?? '').replace(/[\s-]/g, '').toUpperCase();
  if (!raw) return null;
  if (idType === 'Aadhaar') {
    if (!/^\d{12}$/.test(raw)) fail(400, 'An Aadhaar number has 12 digits.');
    return `XXXX XXXX ${raw.slice(-4)}`;
  }
  if (raw.length < 5 || raw.length > 20 || !/^[A-Z0-9]+$/.test(raw)) fail(400, 'Please enter a valid ID number.');
  return `${'X'.repeat(raw.length - 4)}${raw.slice(-4)}`;
};

// ---------------------------------------------------------------------------
// The owner's PG
// ---------------------------------------------------------------------------

export const CURRENT = ['active', 'notice'];

// ---------------------------------------------------------------------------
// Notifications. Every change one side makes that the other should know about
// is told to them (in the app's notification list and as a push). Each one
// says which screen it is about, so tapping it opens that screen.
// ---------------------------------------------------------------------------

export const rupees = (n: number) => `₹${(Math.round(n * 100) / 100).toLocaleString('en-IN')}`;
export const dateWords = (d: Date | string) => new Date(typeof d === 'string' && d.length === 10 ? `${d}T00:00:00.000Z` : d)
  .toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const timeWords = (d: Date) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });

const TENANT_SCREENS = {
  stay: 'MyPgStay', ledger: 'PgLedger', complaints: 'MyPgComplaints', agreement: 'PgAgreement', terms: 'PgTerms', attendance: 'MyPgAttendance',
} as const;
export type TenantScreen = keyof typeof TENANT_SCREENS;

// Notifications are a plan feature: off, nothing is sent (the change itself
// still happens).
const notificationsOn = async (pgId: string) => {
  const pg = await prisma.pgHostel.findUnique({ where: { id: pgId }, select: { id: true, approvalStatus: true, trialEndsAt: true } });
  return !!pg && (await pgAccess(pg)).features.notifications;
};

// A tenant on the app (nothing is sent to one who has not linked their stay).
export const tellTenant = async (tenant: { id: string; userId: string | null }, title: string, message: string, open: TenantScreen = 'stay') => {
  if (!tenant.userId) return;
  const stay = await prisma.pgTenant.findUnique({ where: { id: tenant.id }, select: { pgId: true } });
  if (!stay || !(await notificationsOn(stay.pgId))) return;
  await sendToTenant(tenant, title, message, open);
};

const sendToTenant = async (tenant: { id: string; userId: string | null }, title: string, message: string, open: TenantScreen) => {
  if (!tenant.userId) return;
  const params: Record<string, unknown> = { tenantId: tenant.id };
  if (open === 'ledger' || open === 'agreement' || open === 'terms') params.mode = 'tenant';
  await notifyUser(tenant.userId, title, message, { type: 'pg', audience: 'tenant', screen: TENANT_SCREENS[open], params }).catch(() => undefined);
};

// A tenant's app account, to tell them something.
const appTenant = async (tenantId: string) =>
  (await prisma.pgTenant.findUnique({ where: { id: tenantId }, select: { id: true, userId: true } })) ?? { id: tenantId, userId: null };

// Every tenant staying now who is on the app.
const tellCurrentTenants = async (pgId: string, title: string, message: string, open: TenantScreen = 'stay') => {
  if (!(await notificationsOn(pgId))) return;
  const tenants = await prisma.pgTenant.findMany({ where: { pgId, status: { in: CURRENT }, userId: { not: null } }, select: { id: true, userId: true } });
  for (const t of tenants) await sendToTenant(t, title, message, open);
};

// Whoever has an account with this mobile number: they see the stay in
// Profile → My PG once they confirm it is them.
const tellNumber = async (mobile: string, title: string, message: string) => {
  const users = await prisma.user.findMany({ where: { phone: { endsWith: mobile } }, select: { id: true, phone: true } });
  for (const u of users) {
    if (String(u.phone ?? '').replace(/\D/g, '').slice(-10) !== mobile) continue;
    await notifyUser(u.id, title, message, { type: 'pg', audience: 'tenant', screen: 'MyPg', params: {} }).catch(() => undefined);
  }
};

const OWNER_SCREENS = {
  dashboard: 'PgDashboard', tenant: 'PgTenantDetail', complaints: 'PgComplaints', agreement: 'PgAgreement', terms: 'PgTerms', attendance: 'PgAttendance',
} as const;
export type OwnerScreen = keyof typeof OWNER_SCREENS;

export const tellOwner = async (pg: { id: string; ownerId: string }, title: string, message: string, open: OwnerScreen = 'dashboard', tenantId?: string) => {
  if (!(await notificationsOn(pg.id))) return;
  // These screens are about one tenant.
  const target: OwnerScreen = (open === 'tenant' || open === 'agreement') && !tenantId ? 'dashboard' : open;
  const params: Record<string, unknown> = { pgId: pg.id };
  if (tenantId && (target === 'tenant' || target === 'agreement')) params.tenantId = tenantId;
  if (target === 'agreement' || target === 'terms') params.mode = 'owner';
  await notifyUser(pg.ownerId, title, message, { type: 'pg', audience: 'owner', screen: OWNER_SCREENS[target], params }).catch(() => undefined);
};
const BED_LABELS = 'ABCDEFGHIJ';
const MAX_SHARING = 6;

const listingSelect = {
  id: true, title: true, type: true, location: true, images: true, rejected: true,
  subscription: { include: { plan: true } },
} as const;

// The caller's PG. Also carries title / location / images / subscription
// (from the PG and its linked listing) for the routes below.
// Why PG Management is not open for a PG, or null when it is (approved).
const approvalBlock = (pg: { approvalStatus: string; reviewNote?: string | null }): string | null =>
  pg.approvalStatus === 'approved' ? null
    : pg.approvalStatus === 'revoked' ? `PG Management for this PG has been switched off by Needs2U.${pg.reviewNote ? ` Reason: ${pg.reviewNote}` : ''}`
    // Not switched on yet: the owner starts the free trial or pays for a plan.
    : 'PG Management is not on for this PG yet. Start the free trial or choose a plan from PG Management → Plan.';

// Parts of PG Management a plan can switch off, by the route's path (after
// /api/pg). Everything else (floors, rooms, tenants, rent) is always on.
const FEATURE_PATHS: [RegExp, PgFeature][] = [
  [/^\/[^/]+\/(attendance|tenants\/[^/]+\/attendance)(\/|$)/, 'attendance'],
  [/^\/[^/]+\/expenses(\/|$)/, 'expenses'],
  [/^\/[^/]+\/complaints(\/|$)/, 'complaints'],
  [/^\/[^/]+\/visitors(\/|$)/, 'visitors'],
  // A tenant's own ledger is rent, always on; the PG's cash book and reports are not.
  [/^\/[^/]+\/(ledger|reports)(\/|$)/, 'ledger'],
  [/^\/[^/]+\/(agreements|tenants\/[^/]+\/agreements)(\/|$)/, 'agreements'],
  [/^\/[^/]+\/(terms|tenants\/[^/]+\/terms-sign)(\/|$)/, 'terms'],
];
const featureOfPath = (path: string): PgFeature | null => FEATURE_PATHS.find(([re]) => re.test(path))?.[1] ?? null;

// The caller's own PG, and only once admin has approved PG Management for it.
// Also what its plan allows (access): while no plan or trial is running only
// reading is allowed, and a part the plan switches off is refused.
const ownPg = async (req: AuthRequest) => {
  const pg = await prisma.pgHostel.findUnique({ where: { id: String(req.params.pgId) }, include: { property: { select: listingSelect } } });
  if (!pg || pg.ownerId !== req.user?.id) throw new HttpError(404, 'PG not found.');
  const blocked = approvalBlock(pg);
  if (blocked) throw new HttpError(403, blocked);
  const access = await pgAccess(pg);
  if (access.readOnly && req.method !== 'GET') throw new HttpError(402, readOnlyMessage(access));
  const feature = featureOfPath(req.path);
  if (feature && !access.features[feature]) throw new HttpError(403, featureOffMessage(access, feature));
  return {
    ...pg,
    title: pg.name,
    location: pg.address,
    images: pg.property?.images ?? [],
    subscription: pg.property?.subscription ?? null,
    access,
  };
};
type OwnPg = Awaited<ReturnType<typeof ownPg>>;

const pgOut = (pg: any) => ({
  id: pg.id,
  name: pg.name,
  address: pg.address,
  landmark: pg.landmark,
  locationLink: pg.locationLink,
  hostelType: pg.hostelType,
  contactName: pg.contactName,
  contactPhone: pg.contactPhone,
  defaultDueDay: pg.defaultDueDay,
  noticeDays: pg.noticeDays,
  gateTimings: pg.gateTimings,
  foodIncluded: pg.foodIncluded,
  rules: pg.rules,
  terms: pg.terms,
  termsUpdatedAt: pg.termsUpdatedAt,
  termsOwnerSign: pg.termsOwnerSign,
  termsOwnerSignedAt: pg.termsOwnerSignedAt,
  propertyId: pg.propertyId,
  listing: pg.property ? { id: pg.property.id, title: pg.property.title, image: pg.property.images?.[0] ?? null, rejected: pg.property.rejected } : null,
  approvalStatus: pg.approvalStatus,
  requestedAt: pg.requestedAt,
  reviewedAt: pg.reviewedAt,
  reviewNote: pg.reviewNote,
  createdAt: pg.createdAt,
});

const runningPlan = (property: OwnPg) => {
  const sub = property.subscription;
  return sub && !sub.cancelledAt && sub.endsAt > new Date() ? sub.plan : null;
};

// More rooms or beds must still fit the plan the owner is on, the same rule
// as the plan screen's vacancy editor. No plan running: no limit here.
// The PG Management plan's own room and bed limits apply as well.
const checkPlanRoom = async (property: OwnPg, extraRooms: number, extraBeds: number) => {
  if (extraRooms <= 0 && extraBeds <= 0) return;
  const plan = runningPlan(property);
  const { maxRooms, maxBeds } = property.access.limits;
  if (!plan && maxRooms == null && maxBeds == null) return;
  const [rooms, beds] = await Promise.all([
    prisma.pgRoom.count({ where: { pgId: property.id } }),
    prisma.pgBed.count({ where: { pgId: property.id } }),
  ]);
  const totals = { rooms: rooms + extraRooms, beds: beds + extraBeds };
  if (extraRooms > 0 && maxRooms != null && totals.rooms > maxRooms) fail(402, limitMessage(property.access, 'rooms', maxRooms, totals.rooms));
  if (extraBeds > 0 && maxBeds != null && totals.beds > maxBeds) fail(402, limitMessage(property.access, 'beds', maxBeds, totals.beds));
  if (plan && !planFits(plan, totals)) {
    fail(400, `Your ${plan.name} plan allows ${plan.maxRooms ?? 'any number of'} rooms and ${plan.maxBeds ?? 'any number of'} beds. For ${totals.rooms} rooms and ${totals.beds} beds, please choose a bigger plan.`);
  }
};

// Rebuilds what buyers see — rooms of each sharing size and vacant beds —
// from the real beds. Left alone while no rooms are set up.
const syncOccupancy = async (pgId: string) => {
  const pg = await prisma.pgHostel.findUnique({ where: { id: pgId }, select: { propertyId: true } });
  if (!pg?.propertyId) return;
  const rooms = await prisma.pgRoom.findMany({
    where: { pgId },
    select: { sharing: true, beds: { select: { tenants: { where: { status: { in: CURRENT } }, select: { id: true } } } } },
  });
  if (!rooms.length) return;
  const bySharing = new Map<number, { sharing: number; rooms: number; vacantBeds: number }>();
  for (const room of rooms) {
    const row = bySharing.get(room.sharing) ?? { sharing: room.sharing, rooms: 0, vacantBeds: 0 };
    row.rooms += 1;
    row.vacantBeds += room.beds.filter((b) => b.tenants.length === 0).length;
    bySharing.set(room.sharing, row);
  }
  const occupancy = [...bySharing.values()].sort((a, b) => a.sharing - b.sharing);
  await prisma.property.update({ where: { id: pg.propertyId }, data: { occupancy, sharing: occupancy.map((r) => String(r.sharing)) } });
};

const floorName = (n: number) =>
  ['Ground Floor', 'First Floor', 'Second Floor', 'Third Floor', 'Fourth Floor', 'Fifth Floor', 'Sixth Floor', 'Seventh Floor', 'Eighth Floor', 'Ninth Floor', 'Tenth Floor'][n] ?? `Floor ${n}`;

// ---------------------------------------------------------------------------
// Rent dues
// ---------------------------------------------------------------------------

// Creates each missing month's rent from a tenant's joining month up to this
// month (or the month they leave). The first month is due on the joining day,
// later ones on the tenant's due day. Called when dues are looked at, so no
// scheduled job is needed.
export const ensureDues = async (pgId: string, onlyTenantId?: string) => {
  const tenants = await prisma.pgTenant.findMany({
    where: { pgId, ...(onlyTenantId ? { id: onlyTenantId } : { status: { in: CURRENT } }) },
    select: { id: true, joinDate: true, rent: true, dueDay: true, exitDate: true },
  });
  if (!tenants.length) return;
  const latest = await prisma.pgRentDue.groupBy({
    by: ['tenantId'],
    where: { tenantId: { in: tenants.map((t) => t.id) }, slot: 'rent' },
    _max: { month: true },
  });
  const latestBy = new Map(latest.map((r) => [r.tenantId, r._max.month]));
  const current = monthOf(today());
  const rows: { pgId: string; tenantId: string; month: string; amount: number; dueDate: Date }[] = [];
  for (const t of tenants) {
    const joinMonth = monthOf(dayText(t.joinDate));
    const end = t.exitDate ? monthOf(dayText(t.exitDate)) : current;
    const last = latestBy.get(t.id);
    let m = last ? nextMonth(last) : joinMonth;
    for (let guard = 0; m <= end && guard < 240; guard += 1, m = nextMonth(m)) {
      rows.push({ pgId, tenantId: t.id, month: m, amount: t.rent, dueDate: m === joinMonth ? t.joinDate : dueDateFor(m, t.dueDay) });
    }
  }
  if (rows.length) await prisma.pgRentDue.createMany({ data: rows, skipDuplicates: true });
};

const recomputeDue = async (dueId: string) => {
  const due = await prisma.pgRentDue.findUnique({ where: { id: dueId }, include: { payments: { select: { amount: true } } } });
  if (!due) return;
  const paid = Math.round(due.payments.reduce((n, p) => n + p.amount, 0) * 100) / 100;
  const status = due.status === 'waived' && paid === 0 ? 'waived' : paid >= due.amount - 0.005 ? 'paid' : paid > 0 ? 'partial' : 'pending';
  await prisma.pgRentDue.update({ where: { id: dueId }, data: { paidAmount: paid, status } });
};

export const balanceOf = (due: { amount: number; paidAmount: number; status: string }) =>
  due.status === 'waived' || due.status === 'paid' ? 0 : Math.max(0, Math.round((due.amount - due.paidAmount) * 100) / 100);

// "Rent for Dec 2026", or an extra charge's own name.
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthName = (m: string) => `${MONTH_NAMES[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
export const dueLabel = (due: { slot: string; title?: string | null; month: string }) =>
  due.slot === 'rent' ? `Rent for ${monthName(due.month)}` : due.title || 'Extra charge';

export const dueOut = (due: any) => ({
  id: due.id,
  tenantId: due.tenantId,
  month: due.month,
  kind: due.slot === 'rent' ? 'rent' : 'charge',
  title: dueLabel(due),
  note: due.note ?? null,
  amount: due.amount,
  paidAmount: due.paidAmount,
  balance: balanceOf(due),
  dueDate: dayText(due.dueDate),
  status: due.status,
  overdue: (due.status === 'pending' || due.status === 'partial') && dayText(due.dueDate) < today(),
  ...(due.tenant ? { tenant: { id: due.tenant.id, name: due.tenant.name, phone: due.tenant.phone, photo: due.tenant.photo, roomNo: due.tenant.bed?.room?.roomNo ?? due.tenant.roomNo, bedLabel: due.tenant.bed?.label ?? due.tenant.bedLabel, status: due.tenant.status } } : {}),
});

export const paymentOut = (p: any) => ({
  id: p.id,
  tenantId: p.tenantId,
  dueId: p.dueId,
  month: p.due?.month ?? null,
  forLabel: p.due?.slot ? dueLabel(p.due) : null,
  amount: p.amount,
  method: p.method,
  paidOn: dayText(p.paidOn),
  receiptNo: p.receiptNo,
  note: p.note,
  createdAt: p.createdAt,
  ...(p.tenant ? { tenant: { id: p.tenant.id, name: p.tenant.name, roomNo: p.tenant.bed?.room?.roomNo ?? p.tenant.roomNo, bedLabel: p.tenant.bed?.label ?? p.tenant.bedLabel } } : {}),
});

export const tenantInclude = { bed: { include: { room: { include: { floor: true } } } } } as const;
const tenantOut = (t: any) => ({
  id: t.id,
  name: t.name,
  phone: t.phone,
  photo: t.photo,
  idType: t.idType,
  idNumberMasked: t.idNumberMasked,
  idProofs: t.idProofs ?? [],
  emergencyName: t.emergencyName,
  emergencyPhone: t.emergencyPhone,
  joinDate: dayText(t.joinDate),
  rent: t.rent,
  deposit: t.deposit,
  dueDay: t.dueDay,
  status: t.status,
  noticeDate: t.noticeDate ? dayText(t.noticeDate) : null,
  lastDay: t.lastDay ? dayText(t.lastDay) : null,
  exitDate: t.exitDate ? dayText(t.exitDate) : null,
  exitReason: t.exitReason,
  depositRefund: t.depositRefund,
  settlementDue: t.settlementDue,
  note: t.note,
  linkedAccount: !!t.userId,
  bedId: t.bedId,
  roomNo: t.bed?.room?.roomNo ?? t.roomNo,
  bedLabel: t.bed?.label ?? t.bedLabel,
  sharing: t.bed?.room?.sharing ?? null,
  floorName: t.bed?.room?.floor?.name ?? null,
});

const tenantOf = async (pgId: string, tenantId: unknown) => {
  const tenant = await prisma.pgTenant.findFirst({ where: { id: String(tenantId), pgId }, include: tenantInclude });
  if (!tenant) throw new HttpError(404, 'Tenant not found.');
  return tenant;
};

const vacantBed = async (pgId: string, bedId: unknown) => {
  const bed = await prisma.pgBed.findFirst({
    where: { id: String(bedId ?? ''), pgId },
    include: { room: true, tenants: { where: { status: { in: CURRENT } }, select: { id: true } } },
  });
  if (!bed) throw new HttpError(400, 'Please choose a room and bed.');
  if (bed.tenants.length) throw new HttpError(409, `Room ${bed.room.roomNo} bed ${bed.label} is already taken.`);
  return bed;
};

// What a tenant still owes up to the end of `endMonth`, counting months whose
// rent has not been created yet (a leaving day in a later month).
const owedThrough = async (tenant: { id: string; rent: number; joinDate: Date }, endMonth: string) => {
  const dues = await prisma.pgRentDue.findMany({ where: { tenantId: tenant.id }, orderBy: { month: 'asc' } });
  let owed = dues.filter((d) => d.month <= endMonth).reduce((n, d) => n + balanceOf(d), 0);
  const rentMonths = dues.filter((d) => d.slot === 'rent');
  let m = rentMonths.length ? nextMonth(rentMonths[rentMonths.length - 1].month) : monthOf(dayText(tenant.joinDate));
  for (let guard = 0; m <= endMonth && guard < 240; guard += 1, m = nextMonth(m)) owed += tenant.rent;
  return Math.round(owed * 100) / 100;
};

// The owner-side numbering: RCPT0001, RCPT0002 … per PG.
const nextReceiptNo = async (pgId: string) => {
  const count = await prisma.pgPayment.count({ where: { pgId } });
  return `RCPT${String(count + 1).padStart(4, '0')}`;
};

// ---------------------------------------------------------------------------
// The owner's PGs (PgHostel)
// ---------------------------------------------------------------------------

const HOSTEL_TYPES = ['Boys', 'Girls', 'Co-living'] as const;

// The PG's own details from the body; `partial` for an edit.
const pgDetails = (b: any, partial: boolean) => {
  const out: Record<string, unknown> = {};
  const has = (k: string) => !partial || b[k] !== undefined;
  if (has('name')) out.name = requireText(b.name, 'the PG name', 80);
  if (has('address')) out.address = requireText(b.address, 'the address', 300);
  if (has('landmark')) out.landmark = text(b.landmark, 120);
  if (has('locationLink')) {
    const link = text(b.locationLink, 500);
    if (link && !/^https?:\/\//i.test(link)) fail(400, 'Please paste a valid map link (starting with https://).');
    out.locationLink = link;
  }
  if (has('hostelType')) out.hostelType = text(b.hostelType) ? oneOf(b.hostelType, HOSTEL_TYPES, 'PG type') : null;
  if (has('contactName')) out.contactName = text(b.contactName, 80);
  if (has('contactPhone')) out.contactPhone = optionalPhone(b.contactPhone, 'a valid 10-digit contact number');
  if (b.defaultDueDay !== undefined && b.defaultDueDay !== '') out.defaultDueDay = intIn(b.defaultDueDay, 1, 28, 'Rent due day');
  if (b.noticeDays !== undefined && b.noticeDays !== '') out.noticeDays = intIn(b.noticeDays, 0, 180, 'Notice period (days)');
  if (has('gateTimings')) out.gateTimings = text(b.gateTimings, 60);
  if (b.foodIncluded !== undefined) out.foodIncluded = !!b.foodIncluded;
  if (has('rules')) out.rules = text(b.rules, 3000);
  if (b.terms !== undefined) {
    out.terms = text(b.terms, 10000);
    out.termsUpdatedAt = new Date();
  }
  return out;
};

// One of the caller's own PG/Hostel listings that no other PG is linked to.
const linkableListing = async (req: AuthRequest, listingId: unknown, exceptPgId?: string) => {
  const listing = await prisma.property.findUnique({
    where: { id: String(listingId ?? '') },
    select: { id: true, ownerId: true, type: true, title: true, location: true, landmark: true, locationLink: true, hostelType: true, ownerName: true, ownerPhone: true, rejected: true, pgHostel: { select: { id: true } } },
  });
  if (!listing || listing.ownerId !== req.user?.id) throw new HttpError(404, 'Listing not found.');
  if (rentalTypeOf(listing.type) !== 'PG/Hostel') fail(400, 'Only a PG or hostel listing can be linked.');
  if (listing.pgHostel && listing.pgHostel.id !== exceptPgId) fail(409, 'That listing is already linked to another of your PGs.');
  return listing;
};

// A new PG's details, copied from its PG/Hostel listing.
const pgFromListing = (listing: Awaited<ReturnType<typeof linkableListing>>) => ({
  propertyId: listing.id,
  name: listing.title,
  address: listing.location,
  landmark: listing.landmark,
  locationLink: listing.locationLink,
  hostelType: HOSTEL_TYPES.includes(listing.hostelType as any) ? listing.hostelType : null,
  contactName: listing.ownerName,
  contactPhone: /^[6-9]\d{9}$/.test(String(listing.ownerPhone ?? '').replace(/\D/g, '').slice(-10)) ? String(listing.ownerPhone).replace(/\D/g, '').slice(-10) : null,
});

const pgCounts = async (pgIds: string[]) => {
  const [rooms, beds, tenants] = await Promise.all([
    prisma.pgRoom.groupBy({ by: ['pgId'], where: { pgId: { in: pgIds } }, _count: { _all: true } }),
    prisma.pgBed.groupBy({ by: ['pgId'], where: { pgId: { in: pgIds } }, _count: { _all: true } }),
    prisma.pgTenant.groupBy({ by: ['pgId'], where: { pgId: { in: pgIds }, status: { in: CURRENT } }, _count: { _all: true } }),
  ]);
  const of = (rows: { pgId: string; _count: { _all: number } }[], id: string) => rows.find((r) => r.pgId === id)?._count._all ?? 0;
  return (id: string) => ({ rooms: of(rooms, id), beds: of(beds, id), tenants: of(tenants, id) });
};

// --- Admin: PG Management approvals -----------------------------------------
const adminOnly = requirePermission(ADMIN_PAGES.properties) as RequestHandler;
const REVIEW: Record<string, 'approved' | 'rejected' | 'revoked'> = { approve: 'approved', reject: 'rejected', revoke: 'revoked' };

// Every PG with its owner, listing and what is recorded in it. ?status=pending
// for the queue.
router.get('/admin/all', adminOnly, h(async (req, res) => {
  const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;
  const pgs = await prisma.pgHostel.findMany({
    where: status ? { approvalStatus: status } : {},
    include: {
      owner: { select: { id: true, name: true, phone: true, email: true } },
      property: { select: { id: true, title: true, location: true, type: true, rejected: true } },
    },
    orderBy: [{ requestedAt: 'desc' }, { createdAt: 'desc' }],
  });
  const counts = await pgCounts(pgs.map((p) => p.id));
  const settings = await pgPlanSettings();
  const access = await Promise.all(pgs.map((p) => pgAccess(p, settings)));
  res.json(pgs.map((p, i) => ({
    id: p.id,
    name: p.name,
    address: p.address,
    hostelType: p.hostelType,
    contactName: p.contactName,
    contactPhone: p.contactPhone,
    approvalStatus: p.approvalStatus,
    requestedAt: p.requestedAt,
    reviewedAt: p.reviewedAt,
    reviewNote: p.reviewNote,
    createdAt: p.createdAt,
    owner: p.owner,
    listing: p.property,
    counts: counts(p.id),
    trialEndsAt: p.trialEndsAt,
    access: accessOut(access[i]),
  })));
}));

// { action: approve | reject | revoke, note? }. The owner is told either way.
router.post('/admin/:pgId/review', adminOnly, h(async (req, res) => {
  const status = REVIEW[String(req.body?.action)];
  if (!status) fail(400, 'Choose approve, reject or revoke.');
  const note = text(req.body?.note, 500);
  if (status !== 'approved' && !note) fail(400, 'Please give the owner a reason.');
  const pg = await prisma.pgHostel.findUnique({ where: { id: String(req.params.pgId) }, select: { id: true, name: true, ownerId: true } });
  if (!pg) throw new HttpError(404, 'PG not found.');
  const updated = await prisma.pgHostel.update({
    where: { id: pg.id },
    data: { approvalStatus: status, reviewedAt: new Date(), reviewNote: status === 'approved' ? null : note },
  });
  // The free trial starts the first time it is approved.
  if (status === 'approved') await startTrial(pg.id);
  await notifyUser(
    pg.ownerId,
    status === 'approved' ? 'PG Management approved' : status === 'revoked' ? 'PG Management switched off' : 'PG Management not approved',
    status === 'approved'
      ? `You can now manage ${pg.name}: rooms, tenants, rent and more. Open it from My Properties or Profile → PG Management.`
      : `${pg.name}: ${note}`,
  ).catch(() => undefined);
  res.json({ id: updated.id, approvalStatus: updated.approvalStatus, reviewedAt: updated.reviewedAt, reviewNote: updated.reviewNote });
}));

// Admin switches PG Management on for a PG/Hostel listing without the owner
// asking: makes its PG (approved) or approves the one already there. The
// listing's owner is notified and can use it straight away.
router.post('/admin/listing/:listingId/enable', adminOnly, h(async (req, res) => {
  const listing = await prisma.property.findUnique({
    where: { id: String(req.params.listingId) },
    select: { id: true, ownerId: true, type: true, title: true, location: true, landmark: true, locationLink: true, hostelType: true, ownerName: true, ownerPhone: true, rejected: true, pgHostel: { select: { id: true } } },
  });
  if (!listing) throw new HttpError(404, 'Listing not found.');
  if (rentalTypeOf(listing.type) !== 'PG/Hostel') fail(400, 'PG Management is only for PG or hostel listings.');
  if (!listing.ownerId) fail(400, 'This listing is not linked to an owner account in the app, so there is no one to use PG Management.');
  const now = new Date();
  const pg = listing.pgHostel
    ? await prisma.pgHostel.update({ where: { id: listing.pgHostel.id }, data: { approvalStatus: 'approved', reviewedAt: now, reviewNote: null } })
    : await prisma.pgHostel.create({ data: { ownerId: listing.ownerId, ...pgFromListing(listing), approvalStatus: 'approved', reviewedAt: now } });
  await startTrial(pg.id);
  await notifyUser(
    pg.ownerId,
    'PG Management switched on',
    `You can now manage ${pg.name}: rooms, tenants, rent and more. Open it from My Properties or Profile → PG Management.`,
  ).catch(() => undefined);
  res.json({ id: pg.id, propertyId: pg.propertyId, approvalStatus: pg.approvalStatus });
}));

// The caller's PGs, newest first.
router.get('/', h(async (req, res) => {
  const pgs = await prisma.pgHostel.findMany({ where: { ownerId: String(req.user?.id) }, include: { property: { select: listingSelect } }, orderBy: { createdAt: 'desc' } });
  const counts = await pgCounts(pgs.map((p) => p.id));
  const settings = await pgPlanSettings();
  const access = await Promise.all(pgs.map((p) => pgAccess(p, settings)));
  res.json(pgs.map((p, i) => ({ ...pgOut(p), counts: counts(p.id), access: accessOut(access[i]) })));
}));

// A new PG: from one of the caller's PG/Hostel listings ({ propertyId }; the
// one already made for it is returned instead), or on its own with its
// details ({ name, address, … }).
router.post('/', h(async (req, res) => {
  const b = req.body ?? {};
  const ownerId = String(req.user?.id);
  if (text(b.propertyId)) {
    const existing = await prisma.pgHostel.findUnique({ where: { propertyId: String(b.propertyId) }, include: { property: { select: listingSelect } } });
    if (existing) {
      if (existing.ownerId !== ownerId) throw new HttpError(404, 'Listing not found.');
      // Not on earlier: asking again sets it back to not started (the owner
      // then starts the trial or pays on the Plan screen).
      // (A switched-off one stays off until admin switches it on.)
      if (existing.approvalStatus === 'rejected' && b.request) {
        const again = await prisma.pgHostel.update({ where: { id: existing.id }, data: { approvalStatus: 'pending', requestedAt: new Date(), reviewedAt: null, reviewNote: null }, include: { property: { select: listingSelect } } });
        res.json(pgOut(again));
        return;
      }
      res.json(pgOut(existing));
      return;
    }
    const listing = await linkableListing(req, b.propertyId);
    const created = await prisma.pgHostel.create({
      data: {
        ownerId,
        ...pgFromListing(listing),
        // Opens once the owner starts the free trial or pays for a plan.
        approvalStatus: 'pending',
        requestedAt: new Date(),
      },
      include: { property: { select: listingSelect } },
    });
    res.status(201).json(pgOut(created));
    return;
  }
  const created = await prisma.pgHostel.create({
    data: { ownerId, ...(pgDetails(b, false) as any), approvalStatus: 'pending', requestedAt: new Date() },
    include: { property: { select: listingSelect } },
  });
  res.status(201).json(pgOut(created));
}));

// The PG made for one of the caller's listings, if there is one.
router.get('/by-property/:listingId', h(async (req, res) => {
  const pg = await prisma.pgHostel.findUnique({ where: { propertyId: String(req.params.listingId) }, include: { property: { select: listingSelect } } });
  if (!pg || pg.ownerId !== req.user?.id) throw new HttpError(404, 'No PG Management for this listing yet.');
  res.json(pgOut(pg));
}));

router.get('/:pgId', h(async (req, res) => {
  const pg = await ownPg(req);
  res.json({ ...pgOut(pg), access: accessOut(pg.access) });
}));

// ---------------------------------------------------------------------------
// Admin: approving PG Management (admin panel → Properties → PG Management).
// Declared in the router before use, but the paths start with /admin so they
// never meet the owner's /:pgId routes (which also require ownership).
// ---------------------------------------------------------------------------

// PG details tenants are told about when they change.
const DETAIL_NAMES: Record<string, string> = {
  name: 'name', address: 'address', landmark: 'landmark', locationLink: 'map link', hostelType: 'PG type',
  contactName: 'contact person', contactPhone: 'contact number', gateTimings: 'gate timings', foodIncluded: 'food',
  rules: 'house rules', noticeDays: 'notice period',
};

// Edit the PG's details. { propertyId: id } links one of the caller's PG
// listings (its vacant beds then follow this PG); { propertyId: null }
// unlinks it. Nothing recorded in the PG changes either way.
router.patch('/:pgId', h(async (req, res) => {
  const pg = await ownPg(req);
  const b = req.body ?? {};
  if ((b.terms !== undefined || b.termsOwnerSign !== undefined) && !pg.access.features.terms) fail(403, featureOffMessage(pg.access, 'terms'));
  const data = pgDetails(b, true);
  // Terms: a new version (dated now) only when the words change, and the
  // owner signs every new version. { termsOwnerSign } alone signs the saved
  // terms as they are (terms written before signing existed).
  if (data.terms !== undefined) {
    if ((data.terms || null) === (pg.terms || null)) {
      delete data.terms;
      delete data.termsUpdatedAt;
    } else if (!data.terms) {
      data.termsOwnerSign = null;
      data.termsOwnerSignedAt = null;
    } else {
      data.termsOwnerSign = signature(b.termsOwnerSign, 'owner');
      data.termsOwnerSignedAt = new Date();
    }
  }
  if (b.termsOwnerSign !== undefined && data.termsOwnerSign === undefined) {
    if (!pg.terms) fail(400, 'Write the terms first.');
    data.termsOwnerSign = signature(b.termsOwnerSign, 'owner');
    data.termsOwnerSignedAt = new Date();
  }
  if (b.propertyId !== undefined) {
    data.propertyId = b.propertyId === null || b.propertyId === '' ? null : (await linkableListing(req, b.propertyId, pg.id)).id;
  }
  const updated = await prisma.pgHostel.update({ where: { id: pg.id }, data, include: { property: { select: listingSelect } } });
  if (data.propertyId) await syncOccupancy(pg.id);
  // Tenants on the app are told when the terms change.
  if (data.terms) {
    await tellCurrentTenants(pg.id, `Terms updated at ${updated.name}`, 'Your PG has updated its terms and conditions. Please read and sign them.', 'terms');
  }
  // Other details tenants rely on.
  const changedDetails = Object.entries(DETAIL_NAMES)
    .filter(([k]) => data[k] !== undefined && String(data[k] ?? '') !== String((pg as any)[k] ?? ''))
    .map(([, label]) => label);
  if (changedDetails.length) {
    await tellCurrentTenants(pg.id, `Updates at ${updated.name}`, `Your PG changed its ${changedDetails.join(', ')}. See PG Details in My PG.`);
  }
  res.json(pgOut(updated));
}));

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

router.get('/:pgId/summary', h(async (req, res) => {
  const property = await ownPg(req);
  const pid = property.id;
  await ensureDues(pid);
  const now = today();
  const month = monthOf(now);
  const range = monthRange(month);
  const [floors, rooms, beds, occupiedBeds, active, onNotice, sharing, dues, collected, expenses, attendance, openComplaints, visitorsInside] = await Promise.all([
    prisma.pgFloor.count({ where: { pgId: pid } }),
    prisma.pgRoom.count({ where: { pgId: pid } }),
    prisma.pgBed.count({ where: { pgId: pid } }),
    prisma.pgBed.count({ where: { pgId: pid, tenants: { some: { status: { in: CURRENT } } } } }),
    prisma.pgTenant.count({ where: { pgId: pid, status: 'active' } }),
    prisma.pgTenant.count({ where: { pgId: pid, status: 'notice' } }),
    prisma.pgRoom.groupBy({ by: ['sharing'], where: { pgId: pid }, _count: { _all: true }, orderBy: { sharing: 'asc' } }),
    prisma.pgRentDue.findMany({ where: { pgId: pid, month, status: { not: 'waived' } }, select: { amount: true, paidAmount: true, status: true, dueDate: true } }),
    prisma.pgPayment.aggregate({ where: { pgId: pid, paidOn: range }, _sum: { amount: true } }),
    prisma.pgExpense.aggregate({ where: { pgId: pid, spentOn: range }, _sum: { amount: true } }),
    prisma.pgAttendance.groupBy({ by: ['status'], where: { pgId: pid, date: now }, _count: { _all: true } }),
    prisma.pgComplaint.count({ where: { pgId: pid, status: { not: 'resolved' } } }),
    prisma.pgVisitor.count({ where: { pgId: pid, outTime: null, inTime: istDayRange(now) } }),
  ]);
  const overdueAll = await prisma.pgRentDue.count({ where: { pgId: pid, status: { in: ['pending', 'partial'] }, dueDate: { lt: new Date(`${now}T00:00:00.000Z`) } } });
  const marked = Object.fromEntries(attendance.map((a) => [a.status, a._count._all]));
  const markedTotal = attendance.reduce((n, a) => n + a._count._all, 0);
  const plan = runningPlan(property);
  res.json({
    property: { id: pid, title: property.title, location: property.location, image: property.images?.[0] ?? null },
    pg: pgOut(property),
    setup: floors > 0,
    floors,
    rooms,
    beds,
    occupiedBeds,
    vacantBeds: beds - occupiedBeds,
    tenants: active + onNotice,
    onNotice,
    sharing: sharing.map((s) => ({ sharing: s.sharing, rooms: s._count._all })),
    rent: {
      month,
      expected: dues.reduce((n, d) => n + d.amount, 0),
      collectedForMonth: dues.reduce((n, d) => n + d.paidAmount, 0),
      pending: dues.reduce((n, d) => n + balanceOf(d), 0),
      receivedThisMonth: collected._sum.amount ?? 0,
      overdueCount: overdueAll,
    },
    expensesThisMonth: expenses._sum.amount ?? 0,
    attendanceToday: { present: marked.present ?? 0, absent: marked.absent ?? 0, leave: marked.leave ?? 0, unmarked: Math.max(0, active + onNotice - markedTotal) },
    openComplaints,
    visitorsInside,
    plan: plan ? { name: plan.name, maxRooms: plan.maxRooms, maxBeds: plan.maxBeds } : null,
    // PG Management plan: trial, plan or ended (read-only), limits, features.
    access: accessOut(property.access),
  });
}));

// ---------------------------------------------------------------------------
// Floors, rooms and beds
// ---------------------------------------------------------------------------

// First-time setup: all floors and their rooms in one go.
// { floors: [{ name?, rooms: [{ roomNo, sharing, rent }] }] }, ground floor first.
router.post('/:pgId/setup', h(async (req, res) => {
  const property = await ownPg(req);
  if (await prisma.pgFloor.count({ where: { pgId: property.id } })) fail(409, 'This PG is already set up. Add floors and rooms from Floors & Rooms.');
  const floorsIn = Array.isArray(req.body?.floors) ? req.body.floors : [];
  if (!floorsIn.length || floorsIn.length > 50) fail(400, 'Please add between 1 and 50 floors.');
  const floors: { id: string; pgId: string; number: number; name: string }[] = [];
  const rooms: { id: string; pgId: string; floorId: string; roomNo: string; sharing: number; rent: number }[] = [];
  const beds: { pgId: string; roomId: string; label: string }[] = [];
  const seen = new Set<string>();
  floorsIn.forEach((f: any, number: number) => {
    const floorId = crypto.randomUUID();
    floors.push({ id: floorId, pgId: property.id, number, name: text(f?.name, 40) ?? floorName(number) });
    const roomsIn = Array.isArray(f?.rooms) ? f.rooms : [];
    if (roomsIn.length > 300) fail(400, 'A floor can have at most 300 rooms.');
    for (const r of roomsIn) {
      const roomNo = requireText(r?.roomNo, 'a room number', 20);
      if (seen.has(roomNo.toLowerCase())) fail(400, `Room ${roomNo} is entered twice.`);
      seen.add(roomNo.toLowerCase());
      const sharing = intIn(r?.sharing, 1, MAX_SHARING, 'Sharing');
      const roomId = crypto.randomUUID();
      rooms.push({ id: roomId, pgId: property.id, floorId, roomNo, sharing, rent: money(r?.rent ?? 0, `rent for room ${roomNo}`) });
      for (let i = 0; i < sharing; i += 1) beds.push({ pgId: property.id, roomId, label: BED_LABELS[i] });
    }
  });
  if (!rooms.length) fail(400, 'Please add at least one room.');
  await checkPlanRoom(property, rooms.length, beds.length);
  await prisma.$transaction([
    prisma.pgFloor.createMany({ data: floors }),
    prisma.pgRoom.createMany({ data: rooms }),
    prisma.pgBed.createMany({ data: beds }),
  ]);
  await syncOccupancy(property.id);
  res.status(201).json({ floors: floors.length, rooms: rooms.length, beds: beds.length });
}));

router.get('/:pgId/floors', h(async (req, res) => {
  const property = await ownPg(req);
  const floors = await prisma.pgFloor.findMany({
    where: { pgId: property.id },
    orderBy: { number: 'asc' },
    include: {
      rooms: {
        orderBy: { roomNo: 'asc' },
        include: {
          beds: {
            orderBy: { label: 'asc' },
            include: {
              tenants: { where: { status: { in: CURRENT } }, select: { id: true, name: true, phone: true, status: true, photo: true, rent: true } },
              visitors: { where: { outTime: null }, select: { id: true, guestName: true, guestPhone: true, inTime: true }, take: 1 },
            },
          },
        },
      },
    },
  });
  res.json(floors.map((f) => ({
    id: f.id,
    number: f.number,
    name: f.name,
    rooms: f.rooms
      .map((r) => ({
        id: r.id,
        roomNo: r.roomNo,
        sharing: r.sharing,
        rent: r.rent,
        beds: r.beds.map((b) => ({ id: b.id, label: b.label, tenant: b.tenants[0] ?? null, guest: b.visitors[0] ?? null })),
      }))
      .sort((a, b) => a.roomNo.localeCompare(b.roomNo, undefined, { numeric: true })),
  })));
}));

router.post('/:pgId/floors', h(async (req, res) => {
  const property = await ownPg(req);
  const last = await prisma.pgFloor.findFirst({ where: { pgId: property.id }, orderBy: { number: 'desc' } });
  const number = last ? last.number + 1 : 0;
  const floor = await prisma.pgFloor.create({ data: { pgId: property.id, number, name: text(req.body?.name, 40) ?? floorName(number) } });
  res.status(201).json(floor);
}));

router.patch('/:pgId/floors/:floorId', h(async (req, res) => {
  const property = await ownPg(req);
  const floor = await prisma.pgFloor.findFirst({ where: { id: String(req.params.floorId), pgId: property.id } });
  if (!floor) throw new HttpError(404, 'Floor not found.');
  const updated = await prisma.pgFloor.update({ where: { id: floor.id }, data: { name: requireText(req.body?.name, 'a floor name', 40) } });
  res.json(updated);
}));

router.delete('/:pgId/floors/:floorId', h(async (req, res) => {
  const property = await ownPg(req);
  const floor = await prisma.pgFloor.findFirst({ where: { id: String(req.params.floorId), pgId: property.id } });
  if (!floor) throw new HttpError(404, 'Floor not found.');
  const occupied = await prisma.pgBed.count({ where: { room: { floorId: floor.id }, tenants: { some: { status: { in: CURRENT } } } } });
  if (occupied) fail(409, `${occupied} bed(s) on ${floor.name} have tenants. Move or check them out first.`);
  await prisma.pgFloor.delete({ where: { id: floor.id } });
  await syncOccupancy(property.id);
  res.json({ ok: true });
}));

router.post('/:pgId/rooms', h(async (req, res) => {
  const property = await ownPg(req);
  const floor = await prisma.pgFloor.findFirst({ where: { id: String(req.body?.floorId ?? ''), pgId: property.id } });
  if (!floor) throw new HttpError(400, 'Please choose a floor.');
  const roomNo = requireText(req.body?.roomNo, 'a room number', 20);
  const sharing = intIn(req.body?.sharing, 1, MAX_SHARING, 'Sharing');
  const rent = money(req.body?.rent ?? 0, 'rent');
  if (await prisma.pgRoom.findFirst({ where: { pgId: property.id, roomNo: { equals: roomNo, mode: 'insensitive' } } })) fail(409, `Room ${roomNo} already exists.`);
  await checkPlanRoom(property, 1, sharing);
  const room = await prisma.pgRoom.create({
    data: {
      pgId: property.id, floorId: floor.id, roomNo, sharing, rent,
      beds: { create: Array.from({ length: sharing }, (_, i) => ({ pgId: property.id, label: BED_LABELS[i] })) },
    },
  });
  await syncOccupancy(property.id);
  res.status(201).json(room);
}));

// Changing sharing adds beds, or removes empty ones (never one with a tenant).
router.patch('/:pgId/rooms/:roomId', h(async (req, res) => {
  const property = await ownPg(req);
  const room = await prisma.pgRoom.findFirst({
    where: { id: String(req.params.roomId), pgId: property.id },
    include: { beds: { orderBy: { label: 'asc' }, include: { tenants: { where: { status: { in: CURRENT } }, select: { id: true } } } } },
  });
  if (!room) throw new HttpError(404, 'Room not found.');
  const data: { roomNo?: string; rent?: number; floorId?: string; sharing?: number } = {};
  if (req.body?.roomNo !== undefined) {
    data.roomNo = requireText(req.body.roomNo, 'a room number', 20);
    const clash = await prisma.pgRoom.findFirst({ where: { pgId: property.id, roomNo: { equals: data.roomNo, mode: 'insensitive' }, id: { not: room.id } } });
    if (clash) fail(409, `Room ${data.roomNo} already exists.`);
  }
  if (req.body?.rent !== undefined) data.rent = money(req.body.rent, 'rent');
  if (req.body?.floorId !== undefined) {
    const floor = await prisma.pgFloor.findFirst({ where: { id: String(req.body.floorId), pgId: property.id } });
    if (!floor) throw new HttpError(400, 'Please choose a floor.');
    data.floorId = floor.id;
  }
  let addLabels: string[] = [];
  let removeIds: string[] = [];
  if (req.body?.sharing !== undefined) {
    const sharing = intIn(req.body.sharing, 1, MAX_SHARING, 'Sharing');
    data.sharing = sharing;
    const have = room.beds.length;
    if (sharing > have) {
      const used = new Set(room.beds.map((b) => b.label));
      addLabels = BED_LABELS.split('').filter((l) => !used.has(l)).slice(0, sharing - have);
      await checkPlanRoom(property, 0, addLabels.length);
    } else if (sharing < have) {
      const empty = room.beds.filter((b) => !b.tenants.length).reverse();
      if (empty.length < have - sharing) fail(409, `Only ${empty.length} bed(s) in room ${room.roomNo} are empty. Move tenants out first.`);
      removeIds = empty.slice(0, have - sharing).map((b) => b.id);
    }
  }
  await prisma.$transaction([
    ...(removeIds.length ? [prisma.pgBed.deleteMany({ where: { id: { in: removeIds } } })] : []),
    ...(addLabels.length ? [prisma.pgBed.createMany({ data: addLabels.map((label) => ({ pgId: property.id, roomId: room.id, label })) })] : []),
    prisma.pgRoom.update({ where: { id: room.id }, data }),
  ]);
  if (data.roomNo) {
    await prisma.pgTenant.updateMany({ where: { bed: { roomId: room.id }, status: { in: CURRENT } }, data: { roomNo: data.roomNo } });
    if (data.roomNo !== room.roomNo) {
      const inRoom = await prisma.pgTenant.findMany({ where: { bed: { roomId: room.id }, status: { in: CURRENT }, userId: { not: null } }, select: { id: true, userId: true } });
      for (const t of inRoom) await tellTenant(t, `Room number changed at ${property.title}`, `Room ${room.roomNo} is now called Room ${data.roomNo}. Nothing else changes.`);
    }
  }
  await syncOccupancy(property.id);
  res.json({ ok: true });
}));

router.delete('/:pgId/rooms/:roomId', h(async (req, res) => {
  const property = await ownPg(req);
  const room = await prisma.pgRoom.findFirst({ where: { id: String(req.params.roomId), pgId: property.id } });
  if (!room) throw new HttpError(404, 'Room not found.');
  const occupied = await prisma.pgBed.count({ where: { roomId: room.id, tenants: { some: { status: { in: CURRENT } } } } });
  if (occupied) fail(409, `Room ${room.roomNo} has tenants. Move or check them out first.`);
  await prisma.pgRoom.delete({ where: { id: room.id } });
  await syncOccupancy(property.id);
  res.json({ ok: true });
}));

router.get('/:pgId/beds/vacant', h(async (req, res) => {
  const property = await ownPg(req);
  const beds = await prisma.pgBed.findMany({
    where: { pgId: property.id, tenants: { none: { status: { in: CURRENT } } } },
    include: { room: { include: { floor: true } }, visitors: { where: { outTime: null }, select: { id: true, guestName: true }, take: 1 } },
  });
  res.json(beds
    .map((b) => ({
      id: b.id, label: b.label, roomId: b.roomId, roomNo: b.room.roomNo, sharing: b.room.sharing, rent: b.room.rent, floorName: b.room.floor.name, floorNumber: b.room.floor.number,
      // A guest staying in it till they are marked out.
      guest: b.visitors[0] ?? null,
    }))
    .sort((a, b) => a.floorNumber - b.floorNumber || a.roomNo.localeCompare(b.roomNo, undefined, { numeric: true }) || a.label.localeCompare(b.label)));
}));

// ---------------------------------------------------------------------------
// Tenants
// ---------------------------------------------------------------------------

router.get('/:pgId/tenants', h(async (req, res) => {
  const property = await ownPg(req);
  await ensureDues(property.id);
  const status = String(req.query.status ?? 'current');
  const q = text(req.query.q, 50);
  const tenants = await prisma.pgTenant.findMany({
    where: {
      pgId: property.id,
      ...(status === 'exited' ? { status: 'exited' } : status === 'all' ? {} : { status: { in: CURRENT } }),
      ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' as const } }, { phone: { contains: q } }, { roomNo: { contains: q, mode: 'insensitive' as const } }] } : {}),
    },
    include: tenantInclude,
    orderBy: status === 'exited' ? { exitDate: 'desc' } : { name: 'asc' },
    take: 500,
  });
  const balances = await prisma.pgRentDue.findMany({
    where: { tenantId: { in: tenants.map((t) => t.id) }, status: { in: ['pending', 'partial'] } },
    select: { tenantId: true, amount: true, paidAmount: true, status: true },
  });
  const owed = new Map<string, number>();
  for (const d of balances) owed.set(d.tenantId, (owed.get(d.tenantId) ?? 0) + balanceOf(d));
  res.json(tenants.map((t) => ({ ...tenantOut(t), balance: owed.get(t.id) ?? 0 })));
}));

router.post('/:pgId/tenants', h(async (req, res) => {
  const property = await ownPg(req);
  const b = req.body ?? {};
  const name = requireText(b.name, 'the full name', 80);
  const mobile = phone(b.phone);
  const bed = await vacantBed(property.id, b.bedId);
  const joinDate = day(b.joinDate, 'joining date');
  const rent = money(b.rent ?? bed.room.rent, 'monthly rent');
  const deposit = money(b.deposit ?? 0, 'security deposit');
  const dueDay = b.dueDay === undefined || b.dueDay === '' ? property.defaultDueDay : intIn(b.dueDay, 1, 28, 'Rent due day');
  const idType = text(b.idNumber) ? oneOf(b.idType ?? 'Aadhaar', ID_TYPES, 'ID type') : null;
  const idNumberMasked = idType ? maskId(idType, b.idNumber) : null;
  const dup = await prisma.pgTenant.findFirst({ where: { pgId: property.id, phone: mobile, status: { in: CURRENT } } });
  if (dup) fail(409, `${dup.name} with this mobile number is already a tenant here.`);
  const { maxTenants } = property.access.limits;
  if (maxTenants != null) {
    const staying = await prisma.pgTenant.count({ where: { pgId: property.id, status: { in: CURRENT } } });
    if (staying + 1 > maxTenants) fail(402, limitMessage(property.access, 'tenants', maxTenants, staying + 1));
  }
  const tenant = await prisma.pgTenant.create({
    data: {
      pgId: property.id,
      bedId: bed.id,
      roomNo: bed.room.roomNo,
      bedLabel: bed.label,
      name,
      phone: mobile,
      photo: photoUrl(b.photo),
      idType,
      idNumberMasked,
      idProofs: (await validPrivateKeys(property.id, b.idProofs)) ?? fail(400, 'The ID proof photos could not be saved. Please add them again.'),
      emergencyName: text(b.emergencyName, 80),
      emergencyPhone: optionalPhone(b.emergencyPhone, 'a valid emergency contact number'),
      joinDate,
      rent,
      deposit,
      dueDay,
      note: text(b.note, 500),
    },
    include: tenantInclude,
  });
  await ensureDues(property.id, tenant.id);
  await syncOccupancy(property.id);
  await tellNumber(mobile, `Welcome to ${property.title}`, `You were added as a tenant (Room ${bed.room.roomNo}, Bed ${bed.label}). Open Profile → My PG to see your rent, agreement and more.`);
  res.status(201).json(tenantOut(tenant));
}));

router.get('/:pgId/tenants/:tenantId', h(async (req, res) => {
  const property = await ownPg(req);
  const tenant = await tenantOf(property.id, req.params.tenantId);
  if (tenant.status !== 'exited') await ensureDues(property.id, tenant.id);
  const [dues, payments, complaints] = await Promise.all([
    prisma.pgRentDue.findMany({ where: { tenantId: tenant.id }, orderBy: { month: 'desc' } }),
    prisma.pgPayment.findMany({ where: { tenantId: tenant.id }, orderBy: [{ paidOn: 'desc' }, { createdAt: 'desc' }], include: { due: { select: { month: true, slot: true, title: true } } } }),
    prisma.pgComplaint.findMany({ where: { tenantId: tenant.id }, orderBy: { createdAt: 'desc' }, take: 20 }),
  ]);
  const balance = dues.reduce((n, d) => n + balanceOf(d), 0);
  res.json({
    ...tenantOut(tenant),
    balance,
    totalPaid: payments.reduce((n, p) => n + p.amount, 0),
    dues: dues.map(dueOut),
    payments: payments.map(paymentOut),
    complaints,
    // What this PG's plan includes, so the screen shows only those parts.
    planFeatures: property.access.features,
  });
}));

router.patch('/:pgId/tenants/:tenantId', h(async (req, res) => {
  const property = await ownPg(req);
  const tenant = await tenantOf(property.id, req.params.tenantId);
  const b = req.body ?? {};
  if (tenant.status === 'exited') {
    if (Object.keys(b).some((k) => k !== 'note')) fail(409, 'This tenant has left. Only the note can be changed.');
    await prisma.pgTenant.update({ where: { id: tenant.id }, data: { note: text(b.note, 500) } });
    res.json(tenantOut(await tenantOf(property.id, tenant.id)));
    return;
  }
  const data: Record<string, unknown> = {};
  if (b.name !== undefined) data.name = requireText(b.name, 'the full name', 80);
  if (b.phone !== undefined) {
    data.phone = phone(b.phone);
    const dup = await prisma.pgTenant.findFirst({ where: { pgId: property.id, phone: data.phone as string, status: { in: CURRENT }, id: { not: tenant.id } } });
    if (dup) fail(409, `${dup.name} with this mobile number is already a tenant here.`);
    // Another number is another person: whoever confirmed the old one no
    // longer sees this stay, and the new number's account is asked afresh.
    if (data.phone !== tenant.phone) Object.assign(data, { userId: null, linkedAt: null, declinedUserId: null });
  }
  if (b.photo !== undefined) data.photo = photoUrl(b.photo);
  if (b.idNumber !== undefined) {
    const idType = text(b.idNumber) ? oneOf(b.idType ?? tenant.idType ?? 'Aadhaar', ID_TYPES, 'ID type') : null;
    data.idType = idType;
    data.idNumberMasked = idType ? maskId(idType, b.idNumber) : null;
  }
  let droppedProofs: string[] = [];
  if (b.idProofs !== undefined) {
    const kept = (await validPrivateKeys(property.id, b.idProofs)) ?? fail(400, 'The ID proof photos could not be saved. Please add them again.');
    data.idProofs = kept;
    droppedProofs = tenant.idProofs.filter((k) => !kept.includes(k));
  }
  if (b.emergencyName !== undefined) data.emergencyName = text(b.emergencyName, 80);
  if (b.emergencyPhone !== undefined) data.emergencyPhone = optionalPhone(b.emergencyPhone, 'a valid emergency contact number');
  if (b.deposit !== undefined) data.deposit = money(b.deposit, 'security deposit');
  if (b.dueDay !== undefined) data.dueDay = intIn(b.dueDay, 1, 28, 'Rent due day');
  if (b.note !== undefined) data.note = text(b.note, 500);
  if (b.rent !== undefined) data.rent = money(b.rent, 'monthly rent');
  let rebuildDues = false;
  if (b.joinDate !== undefined) {
    const joinDate = day(b.joinDate, 'joining date');
    if (dayText(joinDate) !== dayText(tenant.joinDate)) {
      if (await prisma.pgPayment.count({ where: { tenantId: tenant.id } })) fail(409, 'Payments are already recorded, so the joining date cannot change.');
      data.joinDate = joinDate;
      rebuildDues = true;
    }
  }
  if (b.bedId !== undefined && b.bedId !== tenant.bedId) {
    const bed = await vacantBed(property.id, b.bedId);
    data.bedId = bed.id;
    data.roomNo = bed.room.roomNo;
    data.bedLabel = bed.label;
  }
  await prisma.pgTenant.update({ where: { id: tenant.id }, data });
  await removePrivateFiles(property.id, droppedProofs);
  if (rebuildDues) {
    await prisma.pgRentDue.deleteMany({ where: { tenantId: tenant.id, slot: 'rent' } });
  } else if (data.rent !== undefined || data.dueDay !== undefined) {
    // This month on, while nothing is paid towards them, rent follows the change.
    const unpaid = await prisma.pgRentDue.findMany({ where: { tenantId: tenant.id, slot: 'rent', status: 'pending', paidAmount: 0, month: { gte: monthOf(today()) } } });
    for (const d of unpaid) {
      const isJoinMonth = d.month === monthOf(dayText(tenant.joinDate));
      await prisma.pgRentDue.update({
        where: { id: d.id },
        data: {
          ...(data.rent !== undefined ? { amount: data.rent as number } : {}),
          ...(data.dueDay !== undefined && !isJoinMonth ? { dueDate: dueDateFor(d.month, data.dueDay as number) } : {}),
        },
      });
    }
  }
  await ensureDues(property.id, tenant.id);
  if (data.bedId) await syncOccupancy(property.id);
  // Tell the tenant what changed in their stay. A new number is unlinked,
  // so whoever has that number is told instead.
  if (data.phone !== undefined && data.phone !== tenant.phone) {
    await tellNumber(data.phone as string, `Welcome to ${property.title}`, 'Your owner added this number to your stay. Open Profile → My PG to see it.');
  } else {
    const changes: string[] = [];
    if (data.bedId) changes.push(`Your room is now Room ${data.roomNo}, Bed ${data.bedLabel}.`);
    if (data.rent !== undefined && data.rent !== tenant.rent) changes.push(`Monthly rent is now ${rupees(data.rent as number)}.`);
    if (data.dueDay !== undefined && data.dueDay !== tenant.dueDay) changes.push(`Rent is now due on day ${data.dueDay} of the month.`);
    if (data.deposit !== undefined && data.deposit !== tenant.deposit) changes.push(`Security deposit is now ${rupees(data.deposit as number)}.`);
    if (data.joinDate) changes.push(`Joining date is now ${dateWords(data.joinDate as Date)}.`);
    if (data.name !== undefined && data.name !== tenant.name) changes.push(`Your name is now ${data.name}.`);
    if (changes.length) await tellTenant(tenant, `Your stay at ${property.title} was updated`, changes.join(' '), data.rent !== undefined || data.dueDay !== undefined ? 'ledger' : 'stay');
  }
  res.json(tenantOut(await tenantOf(property.id, tenant.id)));
}));

router.post('/:pgId/tenants/:tenantId/notice', h(async (req, res) => {
  const property = await ownPg(req);
  const tenant = await tenantOf(property.id, req.params.tenantId);
  if (tenant.status === 'exited') fail(409, 'This tenant has already left.');
  const lastDay = day(req.body?.lastDay, 'last day');
  if (lastDay < tenant.joinDate) fail(400, 'The last day cannot be before the joining date.');
  await prisma.pgTenant.update({ where: { id: tenant.id }, data: { status: 'notice', lastDay, noticeDate: optionalDay(req.body?.noticeDate, 'notice date') ?? day(today(), 'notice date') } });
  await tellTenant(tenant, `Move-out date at ${property.title}`, `Your owner recorded your notice. Your last day is ${dateWords(lastDay)}.`);
  res.json(tenantOut(await tenantOf(property.id, tenant.id)));
}));

router.delete('/:pgId/tenants/:tenantId/notice', h(async (req, res) => {
  const property = await ownPg(req);
  const tenant = await tenantOf(property.id, req.params.tenantId);
  if (tenant.status !== 'notice') fail(409, 'This tenant is not on notice.');
  await prisma.pgTenant.update({ where: { id: tenant.id }, data: { status: 'active', lastDay: null, noticeDate: null } });
  await tellTenant(tenant, `Notice cancelled at ${property.title}`, 'Your move-out notice was cancelled. You are staying on.');
  res.json(tenantOut(await tenantOf(property.id, tenant.id)));
}));

// What leaving on `exitDate` comes to: rent owed to then, against the deposit.
router.get('/:pgId/tenants/:tenantId/settlement', h(async (req, res) => {
  const property = await ownPg(req);
  const tenant = await tenantOf(property.id, req.params.tenantId);
  if (tenant.status === 'exited') fail(409, 'This tenant has already left.');
  await ensureDues(property.id, tenant.id);
  const exitDate = optionalDay(req.query.exitDate, 'last day') ?? tenant.lastDay ?? day(today(), 'last day');
  const owed = await owedThrough(tenant, monthOf(dayText(exitDate)));
  res.json({
    exitDate: dayText(exitDate),
    owed,
    deposit: tenant.deposit,
    depositRefund: Math.max(0, tenant.deposit - owed),
    dueFromTenant: Math.max(0, owed - tenant.deposit),
  });
}));

// Checks the tenant out and frees the bed. Rent owed is taken from the deposit
// first (recorded as 'deposit' payments); the rest is refunded. The owner may
// refund less (damages and so on), never more than the deposit.
router.post('/:pgId/tenants/:tenantId/checkout', h(async (req, res) => {
  const property = await ownPg(req);
  const tenant = await tenantOf(property.id, req.params.tenantId);
  if (tenant.status === 'exited') fail(409, 'This tenant has already left.');
  const exitDate = day(req.body?.exitDate, 'last day');
  if (exitDate < tenant.joinDate) fail(400, 'The last day cannot be before the joining date.');
  const reason = text(req.body?.reason, 200);
  await ensureDues(property.id, tenant.id);
  const owedBefore = await owedThrough(tenant, monthOf(dayText(exitDate)));
  const suggestedRefund = Math.max(0, tenant.deposit - owedBefore);
  const depositRefund = req.body?.depositRefund === undefined || req.body?.depositRefund === '' ? suggestedRefund : money(req.body.depositRefund, 'deposit refund');
  if (depositRefund > tenant.deposit) fail(400, `The refund cannot be more than the deposit (${tenant.deposit}).`);

  await prisma.pgTenant.update({ where: { id: tenant.id }, data: { status: 'exited', exitDate, exitReason: reason, depositRefund } });
  // Rent up to the month they leave; anything created for later months goes.
  await ensureDues(property.id, tenant.id);
  await prisma.pgRentDue.deleteMany({ where: { tenantId: tenant.id, slot: 'rent', month: { gt: monthOf(dayText(exitDate)) }, paidAmount: 0 } });

  // Settled today, even when the last day is still to come.
  const settledOn = dayText(exitDate) < today() ? exitDate : day(today(), 'date');
  let fromDeposit = Math.round((tenant.deposit - depositRefund) * 100) / 100;
  const unpaid = await prisma.pgRentDue.findMany({ where: { tenantId: tenant.id, status: { in: ['pending', 'partial'] } }, orderBy: [{ dueDate: 'asc' }, { month: 'asc' }] });
  for (const due of unpaid) {
    if (fromDeposit <= 0) break;
    const take = Math.min(fromDeposit, balanceOf(due));
    if (take <= 0) continue;
    await prisma.pgPayment.create({
      data: { pgId: property.id, tenantId: tenant.id, dueId: due.id, amount: take, method: 'deposit', paidOn: settledOn, receiptNo: await nextReceiptNo(property.id), note: 'Adjusted from security deposit', recordedById: req.user?.id },
    });
    await recomputeDue(due.id);
    fromDeposit = Math.round((fromDeposit - take) * 100) / 100;
  }
  const left = await prisma.pgRentDue.findMany({ where: { tenantId: tenant.id } });
  const settlementDue = left.reduce((n, d) => n + balanceOf(d), 0);
  await prisma.pgTenant.update({ where: { id: tenant.id }, data: { settlementDue } });
  await syncOccupancy(property.id);
  await tellTenant(
    tenant,
    `Moved out of ${property.title}`,
    `Your stay ended on ${dateWords(exitDate)}. Deposit refund: ${rupees(depositRefund)}.${settlementDue > 0 ? ` Still to pay: ${rupees(settlementDue)}.` : ''}`,
    'ledger',
  );
  res.json(tenantOut(await tenantOf(property.id, tenant.id)));
}));

// ---------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------

const ATTENDANCE = ['present', 'absent', 'leave'] as const;

// Everyone staying on that day, with their mark if there is one.
router.get('/:pgId/attendance', h(async (req, res) => {
  const property = await ownPg(req);
  const date = dayParam(req.query.date);
  const onDay = new Date(`${date}T00:00:00.000Z`);
  const [tenants, marks] = await Promise.all([
    prisma.pgTenant.findMany({
      where: { pgId: property.id, joinDate: { lte: onDay }, OR: [{ exitDate: null }, { exitDate: { gte: onDay } }] },
      include: tenantInclude,
      orderBy: { name: 'asc' },
    }),
    prisma.pgAttendance.findMany({ where: { pgId: property.id, date } }),
  ]);
  const markOf = new Map(marks.map((m) => [m.tenantId, m]));
  const list = tenants.map((t) => {
    const mark = markOf.get(t.id);
    return {
      tenantId: t.id, name: t.name, photo: t.photo, roomNo: t.bed?.room?.roomNo ?? t.roomNo, bedLabel: t.bed?.label ?? t.bedLabel,
      status: mark?.status ?? null,
      // Marked by the tenant in their own app.
      byTenant: !!mark && !!t.userId && mark.markedById === t.userId,
    };
  });
  res.json({
    date,
    tenants: list,
    counts: {
      present: list.filter((t) => t.status === 'present').length,
      absent: list.filter((t) => t.status === 'absent').length,
      leave: list.filter((t) => t.status === 'leave').length,
      unmarked: list.filter((t) => !t.status).length,
    },
  });
}));

// { date, marks: [{ tenantId, status: present | absent | leave | null }] }
router.put('/:pgId/attendance', h(async (req, res) => {
  const property = await ownPg(req);
  const date = dayText(day(req.body?.date, 'date'));
  if (date > today()) fail(400, 'Attendance cannot be marked for a future day.');
  const marks = Array.isArray(req.body?.marks) ? req.body.marks : [];
  if (!marks.length || marks.length > 1000) fail(400, 'Nothing to save.');
  const ids = [...new Set(marks.map((m: any) => String(m?.tenantId)))] as string[];
  const found = await prisma.pgTenant.count({ where: { pgId: property.id, id: { in: ids } } });
  if (found !== ids.length) fail(400, 'Some tenants were not found. Please refresh and try again.');
  // Marks left as they were keep who made them, so a tenant's own mark stays theirs.
  const beforeMarks = new Map((await prisma.pgAttendance.findMany({ where: { pgId: property.id, date } })).map((m) => [m.tenantId, m]));
  const before = new Map([...beforeMarks].map(([id, m]) => [id, m.status]));
  const changed = marks.filter((m: any) => (before.get(String(m.tenantId)) ?? null) !== (m.status || null));
  const ops = changed.map((m: any) => {
    const tenantId = String(m.tenantId);
    if (m.status === null || m.status === '') return prisma.pgAttendance.deleteMany({ where: { tenantId, date } });
    const status = oneOf(m.status, ATTENDANCE, 'attendance');
    return prisma.pgAttendance.upsert({
      where: { tenantId_date: { tenantId, date } },
      create: { pgId: property.id, tenantId, date, status, markedById: req.user?.id },
      update: { status, markedById: req.user?.id },
    });
  });
  await prisma.$transaction(ops);
  // A tenant is told when marked absent or on leave, and when their own mark
  // is changed or removed (marking everyone present every day is not news).
  if (changed.length) {
    const people = await prisma.pgTenant.findMany({ where: { id: { in: changed.map((m: any) => String(m.tenantId)) }, userId: { not: null } }, select: { id: true, userId: true } });
    const WORDS: Record<string, string> = { present: 'present', absent: 'absent', leave: 'on leave' };
    for (const t of people) {
      const m = changed.find((x: any) => String(x.tenantId) === t.id);
      const status = m?.status || null;
      const was = beforeMarks.get(t.id);
      const theirs = !!was && was.markedById === t.userId;
      if (status === 'absent' || status === 'leave' || theirs) {
        await tellTenant(t, `Attendance on ${dateWords(date)}`, status ? `Your owner marked you ${WORDS[status]} on ${dateWords(date)}.` : `Your owner cleared your attendance for ${dateWords(date)}.`, 'attendance');
      }
    }
  }
  res.json({ ok: true, saved: marks.length });
}));

// One tenant's month, for the tenant's Attendance tab.
router.get('/:pgId/tenants/:tenantId/attendance', h(async (req, res) => {
  const property = await ownPg(req);
  const tenant = await tenantOf(property.id, req.params.tenantId);
  const month = monthParam(req.query.month);
  const marks = await prisma.pgAttendance.findMany({ where: { tenantId: tenant.id, date: { startsWith: month } }, orderBy: { date: 'asc' } });
  res.json({
    month,
    days: marks.map((m) => ({ date: m.date, status: m.status })),
    counts: {
      present: marks.filter((m) => m.status === 'present').length,
      absent: marks.filter((m) => m.status === 'absent').length,
      leave: marks.filter((m) => m.status === 'leave').length,
    },
  });
}));

// ---------------------------------------------------------------------------
// Rent and payments
// ---------------------------------------------------------------------------

const PAY_METHODS = ['cash', 'upi', 'online', 'bank'] as const;
const dueTenantInclude = { tenant: { include: { bed: { include: { room: true } } } } } as const;

router.get('/:pgId/dues', h(async (req, res) => {
  const property = await ownPg(req);
  await ensureDues(property.id);
  const month = monthParam(req.query.month);
  const dues = await prisma.pgRentDue.findMany({ where: { pgId: property.id, month }, include: dueTenantInclude, orderBy: { dueDate: 'asc' } });
  const out = dues.map(dueOut).sort((a, b) => Number(b.overdue) - Number(a.overdue) || (a.tenant?.name ?? '').localeCompare(b.tenant?.name ?? ''));
  const counted = out.filter((d) => d.status !== 'waived');
  res.json({
    month,
    dues: out,
    totals: {
      expected: counted.reduce((n, d) => n + d.amount, 0),
      collected: counted.reduce((n, d) => n + d.paidAmount, 0),
      pending: counted.reduce((n, d) => n + d.balance, 0),
      overdue: out.filter((d) => d.overdue).length,
      paid: out.filter((d) => d.status === 'paid').length,
    },
  });
}));

// Every unpaid month across all months, oldest first.
router.get('/:pgId/dues/unpaid', h(async (req, res) => {
  const property = await ownPg(req);
  await ensureDues(property.id);
  const dues = await prisma.pgRentDue.findMany({ where: { pgId: property.id, status: { in: ['pending', 'partial'] } }, include: dueTenantInclude, orderBy: [{ dueDate: 'asc' }] });
  res.json(dues.map(dueOut));
}));

// The last 12 months: rent expected against collected.
router.get('/:pgId/payments/months', h(async (req, res) => {
  const property = await ownPg(req);
  await ensureDues(property.id);
  const rows = await prisma.pgRentDue.groupBy({
    by: ['month'],
    where: { pgId: property.id, status: { not: 'waived' } },
    _sum: { amount: true, paidAmount: true },
    _count: { _all: true },
    orderBy: { month: 'desc' },
    take: 12,
  });
  res.json(rows.map((r) => ({ month: r.month, expected: r._sum.amount ?? 0, collected: r._sum.paidAmount ?? 0, dues: r._count._all })));
}));

// Payments received in a month, newest first.
router.get('/:pgId/payments', h(async (req, res) => {
  const property = await ownPg(req);
  const month = monthParam(req.query.month);
  const payments = await prisma.pgPayment.findMany({
    where: { pgId: property.id, paidOn: monthRange(month) },
    include: { due: { select: { month: true, slot: true, title: true } }, tenant: { include: { bed: { include: { room: true } } } } },
    orderBy: [{ paidOn: 'desc' }, { createdAt: 'desc' }],
  });
  const byMethod: Record<string, number> = {};
  for (const p of payments) byMethod[p.method] = (byMethod[p.method] ?? 0) + p.amount;
  res.json({ month, payments: payments.map(paymentOut), total: payments.reduce((n, p) => n + p.amount, 0), byMethod });
}));

// { dueId, amount, method, paidOn, receiptNo?, note? } — one month's rent.
router.post('/:pgId/payments', h(async (req, res) => {
  const property = await ownPg(req);
  const b = req.body ?? {};
  const due = await prisma.pgRentDue.findFirst({ where: { id: String(b.dueId ?? ''), pgId: property.id } });
  if (!due) throw new HttpError(400, 'Please choose what this payment is for.');
  if (due.status === 'waived') fail(409, `${dueLabel(due)} was waived.`);
  const balance = balanceOf(due);
  if (balance <= 0) fail(409, `${dueLabel(due)} is already paid.`);
  const amount = money(b.amount, 'amount');
  if (amount <= 0) fail(400, 'Please enter the amount received.');
  if (amount > balance + 0.005) fail(400, `Only ${balance} is left to pay for ${dueLabel(due)}.`);
  const paidOn = day(b.paidOn ?? today(), 'payment date');
  if (dayText(paidOn) > today()) fail(400, 'The payment date cannot be in the future.');
  const payment = await prisma.pgPayment.create({
    data: {
      pgId: property.id,
      tenantId: due.tenantId,
      dueId: due.id,
      amount,
      method: oneOf(b.method, PAY_METHODS, 'payment method'),
      paidOn,
      receiptNo: text(b.receiptNo, 30) ?? (await nextReceiptNo(property.id)),
      note: text(b.note, 300),
      recordedById: req.user?.id,
    },
    include: { due: { select: { month: true, slot: true, title: true } } },
  });
  await recomputeDue(due.id);
  const payer = await prisma.pgTenant.findUnique({ where: { id: due.tenantId }, select: { id: true, userId: true } });
  if (payer) await tellTenant(payer, `Payment received at ${property.title}`, `${rupees(amount)} for ${dueLabel(due)} on ${dateWords(paidOn)}. Receipt ${payment.receiptNo}.`, 'ledger');
  res.status(201).json(paymentOut(payment));
}));

router.delete('/:pgId/payments/:paymentId', h(async (req, res) => {
  const property = await ownPg(req);
  const payment = await prisma.pgPayment.findFirst({ where: { id: String(req.params.paymentId), pgId: property.id } });
  if (!payment) throw new HttpError(404, 'Payment not found.');
  await prisma.pgPayment.delete({ where: { id: payment.id } });
  if (payment.dueId) await recomputeDue(payment.dueId);
  const payer = await prisma.pgTenant.findUnique({ where: { id: payment.tenantId }, select: { id: true, userId: true } });
  if (payer) await tellTenant(payer, `Payment removed at ${property.title}`, `The payment of ${rupees(payment.amount)} on ${dateWords(payment.paidOn)}${payment.receiptNo ? ` (receipt ${payment.receiptNo})` : ''} was removed from your ledger.`, 'ledger');
  res.json({ ok: true });
}));

// { amount } to change a month's rent, or { waived: true | false }.
router.patch('/:pgId/dues/:dueId', h(async (req, res) => {
  const property = await ownPg(req);
  const due = await prisma.pgRentDue.findFirst({ where: { id: String(req.params.dueId), pgId: property.id } });
  if (!due) throw new HttpError(404, 'Rent not found.');
  if (req.body?.waived === true) {
    if (due.paidAmount > 0) fail(409, 'Part of this month is paid. Change the amount instead.');
    await prisma.pgRentDue.update({ where: { id: due.id }, data: { status: 'waived' } });
  } else if (req.body?.waived === false) {
    await prisma.pgRentDue.update({ where: { id: due.id }, data: { status: 'pending' } });
    await recomputeDue(due.id);
  }
  if (req.body?.amount !== undefined) {
    const amount = money(req.body.amount, 'rent');
    if (amount < due.paidAmount) fail(400, `${due.paidAmount} is already paid for this month.`);
    await prisma.pgRentDue.update({ where: { id: due.id }, data: { amount } });
    await recomputeDue(due.id);
  }
  const updated = await prisma.pgRentDue.findUnique({ where: { id: due.id }, include: dueTenantInclude });
  const what = req.body?.waived === true ? `${dueLabel(due)} was waived. Nothing to pay for it.`
    : req.body?.waived === false ? `${dueLabel(due)} is due again.`
    : req.body?.amount !== undefined && updated && updated.amount !== due.amount ? `${dueLabel(due)} is now ${rupees(updated.amount)}.`
    : null;
  if (what) {
    const payer = await prisma.pgTenant.findUnique({ where: { id: due.tenantId }, select: { id: true, userId: true } });
    if (payer) await tellTenant(payer, `Rent updated at ${property.title}`, what, 'ledger');
  }
  res.json(dueOut(updated));
}));

// ---------------------------------------------------------------------------
// Expenses
// ---------------------------------------------------------------------------

const EXPENSE_CATEGORIES = ['electricity', 'water', 'food', 'maintenance', 'salary', 'internet', 'other'] as const;

router.get('/:pgId/expenses', h(async (req, res) => {
  const property = await ownPg(req);
  const month = monthParam(req.query.month);
  const expenses = await prisma.pgExpense.findMany({ where: { pgId: property.id, spentOn: monthRange(month) }, orderBy: [{ spentOn: 'desc' }, { createdAt: 'desc' }] });
  const byCategory: Record<string, number> = {};
  for (const e of expenses) byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount;
  res.json({ month, expenses: expenses.map((e) => ({ ...e, spentOn: dayText(e.spentOn) })), total: expenses.reduce((n, e) => n + e.amount, 0), byCategory });
}));

const expenseData = (b: any) => {
  const amount = money(b?.amount, 'amount');
  if (amount <= 0) fail(400, 'Please enter the amount.');
  const spentOn = day(b?.spentOn ?? today(), 'date');
  if (dayText(spentOn) > today()) fail(400, 'The date cannot be in the future.');
  const category = oneOf(b?.category, EXPENSE_CATEGORIES, 'category');
  return { category, title: text(b?.title, 100) ?? category[0].toUpperCase() + category.slice(1), amount, spentOn, note: text(b?.note, 300) };
};

router.post('/:pgId/expenses', h(async (req, res) => {
  const property = await ownPg(req);
  const expense = await prisma.pgExpense.create({ data: { pgId: property.id, ...expenseData(req.body) } });
  res.status(201).json({ ...expense, spentOn: dayText(expense.spentOn) });
}));

router.put('/:pgId/expenses/:expenseId', h(async (req, res) => {
  const property = await ownPg(req);
  const expense = await prisma.pgExpense.findFirst({ where: { id: String(req.params.expenseId), pgId: property.id } });
  if (!expense) throw new HttpError(404, 'Expense not found.');
  const updated = await prisma.pgExpense.update({ where: { id: expense.id }, data: expenseData(req.body) });
  res.json({ ...updated, spentOn: dayText(updated.spentOn) });
}));

router.delete('/:pgId/expenses/:expenseId', h(async (req, res) => {
  const property = await ownPg(req);
  const { count } = await prisma.pgExpense.deleteMany({ where: { id: String(req.params.expenseId), pgId: property.id } });
  if (!count) throw new HttpError(404, 'Expense not found.');
  res.json({ ok: true });
}));

// ---------------------------------------------------------------------------
// Complaints
// ---------------------------------------------------------------------------

const COMPLAINT_STATUS = ['open', 'in_progress', 'resolved'] as const;

router.get('/:pgId/complaints', h(async (req, res) => {
  const property = await ownPg(req);
  const status = String(req.query.status ?? 'all');
  const complaints = await prisma.pgComplaint.findMany({
    where: { pgId: property.id, ...(status === 'active' ? { status: { not: 'resolved' } } : COMPLAINT_STATUS.includes(status as any) ? { status } : {}) },
    include: { tenant: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 300,
  });
  res.json(complaints);
}));

router.post('/:pgId/complaints', h(async (req, res) => {
  const property = await ownPg(req);
  const b = req.body ?? {};
  let tenantId: string | null = null;
  let roomNo = text(b.roomNo, 20);
  if (text(b.tenantId)) {
    const tenant = await tenantOf(property.id, b.tenantId);
    tenantId = tenant.id;
    roomNo = roomNo ?? tenant.bed?.room?.roomNo ?? tenant.roomNo;
  }
  const complaint = await prisma.pgComplaint.create({
    data: { pgId: property.id, tenantId, roomNo, title: requireText(b.title, 'what the problem is', 120), description: text(b.description, 1000), raisedBy: 'owner' },
    include: { tenant: { select: { id: true, name: true, userId: true } } },
  });
  if (complaint.tenant) await tellTenant(complaint.tenant, `Complaint noted at ${property.title}`, `Your owner noted a complaint for you: ${complaint.title}`, 'complaints');
  res.status(201).json(complaint);
}));

router.patch('/:pgId/complaints/:complaintId', h(async (req, res) => {
  const property = await ownPg(req);
  const complaint = await prisma.pgComplaint.findFirst({ where: { id: String(req.params.complaintId), pgId: property.id } });
  if (!complaint) throw new HttpError(404, 'Complaint not found.');
  const data: Record<string, unknown> = {};
  if (req.body?.status !== undefined) {
    data.status = oneOf(req.body.status, COMPLAINT_STATUS, 'status');
    data.resolvedAt = data.status === 'resolved' ? new Date() : null;
  }
  if (req.body?.title !== undefined) data.title = requireText(req.body.title, 'what the problem is', 120);
  if (req.body?.description !== undefined) data.description = text(req.body.description, 1000);
  const updated = await prisma.pgComplaint.update({ where: { id: complaint.id }, data, include: { tenant: { select: { id: true, name: true, userId: true } } } });
  if (updated.tenant) {
    const STATUS_WORDS: Record<string, string> = { open: 'open again', in_progress: 'being worked on', resolved: 'resolved' };
    const message = data.status !== undefined && data.status !== complaint.status
      ? `"${updated.title}" is ${STATUS_WORDS[updated.status] ?? updated.status}.`
      : data.title !== undefined || data.description !== undefined ? `Your owner updated "${updated.title}".` : null;
    if (message) await tellTenant(updated.tenant, `Complaint update at ${property.title}`, message, 'complaints');
  }
  res.json(updated);
}));

router.delete('/:pgId/complaints/:complaintId', h(async (req, res) => {
  const property = await ownPg(req);
  const complaint = await prisma.pgComplaint.findFirst({ where: { id: String(req.params.complaintId), pgId: property.id }, include: { tenant: { select: { id: true, userId: true } } } });
  if (!complaint) throw new HttpError(404, 'Complaint not found.');
  await prisma.pgComplaint.delete({ where: { id: complaint.id } });
  if (complaint.tenant) await tellTenant(complaint.tenant, `Complaint removed at ${property.title}`, `"${complaint.title}" was removed by your owner.`, 'complaints');
  res.json({ ok: true });
}));

// ---------------------------------------------------------------------------
// Visitors
// ---------------------------------------------------------------------------

const instant = (value: unknown, label: string): Date => {
  const d = new Date(String(value ?? ''));
  if (!value || Number.isNaN(d.getTime())) fail(400, `Please choose a valid ${label}.`);
  if (d.getTime() > Date.now() + 5 * 60_000) fail(400, `The ${label} cannot be in the future.`);
  return d;
};

const visitorInclude = { tenant: { select: { id: true, name: true } }, bed: { select: { id: true, label: true, room: { select: { roomNo: true } } } } } as const;

// A vacant bed of this PG for a guest: no tenant in it and no other guest
// still staying in it.
const guestBed = async (pgId: string, bedId: unknown, exceptVisitorId?: string) => {
  const bed = await prisma.pgBed.findFirst({
    where: { id: String(bedId ?? ''), pgId },
    include: {
      room: { select: { roomNo: true } },
      tenants: { where: { status: { in: CURRENT } }, select: { name: true }, take: 1 },
      visitors: { where: { outTime: null, ...(exceptVisitorId ? { id: { not: exceptVisitorId } } : {}) }, select: { guestName: true }, take: 1 },
    },
  });
  if (!bed) throw new HttpError(404, 'Bed not found.');
  if (bed.tenants[0]) fail(409, `Bed ${bed.label} in room ${bed.room.roomNo} has a tenant (${bed.tenants[0].name}).`);
  if (bed.visitors[0]) fail(409, `${bed.visitors[0].guestName} is staying in bed ${bed.label} of room ${bed.room.roomNo}. Mark them out or move them first.`);
  return bed;
};

router.get('/:pgId/visitors', h(async (req, res) => {
  const property = await ownPg(req);
  const date = dayParam(req.query.date);
  const [visitors, staying] = await Promise.all([
    prisma.pgVisitor.findMany({ where: { pgId: property.id, inTime: istDayRange(date) }, include: visitorInclude, orderBy: { inTime: 'desc' } }),
    // Guests in a bed right now, whichever day they came.
    prisma.pgVisitor.findMany({ where: { pgId: property.id, outTime: null, bedId: { not: null } }, include: visitorInclude, orderBy: { inTime: 'asc' } }),
  ]);
  res.json({ date, visitors, inside: visitors.filter((v) => !v.outTime).length, staying });
}));

router.post('/:pgId/visitors', h(async (req, res) => {
  const property = await ownPg(req);
  const b = req.body ?? {};
  let tenantId: string | null = null;
  let roomNo = text(b.roomNo, 20);
  if (text(b.tenantId)) {
    const tenant = await tenantOf(property.id, b.tenantId);
    tenantId = tenant.id;
    roomNo = roomNo ?? tenant.bed?.room?.roomNo ?? tenant.roomNo;
  }
  // Staying over in a vacant bed.
  const bed = text(b.bedId) ? await guestBed(property.id, b.bedId) : null;
  if (bed) roomNo = bed.room.roomNo;
  const visitor = await prisma.pgVisitor.create({
    data: {
      pgId: property.id,
      tenantId,
      roomNo,
      bedId: bed?.id ?? null,
      bedLabel: bed?.label ?? null,
      guestName: requireText(b.guestName, "the guest's name", 80),
      guestPhone: optionalPhone(b.guestPhone, "a valid guest's mobile number"),
      purpose: text(b.purpose, 120),
      inTime: b.inTime ? instant(b.inTime, 'time in') : new Date(),
    },
    include: visitorInclude,
  });
  if (visitor.tenantId) {
    await tellTenant(await appTenant(visitor.tenantId), `Visitor for you at ${property.title}`, `${visitor.guestName} came in at ${timeWords(visitor.inTime)}${visitor.bedLabel ? ` and is staying in Room ${visitor.roomNo}, Bed ${visitor.bedLabel}` : ''}.`);
  }
  res.status(201).json(visitor);
}));

// Give a guest who is still in a bed, move them to another, or free it
// ({ bedId: null }). Marking them out frees it too.
router.patch('/:pgId/visitors/:visitorId/bed', h(async (req, res) => {
  const property = await ownPg(req);
  const visitor = await prisma.pgVisitor.findFirst({ where: { id: String(req.params.visitorId), pgId: property.id } });
  if (!visitor) throw new HttpError(404, 'Visitor not found.');
  if (visitor.outTime) fail(409, 'This guest has already left.');
  const bedId = req.body?.bedId;
  let data: { bedId: string | null; bedLabel: string | null; roomNo?: string | null };
  if (bedId === null || bedId === '') {
    data = { bedId: null, bedLabel: null };
  } else {
    const bed = await guestBed(property.id, bedId, visitor.id);
    data = { bedId: bed.id, bedLabel: bed.label, roomNo: bed.room.roomNo };
  }
  const updated = await prisma.pgVisitor.update({ where: { id: visitor.id }, data, include: visitorInclude });
  res.json(updated);
}));

router.patch('/:pgId/visitors/:visitorId/out', h(async (req, res) => {
  const property = await ownPg(req);
  const visitor = await prisma.pgVisitor.findFirst({ where: { id: String(req.params.visitorId), pgId: property.id } });
  if (!visitor) throw new HttpError(404, 'Visitor not found.');
  const outTime = req.body?.outTime ? instant(req.body.outTime, 'time out') : new Date();
  if (outTime < visitor.inTime) fail(400, 'Time out cannot be before time in.');
  const updated = await prisma.pgVisitor.update({ where: { id: visitor.id }, data: { outTime }, include: visitorInclude });
  if (updated.tenantId && !visitor.outTime) await tellTenant(await appTenant(updated.tenantId), `Visitor left ${property.title}`, `${updated.guestName} left at ${timeWords(outTime)}.`);
  res.json(updated);
}));

router.delete('/:pgId/visitors/:visitorId', h(async (req, res) => {
  const property = await ownPg(req);
  const { count } = await prisma.pgVisitor.deleteMany({ where: { id: String(req.params.visitorId), pgId: property.id } });
  if (!count) throw new HttpError(404, 'Visitor not found.');
  res.json({ ok: true });
}));

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

router.get('/:pgId/reports', h(async (req, res) => {
  const property = await ownPg(req);
  await ensureDues(property.id);
  const month = monthParam(req.query.month);
  const range = monthRange(month);
  const [payments, expenses, dues, beds, occupiedBeds, joined, left, attendance] = await Promise.all([
    prisma.pgPayment.findMany({ where: { pgId: property.id, paidOn: range }, select: { amount: true, method: true } }),
    prisma.pgExpense.findMany({ where: { pgId: property.id, spentOn: range }, select: { amount: true, category: true } }),
    prisma.pgRentDue.findMany({ where: { pgId: property.id, month, status: { not: 'waived' } }, select: { amount: true, paidAmount: true, status: true } }),
    prisma.pgBed.count({ where: { pgId: property.id } }),
    prisma.pgBed.count({ where: { pgId: property.id, tenants: { some: { status: { in: CURRENT } } } } }),
    prisma.pgTenant.count({ where: { pgId: property.id, joinDate: range } }),
    prisma.pgTenant.count({ where: { pgId: property.id, exitDate: range } }),
    prisma.pgAttendance.groupBy({ by: ['status'], where: { pgId: property.id, date: { startsWith: month } }, _count: { _all: true } }),
  ]);
  const sumBy = <T extends { amount: number }>(rows: T[], key: (r: T) => string) => {
    const out: Record<string, number> = {};
    for (const r of rows) out[key(r)] = (out[key(r)] ?? 0) + r.amount;
    return out;
  };
  const income = payments.reduce((n, p) => n + p.amount, 0);
  const spent = expenses.reduce((n, e) => n + e.amount, 0);
  res.json({
    month,
    property: { id: property.id, title: property.title, location: property.location },
    income,
    incomeByMethod: sumBy(payments, (p) => p.method),
    expenses: spent,
    expensesByCategory: sumBy(expenses, (e) => e.category),
    net: income - spent,
    rent: {
      expected: dues.reduce((n, d) => n + d.amount, 0),
      collected: dues.reduce((n, d) => n + d.paidAmount, 0),
      pending: dues.reduce((n, d) => n + balanceOf(d), 0),
    },
    occupancy: { beds, occupied: occupiedBeds, vacant: beds - occupiedBeds, percent: beds ? Math.round((occupiedBeds / beds) * 100) : 0 },
    tenantsJoined: joined,
    tenantsLeft: left,
    attendance: Object.fromEntries(attendance.map((a) => [a.status, a._count._all])),
  });
}));

// ---------------------------------------------------------------------------
// Private files: ID proof photos and signed agreement copies (lib/pgFiles.ts)
// ---------------------------------------------------------------------------

// { image: base64 } → { key }. Saved to the tenant or agreement after.
router.post('/:pgId/files', h(async (req, res) => {
  const property = await ownPg(req);
  const saved = await savePrivateImage(property.id, req.body?.image);
  if ('error' in saved) fail(400, saved.error);
  res.status(201).json(saved);
}));

router.get('/:pgId/files/:key', h(async (req, res) => {
  const property = await ownPg(req);
  await sendPrivateFile(res, property.id, String(req.params.key));
}));

// ---------------------------------------------------------------------------
// Extra charges (electricity, food, damage …), paid like rent
// ---------------------------------------------------------------------------

// { title, amount, dueDate, note? }
router.post('/:pgId/tenants/:tenantId/charges', h(async (req, res) => {
  const property = await ownPg(req);
  const tenant = await tenantOf(property.id, req.params.tenantId);
  const b = req.body ?? {};
  const amount = money(b.amount, 'amount');
  if (amount <= 0) fail(400, 'Please enter the amount.');
  const dueDate = day(b.dueDate ?? today(), 'due date');
  if (dueDate < tenant.joinDate) fail(400, 'The due date cannot be before the joining date.');
  const due = await prisma.pgRentDue.create({
    data: {
      pgId: property.id,
      tenantId: tenant.id,
      month: monthOf(dayText(dueDate)),
      slot: crypto.randomUUID(),
      title: requireText(b.title, 'what the charge is for', 80),
      note: text(b.note, 300),
      amount,
      dueDate,
    },
    include: dueTenantInclude,
  });
  if (tenant.status === 'exited') {
    await prisma.pgTenant.update({ where: { id: tenant.id }, data: { settlementDue: (tenant.settlementDue ?? 0) + amount } });
  }
  await tellTenant(tenant, `New charge at ${property.title}`, `${due.title}: ${rupees(amount)}, due ${dateWords(due.dueDate)}.`, 'ledger');
  res.status(201).json(dueOut(due));
}));

// An extra charge with nothing paid towards it.
router.delete('/:pgId/charges/:dueId', h(async (req, res) => {
  const property = await ownPg(req);
  const due = await prisma.pgRentDue.findFirst({ where: { id: String(req.params.dueId), pgId: property.id } });
  if (!due || due.slot === 'rent') throw new HttpError(404, 'Charge not found.');
  if (due.paidAmount > 0) fail(409, 'Part of this charge is paid. Delete those payments first.');
  await prisma.pgRentDue.delete({ where: { id: due.id } });
  const payer = await prisma.pgTenant.findUnique({ where: { id: due.tenantId }, select: { id: true, userId: true } });
  if (payer) await tellTenant(payer, `Charge removed at ${property.title}`, `${dueLabel(due)} (${rupees(due.amount)}) was removed from your ledger.`, 'ledger');
  res.json({ ok: true });
}));

// ---------------------------------------------------------------------------
// Ledger book
// ---------------------------------------------------------------------------

const METHOD_NAMES: Record<string, string> = { cash: 'Cash', upi: 'UPI', online: 'Online', bank: 'Bank transfer', deposit: 'Deposit' };
const round2 = (n: number) => Math.round(n * 100) / 100;

type LedgerEntry = { date: string; type: string; title: string; ref: string | null; debit: number; credit: number; balance?: number };

// One tenant's account: every rent month and extra charge they owe (debit)
// and every payment, deposit adjustment and waiver against it (credit), in
// date order with the running balance (what they owe at that point), plus
// their security deposit.
export const tenantLedger = async (tenant: { id: string; pgId: string; deposit: number; joinDate: Date; status: string; exitDate: Date | null; depositRefund: number | null }) => {
  if (tenant.status !== 'exited') await ensureDues(tenant.pgId, tenant.id);
  const [dues, payments] = await Promise.all([
    prisma.pgRentDue.findMany({ where: { tenantId: tenant.id }, orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }] }),
    prisma.pgPayment.findMany({ where: { tenantId: tenant.id }, orderBy: [{ paidOn: 'asc' }, { createdAt: 'asc' }], include: { due: { select: { month: true, slot: true, title: true } } } }),
  ]);
  const rows: (LedgerEntry & { order: number })[] = [];
  for (const d of dues) {
    rows.push({ date: dayText(d.dueDate), type: d.slot === 'rent' ? 'rent' : 'charge', title: dueLabel(d), ref: d.note, debit: d.amount, credit: 0, order: 0 });
    if (d.status === 'waived') rows.push({ date: dayText(d.dueDate), type: 'waiver', title: `Waived: ${dueLabel(d)}`, ref: null, debit: 0, credit: round2(d.amount - d.paidAmount), order: 1 });
  }
  for (const p of payments) {
    const forWhat = p.due ? ` for ${dueLabel(p.due).replace(/^Rent for /, '')}` : '';
    rows.push({
      date: dayText(p.paidOn),
      type: p.method === 'deposit' ? 'deposit' : 'payment',
      title: p.method === 'deposit' ? `Adjusted from deposit${forWhat}` : `Paid by ${METHOD_NAMES[p.method] ?? p.method}${forWhat}`,
      ref: p.receiptNo,
      debit: 0,
      credit: p.amount,
      order: 2,
    });
  }
  rows.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
  let balance = 0;
  const entries: LedgerEntry[] = rows.map(({ order: _order, ...r }) => {
    balance = round2(balance + r.debit - r.credit);
    return { ...r, balance };
  });
  const sum = (type: string, key: 'debit' | 'credit') => round2(rows.filter((r) => r.type === type).reduce((n, r) => n + r[key], 0));
  const adjusted = sum('deposit', 'credit');
  const refunded = tenant.depositRefund ?? 0;
  return {
    entries,
    totals: {
      rent: sum('rent', 'debit'),
      charges: sum('charge', 'debit'),
      paid: sum('payment', 'credit'),
      fromDeposit: adjusted,
      waived: sum('waiver', 'credit'),
      balance,
    },
    deposit: {
      amount: tenant.deposit,
      receivedOn: dayText(tenant.joinDate),
      adjusted,
      refunded,
      refundedOn: tenant.exitDate && tenant.depositRefund != null ? dayText(tenant.exitDate) : null,
      held: tenant.status === 'exited' ? 0 : round2(Math.max(0, tenant.deposit - adjusted)),
    },
  };
};

router.get('/:pgId/tenants/:tenantId/ledger', h(async (req, res) => {
  const property = await ownPg(req);
  const tenant = await tenantOf(property.id, req.params.tenantId);
  res.json({
    pg: { title: property.title, location: property.location },
    tenant: { id: tenant.id, name: tenant.name, phone: tenant.phone, roomNo: tenant.bed?.room?.roomNo ?? tenant.roomNo, bedLabel: tenant.bed?.label ?? tenant.bedLabel, joinDate: dayText(tenant.joinDate), exitDate: tenant.exitDate ? dayText(tenant.exitDate) : null, status: tenant.status, rent: tenant.rent },
    ...(await tenantLedger(tenant)),
  });
}));

// The PG's cash book between two days: money in (rent and charges received,
// deposits taken) and out (expenses, deposits refunded), with the opening
// balance carried from everything before. Deposit adjustments are not cash
// and are left out. A deposit counts as received on the tenant's joining day.
router.get('/:pgId/ledger', h(async (req, res) => {
  const property = await ownPg(req);
  const pid = property.id;
  const month = monthOf(today());
  const from = optionalDay(req.query.from, 'start date') ?? monthRange(month).gte;
  const to = optionalDay(req.query.to, 'end date') ?? new Date(monthRange(month).lt.getTime() - 86_400_000);
  if (to < from) fail(400, 'The end date cannot be before the start date.');
  if (to.getTime() - from.getTime() > 400 * 86_400_000) fail(400, 'Please choose at most one year.');
  const until = new Date(to.getTime() + 86_400_000);
  const inRange = { gte: from, lt: until };
  const before = { lt: from };
  const cash = { not: 'deposit' };
  const [payments, joined, expenses, refunds, payBefore, depBefore, expBefore, refBefore] = await Promise.all([
    prisma.pgPayment.findMany({
      where: { pgId: pid, method: cash, paidOn: inRange },
      include: { due: { select: { month: true, slot: true, title: true } }, tenant: { select: { name: true, roomNo: true, bed: { select: { label: true, room: { select: { roomNo: true } } } } } } },
      orderBy: [{ paidOn: 'asc' }, { createdAt: 'asc' }],
    }),
    prisma.pgTenant.findMany({ where: { pgId: pid, deposit: { gt: 0 }, joinDate: inRange }, select: { name: true, deposit: true, joinDate: true, roomNo: true } }),
    prisma.pgExpense.findMany({ where: { pgId: pid, spentOn: inRange }, orderBy: [{ spentOn: 'asc' }, { createdAt: 'asc' }] }),
    prisma.pgTenant.findMany({ where: { pgId: pid, depositRefund: { gt: 0 }, exitDate: inRange }, select: { name: true, depositRefund: true, exitDate: true, roomNo: true } }),
    prisma.pgPayment.aggregate({ where: { pgId: pid, method: cash, paidOn: before }, _sum: { amount: true } }),
    prisma.pgTenant.aggregate({ where: { pgId: pid, joinDate: before }, _sum: { deposit: true } }),
    prisma.pgExpense.aggregate({ where: { pgId: pid, spentOn: before }, _sum: { amount: true } }),
    prisma.pgTenant.aggregate({ where: { pgId: pid, exitDate: before }, _sum: { depositRefund: true } }),
  ]);
  const opening = round2((payBefore._sum.amount ?? 0) + (depBefore._sum.deposit ?? 0) - (expBefore._sum.amount ?? 0) - (refBefore._sum.depositRefund ?? 0));
  const room = (r: string | null | undefined) => (r ? ` (Room ${r})` : '');
  const rows: (LedgerEntry & { order: number })[] = [
    ...joined.map((t) => ({ date: dayText(t.joinDate), type: 'deposit_in', title: `Security deposit from ${t.name}${room(t.roomNo)}`, ref: null, debit: 0, credit: t.deposit, order: 0 })),
    ...payments.map((p) => ({
      date: dayText(p.paidOn),
      type: p.due && p.due.slot !== 'rent' ? 'charge_in' : 'rent_in',
      title: `${p.due ? dueLabel(p.due) : 'Payment'} from ${p.tenant.name}${room(p.tenant.bed?.room?.roomNo ?? p.tenant.roomNo)} · ${METHOD_NAMES[p.method] ?? p.method}`,
      ref: p.receiptNo,
      debit: 0,
      credit: p.amount,
      order: 1,
    })),
    ...expenses.map((e) => ({ date: dayText(e.spentOn), type: 'expense', title: `${e.title} (${e.category[0].toUpperCase()}${e.category.slice(1)})`, ref: null, debit: e.amount, credit: 0, order: 2 })),
    ...refunds.map((t) => ({ date: dayText(t.exitDate as Date), type: 'deposit_out', title: `Deposit refund to ${t.name}${room(t.roomNo)}`, ref: null, debit: t.depositRefund as number, credit: 0, order: 3 })),
  ];
  rows.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
  // Here credit is money in and debit money out; balance is cash in hand.
  let balance = opening;
  const entries: LedgerEntry[] = rows.map(({ order: _order, ...r }) => {
    balance = round2(balance + r.credit - r.debit);
    return { ...r, balance };
  });
  const total = (types: string[], key: 'debit' | 'credit') => round2(rows.filter((r) => types.includes(r.type)).reduce((n, r) => n + r[key], 0));
  res.json({
    pg: { title: property.title, location: property.location },
    from: dayText(from),
    to: dayText(to),
    opening,
    entries,
    totals: {
      rentIn: total(['rent_in'], 'credit'),
      chargesIn: total(['charge_in'], 'credit'),
      depositsIn: total(['deposit_in'], 'credit'),
      moneyIn: total(['rent_in', 'charge_in', 'deposit_in'], 'credit'),
      expensesOut: total(['expense'], 'debit'),
      refundsOut: total(['deposit_out'], 'debit'),
      moneyOut: total(['expense', 'deposit_out'], 'debit'),
      closing: balance,
    },
  });
}));

// ---------------------------------------------------------------------------
// Rental agreements
// ---------------------------------------------------------------------------

export const agreementOut = (a: any) => ({
  id: a.id,
  tenantId: a.tenantId,
  startDate: dayText(a.startDate),
  endDate: a.endDate ? dayText(a.endDate) : null,
  rent: a.rent,
  deposit: a.deposit,
  dueDay: a.dueDay,
  noticeDays: a.noticeDays,
  lockInMonths: a.lockInMonths,
  terms: a.terms,
  status: a.status,
  acceptedAt: a.acceptedAt,
  acceptedName: a.acceptedName,
  acceptedVia: a.acceptedVia ?? null,
  ownerSign: a.ownerSign ?? null,
  ownerSignedAt: a.ownerSignedAt ?? null,
  tenantSign: a.tenantSign ?? null,
  tenantPhoto: a.tenantPhoto ?? null,
  documents: a.documents ?? [],
  createdAt: a.createdAt,
  updatedAt: a.updatedAt,
});

const agreementData = async (pgId: string, b: any, tenant: { joinDate: Date }) => {
  const startDate = day(b.startDate, 'start date');
  if (startDate < tenant.joinDate) fail(400, 'The agreement cannot start before the joining date.');
  const endDate = optionalDay(b.endDate, 'end date');
  if (endDate && endDate <= startDate) fail(400, 'The end date must be after the start date.');
  return {
    startDate,
    endDate,
    rent: money(b.rent, 'monthly rent'),
    deposit: money(b.deposit ?? 0, 'security deposit'),
    dueDay: intIn(b.dueDay, 1, 28, 'Rent due day'),
    noticeDays: intIn(b.noticeDays ?? 30, 0, 180, 'Notice period (days)'),
    lockInMonths: intIn(b.lockInMonths ?? 0, 0, 36, 'Lock-in (months)'),
    terms: requireText(b.terms, 'the terms', 8000),
    documents: (await validPrivateKeys(pgId, b.documents)) ?? fail(400, 'The photos could not be saved. Please add them again.'),
  };
};

router.get('/:pgId/tenants/:tenantId/agreements', h(async (req, res) => {
  const property = await ownPg(req);
  const tenant = await tenantOf(property.id, req.params.tenantId);
  const [list, owner] = await Promise.all([
    prisma.pgAgreement.findMany({ where: { tenantId: tenant.id }, orderBy: { createdAt: 'desc' } }),
    prisma.user.findUnique({ where: { id: property.ownerId }, select: { name: true } }),
  ]);
  res.json({
    pg: { title: property.title, location: property.location, ownerName: property.contactName || owner?.name || null, noticeDays: property.noticeDays },
    tenant: { id: tenant.id, name: tenant.name, phone: tenant.phone, status: tenant.status, roomNo: tenant.bed?.room?.roomNo ?? tenant.roomNo, bedLabel: tenant.bed?.label ?? tenant.bedLabel, joinDate: dayText(tenant.joinDate), rent: tenant.rent, deposit: tenant.deposit, dueDay: tenant.dueDay, linkedAccount: !!tenant.userId },
    agreements: list.map(agreementOut),
  });
}));

// A new agreement for the tenant to accept. One not yet accepted is replaced.
router.post('/:pgId/tenants/:tenantId/agreements', h(async (req, res) => {
  const property = await ownPg(req);
  const tenant = await tenantOf(property.id, req.params.tenantId);
  if (tenant.status === 'exited') fail(409, 'This tenant has left.');
  const data = await agreementData(property.id, req.body ?? {}, tenant);
  // The owner signs it on their phone before it is sent.
  const ownerSign = signature(req.body?.ownerSign, 'owner');
  const open = await prisma.pgAgreement.findMany({ where: { tenantId: tenant.id, status: 'sent' } });
  const created = await prisma.$transaction(async (tx) => {
    await tx.pgAgreement.deleteMany({ where: { id: { in: open.map((a) => a.id) } } });
    return tx.pgAgreement.create({ data: { ...data, ownerSign, ownerSignedAt: new Date(), pgId: property.id, tenantId: tenant.id } });
  });
  await removePrivateFiles(property.id, open.flatMap((a) => a.documents).filter((k) => !data.documents.includes(k)));
  await tellTenant(tenant, `Rental agreement from ${property.title}`, 'Your owner signed and sent your rental agreement. Please read it and sign it.', 'agreement');
  res.status(201).json(agreementOut(created));
}));

// Before it is accepted anything can change; after, only the attached photos.
router.patch('/:pgId/agreements/:agreementId', h(async (req, res) => {
  const property = await ownPg(req);
  const agreement = await prisma.pgAgreement.findFirst({ where: { id: String(req.params.agreementId), pgId: property.id }, include: { tenant: true } });
  if (!agreement) throw new HttpError(404, 'Agreement not found.');
  const { ownerSign: newSign, ...b } = req.body ?? {};
  let data: Record<string, unknown>;
  if (agreement.status === 'accepted') {
    if (Object.keys(b).some((k) => k !== 'documents')) fail(409, 'This agreement is accepted, so only the attached photos can change. Make a new agreement to change the terms.');
    data = b.documents !== undefined ? { documents: (await validPrivateKeys(property.id, b.documents)) ?? fail(400, 'The photos could not be saved. Please add them again.') } : {};
    // An agreement from before signatures can still get the owner's.
    if (newSign !== undefined) {
      if (agreement.ownerSign) fail(409, 'You have already signed this agreement.');
      Object.assign(data, { ownerSign: signature(newSign, 'owner'), ownerSignedAt: new Date() });
    }
  } else {
    data = Object.keys(b).length ? await agreementData(property.id, { ...agreementOut(agreement), ...b }, agreement.tenant) : {};
    if (newSign !== undefined) Object.assign(data, { ownerSign: signature(newSign, 'owner'), ownerSignedAt: new Date() });
  }
  const updated = await prisma.pgAgreement.update({ where: { id: agreement.id }, data });
  await removePrivateFiles(property.id, agreement.documents.filter((k) => !updated.documents.includes(k)));
  const message = agreement.status === 'sent' && Object.keys(b).length ? 'Your owner changed your rental agreement. Please read it again before you sign.'
    : newSign !== undefined ? 'Your owner signed your rental agreement.'
    : b.documents !== undefined && updated.documents.length !== agreement.documents.length ? 'Your owner updated the signed copy photos of your agreement.'
    : null;
  if (message) await tellTenant(agreement.tenant, `Rental agreement at ${property.title}`, message, 'agreement');
  res.json(agreementOut(updated));
}));

// The tenant signs on the owner's phone, in person, with a live photo:
// { name, sign, photo } (photo: a private file saved with POST …/files).
router.post('/:pgId/agreements/:agreementId/tenant-sign', h(async (req, res) => {
  const property = await ownPg(req);
  const agreement = await prisma.pgAgreement.findFirst({ where: { id: String(req.params.agreementId), pgId: property.id }, include: { tenant: true } });
  if (!agreement) throw new HttpError(404, 'Agreement not found.');
  if (agreement.status !== 'sent') fail(409, 'This agreement is no longer waiting to be signed.');
  const b = req.body ?? {};
  const name = requireText(b.name, "the tenant's full name", 80);
  const tenantSign = signature(b.sign, 'tenant');
  const photo = (await validPrivateKeys(property.id, [b.photo].filter(Boolean)))?.[0] ?? fail(400, "Please take the tenant's photo.");
  const { count } = await prisma.pgAgreement.updateMany({
    where: { id: agreement.id, status: 'sent' },
    data: { status: 'accepted', acceptedAt: new Date(), acceptedName: name, tenantSign, tenantPhoto: photo, acceptedVia: 'in_person' },
  });
  if (!count) fail(409, 'This agreement is no longer waiting to be signed.');
  await tellTenant(agreement.tenant, `Agreement signed at ${property.title}`, "You signed your rental agreement on your owner's phone. See it any time in My PG.", 'agreement');
  res.json(agreementOut(await prisma.pgAgreement.findUniqueOrThrow({ where: { id: agreement.id } })));
}));

// ---------------------------------------------------------------------------
// Signatures on the PG's terms and conditions
// ---------------------------------------------------------------------------

// Has this tenant signed the terms as they are now?
export const signedCurrentTerms = (
  tenant: { termsSign: string | null; termsSignedFor: Date | null },
  pg: { terms: string | null; termsUpdatedAt: Date | null },
) => !!pg.terms && !!tenant.termsSign && !!tenant.termsSignedFor && !!pg.termsUpdatedAt && tenant.termsSignedFor.getTime() === pg.termsUpdatedAt.getTime();

// Who has signed the current terms, among the tenants staying now.
router.get('/:pgId/terms/signatures', h(async (req, res) => {
  const pg = await ownPg(req);
  const tenants = await prisma.pgTenant.findMany({
    where: { pgId: pg.id, status: { in: CURRENT } },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, photo: true, roomNo: true, bedLabel: true, userId: true, termsSign: true, termsSignedAt: true, termsSignedFor: true, termsSignedVia: true, termsPhoto: true, bed: { select: { label: true, room: { select: { roomNo: true } } } } },
  });
  res.json({
    terms: pg.terms,
    termsUpdatedAt: pg.termsUpdatedAt,
    termsOwnerSign: pg.termsOwnerSign,
    termsOwnerSignedAt: pg.termsOwnerSignedAt,
    tenants: tenants.map((t) => {
      const current = signedCurrentTerms(t, pg);
      return {
        id: t.id,
        name: t.name,
        photo: t.photo,
        roomNo: t.bed?.room?.roomNo ?? t.roomNo,
        bedLabel: t.bed?.label ?? t.bedLabel,
        usingApp: !!t.userId,
        signed: current,
        // Signed an earlier version: needs to sign the new one.
        signedOlder: !current && !!t.termsSign,
        sign: current ? t.termsSign : null,
        // Their live photo when signing (a private file).
        signPhoto: current ? t.termsPhoto : null,
        signedAt: current ? t.termsSignedAt : null,
        signedVia: current ? t.termsSignedVia : null,
      };
    }),
  });
}));

// The tenant signs the current terms on the owner's phone (in person), with
// a live photo taken there: { sign, photo }.
router.post('/:pgId/tenants/:tenantId/terms-sign', h(async (req, res) => {
  const pg = await ownPg(req);
  const tenant = await tenantOf(pg.id, req.params.tenantId);
  if (!CURRENT.includes(tenant.status)) fail(409, 'This tenant has moved out.');
  if (!pg.terms || !pg.termsUpdatedAt) fail(400, 'Write and save the terms first.');
  if (signedCurrentTerms(tenant, pg)) fail(409, 'This tenant has already signed these terms.');
  const termsSign = signature(req.body?.sign, 'tenant');
  const termsPhoto = (await validPrivateKeys(pg.id, [req.body?.photo].filter(Boolean)))?.[0] ?? fail(400, "Please take the tenant's photo.");
  await prisma.pgTenant.update({
    where: { id: tenant.id },
    data: { termsSign, termsSignedAt: new Date(), termsSignedFor: pg.termsUpdatedAt, termsSignedVia: 'in_person', termsPhoto },
  });
  // The photo from an earlier signature is no longer needed.
  if (tenant.termsPhoto && tenant.termsPhoto !== termsPhoto) await removePrivateFiles(pg.id, [tenant.termsPhoto]);
  await tellTenant(tenant, `Terms signed at ${pg.title}`, "You signed your PG's terms and conditions on your owner's phone.", 'terms');
  res.json({ ok: true });
}));

router.delete('/:pgId/agreements/:agreementId', h(async (req, res) => {
  const property = await ownPg(req);
  const agreement = await prisma.pgAgreement.findFirst({ where: { id: String(req.params.agreementId), pgId: property.id }, include: { tenant: { select: { id: true, userId: true } } } });
  if (!agreement) throw new HttpError(404, 'Agreement not found.');
  if (agreement.status === 'accepted') fail(409, 'An accepted agreement is kept as a record and cannot be deleted.');
  await prisma.pgAgreement.delete({ where: { id: agreement.id } });
  await removePrivateFiles(property.id, [...agreement.documents, ...(agreement.tenantPhoto ? [agreement.tenantPhoto] : [])]);
  await tellTenant(agreement.tenant, `Rental agreement withdrawn at ${property.title}`, 'Your owner withdrew the rental agreement that was waiting for your signature.', 'agreement');
  res.json({ ok: true });
}));

export default router;
