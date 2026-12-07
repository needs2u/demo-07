import { Router, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { removePrivateFiles, savePrivateImage, sendPrivateFile, validPrivateKeys } from '../lib/pgFiles';
import {
  CURRENT, HttpError, agreementOut, balanceOf, day, dayText, dueLabel, dueOut, ensureDues, fail, h, monthName, monthParam,
  paymentOut, requireText, signature, signedCurrentTerms, tellOwner, tenantInclude, tenantLedger, text, today,
} from './pgManagement';
import { PgAccess, PgFeature, featureOffMessage, pgAccess, pgPlanSettings, readOnlyMessage } from '../lib/pgPlans';

// The tenant's own side of PG management (customer app: Profile → My PG).
//
// A stay is found by the signed-in account's mobile number: an owner adds a
// tenant with their number, and whoever signs in with that number (OTP, so
// they own it) is asked once "is this you?". Saying yes links the stay to the
// account (PgTenant.userId); from then on only that account sees it, even if
// the account's number changes later. The owner changing the tenant's number
// unlinks it. Saying "not me" hides it from that account.
//
// A tenant sees their own things (room, rent ledger and receipts, attendance,
// complaints, agreements, history, ID photos) and the PG itself (floors, rooms,
// which beds are taken, their room mates' names). They can mark their own
// attendance, raise complaints, accept an agreement and give notice. The owner
// records payments.

const router = Router();
router.use(authenticateToken as RequestHandler);

const digitsOf = (phone: string | null | undefined) => String(phone ?? '').replace(/\D/g, '').slice(-10);

const myPhone = async (req: AuthRequest) => {
  const user = await prisma.user.findUnique({ where: { id: String(req.user?.id) }, select: { phone: true } });
  const digits = digitsOf(user?.phone);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
};

const stayInclude = {
  ...tenantInclude,
  pg: {
    select: {
      id: true, name: true, address: true, ownerId: true, contactName: true, contactPhone: true, approvalStatus: true, trialEndsAt: true,
      owner: { select: { name: true, phone: true } },
      property: { select: { images: true, ownerName: true, ownerPhone: true } },
    },
  },
} as const;

// Stays linked to this account, and current ones waiting for "is this you?".
const findStays = async (req: AuthRequest) => {
  const userId = String(req.user?.id);
  const phone = await myPhone(req);
  return prisma.pgTenant.findMany({
    where: {
      // Only PGs whose PG Management admin has approved.
      pg: { approvalStatus: 'approved' },
      OR: [
        { userId },
        ...(phone
          ? [{ userId: null, phone, status: { in: CURRENT }, OR: [{ declinedUserId: null }, { declinedUserId: { not: userId } }] }]
          : []),
      ],
    },
    include: stayInclude,
    orderBy: { joinDate: 'desc' },
  });
};
type Stay = Awaited<ReturnType<typeof findStays>>[number];

// What the PG's plan allows its tenants: the tenant app at all, and some of
// its parts. With the plan ended, tenants can still read but not change.
const TENANT_FEATURE_PATHS: [RegExp, PgFeature][] = [
  [/^\/[^/]+\/attendance(\/|$)/, 'attendance'],
  [/^\/[^/]+\/complaints(\/|$)/, 'complaints'],
  [/^\/[^/]+\/agreements(\/|$)/, 'agreements'],
  [/^\/[^/]+\/terms(\/|$)/, 'terms'],
];
const planOut = (a: PgAccess) => ({ readOnly: a.readOnly, features: a.features });

// A stay this account has confirmed.
const myStay = async (req: AuthRequest) => {
  const stay = await prisma.pgTenant.findFirst({ where: { id: String(req.params.tenantId), userId: String(req.user?.id), pg: { approvalStatus: 'approved' } }, include: stayInclude });
  if (!stay) throw new HttpError(404, 'Stay not found.');
  const access = await pgAccess(stay.pg);
  if (!access.features.tenantApp) throw new HttpError(404, 'Stay not found.');
  if (access.readOnly && req.method !== 'GET') throw new HttpError(402, readOnlyMessage(access, 'tenant'));
  const feature = TENANT_FEATURE_PATHS.find(([re]) => re.test(req.path))?.[1];
  if (feature && !access.features[feature]) throw new HttpError(403, featureOffMessage(access, feature, 'tenant'));
  return Object.assign(stay, { access });
};

// A stay waiting for this account's answer.
const pendingStay = async (req: AuthRequest) => {
  const stays = await findStays(req);
  const stay = stays.find((s) => s.id === String(req.params.tenantId) && !s.userId);
  if (!stay) throw new HttpError(404, 'Stay not found.');
  return stay;
};

// The PG of a stay: its own name and address; photo from its listing, if
// linked; contact from the PG, else its listing, else the owner's account.
const pgOf = (s: Stay) => ({
  id: s.pg.id,
  ownerId: s.pg.ownerId,
  title: s.pg.name,
  location: s.pg.address,
  image: s.pg.property?.images?.[0] ?? null,
  ownerName: s.pg.contactName || s.pg.property?.ownerName || s.pg.owner?.name || null,
  ownerPhone: s.pg.contactPhone || s.pg.property?.ownerPhone || s.pg.owner?.phone || null,
});

const stayOut = (s: Stay) => ({
  id: s.id,
  confirmed: !!s.userId,
  name: s.name,
  status: s.status,
  joinDate: dayText(s.joinDate),
  lastDay: s.lastDay ? dayText(s.lastDay) : null,
  exitDate: s.exitDate ? dayText(s.exitDate) : null,
  rent: s.rent,
  deposit: s.deposit,
  dueDay: s.dueDay,
  roomNo: s.bed?.room?.roomNo ?? s.roomNo,
  bedLabel: s.bed?.label ?? s.bedLabel,
  sharing: s.bed?.room?.sharing ?? null,
  floorName: s.bed?.room?.floor?.name ?? null,
  pg: (({ ownerId: _ownerId, ...pg }) => pg)(pgOf(s)),
});

// 31 Dec 2026
const dateLabel = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const STATUS_ORDER: Record<string, number> = { active: 0, notice: 1, exited: 2 };

// Profile asks this to decide whether to show "My PG" at all.
router.get('/', h(async (req, res) => {
  // Only PGs whose plan includes the tenant app.
  const settings = await pgPlanSettings();
  const found = await findStays(req as AuthRequest);
  const access = new Map<string, PgAccess>();
  for (const s of found) if (!access.has(s.pgId)) access.set(s.pgId, await pgAccess(s.pg, settings));
  const stays = found.filter((s) => access.get(s.pgId)!.features.tenantApp);
  const confirmedIds = stays.filter((s) => s.userId && s.status !== 'exited').map((s) => s.id);
  for (const s of stays.filter((x) => confirmedIds.includes(x.id))) await ensureDues(s.pgId, s.id);
  const unpaid = confirmedIds.length
    ? await prisma.pgRentDue.findMany({ where: { tenantId: { in: confirmedIds }, status: { in: ['pending', 'partial'] } }, orderBy: { dueDate: 'asc' } })
    : [];
  const out = stays
    .map((s) => {
      const mine = unpaid.filter((d) => d.tenantId === s.id);
      const next = mine[0];
      return {
        ...stayOut(s),
        plan: planOut(access.get(s.pgId)!),
        balance: s.userId ? mine.reduce((n, d) => n + balanceOf(d), 0) : null,
        nextDue: s.userId && next ? { month: next.month, amount: balanceOf(next), dueDate: dayText(next.dueDate), overdue: dayText(next.dueDate) < today() } : null,
      };
    })
    .sort((a, b) => Number(a.confirmed) - Number(b.confirmed) || STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.joinDate.localeCompare(a.joinDate));
  res.json(out);
}));

router.post('/:tenantId/confirm', h(async (req, res) => {
  const stay = await pendingStay(req as AuthRequest);
  const userId = String((req as AuthRequest).user?.id);
  // Only while still unlinked, so two accounts cannot both claim it.
  const { count } = await prisma.pgTenant.updateMany({ where: { id: stay.id, userId: null }, data: { userId, linkedAt: new Date(), declinedUserId: null } });
  if (!count) fail(409, 'This stay is already linked to another account.');
  await tellOwner(pgOf(stay), `${stay.name} is on the app`, `${stay.name} confirmed their stay at ${pgOf(stay).title} and can now see their rent, attendance and complaints in the app.`, 'tenant', stay.id);
  res.json({ ok: true });
}));

router.post('/:tenantId/decline', h(async (req, res) => {
  const stay = await pendingStay(req as AuthRequest);
  await prisma.pgTenant.update({ where: { id: stay.id }, data: { declinedUserId: String((req as AuthRequest).user?.id) } });
  res.json({ ok: true });
}));

// The stay with rent month by month and receipts.
router.get('/:tenantId', h(async (req, res) => {
  const stay = await myStay(req as AuthRequest);
  if (stay.status !== 'exited') await ensureDues(stay.pgId, stay.id);
  const [dues, payments, todayMark, agreement, openComplaints] = await Promise.all([
    prisma.pgRentDue.findMany({ where: { tenantId: stay.id }, orderBy: [{ dueDate: 'desc' }, { createdAt: 'desc' }] }),
    prisma.pgPayment.findMany({ where: { tenantId: stay.id }, orderBy: [{ paidOn: 'desc' }, { createdAt: 'desc' }], include: { due: { select: { month: true, slot: true, title: true } } } }),
    prisma.pgAttendance.findUnique({ where: { tenantId_date: { tenantId: stay.id, date: today() } } }),
    prisma.pgAgreement.findFirst({ where: { tenantId: stay.id }, orderBy: { createdAt: 'desc' }, select: { id: true, status: true, startDate: true, endDate: true, acceptedAt: true } }),
    prisma.pgComplaint.count({ where: { tenantId: stay.id, status: { not: 'resolved' } } }),
  ]);
  res.json({
    ...stayOut(stay),
    plan: planOut(stay.access),
    today: today(),
    todayMark: todayMark ? { status: todayMark.status, byMe: todayMark.markedById === String((req as AuthRequest).user?.id) } : null,
    agreement: agreement ? { id: agreement.id, status: agreement.status, startDate: dayText(agreement.startDate), endDate: agreement.endDate ? dayText(agreement.endDate) : null } : null,
    openComplaints,
    noticeDate: stay.noticeDate ? dayText(stay.noticeDate) : null,
    idType: stay.idType,
    idNumberMasked: stay.idNumberMasked,
    idProofs: stay.idProofs,
    depositRefund: stay.depositRefund,
    settlementDue: stay.settlementDue,
    balance: dues.reduce((n, d) => n + balanceOf(d), 0),
    totalPaid: payments.reduce((n, p) => n + p.amount, 0),
    dues: dues.map(dueOut),
    payments: payments.map(paymentOut),
  });
}));

router.get('/:tenantId/attendance', h(async (req, res) => {
  const stay = await myStay(req as AuthRequest);
  const month = monthParam(req.query.month);
  const marks = await prisma.pgAttendance.findMany({ where: { tenantId: stay.id, date: { startsWith: month } }, orderBy: { date: 'asc' } });
  const count = (status: string) => marks.filter((m) => m.status === status).length;
  res.json({
    month,
    days: marks.map((m) => ({ date: m.date, status: m.status })),
    counts: { present: count('present'), absent: count('absent'), leave: count('leave') },
  });
}));

router.get('/:tenantId/complaints', h(async (req, res) => {
  const stay = await myStay(req as AuthRequest);
  res.json(await prisma.pgComplaint.findMany({ where: { tenantId: stay.id }, orderBy: { createdAt: 'desc' }, take: 100 }));
}));

router.post('/:tenantId/complaints', h(async (req, res) => {
  const stay = await myStay(req as AuthRequest);
  if (stay.status === 'exited') fail(409, 'You have moved out of this PG.');
  const open = await prisma.pgComplaint.count({ where: { tenantId: stay.id, status: { not: 'resolved' } } });
  if (open >= 10) fail(429, 'You already have 10 open complaints. Please wait for the owner to resolve some.');
  const complaint = await prisma.pgComplaint.create({
    data: {
      pgId: stay.pgId,
      tenantId: stay.id,
      roomNo: stay.bed?.room?.roomNo ?? stay.roomNo,
      title: requireText(req.body?.title, 'what the problem is', 120),
      description: text(req.body?.description, 1000),
      raisedBy: 'tenant',
    },
  });
  await tellOwner(pgOf(stay), `New complaint at ${pgOf(stay).title}`, `${stay.name}${complaint.roomNo ? ` (Room ${complaint.roomNo})` : ''}: ${complaint.title}`, 'complaints');
  res.status(201).json(complaint);
}));

// The tenant gives notice with the day they plan to leave. Only the owner can
// take it back or check them out.
router.post('/:tenantId/notice', h(async (req, res) => {
  const stay = await myStay(req as AuthRequest);
  if (stay.status !== 'active') fail(409, stay.status === 'notice' ? 'You have already given notice.' : 'You have moved out of this PG.');
  const lastDay = day(req.body?.lastDay, 'last day');
  if (dayText(lastDay) < today()) fail(400, 'The last day cannot be in the past.');
  await prisma.pgTenant.update({ where: { id: stay.id }, data: { status: 'notice', lastDay, noticeDate: day(today(), 'notice date') } });
  await tellOwner(pgOf(stay), `Move-out notice at ${pgOf(stay).title}`, `${stay.name}${stay.bed?.room?.roomNo ? ` (Room ${stay.bed.room.roomNo})` : ''} plans to leave on ${dateLabel(lastDay)}.`, 'tenant', stay.id);
  res.json({ ok: true });
}));

// The whole PG as the tenant sees it: the listing's details, every floor with
// its rooms (sharing, rent of a bed) and every bed, and who is on each taken
// bed: name, photo, phone number, joining date and whether they are on
// notice, so a tap on a bed shows that person and they can be called. Their
// room mates are also listed, with the day they leave if on notice. Other
// tenants' IDs, rent and payments are never shown. Someone who has moved out
// sees the rooms and which beds are taken, but no one's details.
router.get('/:tenantId/pg', h(async (req, res) => {
  const stay = await myStay(req as AuthRequest);
  const [pgRow, floors] = await Promise.all([
    prisma.pgHostel.findUnique({
      where: { id: stay.pgId },
      include: {
        owner: { select: { name: true, phone: true } },
        property: { select: { images: true, amenities: true, description: true, tenantPreference: true, bathroomType: true, furnishing: true, hostelType: true, ownerName: true, ownerPhone: true } },
      },
    }),
    prisma.pgFloor.findMany({
      where: { pgId: stay.pgId },
      orderBy: { number: 'asc' },
      include: {
        rooms: {
          orderBy: { roomNo: 'asc' },
          include: { beds: { orderBy: { label: 'asc' }, include: { tenants: { where: { status: { in: CURRENT } }, select: { id: true, name: true, phone: true, photo: true, joinDate: true, status: true, lastDay: true } } } } },
        },
      },
    }),
  ]);
  if (!pgRow) throw new HttpError(404, 'PG not found.');
  const staying = stay.status !== 'exited';
  const myRoomId = staying ? stay.bed?.roomId : null;
  const roommates: { name: string; phone: string; photo: string | null; bedLabel: string; joinedOn: string; onNotice: boolean; leavingOn: string | null }[] = [];
  let totalBeds = 0;
  let occupied = 0;
  const floorsOut = floors.map((f) => ({
    id: f.id,
    name: f.name,
    rooms: f.rooms.map((r) => ({
      id: r.id,
      roomNo: r.roomNo,
      sharing: r.sharing,
      rent: r.rent || null,
      mine: r.id === myRoomId,
      beds: r.beds.map((b) => {
        const t = b.tenants[0];
        totalBeds += 1;
        if (t) occupied += 1;
        const onNotice = t?.status === 'notice';
        if (r.id === myRoomId && t && t.id !== stay.id) {
          roommates.push({ name: t.name, phone: t.phone, photo: t.photo, bedLabel: b.label, joinedOn: dayText(t.joinDate), onNotice, leavingOn: onNotice && t.lastDay ? dayText(t.lastDay) : null });
        }
        const mine = !!t && t.id === stay.id;
        return {
          label: b.label,
          occupied: !!t,
          mine,
          tenant: t && staying ? { name: t.name, phone: t.phone, photo: t.photo, joinedOn: dayText(t.joinDate), onNotice } : null,
        };
      }),
    })),
  }));
  res.json({
    pg: {
      id: pgRow.id,
      title: pgRow.name,
      location: pgRow.address,
      locationLink: pgRow.locationLink,
      landmark: pgRow.landmark,
      hostelType: pgRow.hostelType || pgRow.property?.hostelType || null,
      gateTimings: pgRow.gateTimings,
      foodIncluded: pgRow.foodIncluded,
      rules: pgRow.rules,
      terms: pgRow.terms,
      termsUpdatedAt: pgRow.termsUpdatedAt,
      termsOwnerSign: pgRow.terms ? pgRow.termsOwnerSign : null,
      termsOwnerSignedAt: pgRow.terms ? pgRow.termsOwnerSignedAt : null,
      noticeDays: pgRow.noticeDays,
      // From its public listing, when it has one.
      images: pgRow.property?.images ?? [],
      amenities: pgRow.property?.amenities ?? [],
      description: pgRow.property?.description ?? null,
      tenantPreference: pgRow.property?.tenantPreference ?? null,
      bathroomType: pgRow.property?.bathroomType ?? null,
      furnishing: pgRow.property?.furnishing ?? null,
      ownerName: pgRow.contactName || pgRow.property?.ownerName || pgRow.owner?.name || null,
      ownerPhone: pgRow.contactPhone || pgRow.property?.ownerPhone || pgRow.owner?.phone || null,
    },
    counts: { floors: floors.length, rooms: floors.reduce((n, f) => n + f.rooms.length, 0), beds: totalBeds, occupied, vacant: totalBeds - occupied },
    floors: floorsOut,
    roommates,
    // The tenant themselves, for their own bed.
    me: {
      name: stay.name,
      // Their signature on the terms as they are now (none: not signed yet,
      // or the terms changed since they signed).
      termsSigned: signedCurrentTerms(stay, pgRow),
      termsSignedOlder: !signedCurrentTerms(stay, pgRow) && !!stay.termsSign,
      termsSign: signedCurrentTerms(stay, pgRow) ? stay.termsSign : null,
      termsSignedAt: signedCurrentTerms(stay, pgRow) ? stay.termsSignedAt : null,
      termsSignedVia: signedCurrentTerms(stay, pgRow) ? stay.termsSignedVia : null,
      termsPhoto: signedCurrentTerms(stay, pgRow) ? stay.termsPhoto : null,
      photo: stay.photo,
      joinedOn: dayText(stay.joinDate),
      onNotice: stay.status === 'notice',
      leavingOn: stay.status === 'notice' && stay.lastDay ? dayText(stay.lastDay) : null,
    },
  });
}));

router.get('/:tenantId/ledger', h(async (req, res) => {
  const stay = await myStay(req as AuthRequest);
  res.json({
    pg: { title: pgOf(stay).title, location: pgOf(stay).location },
    tenant: { id: stay.id, name: stay.name, phone: stay.phone, roomNo: stay.bed?.room?.roomNo ?? stay.roomNo, bedLabel: stay.bed?.label ?? stay.bedLabel, joinDate: dayText(stay.joinDate), exitDate: stay.exitDate ? dayText(stay.exitDate) : null, status: stay.status, rent: stay.rent },
    ...(await tenantLedger(stay)),
  });
}));

// Everything that happened in this stay, newest first. Only the tenant's own
// things, never their room mates'.
router.get('/:tenantId/history', h(async (req, res) => {
  const stay = await myStay(req as AuthRequest);
  const [payments, charges, complaints, agreements, attendance] = await Promise.all([
    prisma.pgPayment.findMany({ where: { tenantId: stay.id }, include: { due: { select: { month: true, slot: true, title: true } } } }),
    prisma.pgRentDue.findMany({ where: { tenantId: stay.id, NOT: { slot: 'rent' } } }),
    prisma.pgComplaint.findMany({ where: { tenantId: stay.id } }),
    prisma.pgAgreement.findMany({ where: { tenantId: stay.id } }),
    prisma.pgAttendance.findMany({ where: { tenantId: stay.id }, select: { date: true, status: true } }),
  ]);
  const ist = (d: Date) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);
  const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
  const events: { date: string; type: string; title: string; detail?: string | null }[] = [];
  const where = [stay.bed?.room?.roomNo ?? stay.roomNo, stay.bed?.label ?? stay.bedLabel];
  events.push({ date: dayText(stay.joinDate), type: 'joined', title: `Joined ${pgOf(stay).title}`, detail: where[0] ? `Room ${where[0]}${where[1] ? `, Bed ${where[1]}` : ''} · rent ${inr(stay.rent)} a month · deposit ${inr(stay.deposit)}` : null });
  for (const p of payments) {
    const forWhat = p.due ? dueLabel(p.due) : null;
    events.push({
      date: dayText(p.paidOn),
      type: p.method === 'deposit' ? 'deposit' : 'payment',
      title: p.method === 'deposit' ? `${inr(p.amount)} adjusted from deposit` : `Paid ${inr(p.amount)}`,
      detail: [forWhat, p.receiptNo].filter(Boolean).join(' · ') || null,
    });
  }
  for (const c of charges) events.push({ date: dayText(c.dueDate), type: 'charge', title: `Charge added: ${c.title ?? 'Extra charge'}`, detail: `${inr(c.amount)}${c.note ? ` · ${c.note}` : ''}` });
  for (const c of complaints) {
    events.push({ date: ist(c.createdAt), type: 'complaint', title: `Complaint raised: ${c.title}`, detail: c.raisedBy === 'owner' ? 'Raised by the owner' : null });
    if (c.resolvedAt) events.push({ date: ist(c.resolvedAt), type: 'resolved', title: `Complaint resolved: ${c.title}` });
  }
  for (const a of agreements) {
    events.push({ date: ist(a.createdAt), type: 'agreement', title: 'Rental agreement received', detail: `From ${dayText(a.startDate)}${a.endDate ? ` to ${dayText(a.endDate)}` : ''}` });
    if (a.acceptedAt) events.push({ date: ist(a.acceptedAt), type: 'accepted', title: 'You accepted the rental agreement', detail: a.acceptedName ? `Signed as ${a.acceptedName}` : null });
  }
  // Attendance, one line per month.
  const byMonth = new Map<string, Record<string, number>>();
  for (const a of attendance) {
    const m = a.date.slice(0, 7);
    const row = byMonth.get(m) ?? {};
    row[a.status] = (row[a.status] ?? 0) + 1;
    byMonth.set(m, row);
  }
  for (const [m, c] of byMonth) {
    const last = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0));
    const end = dayText(last) < today() ? dayText(last) : today();
    events.push({ date: end, type: 'attendance', title: `Attendance in ${monthName(m)}`, detail: [`${c.present ?? 0} present`, c.leave ? `${c.leave} on leave` : null, c.absent ? `${c.absent} absent` : null].filter(Boolean).join(' · ') });
  }
  if (stay.noticeDate) events.push({ date: dayText(stay.noticeDate), type: 'notice', title: 'Gave move-out notice', detail: stay.lastDay ? `Last day ${dayText(stay.lastDay)}` : null });
  if (stay.exitDate) events.push({ date: dayText(stay.exitDate), type: 'exited', title: 'Moved out', detail: [stay.depositRefund != null ? `Deposit refunded ${inr(stay.depositRefund)}` : null, stay.settlementDue ? `Still to pay ${inr(stay.settlementDue)}` : null].filter(Boolean).join(' · ') || null });
  const order: Record<string, number> = { exited: 0, notice: 1, attendance: 2 };
  events.sort((a, b) => b.date.localeCompare(a.date) || (order[a.type] ?? 5) - (order[b.type] ?? 5));
  res.json(events);
}));

