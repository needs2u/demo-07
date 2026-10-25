import express, { Response, RequestHandler } from 'express';
import crypto from 'crypto';
import fetch from 'node-fetch';
import prisma from '../prismaClient';
import { loadTimePricingRules, findTimePricingRule, applyTimePricing } from '../lib/timePricing';
import { refundCancelledBooking } from '../lib/refunds';
import { cancelAllAddOns } from '../lib/addons';
import { claimCouponForBooking, confirmCouponClaim } from '../lib/coupons';
import { allowedWalletDiscount } from '../lib/walletSettings';
import { ADVANCE_PAID, resolveAdvanceAmount, payAfterServiceFor, withPayAfterService } from '../lib/advancePayment';
import { loadPaymentCharges, expectedPaymentCharge, isFlatPaymentCharge, CHECKOUT_WINDOW_MS } from '../lib/paymentCharges';
import { authenticateToken, requirePermission, adminHasPage, AuthRequest } from '../middleware/auth';
import { BOOKING_PAGES } from '../lib/adminPages';
import { getDistanceFromLatLonInKm } from '../utils/geo';
import { sanitizeWorker } from '../utils/sanitizeWorker';


const router = express.Router();

// Catalog lets a sub-service override its parent subcategory's
// serviceRequestType ("Direct Worker" broadcasts to workers, "Our Team"
// routes to admin for manual assignment — see admin1's catalog.tsx), but
// nothing downstream ever actually consulted it: booking creation and the
// "Our Team" badge/assignment gating both only checked the subcategory's
// own flag, silently ignoring any sub-service-level override an admin had
// configured. A bundle of several different sub-services (CartScreen can
// combine picks from one subcategory into a single booking) routes to "Our
// Team" if ANY of them require it — safer than auto-broadcasting a
// sub-service an admin explicitly marked for manual assignment.
function resolveServiceRequestType(
  subcategory: { serviceRequestType?: string | null } | null | undefined,
  matchedSubServices: { serviceRequestType?: string | null }[]
): 'Direct Worker' | 'Our Team' {
  if (matchedSubServices.length > 0) {
    return matchedSubServices.some(s => s.serviceRequestType === 'Our Team') ? 'Our Team' : 'Direct Worker';
  }
  return (subcategory?.serviceRequestType === 'Our Team') ? 'Our Team' : 'Direct Worker';
}

// Same resolution, but for a booking already in the database — matches its
// stored subServicePreference (a display-name string, comma-separated for a
// bundle; see the identical convention/caveat in createBooking below)
// against the subcategory's own subServices instead of doing fresh lookups.
function resolveStoredServiceRequestType(
  subcategory: { serviceRequestType?: string | null; subServices?: { name: string; serviceRequestType?: string | null }[] } | null | undefined,
  subServicePreference: string | null | undefined
): 'Direct Worker' | 'Our Team' {
  const subServices = subcategory?.subServices;
  if (!subServicePreference || !subServices?.length) {
    return resolveServiceRequestType(subcategory, []);
  }
  const prefNames = String(subServicePreference).split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  const matched = subServices.filter(s => prefNames.includes(s.name.trim().toLowerCase()));
  return resolveServiceRequestType(subcategory, matched);
}

const getMyBookings: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // Admins see every booking here — only with one of the Bookings pages.
    if (req.user?.role === 'admin' && !(await adminHasPage(req, BOOKING_PAGES))) {
      res.status(403).json({ message: 'Access denied. Your role does not have access to this page.' });
      return;
    }
    const bookings = await withPayAfterService(await prisma.booking.findMany({
      where: req.user?.role === 'admin' ? undefined : {
        OR: [
          { userId: req.user?.id },
          { propertyOwnerId: req.user?.id }
        ]
      },
      include: {
        worker: true,
        subcategory: { include: { subServices: true } },
        // select, not `true` — a bare `true` here previously fetched the
        // full User row (passwordHash included), which then leaked into
        // the response below via the `...b` spread since only `worker`
        // gets overridden/sanitized after the spread, not `user`.
        user: { select: { id: true, name: true, phone: true } },
        property: true,
        propertyOwner: { select: { id: true, name: true, phone: true } },
        callLogs: true
      },
      orderBy: { createdAt: 'desc' }
    }));
    // map id to _id for frontend backward compatibility
    const mapped = bookings.map(b => ({
      ...b,
      _id: b.id,
      worker: b.worker ? sanitizeWorker(b.worker) : null,
      workerId: b.worker ? { ...sanitizeWorker(b.worker), _id: b.worker.id } : null,
      subcategory: withoutSubServices(b.subcategory),
      subcategoryId: b.subcategory ? { ...withoutSubServices(b.subcategory), _id: b.subcategory.id } : null,
      resolvedServiceRequestType: resolveStoredServiceRequestType(b.subcategory, b.subServicePreference),
      serviceName: b.property ? `Property Visit - ${b.property.title}` : (b.subcategory?.name || 'General Service'),
      customerId: b.user ? { name: b.user.name, phone: b.user.phone, _id: b.user.id } : null,
      propertyId: b.property ? { ...b.property, _id: b.property.id } : null,
      propertyOwnerId: b.propertyOwner ? { name: b.propertyOwner.name, _id: b.propertyOwner.id } : null,
    }));
    res.json(mapped);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// The Roles & Access matrix defines 'bookings.read', and an admin can be
// scoped to a single category — neither ever had any effect here before:
// every admin token just saw every booking in every category regardless of
// their role's permissions or assigned category. categoryId, when the
// calling admin has one, restricts to bookings whose subcategory is in that
// category; 'rentals' is treated as matching property-visit bookings too,
// since those have no subcategory of their own (see Booking.subcategoryId's
// nullability) but are still that category's own domain of work.
const getAllBookings: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const categoryId = req.user?.categoryId;
    const bookings = await withPayAfterService(await prisma.booking.findMany({
      where: categoryId ? {
        OR: [
          { subcategory: { categoryId } },
          ...(categoryId === 'rentals' ? [{ propertyId: { not: null } }] : []),
        ],
      } : undefined,
      include: {
        worker: true,
        subcategory: { include: { subServices: true } },
        // select, not `true` — see identical note in getMyBookings above.
        user: { select: { id: true, name: true, phone: true } },
        property: true,
        propertyOwner: { select: { id: true, name: true, phone: true } },
        callLogs: true
      },
      orderBy: { createdAt: 'desc' }
    }));
    const mapped = bookings.map(b => ({
      ...b,
      _id: b.id,
      worker: b.worker ? sanitizeWorker(b.worker) : null,
      workerId: b.worker ? { ...sanitizeWorker(b.worker), _id: b.worker.id } : null,
      subcategory: withoutSubServices(b.subcategory),
      subcategoryId: b.subcategory ? { ...withoutSubServices(b.subcategory), _id: b.subcategory.id } : null,
      resolvedServiceRequestType: resolveStoredServiceRequestType(b.subcategory, b.subServicePreference),
      serviceName: b.property ? `Property Visit - ${b.property.title}` : (b.subcategory?.name || 'General Service'),
      customerId: b.user ? { name: b.user.name, _id: b.user.id } : null,
      propertyId: b.property ? { ...b.property, _id: b.property.id } : null,
      propertyOwnerId: b.propertyOwner ? { name: b.propertyOwner.name, _id: b.propertyOwner.id } : null,
    }));
    res.json(mapped);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// A rate/amount pair can mean "this many percent of base" or "this many
// rupees flat" depending on its *Type sibling field (gstType, convenienceType,
// platformFeeType, insuranceType all follow this same convention) — shared
// by both the property-visit and regular-booking server-side recalculation
// below so the two don't drift out of sync with each other.
// The sub-service rows are loaded with each booking only to work out its
// serviceRequestType above; no client reads them from a booking. Sending
// them made every booking carry its service's whole sub-service list (long
// text arrays included), twice — a booking history's response grew into
// megabytes that the apps then had to hold in memory.
const withoutSubServices = <T extends { subServices?: unknown } | null | undefined>(subcategory: T) => {
  if (!subcategory) return subcategory;
  const { subServices: _subServices, ...rest } = subcategory as any;
  return rest;
};

export const resolveFeeAmount = (rate: number | null | undefined, type: string | null | undefined, base: number): number => {
  const r = rate || 0;
  return type === 'flat' ? r : base * (r / 100);
};

