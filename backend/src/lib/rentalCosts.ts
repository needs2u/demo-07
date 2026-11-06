import prisma from '../prismaClient';
import { notifyUser } from './b2b';
import { RENTAL_PAYMENT, lockOrder } from './razorpayOrders';

// What an owner pays to list a property. Admin sets every price (Properties >
// Listing Costs); a price of 0 means that listing is free. What is in code is
// only how each kind of property is measured:
//
//   Per property, paid in the app:
//     House 1RK, 1, 2, 3, 4, above BHK    Villa 2, 3, 4, above BHK
//     Commercial Space, Warehouse, Coworking: a rate per sqft, with a minimum
//   Plans, paid in the app, with vacancy control:
//     PG/Hostel and Coliving: a plan with a room limit and a bed limit
//   Both:
//     Apartment: one flat is paid in the app by BHK; a plan for many flats is
//     asked for with a form, assigned by admin and paid for outside the app.
//
// A listing only goes live once it is paid and admin has approved it. Listings
// from before these costs, and those from an agent, stay as 'Free'.

export const GST_SETTING = 'RENTAL_GST_PERCENT';
const DEFAULT_GST_PERCENT = 18;
const DAY_MS = 24 * 60 * 60 * 1000;

const BHK_LABELS: Record<string, string> = { '1RK': '1 RK', '1': '1 BHK', '2': '2 BHK', '3': '3 BHK', '4': '4 BHK', above: 'Above 4 BHK' };
export const COST_BANDS: Record<string, string[]> = {
  House: ['1RK', '1', '2', '3', '4', 'above'],
  Villa: ['2', '3', '4', 'above'],
  Apartment: ['1', '2', '3', '4', 'above'],
  'Commercial Space': ['sqft'],
  Warehouse: ['sqft'],
  Coworking: ['sqft'],
};
export const bandLabel = (band: string) => (band === 'sqft' ? 'Per sqft' : BHK_LABELS[band] || band);

// Plans: PG/Hostel and Coliving are paid in the app, Apartment goes through admin.
export const PLAN_TYPES = ['PG/Hostel', 'Coliving', 'Apartment'];
export const planIsPaidInApp = (propertyType: string) => propertyType !== 'Apartment';

// Admin names the property types, so "Apartments", "villa" and "PG / Hostel"
// all have to be recognised. null for a type with no cost.
export const rentalTypeOf = (type: unknown): string | null => {
  const text = String(type || '').toLowerCase().replace(/[^a-z]/g, '');
  if (text.startsWith('pg') || text.startsWith('hostel') || text.startsWith('coliving')) return 'PG/Hostel';
  if (text.startsWith('apartment') || text === 'flat') return 'Apartment';
  if (text.startsWith('villa')) return 'Villa';
  if (text.startsWith('house')) return 'House';
  if (text.startsWith('commercial')) return 'Commercial Space';
  if (text.startsWith('warehouse')) return 'Warehouse';
  if (text.startsWith('cowork')) return 'Coworking';
  return null;
};

// Coliving is a kind of PG/Hostel on the post form, with its own plans.
export const planTypeOf = (type: unknown, hostelType: unknown): string | null => {
  if (rentalTypeOf(type) !== 'PG/Hostel') return rentalTypeOf(type) === 'Apartment' ? 'Apartment' : null;
  const isColiving = /co-?\s?living/i.test(String(hostelType || '')) || /co-?\s?living/i.test(String(type || ''));
  return isColiving ? 'Coliving' : 'PG/Hostel';
};

const round2 = (n: number) => Math.round(n * 100) / 100;
export const withGst = (amount: number, gstPercent: number) => {
  const gstAmount = round2((amount * gstPercent) / 100);
  return { amount: round2(amount), gstPercent, gstAmount, total: round2(amount + gstAmount) };
};

export const rentalGstPercent = async () => {
  const row = await prisma.setting.findUnique({ where: { key: GST_SETTING } });
  const value = Number(row?.value);
  return row && Number.isFinite(value) && value >= 0 ? value : DEFAULT_GST_PERCENT;
};

// "1200 sqft" -> 1200
export const sqftOf = (area: unknown): number | null => {
  const value = parseFloat(String(area ?? '').replace(/,/g, ''));
  return Number.isFinite(value) && value > 0 ? value : null;
};