// The tenant's own attendance: present for today, or on leave for today or a
// day up to 30 days ahead. A day the owner has already marked stays as the
// owner marked it. { date, status: 'present' | 'leave' | null } — null takes
// back the tenant's own mark.
router.put('/:tenantId/attendance', h(async (req, res) => {
  const stay = await myStay(req as AuthRequest);
  if (stay.status === 'exited') fail(409, 'You have moved out of this PG.');
  const userId = String((req as AuthRequest).user?.id);
  const date = dayText(day(req.body?.date, 'date'));
  const now = today();
  const limit = dayText(new Date(new Date(`${now}T00:00:00.000Z`).getTime() + 30 * 86_400_000));
  if (date < now) fail(400, 'Only today or a later day can be marked. Ask your owner to change an earlier day.');
  if (date > limit) fail(400, 'Leave can be marked up to 30 days ahead.');
  if (date < dayText(stay.joinDate)) fail(400, 'That is before your joining date.');
  if (stay.lastDay && date > dayText(stay.lastDay)) fail(400, 'That is after your last day.');
  const status = req.body?.status === null || req.body?.status === '' ? null : String(req.body?.status);
  if (status !== null && !['present', 'leave'].includes(status)) fail(400, 'Please choose present or on leave.');
  if (status === 'present' && date !== now) fail(400, 'Present can only be marked for today.');
  const existing = await prisma.pgAttendance.findUnique({ where: { tenantId_date: { tenantId: stay.id, date } } });
  if (existing && existing.markedById !== userId) fail(409, 'Your owner has already marked this day. Ask them to change it.');
  const when = dateLabel(new Date(`${date}T00:00:00.000Z`));
  const who = `${stay.name}${stay.bed?.room?.roomNo ? ` (Room ${stay.bed.room.roomNo})` : ''}`;
  if (status === 'leave' && existing?.status !== 'leave') {
    await tellOwner(pgOf(stay), `Leave at ${pgOf(stay).title}`, `${who} will be on leave on ${when}.`, 'attendance');
  } else if (status !== 'leave' && existing?.status === 'leave') {
    await tellOwner(pgOf(stay), `Leave cancelled at ${pgOf(stay).title}`, `${who} is no longer on leave on ${when}${status === 'present' ? ' and marked present' : ''}.`, 'attendance');
  }
  if (status === null) {
    if (existing) await prisma.pgAttendance.delete({ where: { id: existing.id } });
  } else {
    await prisma.pgAttendance.upsert({
      where: { tenantId_date: { tenantId: stay.id, date } },
      create: { pgId: stay.pgId, tenantId: stay.id, date, status, markedById: userId },
      update: { status, markedById: userId },
    });
  }
  res.json({ ok: true, date, status });
}));