// A sub-service's own pricing fields (set by admin on the specific option,
// e.g. "Gas Refilling" under "AC & Cooling Services") take priority over its
// parent Subcategory's wherever admin actually set one — null means
// "inherit the parent". Mirrors resolveEffectivePricing in the customer
// app's subServiceCatalog.ts so the two never disagree about which value
// wins; this is the server-side half of that same fix.
export const resolveEffectivePricing = (subService: any, parent: any): any => {
  if (!subService) return parent;
  // An amount and its percent/flat type inherit together — a sub-service
  // with a blank rate but its own saved type used to take the parent's "10"
  // and read it as ₹10 flat instead of 10%. Keep in step with the customer
  // app's subServiceCatalog.ts.
  const pair = (amount: any, type: any, parentAmount: any, parentType: any) =>
    amount == null ? [parentAmount, parentType] : [amount, type ?? parentType];
  const [discount, discountType] = pair(subService.discount, subService.discountType, parent?.discount, parent?.discountType);
  const [gstRate, gstType] = pair(subService.gstRate, subService.gstType, parent?.gstRate, parent?.gstType);
  const [convenienceRate, convenienceType] = pair(subService.convenienceRate, subService.convenienceType, parent?.convenienceRate, parent?.convenienceType);
  const [insuranceFee, insuranceType] = pair(subService.insuranceFee, subService.insuranceType, parent?.insuranceFee, parent?.insuranceType);
  const [platformFee, platformFeeType] = pair(subService.platformFee, subService.platformFeeType, parent?.platformFee, parent?.platformFeeType);
  return {
    ...parent,
    price: subService.price ?? parent?.price,
    discount,
    discountType,
    gstRate,
    gstType,
    convenienceRate,
    convenienceType,
    insuranceFee,
    insuranceType,
    platformFee,
    platformFeeType,
    visitationFee: subService.visitationFee ?? parent?.visitationFee,
    chargesType: subService.chargesType ?? parent?.chargesType,
    // A sub-service that does not say whether it needs an advance does what
    // its parent does, amount included (see lib/advancePayment.ts).
    advanceRequired: subService.advanceRequired ?? parent?.advanceRequired,
    advanceAmount: subService.advanceRequired == null ? parent?.advanceAmount : (subService.advanceAmount ?? parent?.advanceAmount),
  };
};

// The unit price the apps actually charge: configured price less the
// service's own discount (not a coupon — that arrives as discountAmount).
export const resolveDiscountedUnitPrice = (pricing: any): number => {
  const price = pricing?.price || 0;
  const discount = pricing?.discount
    ? (pricing.discountType === 'flat' ? pricing.discount : (price * pricing.discount) / 100)
    : 0;
  return Math.max(0, price - discount);
};

// The least a booking of `base` rupees can cost at these rates, before any
// coupon/coins — the same formula BookingScreen and CartScreen charge with.
const resolveExpectedTotal = (pricing: any, base: number): number => {
  const convenience = resolveFeeAmount(pricing.convenienceRate, pricing.convenienceType, base);
  const platform = resolveFeeAmount(pricing.platformFee, pricing.platformFeeType, base);
  const insurance = resolveFeeAmount(pricing.insuranceFee, pricing.insuranceType, base);
  const visitation = Number(pricing.visitationFee || 0);
  // GST is charged on (base + every fee), not on the raw base alone.
  const gst = resolveFeeAmount(pricing.gstRate, pricing.gstType, base + convenience + platform + insurance + visitation);
  return base + convenience + platform + insurance + visitation + gst;
};

// Delivery/Logistics vehicle types price from distance + admin-configured
// per-km Settings rows, not subcategory.price — shared by both the general
// price-floor check and the delivery-specific one below so a delivery
// booking is never double-validated against subcategory.price too (which
// isn't how its fare is actually computed and would produce a bogus floor).
const DELIVERY_VEHICLE_RATE_KEYS: Record<string, { baseKey: string; perKmKey: string }> = {
  '2 wheeler': { baseKey: 'DELIVERY_BIKE_BASE_PRICE', perKmKey: 'DELIVERY_BIKE_PER_KM' },
  '3 wheeler': { baseKey: 'DELIVERY_AUTO_BASE_PRICE', perKmKey: 'DELIVERY_AUTO_PER_KM' },
  'mini truck': { baseKey: 'DELIVERY_TROLLEY_BASE_PRICE', perKmKey: 'DELIVERY_TROLLEY_PER_KM' },
  'truck': { baseKey: 'DELIVERY_TRUCK_BASE_PRICE', perKmKey: 'DELIVERY_TRUCK_PER_KM' },
  '14ft truck (pro)': { baseKey: 'DELIVERY_TRUCK_BASE_PRICE', perKmKey: 'DELIVERY_TRUCK_PER_KM' },
  '20ft container (max)': { baseKey: 'DELIVERY_TRUCK_BASE_PRICE', perKmKey: 'DELIVERY_TRUCK_PER_KM' },
};

// Checks a Razorpay payment the app says it made for `amount` rupees of this
// booking: a full UPI/Card payment, or the advance of a Cash on Delivery one.
// Returns why it fails, or null when it is good.
//
// The signature is re-verified here, independently, so a booking can only
// ever be marked paid off a genuine, cryptographically-confirmed payment
// rather than trusting whatever the client claims — the same HMAC check
// /api/razorpay/verify-payment does.
//
// The signature only proves this orderId/paymentId pair is genuinely from
// Razorpay — it says nothing about the AMOUNT actually paid, and CartScreen's
// multi-group checkout pays for the whole cart ONCE via Razorpay but then
// forwards that same proof to N separate booking-creation calls (one per
// group). Without the amount check, every group independently passes
// verification and gets marked paid, with nothing stopping the sum of what
// they claim from exceeding what was actually charged once. Fetching the
// order directly from Razorpay (not trusting anything client-supplied) gives
// the real amount_paid; summing what this order's already-created bookings
// took from it (the whole total of a paid booking, the advance of an
// advance-paid one) catches an over-claim regardless of how many calls split it.
const verifyRazorpayPayment = async (orderId: any, paymentId: any, signature: any, amount: number): Promise<string | null> => {
  if (!orderId || !paymentId || !signature) return 'Missing payment verification details.';
  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '')
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  if (expectedSignature !== signature) return 'Payment verification failed.';

  const keyId = process.env.RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY;
  const keySecret = process.env.RAZORPAY_KEY_SECRET || process.env.RAZORPAY_SECRET;
  if (keyId && keySecret) {
    try {
      const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
      const orderRes = await fetch(`https://api.razorpay.com/v1/orders/${orderId}`, {
        headers: { Authorization: authHeader }
      });
      const orderData: any = await orderRes.json();
      if (orderRes.ok && typeof orderData?.amount_paid === 'number') {
        const amountPaidRupees = orderData.amount_paid / 100;
        const [paidAgg, advanceAgg] = await Promise.all([
          prisma.booking.aggregate({ where: { razorpayOrderId: orderId, paymentStatus: 'Paid' }, _sum: { totalAmount: true } }),
          prisma.booking.aggregate({ where: { razorpayOrderId: orderId, paymentStatus: ADVANCE_PAID }, _sum: { advanceAmount: true } }),
        ]);
        const alreadyApplied = (paidAgg._sum.totalAmount || 0) + (advanceAgg._sum.advanceAmount || 0);
        if (alreadyApplied + amount > amountPaidRupees + 5) return 'This payment has already been fully applied to a booking.';
      }
    } catch (rzpLookupErr) {
      // Can't reach Razorpay to double-check the amount — the HMAC
      // signature above is still a genuine cryptographic guarantee this
      // payment is real, so proceed rather than block a legitimate
      // booking over a network hiccup on this secondary check.
      console.error('Razorpay order amount verification failed (proceeding on signature alone):', rzpLookupErr);
    }
  }
  return null;
};

