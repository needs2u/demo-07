import prisma from '../prismaClient';

// Coupon rules, shared by the "Apply" check (controllers/couponController)
// and by booking creation (routes/bookings), so a discount the app shows is
// one the server will also honour — and one the app did not ask for is
// refused.

type CouponRow = NonNullable<Awaited<ReturnType<typeof prisma.coupon.findUnique>>>;

// Rupee slack for rounding differences between app and server.
const TOLERANCE = 1;

export const findCoupon = (code: unknown) =>
  typeof code === 'string' && code.trim()
    ? prisma.coupon.findUnique({ where: { code: code.trim().toUpperCase() } })
    : Promise.resolve(null);

export const computeCouponDiscount = (coupon: CouponRow, base: number): number => {
  if (coupon.discountType === 'flat') return coupon.discountValue;
  if (coupon.discountType === 'percentage') {
    const amount = (base * coupon.discountValue) / 100;
    return coupon.maxDiscount && amount > coupon.maxDiscount ? coupon.maxDiscount : amount;
  }
  return 0;
};

// Why this coupon cannot be used here, or null when it can. Does not look
// at the order amount or at how often the user has used it.
export const couponProblem = (
  coupon: CouponRow | null,
  scope: { categoryId?: string | null; subcategoryId?: string | null }
): string | null => {
  if (!coupon || !coupon.isActive) return 'Invalid or inactive coupon';
  if (coupon.expiryDate && new Date() > coupon.expiryDate) return 'Coupon has expired';
  if (coupon.applicableCategories?.length > 0 && (!scope.categoryId || !coupon.applicableCategories.includes(scope.categoryId))) {
    return 'Coupon is not applicable for this category';
  }
  if (coupon.applicableSubcategories?.length > 0 && (!scope.subcategoryId || !coupon.applicableSubcategories.includes(scope.subcategoryId))) {
    return 'Coupon is not applicable for this service';
  }
  return null;
};

// How many separate checkouts this user has already spent the coupon on.
// One cart checkout can create several bookings; they share a checkout id
// and count once. Bookings made before uses were recorded count as one.
export const countCouponUses = async (userId: string, coupon: CouponRow, exceptCheckoutId?: string): Promise<number> => {
  const [recorded, firstRecorded] = await Promise.all([
    prisma.couponUsage.count({
      where: { userId, couponId: coupon.id, discountGiven: { gt: 0 }, ...(exceptCheckoutId ? { checkoutId: { not: exceptCheckoutId } } : {}) },
    }),
    prisma.couponUsage.findFirst({ where: { userId, couponId: coupon.id }, orderBy: { createdAt: 'asc' }, select: { createdAt: true } }),
  ]);
  const earlier = await prisma.booking.findFirst({
    where: {
      userId,
      couponCode: { equals: coupon.code, mode: 'insensitive' },
      discountAmount: { gt: 0 },
      status: { not: 'Cancelled' },
      ...(firstRecorded ? { createdAt: { lt: firstRecorded.createdAt } } : {}),
    },
    select: { id: true },
  });
  return recorded + (earlier ? 1 : 0);
};

// An app version that does not send a checkout id creates a cart's bookings
// seconds apart; those are treated as one checkout.
const AUTO_PREFIX = 'auto-';
const AUTO_WINDOW_MS = 3 * 60 * 1000;

const resolveCheckoutId = async (userId: string, couponId: string, checkoutId: unknown): Promise<string> => {
  if (typeof checkoutId === 'string' && checkoutId.trim()) return checkoutId.trim().slice(0, 100);
  const recent = await prisma.couponUsage.findFirst({
    where: { userId, couponId, checkoutId: { startsWith: AUTO_PREFIX }, createdAt: { gte: new Date(Date.now() - AUTO_WINDOW_MS) } },
    orderBy: { createdAt: 'desc' },
  });
  return recent ? recent.checkoutId : `${AUTO_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
};

export interface CouponClaim {
  usageId: string;
  discount: number;
}

// Checks the discount a booking asks for. On success the checkout's usage
// row exists (created before the booking, so the booking is never mistaken
// for an earlier use) and `confirmCouponClaim` must be called once the
// booking is saved.
export const claimCouponForBooking = async (input: {
  userId: string;
  couponCode: unknown;
  discountAmount: unknown;
  checkoutId: unknown;
  // What the booking will be charged, and the other reductions on it — the
  // most its pre-discount amount can have been.
  totalAmount: number;
  coinsUsed: number;
  clientBase: number;
  categoryId?: string | null;
  subcategoryId?: string | null;
}): Promise<{ claim: CouponClaim | null } | { error: string }> => {
  const discount = Number(input.discountAmount) || 0;
  if (discount <= 0) return { claim: null };

  const coupon = await findCoupon(input.couponCode);
  if (!coupon) return { error: 'A discount was applied without a valid coupon. Please remove it and try again.' };
  const problem = couponProblem(coupon, input);
  if (problem) return { error: problem };

  const checkoutId = await resolveCheckoutId(input.userId, coupon.id, input.checkoutId);
  const usedBefore = await countCouponUses(input.userId, coupon, checkoutId);
  if (usedBefore >= coupon.usageLimitPerUser) {
    return { error: coupon.usageLimitPerUser === 1 ? 'You have already used this coupon.' : 'You have used this coupon the maximum number of times.' };
  }

  const usage = await prisma.couponUsage.upsert({
    where: { couponId_userId_checkoutId: { couponId: coupon.id, userId: input.userId, checkoutId } },
    create: { couponId: coupon.id, userId: input.userId, checkoutId },
    update: {},
  });

  // A percentage coupon is a share of this booking's own pre-discount base;
  // the base cannot exceed what is being paid plus what was taken off.
  const gross = input.totalAmount + discount + input.coinsUsed;
  const base = input.clientBase > 0 ? Math.min(input.clientBase, gross) : gross;
  const perBooking = coupon.discountType === 'percentage' ? (base * coupon.discountValue) / 100 : coupon.discountValue;
  // Across the whole checkout a flat coupon gives its value once, and a
  // percentage coupon at most its cap.
  const perCheckout = coupon.discountType === 'percentage' ? (coupon.maxDiscount || Infinity) : coupon.discountValue;
  if (discount > perBooking + TOLERANCE || usage.discountGiven + discount > perCheckout + TOLERANCE) {
    return { error: 'The coupon discount does not match this order. Please re-apply the coupon and try again.' };
  }
  return { claim: { usageId: usage.id, discount } };
};

export const confirmCouponClaim = async (claim: CouponClaim | null) => {
  if (!claim) return;
  try {
    await prisma.couponUsage.update({ where: { id: claim.usageId }, data: { discountGiven: { increment: claim.discount } } });
  } catch (error) {
    console.error('Error recording coupon use:', error);
  }
};