const bandFor = (rentalType: string, bedrooms: unknown, homeSize: unknown): string | null => {
  if (rentalType === 'House' && homeSize === '1RK') return '1RK';
  const count = parseInt(String(bedrooms ?? ''), 10);
  if (rentalType === 'Apartment' && homeSize === '1RK') return '1';
  if (!Number.isInteger(count) || count < 1) return null;
  if (count > 4) return 'above';
  // A villa starts at 2 BHK.
  return rentalType === 'Villa' && count < 2 ? '2' : String(count);
};

// What a PG or coliving owner enters: how many rooms of each sharing size, and
// how many of their beds are empty. Anything else is dropped.
export type Occupancy = { sharing: number; rooms: number; vacantBeds: number }[];
export const cleanOccupancy = (value: unknown): Occupancy => {
  if (!Array.isArray(value)) return [];
  const bySharing = new Map<number, { sharing: number; rooms: number; vacantBeds: number }>();
  for (const row of value) {
    const sharing = Math.floor(Number(row?.sharing));
    const rooms = Math.floor(Number(row?.rooms));
    if (!(sharing >= 1 && sharing <= 20) || !(rooms >= 0 && rooms <= 10000)) continue;
    const beds = rooms * sharing;
    const asked = row?.vacantBeds === undefined || row?.vacantBeds === null || row?.vacantBeds === '' ? beds : Math.floor(Number(row.vacantBeds));
    bySharing.set(sharing, { sharing, rooms, vacantBeds: Number.isFinite(asked) ? Math.min(Math.max(asked, 0), beds) : beds });
  }
  return [...bySharing.values()].filter((r) => r.rooms > 0).sort((a, b) => a.sharing - b.sharing);
};
export const occupancyTotals = (occupancy: Occupancy) => ({
  rooms: occupancy.reduce((n, r) => n + r.rooms, 0),
  beds: occupancy.reduce((n, r) => n + r.rooms * r.sharing, 0),
  vacantBeds: occupancy.reduce((n, r) => n + r.vacantBeds, 0),
});

export const planOut = (plan: any, gstPercent: number) => ({
  id: plan.id,
  propertyType: plan.propertyType,
  name: plan.name,
  description: plan.description,
  price: plan.price,
  charges: withGst(plan.price, gstPercent),
  durationDays: plan.durationDays,
  maxRooms: plan.maxRooms,
  maxBeds: plan.maxBeds,
  maxFlats: plan.maxFlats,
  color: plan.color,
  sortOrder: plan.sortOrder,
  active: plan.active,
  paidInApp: planIsPaidInApp(plan.propertyType),
});

export const planFits = (plan: { maxRooms?: number | null; maxBeds?: number | null }, totals: { rooms: number; beds: number }) =>
  (plan.maxRooms == null || totals.rooms <= plan.maxRooms) && (plan.maxBeds == null || totals.beds <= plan.maxBeds);

const runningNow = (now = new Date()) => ({ cancelledAt: null, endsAt: { gt: now } });

// An apartment plan of this owner with a flat free, if there is one.
export const apartmentPlanWithRoom = async (ownerId: string) => {
  const running = await prisma.rentalSubscription.findMany({
    where: { ownerId, ...runningNow(), plan: { propertyType: 'Apartment' } },
    orderBy: { endsAt: 'asc' },
    include: { plan: true, _count: { select: { properties: { where: { rejected: false } } } } },
  });
  for (const sub of running) {
    const limit = sub.plan.maxFlats;
    if (limit == null || sub._count.properties < limit) {
      return { subscriptionId: sub.id, planName: sub.plan.name, endsAt: sub.endsAt, flatsLeft: limit == null ? null : limit - sub._count.properties };
    }
  }
  return null;
};

type ListingInput = { type?: unknown; hostelType?: unknown; bedrooms?: unknown; homeSize?: unknown; area?: unknown; occupancy?: unknown };