const createBooking: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { subcategoryId, workerId, propertyId, propertyOwnerId, date, time, address, notes, totalAmount, paymentMethod, priorityFee, lat, lng, dropAddress, dropLat, dropLng, baseAmount, gstAmount, convenienceFee, insuranceFee, platformFee, visitationFee, chargesType, subServicePreference, couponCode, discountAmount, coinsUsed, finalAmount, quantity, codFee, checkoutId, razorpayOrderId, razorpayPaymentId, razorpaySignature, walletDiscount, advanceAmount, paymentFee } = req.body;

    // Ensure user exists before connecting
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    // admin/src/routes/settings.tsx's Maintenance mode switch previously did
    // nothing but flip local state and show a toast — "Suspend new bookings
    // across all apps" wasn't backed by anything anywhere. This is the one
    // enforcement point that makes it real.
    const maintenanceSetting = await prisma.setting.findUnique({ where: { key: 'MAINTENANCE_MODE' } });
    if (maintenanceSetting?.value === 'true') {
      res.status(503).json({ message: 'New bookings are temporarily paused for maintenance. Please try again shortly.' });
      return;
    }

    // Captured into a local so the $transaction callback below can use it
    // — TS narrowing on `req.user?.id` doesn't survive into a nested
    // closure (req.user could theoretically be reassigned before the
    // callback runs), so `req.user.id` inside it is typed as possibly
    // undefined even though it's already guaranteed safe here.
    const userId = req.user.id;

    // address is a required column, but was previously trusted blind — an
    // empty/whitespace string (or one that's missing entirely) used to slip
    // straight into prisma.booking.create and only fail with an opaque
    // Prisma validation error, or worse, succeed with junk. lat/lng are
    // legitimately optional on the schema (not every flow geocodes), so
    // they're intentionally not required here — this only guards the one
    // field the DB itself treats as mandatory.
    if (!propertyId && (!address || !String(address).trim())) {
      res.status(400).json({ message: 'A service address is required.' });
      return;
    }

    let finalTotalAmount = totalAmount !== undefined ? totalAmount : 0;
    let finalBaseAmount = baseAmount || 0;
    let finalGstAmount = gstAmount || 0;
    let finalConvenienceFee = convenienceFee || 0;
    let finalPlatformFee = platformFee || 0;
    let finalVisitationFee = visitationFee !== undefined ? Number(visitationFee) : 0;

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    // Validate subcategoryId up front — clients occasionally send a stale/
    // unresolved id (e.g. a legacy seed slug that no longer matches a real
    // row once the catalog is edited via the admin panel). Catching that here
    // avoids both a raw 500/P2025 crash on the create() below and, worse,
    // deducting the user's wallet balance for a booking that then fails to
    // create (the wallet debit isn't transactional with the booking insert).
    let subcategory: Awaited<ReturnType<typeof prisma.subcategory.findUnique>> = null;
    if (subcategoryId) {
      subcategory = await prisma.subcategory.findUnique({ where: { id: subcategoryId } });
      if (!subcategory) {
        res.status(400).json({ message: 'Selected service is no longer available. Please go back and reselect it.' });
        return;
      }
    }

    // A request that times out client-side (slow connection, etc.) has
    // often still reached and been fully processed by the server — the
    // customer app shows "network error" and lets the customer retry, with
    // no way to know the visit was already booked and paid for. Treat an
    // identical very-recent request (same user, same property, same visit
    // slot, not cancelled) as that same booking instead of creating (and
    // charging for) a duplicate.
    if (propertyId) {
      const recentDuplicate = await prisma.booking.findFirst({
        where: {
          userId: user.id,
          propertyId,
          date,
          time,
          status: { not: 'Cancelled' },
          createdAt: { gte: new Date(Date.now() - 10 * 60 * 1000) }
        },
        orderBy: { createdAt: 'desc' },
        include: { worker: true, subcategory: true }
      });
      if (recentDuplicate) {
        res.status(200).json({
          ...recentDuplicate,
          _id: recentDuplicate.id,
          worker: recentDuplicate.worker ? sanitizeWorker(recentDuplicate.worker) : null,
          workerId: recentDuplicate.worker ? { ...sanitizeWorker(recentDuplicate.worker), _id: recentDuplicate.worker.id } : null,
          subcategoryId: recentDuplicate.subcategory ? { ...recentDuplicate.subcategory, _id: recentDuplicate.subcategory.id } : null
        });
        return;
      }
    }

    // Secure calculation for Property Visits — recompute server-side
    // regardless of payment method (was gated to Wallet-only, which was
    // fine while Wallet was the only option; now that UPI is available
    // too, a client sending a mismatched totalAmount over UPI would have
    // skipped this validation entirely).
    if (propertyId && subcategoryId) {
      if (subcategory) {
        const pastVisits = await prisma.booking.count({
          where: { userId: user.id, subcategoryId, status: { not: 'Cancelled' } }
        });
        
        const freeVisitsAllowed = subcategory.freeVisitsPerUser || 0;
        const isFree = pastVisits < freeVisitsAllowed;

        finalBaseAmount = isFree ? 0 : (subcategory.price || 0);
        // GST is now charged on (base + convenience + platform fee), not on
        // the raw base alone — was computed independently off finalBaseAmount
        // the same way convenience/platform fee is, which meant GST came
        // entirely out of the platform's own margin instead of being passed
        // through to the customer on top of it (e.g. base ₹59 + convenience
        // ₹9 + GST-on-59 ₹11 = ₹79, undercharging vs. the intended ₹59 + ₹9
        // + GST-on-68 ₹12.24 = ₹80.24 — the platform was absorbing GST on
        // its own convenience fee instead of collecting it).
        finalConvenienceFee = isFree ? 0 : resolveFeeAmount(subcategory.convenienceRate, subcategory.convenienceType, finalBaseAmount);
        finalPlatformFee = isFree ? 0 : resolveFeeAmount(subcategory.platformFee, subcategory.platformFeeType, finalBaseAmount);
        finalGstAmount = isFree ? 0 : resolveFeeAmount(subcategory.gstRate, subcategory.gstType, finalBaseAmount + finalConvenienceFee + finalPlatformFee);
        finalTotalAmount = finalBaseAmount + finalGstAmount + finalConvenienceFee + finalPlatformFee;
      }
    }

    // Paying by wallet can carry a discount admin set (Settings > Wallet),
    // for all bookings, one category or one service. The app sends what it
    // took off; it is honoured only up to what the offer really gives on
    // this bill, and never for another payment method.
    let finalWalletDiscount = 0;
    if (paymentMethod === 'Wallet') {
      const offerTarget = { categoryId: subcategory?.categoryId, subcategoryId: subcategory?.id };
      if (propertyId && subcategoryId && subcategory) {
        // A property visit's total was just worked out here, so its wallet
        // discount is too.
        finalWalletDiscount = await allowedWalletDiscount(offerTarget, finalTotalAmount);
        finalTotalAmount = Math.round((finalTotalAmount - finalWalletDiscount) * 100) / 100;
      } else {
        const claimed = Math.max(0, Number(walletDiscount) || 0);
        if (claimed > 0) {
          const allowed = await allowedWalletDiscount(offerTarget, (Number(finalTotalAmount) || 0) + claimed);
          if (claimed > allowed + 0.5) {
            res.status(400).json({ message: 'The wallet offer has changed. Please check the price and try again.' });
            return;
          }
          finalWalletDiscount = claimed;
        }
      }
    }

    // The payment method's charge (admin: Settings > Payments; see
    // lib/paymentCharges.ts). The app works it out and adds it to the
    // total; it is checked here against the settings, so it can be neither
    // left out nor changed, and it goes into the price floors below, so the
    // total really has to include it. A flat charge is paid once per
    // checkout: a later booking of the same cart order carries none.
    const isCod = String(paymentMethod || '').toUpperCase() === 'COD';
    const cleanCheckoutId = typeof checkoutId === 'string' ? checkoutId.trim().slice(0, 64) : '';
    const claimedCharge = Math.round(Math.max(0, Number(isCod ? codFee : paymentFee) || 0) * 100) / 100;
    let paymentCharge = 0;
    if (!propertyId) {
      const charges = await loadPaymentCharges();
      const checkoutPaidFlat = isFlatPaymentCharge(charges, paymentMethod) && !!cleanCheckoutId && !!(await prisma.booking.findFirst({
        where: {
          userId: user.id,
          checkoutId: cleanCheckoutId,
          createdAt: { gte: new Date(Date.now() - CHECKOUT_WINDOW_MS) },
          OR: [{ codFee: { gt: 0 } }, { paymentFee: { gt: 0 } }],
        },
        select: { id: true },
      }));
      const expectedCharge = expectedPaymentCharge(charges, paymentMethod, {
        total: Number(finalTotalAmount) || 0,
        claimed: claimedCharge,
        discounts: (Number(discountAmount) || 0) + (Number(coinsUsed) || 0) + finalWalletDiscount,
      }, checkoutPaidFlat);
      if (Math.abs(claimedCharge - expectedCharge) > 0.5) {
        res.status(400).json({ message: 'The charge for this payment method has changed. Please check the price and try again, or update the Needs2U app.' });
        return;
      }
      paymentCharge = claimedCharge;
    }

    const isDeliveryVehicle =!!(subcategory && DELIVERY_VEHICLE_RATE_KEYS[subcategory.name.trim().toLowerCase()]);

    // subServicePreference is only ever a display name (no real sub-service
    // id is threaded through the booking flow), so this is a best-effort
    // case-insensitive match within the subcategory — same convention the
    // customer app uses to key its own lookup. No match (name doesn't
    // correspond to a real sub-service, or none was selected) just falls
    // back to the subcategory's own rates via resolveEffectivePricing.
    let matchedSubService: any = null;
    // Every sub-service actually matched against subServicePreference (one
    // for a single pick, several for a CartScreen bundle) — feeds the
    // serviceRequestType routing decision below, so a bundle containing an
    // "Our Team" sub-service isn't accidentally broadcast to workers just
    // because the single-match variable above stays null for a bundle.
    let matchedSubServicesForRouting: { serviceRequestType?: string | null }[] = [];
    // CartScreen bundles several sub-service picks under one subcategory
    // into ONE combined booking, joined into subServicePreference as a
    // comma-separated list (e.g. "Tap Repair, Flush Tank Repair") — that
    // never exact-matches any single subService row below, so this used to
    // silently fall through to the subcategory's flat price as the price
    // floor regardless of what the bundle's real (often cheaper, per-item)
    // rates add up to. Same bug class as the coupon/discount floor bug
    // already fixed — a legitimately-priced bundle could get rejected as
    // "price doesn't match". Summing each matched item's own price gives an
    // honest floor for the bundle instead.
    let combinedSubServicesFloor: number | null = null;
    // The sub-services of a bundle, each needing its own advance (below).
    let bundleMatches: any[] = [];
    // Admin's time-based pricing (Settings > Time-Based Pricing): the period
    // this booking's start time falls in, if any. Priced at the adjusted
    // rate in the apps, so the price floor below has to use it too, or an
    // off-peak discount would be rejected as underpriced.
    const timePricingRule = subcategory
      ? findTimePricingRule(await loadTimePricingRules(), time, subcategory.categoryId)
      : null;
    if (subcategory && subServicePreference) {
      // The whole text is tried as one sub-service name first: several real
      // names contain a comma themselves ("Tap, Mixer Repair"), and splitting
      // those would look for two sub-services that do not exist.
      const wholeName = String(subServicePreference).trim();
      const wholeMatch = wholeName.includes(',')
        ? await prisma.subService.findFirst({ where: { subcategoryId: subcategory.id, name: { equals: wholeName, mode: 'insensitive' } } })
        : null;
      const prefNames = wholeMatch ? [wholeName] : wholeName.split(',').map((s) => s.trim()).filter(Boolean);
      if (prefNames.length > 1) {
        const matches = await prisma.subService.findMany({
          where: { subcategoryId: subcategory.id, name: { in: prefNames, mode: 'insensitive' } }
        });
        if (matches.length > 0) {
          // Each item is priced and fee'd on its own, exactly as CartScreen
          // bills it — not the items' summed price run through the parent's
          // rates, which disagreed with the cart whenever a sub-service had
          // fees of its own and could reject a correctly priced bundle.
          combinedSubServicesFloor = matches.reduce((sum, s) => {
            const itemPricing = resolveEffectivePricing(s, subcategory);
            return sum + resolveExpectedTotal(itemPricing, applyTimePricing(resolveDiscountedUnitPrice(itemPricing), timePricingRule));
          }, 0);
        }
        matchedSubServicesForRouting = matches;
        bundleMatches = matches;
      } else if (prefNames.length === 1) {
        matchedSubService = await prisma.subService.findFirst({
          where: { subcategoryId: subcategory.id, name: { equals: prefNames[0], mode: 'insensitive' } }
        });
        if (matchedSubService) matchedSubServicesForRouting = [matchedSubService];
      }
    }
    const effectivePricing = resolveEffectivePricing(matchedSubService, subcategory);

    // The advance admin set for this booking's service (Catalog), owed by a
    // Cash on Delivery booking — see lib/advancePayment.ts. A bundle needs
    // each of its sub-services' advance. Property visits never need one.
    const requiredAdvance = !subcategory || propertyId
      ? 0
      : bundleMatches.length > 0
        ? bundleMatches.reduce((sum, s) => sum + resolveAdvanceAmount(resolveEffectivePricing(s, subcategory)), 0)
        : resolveAdvanceAmount(effectivePricing);

    // Secure calculation for regular service bookings (not a property visit,
    // not delivery — that has its own distance-based floor check below,
    // since its fare doesn't come from subcategory.price at all).
    // Previously the server just trusted whatever gstAmount/convenienceFee/
    // totalAmount the client sent for this, the most common booking type —
    // a tampered request could under-report fees or the total outright. As
    // with the delivery check, this only rejects a total LOWER than what
    // the selected sub-service's (or, absent one, the subcategory's) own
    // configured price/rates produce, rather than requiring an exact match,
    // since legitimate extras (priorityFee, quantity) can push it higher.
    if (!propertyId && !isDeliveryVehicle && (combinedSubServicesFloor != null || (effectivePricing && effectivePricing.price != null))) {
      // A bundled multi-item group's own summed price stands in for
      // effectivePricing.price × quantity — quantity there means "this one
      // sub-service repeated N times", which doesn't apply to a bundle of
      // DIFFERENT items; combinedSubServicesFloor already reflects the sum
      // of what was actually requested.
      // The service's own discount is part of the expected price: the apps
      // charge the discounted unit price, so a floor built on the full price
      // rejected every discounted booking.
      const expectedTotal = combinedSubServicesFloor != null
        ? combinedSubServicesFloor
        : resolveExpectedTotal(effectivePricing, applyTimePricing(resolveDiscountedUnitPrice(effectivePricing), timePricingRule) * (quantity || 1));
      const totalDiscounts = (discountAmount || 0) + (coinsUsed || 0) + finalWalletDiscount;
      const expectedFloor = Math.max(0, expectedTotal - totalDiscounts) + paymentCharge;

      if (finalTotalAmount > 0 && finalTotalAmount < expectedFloor - 5) {
        res.status(400).json({ message: 'The submitted price does not match this service\'s configured rate. Please try booking again.' });
        return;
      }
    }

    // Price floor for Delivery/Logistics bookings — the client computes the
    // fare from admin-configurable per-km rates plus the trip distance, and
    // (unlike property visits) that was never checked server-side, so a
    // tampered request could book any delivery vehicle at an arbitrary
    // price. Full recomputation isn't possible here because out-of-station
    // and packers/movers surcharges are legitimate customer-selected extras
    // with no corresponding field on Booking to verify them against — so
    // this only rejects a submitted price that's LOWER than the base fare
    // (base price + distance charge), which is the actual exploit, while
    // still allowing it to be higher for those extras.
    if (!propertyId && isDeliveryVehicle && subcategory) {
      const rateKeys = DELIVERY_VEHICLE_RATE_KEYS[subcategory.name.trim().toLowerCase()];

      if (rateKeys) {
        const settingsRows = await prisma.setting.findMany({
          where: { key: { in: [rateKeys.baseKey, rateKeys.perKmKey, 'DELIVERY_BASE_KM'] } }
        });
        const settingsMap: Record<string, string> = {};
        settingsRows.forEach((s) => { settingsMap[s.key] = s.value; });

        const baseKmAllowance = settingsMap['DELIVERY_BASE_KM'] ? Number(settingsMap['DELIVERY_BASE_KM']) : 2;
        const basePrice = settingsMap[rateKeys.baseKey] ? Number(settingsMap[rateKeys.baseKey]) : 0;
        const perKmRate = settingsMap[rateKeys.perKmKey] ? Number(settingsMap[rateKeys.perKmKey]) : 0;

        let distanceKm = 5; // Same default the client falls back to when coords are missing.
        if (lat && lng && dropLat && dropLng) {
          distanceKm = Math.max(1, Math.round(getDistanceFromLatLonInKm(lat, lng, dropLat, dropLng) * 10) / 10);
        }

        const extraKm = Math.max(0, distanceKm - baseKmAllowance);
        const distanceCharge = Math.round(extraKm * perKmRate);
        const totalDiscounts = (discountAmount || 0) + (coinsUsed || 0) + finalWalletDiscount;
        const expectedBaseFare = Math.max(0, basePrice + distanceCharge - totalDiscounts) + paymentCharge;

        if (finalTotalAmount > 0 && finalTotalAmount < expectedBaseFare - 5) {
          res.status(400).json({ message: 'The submitted price does not match the expected fare for this trip. Please try booking again.' });
          return;
        }
      }
    }

    // A UPI booking is only ever created by the app AFTER Razorpay's own
    // checkout reports success (see RazorpayCheckoutScreen.tsx / the
    // PAYMENT_SUCCESS_ listeners) — nothing creates one on cancel/failure.
    // The payment is re-checked here (see verifyRazorpayPayment above). If
    // the amount is 0 (a free visit) there's nothing to have paid for, so
    // this is skipped.
    // DeliveryFlowScreen also offers a Card option, uppercased to 'CARD'
    // before it reaches here — same Razorpay checkout, same proof shape,
    // so it needs the exact same verification UPI gets. Previously only
    // 'UPI' was checked, so a genuinely-paid Card booking was created but
    // left at paymentStatus 'Pending' forever with no razorpay ids stored.
    let upiPaymentVerified = false;
    if ((paymentMethod === 'UPI' || paymentMethod === 'CARD') && finalTotalAmount > 0) {
      const paymentError = await verifyRazorpayPayment(razorpayOrderId, razorpayPaymentId, razorpaySignature, finalTotalAmount);
      if (paymentError) {
        res.status(400).json({ message: paymentError });
        return;
      }
      upiPaymentVerified = true;
    }

    // Cash on Delivery for a service that needs an advance: the app takes
    // the advance through the same online checkout before booking, and the
    // rest is paid to the partner after the service. A booking that comes
    // without it (an app from before advances, say) is refused rather than
    // booked with nothing paid. An advance the app paid when none is needed
    // any more (admin turned it off meanwhile) is still recorded as paid.
    const bookingTotal = Number(finalTotalAmount) || 0;
    const advanceDue = isCod ? Math.min(requiredAdvance, bookingTotal) : 0;
    const claimedAdvance = isCod ? Math.round(Math.min(Math.max(0, Number(advanceAmount) || 0), bookingTotal) * 100) / 100 : 0;
    if (advanceDue > 0 && claimedAdvance < advanceDue - 0.5) {
      res.status(400).json({ message: `This service needs an advance of ₹${advanceDue.toFixed(2)}, paid online when you book. Please pay online, or update the Needs2U app.` });
      return;
    }
    let advancePaid = 0;
    if (claimedAdvance > 0) {
      const paymentError = await verifyRazorpayPayment(razorpayOrderId, razorpayPaymentId, razorpaySignature, claimedAdvance);
      if (paymentError) {
        res.status(400).json({ message: paymentError });
        return;
      }
      advancePaid = claimedAdvance;
    }

    // A coupon discount is honoured only for a real, usable coupon, within
    // what that coupon gives, and within the user's allowed number of uses.
    // The amount used to be taken from the request as sent.
    const couponResult = await claimCouponForBooking({
      userId: user.id,
      couponCode,
      discountAmount,
      checkoutId,
      totalAmount: (Number(finalTotalAmount) || 0) + finalWalletDiscount,
      coinsUsed: Number(coinsUsed) || 0,
      clientBase: Number(baseAmount) || 0,
      categoryId: subcategory?.categoryId,
      subcategoryId: subcategory?.id,
    });
    if ('error' in couponResult) {
      res.status(400).json({ message: couponResult.error });
      return;
    }

    // Wallet balance check up front — the actual decrement now happens
    // inside the same transaction as the booking create below (was two
    // separate awaits: decrement, then create. If create() threw for ANY
    // reason — a bad subcategory/worker connect, a DB hiccup — the
    // customer's wallet balance was already gone with no booking and no
    // automatic refund, since nothing tied the two writes together).
    if (paymentMethod === 'Wallet' && finalTotalAmount > 0 && user.walletBalance < finalTotalAmount) {
      res.status(400).json({ message: 'Insufficient wallet balance. Please recharge.' });
      return;
    }
    if (coinsUsed && coinsUsed > 0 && user.rewardCoins < coinsUsed) {
      res.status(400).json({ message: 'Insufficient reward coins.' });
      return;
    }
    // CartScreen caps redemption at 10% of the total client-side, but
    // nothing here enforced that — a modified client could send any
    // coinsUsed value up to the user's full balance and effectively get
    // bookings far cheaper than intended.
    if (coinsUsed && coinsUsed > 0 && coinsUsed > (finalTotalAmount + finalWalletDiscount) * 0.1 + 0.5) {
      res.status(400).json({ message: 'Reward coins can only cover up to 10% of the booking total.' });
      return;
    }

    const startOtp = Math.floor(1000 + Math.random() * 9000).toString();

    const booking = await prisma.$transaction(async (tx) => {
      if (paymentMethod === 'Wallet' && finalTotalAmount > 0) {
        await tx.user.update({
          where: { id: user.id },
          data: { walletBalance: { decrement: finalTotalAmount } }
        });
        await tx.transaction.create({
          data: {
            userId: user.id,
            title: propertyId ? 'Property Visit Payment' : 'Service Booking Payment',
            amount: finalTotalAmount,
            type: 'debit',
            status: 'Success'
          }
        });
      }

      if (coinsUsed && coinsUsed > 0) {
        await tx.user.update({
          where: { id: user.id },
          data: { rewardCoins: { decrement: coinsUsed } }
        });
      }

      return tx.booking.create({
      data: {
        user: { connect: { id: userId } },
        subcategory: subcategoryId ? { connect: { id: subcategoryId } } : undefined,
        worker: workerId ? { connect: { id: workerId } } : undefined,
        property: propertyId ? { connect: { id: propertyId } } : undefined,
        propertyOwner: propertyOwnerId ? { connect: { id: propertyOwnerId } } : undefined,
        date,
        time,
        address,
        notes: notes ? String(notes).trim().slice(0, 1000) : undefined,
        totalAmount: finalTotalAmount,
        baseAmount: finalBaseAmount,
        gstAmount: finalGstAmount,
        convenienceFee: finalConvenienceFee,
        insuranceFee: insuranceFee || 0,
        platformFee: finalPlatformFee,
        visitationFee: finalVisitationFee,
        chargesType: chargesType || 'Inclusive',
        paymentMethod: paymentMethod || 'UPI',
        priorityFee: priorityFee || 0,
        // Part of totalAmount, saved on its own so receipts can list it.
        codFee: isCod ? paymentCharge : 0,
        // The charge for paying by wallet / UPI / card (admin: Settings >
        // Payments), checked above like codFee and part of totalAmount.
        // Property visits are priced here and carry none.
        paymentFee: isCod ? 0 : paymentCharge,
        checkoutId: cleanCheckoutId || null,
        quantity: quantity || 1,
        subServicePreference,
        lat,
        lng,
        dropAddress,
        dropLat,
        dropLng,
        couponCode,
        discountAmount: discountAmount || 0,
        // Already taken off totalAmount; saved so receipts can list it.
        walletDiscount: finalWalletDiscount,
        coinsUsed: coinsUsed || 0,
        finalAmount: finalAmount !== undefined ? finalAmount : finalTotalAmount,
        status: 'Pending',
        // Wallet is deducted in the same transaction just above, so it's
        // genuinely paid the moment the row is created. UPI is marked Paid
        // here only once its Razorpay signature has been independently
        // re-verified above (upiPaymentVerified). Cash with a verified
        // advance is 'Advance Paid' (just 'Paid' if the advance covered the
        // whole bill) — Cash with none, and any unverified UPI amount > 0,
        // stays Pending.
        paymentStatus: (paymentMethod === 'Wallet' || upiPaymentVerified)
          ? 'Paid'
          : advancePaid > 0
            ? (advancePaid >= bookingTotal - 0.005 ? 'Paid' : ADVANCE_PAID)
            : 'Pending',
        advanceAmount: advancePaid,
        razorpayOrderId: (upiPaymentVerified || advancePaid > 0) ? razorpayOrderId : undefined,
        razorpayPaymentId: (upiPaymentVerified || advancePaid > 0) ? razorpayPaymentId : undefined,
        startOtp
      },
        include: {
          worker: true,
          subcategory: true
        }
      });
    });
    // Only now does the coupon count as used: the booking exists.
    await confirmCouponClaim(couponResult.claim);
    res.status(201).json({
      ...booking,
      _id: booking.id,
      payAfterService: payAfterServiceFor(booking),
      worker: booking.worker ? sanitizeWorker(booking.worker) : null,
      workerId: booking.worker ? { ...sanitizeWorker(booking.worker), _id: booking.worker.id } : null,
      subcategoryId: booking.subcategory ? { ...booking.subcategory, _id: booking.subcategory.id } : null
    });

    // A property-visit booking always routes to the property owner (set above
    // via propertyOwnerId), and a service explicitly marked "Our Team" routes
    // to admin for manual call + assignment — neither should page workers.
    // The matched sub-service's own override (if this booking picked one)
    // takes precedence over the parent subcategory's setting — see
    // resolveServiceRequestType above.
    const isPropertyBooking = !!propertyId;
    const isOurTeam = !isPropertyBooking && resolveServiceRequestType(subcategory, matchedSubServicesForRouting) === 'Our Team';

    if (!isPropertyBooking && !isOurTeam) {
      // Real-time popup and push notifications both need the same
      // eligibility computation (online + registered for this exact
      // subcategory + within range), so compute it once and target both
      // channels off the same list — previously the socket broadcast used
      // a blind `io.emit(...)` reaching every online worker regardless of
      // their registered skills, while only the push step was actually
      // scoped correctly.
      if (booking.subcategoryId) {
        try {
          const eligibleWorkers = await prisma.worker.findMany({
            where: {
              onlineStatus: true,
              // A worker who's finished onboarding but hasn't had their
              // KYC reviewed yet was receiving real job offers same as any
              // approved worker — admin approval had no effect on this
              // query at all.
              isVerified: true,
              subcategories: {
                some: { id: booking.subcategoryId }
              }
            },
            select: { id: true, lat: true, lng: true, expoPushToken: true }
          });

          let finalWorkers = eligibleWorkers;
          // Was `lat !== undefined && lng !== undefined` — a booking whose
          // lat/lng came through as explicit `null` (not simply omitted)
          // passed that check, then fed null into the distance formula.
          // JS coerces null to 0 in arithmetic, not NaN, so this silently
          // computed every worker's distance from (0, 0) — off the coast of
          // Africa, thousands of km from any real worker — meaning the <= 5km
          // filter excluded every worker, every time, with no error and no
          // trace of why zero people got notified.
          if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
            finalWorkers = eligibleWorkers.filter(w => {
              if (w.lat === null || w.lng === null) return false;
              const dist = getDistanceFromLatLonInKm(lat, lng, w.lat, w.lng);
              return dist <= 5;
            });
          }

          const ioInstance = req.app.get('io');
          if (ioInstance && finalWorkers.length > 0) {
            // Each worker's socket already joins its own `worker_<id>` room
            // on connect (see App.tsx) — emitting to that set of rooms
            // instead of broadcasting reaches only the workers actually
            // eligible for this specific subcategory.
            ioInstance.to(finalWorkers.map(w => `worker_${w.id}`)).emit('new_job_request', {
              bookingId: booking.id,
              subcategoryId: booking.subcategoryId,
              serviceName: booking.subcategory?.name || 'Service Request',
              // The specific sub-service picked (e.g. "AC Repair" vs "AC Gas
              // Refill" under the same "AC & Cooling Services" subcategory) —
              // without this, every job broadcast for a subcategory looks
              // identical to a worker, even when it's a genuinely different job.
              subServicePreference: booking.subServicePreference,
              address: booking.address,
              totalAmount: booking.totalAmount,
              // The stored fee amounts, so the partner app can show what the
              // partner receives (getNetWorkerPayout) next to the job price.
              // Without them it took the whole price as the partner's share.
              gstAmount: booking.gstAmount,
              convenienceFee: booking.convenienceFee,
              insuranceFee: booking.insuranceFee,
              platformFee: booking.platformFee,
              paymentFee: booking.paymentFee,
              priorityFee: booking.priorityFee,
              date: booking.date,
              time: booking.time,
              quantity: booking.quantity,
              lat: booking.lat,
              lng: booking.lng,
              message: 'New job available in your area!'
            });
          }

          const pushableWorkers = finalWorkers.filter(w => w.expoPushToken);
          if (pushableWorkers.length > 0) {
            const messages = pushableWorkers.map(worker => ({
              to: worker.expoPushToken,
              sound: 'default',
              title: 'New Job Request!',
              body: `A customer requested ${booking.subcategory?.name || 'a service'}${booking.subServicePreference ? ` - ${booking.subServicePreference}` : ''} nearby. Tap to view.`,
              data: { bookingId: booking.id, type: 'new_job' },
            }));

            // Previously never checked the response at all — Expo's relay can
            // 200 OK the HTTP request itself while still reporting individual
            // message failures (invalid/expired token, DeviceNotRegistered,
            // etc.) inside the JSON body, which this silently ignored and
            // logged "Sent" regardless. Now actually surfaces what happened.
            const pushRes = await fetch('https://exp.host/--/api/v2/push/send', {
              method: 'POST',
              headers: {
                'Accept': 'application/json',
                'Accept-encoding': 'gzip, deflate',
                'Content-Type': 'application/json',
              },
              body: JSON.stringify(messages),
            });
            const pushResult: any = await pushRes.json().catch(() => null);
            if (!pushRes.ok) {
              console.error(`New-job push send failed (HTTP ${pushRes.status}):`, JSON.stringify(pushResult));
            } else {
              const tickets: any[] = Array.isArray(pushResult?.data) ? pushResult.data : [];
              const errors = tickets.filter(t => t?.status === 'error');
              console.log(`New-job push: ${tickets.length - errors.length}/${messages.length} accepted by Expo.`);
              if (errors.length > 0) {
                console.error('New-job push errors:', JSON.stringify(errors));
              }
            }
          }
        } catch (notifyError) {
          console.error('Error notifying eligible workers:', notifyError);
        }
      }
    } else if (isPropertyBooking && propertyOwnerId) {
      // Property visits skip the worker-paging block above entirely, so
      // the owner otherwise has no way to know a visit was requested and
      // paid for short of manually checking My Properties. Kept as a
      // separate minimal lookup (not an `include` on the booking query
      // above) so the owner's User record — passwordHash included —
      // never ends up spread into the booking response sent back to the
      // customer who just booked the visit.
      try {
        const [ownerForNotify, propertyForNotify] = await Promise.all([
          prisma.user.findUnique({ where: { id: propertyOwnerId }, select: { expoPushToken: true } }),
          prisma.property.findUnique({ where: { id: propertyId }, select: { title: true, postedByAgent: true } })
        ]);

        // propertyOwnerId is the agent's own account for an agent-posted
        // listing, not a real point of contact for this specific property
        // (same reasoning as chat being disabled for these) — the agent
        // isn't meant to be pulled into ongoing tenant activity after
        // posting, so this notification is skipped entirely rather than
        // routed to them. The tenant's only path to the real owner stays
        // the phone number submitted on the listing.
        if (!propertyForNotify?.postedByAgent) {
          const propertyTitle = propertyForNotify?.title || 'your property';

          await prisma.notification.create({
            data: {
              userId: propertyOwnerId,
              title: 'New Visit Request',
              message: `A visit has been requested for "${propertyTitle}" on ${date} at ${time}.`,
              type: 'booking'
            }
          });

          if (ownerForNotify?.expoPushToken) {
            await fetch('https://exp.host/--/api/v2/push/send', {
              method: 'POST',
              headers: {
                'Accept': 'application/json',
                'Accept-encoding': 'gzip, deflate',
                'Content-Type': 'application/json',
              },
              body: JSON.stringify([{
                to: ownerForNotify.expoPushToken,
                sound: 'default',
                title: 'New Visit Request',
                body: `Someone wants to visit "${propertyTitle}" on ${date} at ${time}.`,
                data: { bookingId: booking.id, type: 'property_visit_request' },
              }]),
            });
          }
        }
      } catch (notifyError) {
        console.error('Error notifying property owner of new visit request:', notifyError);
      }
    }

  } catch (error: any) {
    console.error('Error creating booking:', error);
    res.status(500).json({ message: 'Server error', error: error.message, stack: error.stack });
  }
};