router.get('/:tenantId/agreements', h(async (req, res) => {
  const stay = await myStay(req as AuthRequest);
  const list = await prisma.pgAgreement.findMany({ where: { tenantId: stay.id }, orderBy: { createdAt: 'desc' } });
  res.json({
    pg: { title: pgOf(stay).title, location: pgOf(stay).location, ownerName: pgOf(stay).ownerName },
    tenant: { name: stay.name, phone: stay.phone, roomNo: stay.bed?.room?.roomNo ?? stay.roomNo, bedLabel: stay.bed?.label ?? stay.bedLabel },
    agreements: list.map(agreementOut),
  });
}));

// The tenant's live photo for signing an agreement: { image: base64 } → { key }.
router.post('/:tenantId/files', h(async (req, res) => {
  const stay = await myStay(req as AuthRequest);
  if (stay.status === 'exited') fail(409, 'You have left this PG.');
  const saved = await savePrivateImage(stay.pgId, req.body?.image);
  if ('error' in saved) fail(400, saved.error);
  res.status(201).json(saved);
}));

// The tenant accepts by typing their full name, signing on the screen and
// taking a live photo: { name, sign, photo }. Recorded with the time.
router.post('/:tenantId/agreements/:agreementId/accept', h(async (req, res) => {
  const stay = await myStay(req as AuthRequest);
  const b = req.body ?? {};
  const name = requireText(b.name, 'your full name', 80);
  const tenantSign = signature(b.sign, 'tenant');
  const photo = (await validPrivateKeys(stay.pgId, [b.photo].filter(Boolean)))?.[0] ?? fail(400, 'Please take your photo.');
  const { count } = await prisma.pgAgreement.updateMany({
    where: { id: String(req.params.agreementId), tenantId: stay.id, status: 'sent' },
    data: { status: 'accepted', acceptedAt: new Date(), acceptedName: name, tenantSign, tenantPhoto: photo, acceptedVia: 'app' },
  });
  if (!count) fail(409, 'This agreement is no longer waiting to be accepted.');
  await tellOwner(pgOf(stay), `Agreement accepted at ${pgOf(stay).title}`, `${stay.name} signed and accepted the rental agreement.`, 'agreement', stay.id);
  res.json({ ok: true });
}));