// What this listing would cost this owner.
export const quoteListing = async (input: ListingInput, ownerId?: string | null) => {
  const gstPercent = await rentalGstPercent();
  const rentalType = rentalTypeOf(input.type);
  const planType = planTypeOf(input.type, input.hostelType);

  if (rentalType === 'PG/Hostel') {
    const plans = await prisma.rentalPlan.findMany({ where: { propertyType: planType!, active: true, archivedAt: null }, orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }] });
    if (plans.length === 0) return { mode: 'free' as const, gstPercent };
    const totals = occupancyTotals(cleanOccupancy(input.occupancy));
    return {
      mode: 'plan' as const,
      planType: planType!,
      gstPercent,
      ...totals,
      plans: plans.map((plan) => ({ ...planOut(plan, gstPercent), fits: planFits(plan, totals) })),
    };
  }

  if (!rentalType || !COST_BANDS[rentalType]) return { mode: 'free' as const, gstPercent };
  const isSqft = COST_BANDS[rentalType][0] === 'sqft';
  const band = isSqft ? 'sqft' : bandFor(rentalType, input.bedrooms, input.homeSize);
  if (!band) return { mode: 'free' as const, gstPercent };
  const row = await prisma.rentalCost.findUnique({ where: { propertyType_band: { propertyType: rentalType, band } } });
  const price = row?.price || 0;
  const minimum = row?.minimum || 0;
  const plansForFlats = rentalType === 'Apartment'
    ? (await prisma.rentalPlan.count({ where: { propertyType: 'Apartment', active: true, archivedAt: null } })) > 0
    : false;
  const covered = rentalType === 'Apartment' && ownerId ? await apartmentPlanWithRoom(ownerId) : null;
  if (covered) return { mode: 'covered' as const, rentalType, gstPercent, covered, plansForFlats };
  if (price <= 0 && minimum <= 0) return { mode: 'free' as const, gstPercent, rentalType, plansForFlats };

  const base = { mode: 'perProperty' as const, rentalType, band, bandLabel: bandLabel(band), gstPercent, plansForFlats };
  if (isSqft) {
    const sqft = sqftOf(input.area);
    return { ...base, needsArea: !sqft, sqft, ratePerSqft: price, minimum, charges: sqft ? withGst(Math.max(price * sqft, minimum), gstPercent) : null };
  }
  return { ...base, needsArea: false, sqft: null, ratePerSqft: null, minimum: null, charges: withGst(price, gstPercent) };
};

// How a new listing starts. What the app says about money is never taken: the
// cost is worked out here.
export const listingStateForNew = async (input: ListingInput & { rentalPlanId?: unknown }, ownerId: string): Promise<{ error: string } | { data: Record<string, unknown> }> => {
  const quote = await quoteListing(input, ownerId);
  if (quote.mode === 'free') return { data: { listingPayment: 'Free' } };
  if (quote.mode === 'covered') return { data: { listingPayment: 'Plan', rentalSubscriptionId: quote.covered.subscriptionId } };
  if (quote.mode === 'plan') {
    const plan = quote.plans.find((p) => p.id === input.rentalPlanId);
    if (quote.rooms === 0) return { error: 'Please enter how many rooms you have.' };
    if (!plan) return { error: 'Please choose a plan for this property.' };
    if (!plan.fits) return { error: `The ${plan.name} plan is too small for ${quote.rooms} rooms and ${quote.beds} beds. Please choose a bigger plan.` };
    return { data: { listingPayment: 'Pending', rentalPlanId: plan.id, listingAmount: plan.charges.total } };
  }
  if (quote.needsArea) return { error: 'Please enter the area in sqft.' };
  return { data: { listingPayment: 'Pending', listingAmount: quote.charges!.total } };
};

// A listing buyers may see: approved, paid for, and not on a plan that has ended.
export const liveListingWhere = (now = new Date()) => ({
  verified: true,
  listingPayment: { not: 'Pending' },
  OR: [{ rentalSubscriptionId: null }, { subscription: { cancelledAt: null, endsAt: { gt: now } } }],
});

// The same for one listing that has already been read with its subscription.
export const isListingLive = (property: { verified: boolean; listingPayment: string; rentalSubscriptionId?: string | null; subscription?: { cancelledAt: Date | null; endsAt: Date } | null }, now = new Date()) =>
  property.verified
  && property.listingPayment !== 'Pending'
  && (!property.rentalSubscriptionId || (!!property.subscription && !property.subscription.cancelledAt && property.subscription.endsAt > now));

// What the owner is to pay for a listing now: its cost, or a plan (new or
// renewing). Worked out from the listing, never from what the app sends.
export const rentalCharge = async (ownerId: string, propertyId: string, planId?: string | null): Promise<
  { error: string; status?: number; restored?: boolean } | { total: number; description: string; planId: string | null }