const updateBookingStatus: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, rating, review, cancelReason } = req.body;
    const isAdmin = req.user?.role === 'admin';

    // This route only ever checked `role === 'admin'` for the bypass below,
    // never the admin's assigned Role permissions — so an admin scoped to
    // e.g. read-only Bookings (no 'bookings.write') could still force through
    // Cancelled/Completed/Verified/Quality Issue on any booking, making that
    // permission toggle in the Roles UI a no-op for this route.
    if (isAdmin && !(await adminHasPage(req, BOOKING_PAGES))) {
      res.status(403).json({ message: 'Access denied. Your role does not have access to this page.' });
      return;
    }

    const whereClause: any = { id: req.params.id as string };
    if (!isAdmin) {
      // A property-visit booking's propertyOwnerId also needs to reach this
      // booking (to accept/decline the visit below) — they're neither the
      // customer (userId) nor an admin, so the plain userId match would 404
      // them out entirely.
      whereClause.OR = [
        { userId: req.user?.id },
        { propertyOwnerId: req.user?.id }
      ];
    }

    const existing = await prisma.booking.findFirst({
      where: whereClause
    });

    if (!existing) {
      res.status(404).json({ message: 'Booking not found' });
      return;
    }

    const isOwnerAction = !isAdmin && existing.propertyOwnerId === req.user?.id;

    // This route is the customer-facing status endpoint — its only legitimate
    // non-admin use is cancelling a booking. Without this check a customer
    // could PATCH their own still-Pending booking straight to 'Completed',
    // farming reward coins and milestones for work that was never done (the
    // real worker-driven Accepted/InProgress/Completed transitions go through
    // the separate, OTP-gated endpoint in workers.ts).
    if (!isAdmin && !isOwnerAction && status !== 'Cancelled') {
      res.status(403).json({ message: 'Only admins can set this status. Customers may only cancel a booking.' });
      return;
    }

    // A property owner may only confirm or decline the visit request itself,
    // not drive it through the worker-side lifecycle.
    if (isOwnerAction && !['Accepted', 'Cancelled'].includes(status)) {
      res.status(403).json({ message: 'Property owners may only accept or decline a visit request.' });
      return;
    }

    // A job that's already in progress has been OTP-verified as started on
    // site — cancelling past that point needs a real refund/dispute flow, not
    // a silent status flip.
    if (status === 'Cancelled' && ['InProgress', 'Completed', 'PaymentPending', 'Cancelled'].includes(existing.status)) {
      res.status(400).json({ message: `Cannot cancel a booking that is already ${existing.status}.` });
      return;
    }

    // 'Verified'/'Quality Issue' are admin's post-completion QA outcome, not
    // a real lifecycle transition — writing them into `status` used to
    // silently pull a Completed booking out of every "Completed" count
    // (worker payout history, customer's Completed tab, this same admin
    // page's own KPI tile) the moment it got QA-approved. Store them on the
    // separate qualityStatus field instead and leave the real status alone.
    const isQualityReview = status === 'Verified' || status === 'Quality Issue';
    const booking = await prisma.booking.update({
      where: { id: req.params.id as string },
      data: isQualityReview
        ? { qualityStatus: status }
        : { status, rating, review, cancelReason },
      include: { worker: true, subcategory: true }
    });

    if (status === 'Cancelled') {
      // Money already paid for the booking goes back: at once to the wallet
      // when it was paid from the wallet, otherwise as a refund for admin to
      // send (Payments > Refunds). It used to stay with the platform. A
      // failure here must not undo the cancellation, so it is only logged.
      try {
        // Add-ons go first, so the booking's total is back to what was
        // originally booked before its own refund is worked out.
        await cancelAllAddOns(booking.id);
        await refundCancelledBooking(booking.id);
      } catch (refundError) {
        console.error(`REFUND NOT RECORDED for cancelled booking ${booking.id}:`, refundError);
      }

      // cancelledBy isn't a persisted column (no migration path is available
      // from here — see note where this endpoint was last touched), so it's
      // carried only in the live notification payload, not stored on the row.
      const cancelledBy = isAdmin ? 'Admin' : 'Customer';
      console.log(`Booking cancellation: id=${booking.id} by=${cancelledBy} previousStatus=${existing.status} workerId=${booking.workerId || 'none'}`);

      const ioInstance = req.app.get('io');
      if (ioInstance) {
        if (booking.workerId) {
          // A worker is already assigned/tracking this job — tell them
          // directly, on the room their LiveTracking-equivalent screen joins.
          ioInstance.to(`tracking_${booking.id}`).emit(`booking_status_updated_${booking.id}`, { status: booking.status, cancelledBy, cancelReason: booking.cancelReason });
          ioInstance.emit('update_booking_status', { bookingId: booking.id, status: booking.status, cancelledBy, cancelReason: booking.cancelReason });
        } else {
          // Still Pending — no worker has accepted yet, so nobody is in a
          // tracking room for it. Broadcast so any worker currently seeing
          // this job (Dashboard's available-jobs list, or an open
          // IncomingJobModal popup) drops it, the same way 'job_taken' does
          // when another worker accepts it first.
          ioInstance.emit('job_cancelled', { bookingId: booking.id, cancelReason: booking.cancelReason, cancelledBy });
        }
      }

      // Push notification so a backgrounded/closed worker app still finds
      // out — the socket events above only reach an app that's currently
      // connected. Only relevant once a worker is actually assigned; a
      // still-Pending booking was never pushed to any specific worker.
      if (booking.workerId && booking.worker?.expoPushToken) {
        try {
          await fetch('https://exp.host/--/api/v2/push/send', {
            method: 'POST',
            headers: {
              'Accept': 'application/json',
              'Accept-encoding': 'gzip, deflate',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify([{
              to: booking.worker.expoPushToken,
              sound: 'default',
              title: 'Booking Cancelled',
              body: booking.cancelReason
                ? `The customer has cancelled the ${booking.subcategory?.name || 'service'} booking. Reason: ${booking.cancelReason}`
                : `The customer has cancelled the ${booking.subcategory?.name || 'service'} booking.`,
              data: { type: 'BOOKING_CANCELLED', bookingId: booking.id, cancelReason: booking.cancelReason || null },
            }]),
          });
        } catch (pushError) {
          console.error('Error sending cancellation push notification:', pushError);
        }
      }
    }

    // Earn Reward Coins on completion
    if (status === 'Completed' && existing.status !== 'Completed') {
      const setting = await prisma.setting.findUnique({ where: { key: 'REWARD_EARN_PERCENTAGE' } });
      const earnPercent = setting ? parseFloat(setting.value) : 0;
      if (earnPercent > 0 && booking.finalAmount) {
        const earnedCoins = Math.floor(booking.finalAmount * (earnPercent / 100));
        if (earnedCoins > 0) {
          await prisma.user.update({
            where: { id: booking.userId },
            data: { rewardCoins: { increment: earnedCoins } }
          });
        }
      }
      // Evaluate Milestones
      try {
        const userStats = await prisma.booking.aggregate({
          where: { userId: booking.userId, status: 'Completed' },
          _count: { id: true },
          _sum: { finalAmount: true }
        });
        const completedCount = userStats._count.id;
        const totalSpent = userStats._sum.finalAmount || 0;

        const activeMilestones = await prisma.milestone.findMany({
          where: { isActive: true },
          include: { userMilestones: { where: { userId: booking.userId } } }
        });

        for (const milestone of activeMilestones) {
          if (milestone.userMilestones.length > 0) continue; // Already achieved
          let achieved = false;
          if (milestone.conditionType === 'BOOKING_COUNT' && completedCount >= milestone.conditionValue) achieved = true;
          if (milestone.conditionType === 'TOTAL_SPEND' && totalSpent >= milestone.conditionValue) achieved = true;
          if (milestone.conditionType === 'CATEGORY_BOOKINGS' && milestone.targetCategoryId && milestone.targetCategoryId !== '__all__') {
            const count = await prisma.booking.count({
              where: { userId: booking.userId, status: 'Completed', subcategory: { categoryId: milestone.targetCategoryId } }
            });
            if (count >= milestone.conditionValue) achieved = true;
          }
          if (milestone.conditionType === 'SERVICE_BOOKINGS' && milestone.targetSubcategoryId) {
            const count = await prisma.booking.count({
              where: { userId: booking.userId, status: 'Completed', subcategoryId: milestone.targetSubcategoryId }
            });
            if (count >= milestone.conditionValue) achieved = true;
          }
          // CATEGORY_BOOKINGS with __all__ or empty targetCategoryId = count all completed bookings
          if (milestone.conditionType === 'CATEGORY_BOOKINGS' && (!milestone.targetCategoryId || milestone.targetCategoryId === '__all__')) {
            if (completedCount >= milestone.conditionValue) achieved = true;
          }
          
          if (achieved) {
            await prisma.userMilestone.create({
              data: { userId: booking.userId, milestoneId: milestone.id }
            });
            await prisma.user.update({
              where: { id: booking.userId },
              data: { rewardCoins: { increment: milestone.rewardCoins } }
            });
            // Send Notification
            await prisma.notification.create({
              data: {
                userId: booking.userId,
                title: 'Milestone Unlocked! 🎉',
                message: `You completed the "${milestone.title}" milestone and earned ${milestone.rewardCoins} coins!`,
                type: 'promo'
              }
            });
          }
        }
      } catch (err) {
        console.error('Error evaluating milestones:', err);
      }

      // Increment worker's completedJobs count
      if (booking.workerId) {
        await prisma.worker.update({
          where: { id: booking.workerId },
          data: { completedJobs: { increment: 1 } }
        });
      }
    }
    
    res.json({ ...booking, _id: booking.id });
  } catch (error) {
    console.error('Update booking error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Admin-only: manually assign a worker to an "Our Team"-routed booking, once
// the admin has called the customer. Mirrors the worker self-accept endpoint
// (POST /workers/:id/jobs/:bookingId/accept in workers.ts) so the assignment
// reaches the worker's app the same way a self-accepted job would.
const assignWorkerToBooking: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const bookingId = req.params.id as string;
    const { workerId } = req.body;
    if (!workerId) {
      res.status(400).json({ message: 'workerId is required' });
      return;
    }

    const worker = await prisma.worker.findUnique({ where: { id: workerId } });
    if (!worker) {
      res.status(404).json({ message: 'Worker not found' });
      return;
    }

    const updateResult = await prisma.booking.updateMany({
      where: { id: bookingId, status: 'Pending' },
      data: {
        workerId,
        status: 'Accepted',
        workerStartLat: worker.lat || null,
        workerStartLng: worker.lng || null,
        workerStartAddress: 'Location Unknown'
      }
    });

    if (updateResult.count === 0) {
      res.status(400).json({ message: 'Booking not available for assignment' });
      return;
    }

    const updated = await prisma.booking.findUnique({
      where: { id: bookingId },
      // select, not `true` — same passwordHash-leak reasoning as
      // getMyBookings/getAllBookings above; res.json below spreads this
      // raw and only overrides `worker`, not `user`.
      include: { user: { select: { id: true, name: true, phone: true } }, subcategory: true, worker: true }
    });
    if (!updated) {
      res.status(404).json({ message: 'Booking not found' });
      return;
    }

    const io = req.app.get('io');
    if (io) {
      io.emit(`booking_status_updated_${updated.id}`, { status: 'Accepted', worker: updated.worker });
      io.emit('update_booking_status', { bookingId: updated.id, status: 'Accepted', worker: updated.worker });
      io.emit('job_taken', { bookingId: updated.id });
    }

    if (worker.expoPushToken) {
      try {
        await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: {
            'Accept': 'application/json',
            'Accept-encoding': 'gzip, deflate',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify([{
            to: worker.expoPushToken,
            sound: 'default',
            title: 'New Job Assigned!',
            body: `You've been assigned a ${updated.subcategory?.name || 'service'} job by the team. Tap to view.`,
            data: { bookingId: updated.id, type: 'new_job' },
          }]),
        });
      } catch (pushError) {
        console.error('Error sending assignment push notification:', pushError);
      }
    }

    res.json({
      ...updated,
      _id: updated.id,
      worker: updated.worker ? sanitizeWorker(updated.worker) : null,
      workerId: updated.worker ? { ...sanitizeWorker(updated.worker), _id: updated.worker.id } : null
    });
  } catch (error) {
    console.error('Assign worker error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const addTip: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { amount } = req.body;

    // Was never validated — a negative or non-numeric amount silently
    // corrupted priorityFee/totalAmount (a negative "tip" would reduce the
    // booking's own recorded total).
    const tipAmount = Number(amount);
    if (!Number.isFinite(tipAmount) || tipAmount <= 0) {
      res.status(400).json({ message: 'Tip amount must be a positive number.' });
      return;
    }

    const existing = await prisma.booking.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ message: 'Booking not found' });
      return;
    }

    if (existing.userId !== req.user?.id) {
      res.status(403).json({ message: 'Forbidden' });
      return;
    }

    const updated = await prisma.booking.update({
      where: { id },
      data: {
        priorityFee: (existing.priorityFee || 0) + tipAmount,
        totalAmount: existing.totalAmount + tipAmount
      }
    });
    
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const addReview: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { rating, review } = req.body;
    
    const existing = await prisma.booking.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ message: 'Booking not found' });
      return;
    }
    
    if (existing.userId !== req.user?.id) {
      res.status(403).json({ message: 'Forbidden' });
      return;
    }
    
    // Update booking
    const updated = await prisma.booking.update({
      where: { id },
      data: { rating, review, status: 'Completed' }
    });

    // Earn Reward Coins on completion
    if (existing.status !== 'Completed') {
      const setting = await prisma.setting.findUnique({ where: { key: 'REWARD_EARN_PERCENTAGE' } });
      const earnPercent = setting ? parseFloat(setting.value) : 0;
      if (earnPercent > 0 && updated.finalAmount) {
        const earnedCoins = Math.floor(updated.finalAmount * (earnPercent / 100));
        if (earnedCoins > 0) {
          await prisma.user.update({
            where: { id: updated.userId },
            data: { rewardCoins: { increment: earnedCoins } }
          });
        }
      }
    }
    
    // Update worker average rating and counts
    if (existing.workerId && rating) {
      const allWorkerBookings = await prisma.booking.findMany({
        where: { workerId: existing.workerId, rating: { not: null } },
        select: { rating: true }
      });
      
      const sum = allWorkerBookings.reduce((acc, curr) => acc + (curr.rating || 0), 0);
      const avg = allWorkerBookings.length > 0 ? sum / allWorkerBookings.length : rating;
      
      await prisma.worker.update({
        where: { id: existing.workerId },
        data: {
          rating: avg,
          reviews: allWorkerBookings.length
        }
      });
    }
    
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

router.get('/all', authenticateToken as RequestHandler, requirePermission(...BOOKING_PAGES) as RequestHandler, getAllBookings as RequestHandler);
router.get('/', authenticateToken as RequestHandler, getMyBookings as RequestHandler);
router.post('/', authenticateToken as RequestHandler, createBooking as RequestHandler);
router.patch('/:id/status', authenticateToken as RequestHandler, updateBookingStatus as RequestHandler);
router.patch('/:id/assign-worker', authenticateToken as RequestHandler, requirePermission(...BOOKING_PAGES) as RequestHandler, assignWorkerToBooking as RequestHandler);
router.patch('/:id/tip', authenticateToken as RequestHandler, addTip as RequestHandler);
router.patch('/:id/review', authenticateToken as RequestHandler, addReview as RequestHandler);

export default router;