// The tenant signs the PG's terms as they are now, with a live photo
// uploaded first (POST /:tenantId/files): { sign, photo }.
router.post('/:tenantId/terms/sign', h(async (req, res) => {
  const stay = await myStay(req as AuthRequest);
  if (stay.status === 'exited') fail(409, 'You have moved out of this PG.');
  const pgRow = await prisma.pgHostel.findUnique({ where: { id: stay.pgId }, select: { terms: true, termsUpdatedAt: true } });
  if (!pgRow || !pgRow.terms || !pgRow.termsUpdatedAt) return fail(400, 'Your PG has no terms to sign yet.');
  if (signedCurrentTerms(stay, pgRow)) fail(409, 'You have already signed these terms.');
  const termsSign = signature(req.body?.sign, 'tenant');
  const termsPhoto = (await validPrivateKeys(stay.pgId, [req.body?.photo].filter(Boolean)))?.[0] ?? fail(400, 'Please take your photo.');
  await prisma.pgTenant.update({
    where: { id: stay.id },
    data: { termsSign, termsSignedAt: new Date(), termsSignedFor: pgRow.termsUpdatedAt, termsSignedVia: 'app', termsPhoto },
  });
  // The photo from an earlier signature is no longer needed.
  if (stay.termsPhoto && stay.termsPhoto !== termsPhoto) await removePrivateFiles(stay.pgId, [stay.termsPhoto]);
  await tellOwner(pgOf(stay), `Terms signed at ${pgOf(stay).title}`, `${stay.name} signed the terms and conditions.`, 'terms');
  res.json({ ok: true });
}));

// The tenant's own ID proof photos, their photo from signing the terms, and their agreements' photos.
router.get('/:tenantId/files/:key', h(async (req, res) => {
  const stay = await myStay(req as AuthRequest);
  const key = String(req.params.key);
  const agreements = await prisma.pgAgreement.findMany({ where: { tenantId: stay.id }, select: { documents: true, tenantPhoto: true } });
  if (!stay.idProofs.includes(key) && stay.termsPhoto !== key && !agreements.some((a) => a.documents.includes(key) || a.tenantPhoto === key)) throw new HttpError(404, 'File not found.');
  await sendPrivateFile(res, stay.pgId, key);
}));

export default router;