> => {
  const property = await prisma.property.findUnique({ where: { id: propertyId }, include: { subscription: true } });
  if (!property || property.ownerId !== ownerId) return { error: 'Listing not found.', status: 404 };
  if (property.rejected) return { error: 'This listing was not approved. Please contact support.' };
  const gstPercent = await rentalGstPercent();
  const planType = planTypeOf(property.type, property.hostelType);
  const wantedPlan = planId || (property.listingPayment === 'Pending' ? property.rentalPlanId : null);

  if (wantedPlan) {
    const plan = await prisma.rentalPlan.findUnique({ where: { id: wantedPlan } });
    if (!plan || !plan.active || plan.archivedAt || plan.propertyType !== planType || !planIsPaidInApp(plan.propertyType)) {
      return { error: 'This plan is not available any more. Please choose another.' };
    }
    const totals = occupancyTotals(cleanOccupancy(property.occupancy));
    if (!planFits(plan, totals)) return { error: `The ${plan.name} plan is too small for ${totals.rooms} rooms and ${totals.beds} beds.` };
    return { total: withGst(plan.price, gstPercent).total, description: `Needs2U ${plan.name} plan`, planId: plan.id };
  }

  const lapsed = !!property.rentalSubscriptionId && !isListingLive({ ...property, verified: true, listingPayment: 'Plan' });
  if (property.listingPayment !== 'Pending' && !lapsed) return { error: 'This listing is already paid for.' };
  // Its plan ended, but another of the owner's plans has room for it.
  const otherPlan = lapsed && planType === 'Apartment' ? await apartmentPlanWithRoom(ownerId) : null;
  if (otherPlan) {
    await prisma.property.update({ where: { id: property.id }, data: { rentalSubscriptionId: otherPlan.subscriptionId } });
    return { error: `This flat is live again on your ${otherPlan.planName} plan.`, restored: true };
  }
  const quote = await quoteListing(property, null);
  // Its plan ended and its size costs nothing on its own: nothing should keep
  // it hidden, or there would be no way to bring it back.
  if (lapsed && quote.mode === 'free') {
    await prisma.property.update({ where: { id: property.id }, data: { listingPayment: 'Free', rentalSubscriptionId: null } });
    return { error: 'There is nothing to pay for this listing now, so it is live again.', restored: true };
  }
  if (quote.mode !== 'perProperty' || !quote.charges) return { error: 'There is nothing to pay for this listing.' };
  return { total: quote.charges.total, description: `Needs2U listing: ${quote.bandLabel}`, planId: null };
};

// Marks a listing paid, from the payment return page and from the app
// (whichever comes first; the second finds it done). An order can be used once.
type Settled = { error: string } | { done: true; already?: boolean };
export const settleRentalPayment = async (opts: {
  propertyId: string; planId?: string | null; orderId: string; paymentId: string; paidRupees: number | null; ownerId: string;
}): Promise<Settled> => {
  const { propertyId, planId, orderId, paymentId, paidRupees, ownerId } = opts;
  if (paidRupees === null) return { error: 'We could not confirm the amount paid. Please contact support.' };
  const gstPercent = await rentalGstPercent();

  let title = '';
  const outcome = await prisma.$transaction(async (tx): Promise<Settled> => {
    await lockOrder(tx, orderId);
    const earlier = await tx.transaction.findFirst({ where: { razorpayOrderId: orderId } });
    if (earlier) return earlier.type === RENTAL_PAYMENT ? { done: true, already: true } : { error: 'This payment was already used.' };
    if (await tx.booking.count({ where: { razorpayOrderId: orderId } })) return { error: 'This payment was already used.' };

    const property = await tx.property.findUnique({ where: { id: propertyId }, include: { subscription: true } });
    if (!property || property.ownerId !== ownerId) {
      // The listing went away while they were paying: the money goes back.
      await tx.transaction.create({
        data: {
          userId: ownerId, title: 'Refund: rental listing no longer exists', amount: paidRupees, type: 'refund', status: 'Pending', category: 'refund',
          razorpayOrderId: orderId, razorpayPaymentId: paymentId, details: { method: 'source', paidWith: 'Online', paymentId, orderId },
        },
      });
      return { error: `This listing no longer exists. Your payment of ₹${paidRupees} will be refunded.` };
    }

    const now = new Date();
    const wantedPlan = planId || (property.listingPayment === 'Pending' ? property.rentalPlanId : null);
    if (wantedPlan) {
      const plan = await tx.rentalPlan.findUnique({ where: { id: wantedPlan } });
      if (!plan) return { error: 'This plan is not available any more. Please contact support.' };
      const charges = withGst(plan.price, gstPercent);
      if (paidRupees + 1 < charges.total) return { error: `The payment (₹${paidRupees}) is less than the plan's price (₹${charges.total}). Please contact support.` };
      // The same plan again adds its days after the current period; another
      // one takes over now.
      const current = property.subscription && !property.subscription.cancelledAt && property.subscription.endsAt > now ? property.subscription : null;
      const from = current && current.planId === plan.id ? current.endsAt : now;
      if (current) {
        await tx.rentalSubscription.update({ where: { id: current.id }, data: { cancelledAt: now, note: current.planId === plan.id ? 'Renewed' : `Replaced by ${plan.name}` } });
      }
      const subscription = await tx.rentalSubscription.create({
        data: {
          planId: plan.id, ownerId, propertyId: property.id, startsAt: now, endsAt: new Date(from.getTime() + plan.durationDays * DAY_MS),
          amountDue: charges.total, amountPaid: paidRupees, gstAmount: charges.gstAmount, paidAt: now, paymentMethod: 'Online', source: 'online',
          paymentOrderId: orderId, paymentId,
        },
      });
      await tx.property.update({
        where: { id: property.id },
        data: { listingPayment: 'Paid', listingAmount: paidRupees, listingPaidAt: now, rentalPlanId: plan.id, rentalSubscriptionId: subscription.id, listingOrderId: orderId, listingPaymentId: paymentId },
      });
      title = `${plan.name} plan for ${property.title}`;
    } else {
      const quote = await quoteListing(property, null);
      const due = quote.mode === 'perProperty' && quote.charges ? quote.charges.total : (property.listingAmount || 0);
      if (paidRupees + 1 < due) return { error: `The payment (₹${paidRupees}) is less than the listing's cost (₹${due}). Please contact support.` };
      await tx.property.update({
        where: { id: property.id },
        data: { listingPayment: 'Paid', listingAmount: paidRupees, listingPaidAt: now, rentalSubscriptionId: null, listingOrderId: orderId, listingPaymentId: paymentId },
      });
      title = `Listing for ${property.title}`;
    }
    await tx.transaction.create({
      data: { userId: ownerId, title: `Rentals: ${title}`, amount: paidRupees, type: RENTAL_PAYMENT, status: 'Success', razorpayOrderId: orderId, razorpayPaymentId: paymentId },
    });
    return { done: true };
  });

  if ('done' in outcome && !outcome.already) {
    notifyUser(ownerId, 'Payment received', `${title}: thank you. Buyers will see it once it is approved.`, { type: 'rental_listing', propertyId });
  }
  return outcome;
};

// A paid listing admin turned down: the money goes to admin's Refunds to be
// returned by hand, and the listing owes again if it is ever approved. Flats
// on an admin-assigned plan just stop counting against it.
export const refundRejectedListing = async (propertyId: string): Promise<number> => {
  return prisma.$transaction(async (tx) => {
    const property = await tx.property.findUnique({ where: { id: propertyId }, include: { subscription: true } });
    if (!property || property.listingPayment !== 'Paid' || !property.listingOrderId) return 0;
    const sub = property.subscription;
    const amount = sub && sub.source === 'online' && sub.propertyId === property.id ? sub.amountPaid : (property.listingAmount || 0);
    if (amount <= 0) return 0;
    if (sub && sub.propertyId === property.id && !sub.cancelledAt) {
      await tx.rentalSubscription.update({ where: { id: sub.id }, data: { cancelledAt: new Date(), note: 'Listing not approved' } });
    }
    await tx.transaction.create({
      data: {
        userId: property.ownerId, title: `Refund: listing not approved — ${property.title}`, amount, type: 'refund', status: 'Pending', category: 'refund',
        // Not razorpayPaymentId: that is unique, and belongs to the payment's own row.
        razorpayOrderId: property.listingOrderId,
        details: { method: 'source', paidWith: 'Online', paymentId: property.listingPaymentId, orderId: property.listingOrderId },
      },
    });
    await tx.property.update({ where: { id: property.id }, data: { listingPayment: 'Pending', rentalSubscriptionId: null, listingOrderId: null, listingPaymentId: null, listingPaidAt: null } });
    return amount;
  });
};
