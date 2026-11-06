import prisma from '../prismaClient';
import type { Prisma } from '@prisma/client';
import { loadB2BCategoryTree, resolveMainCategory } from './b2b';
import type { PaymentFields } from './manualPayment';

// B2B packages. The plans, the Top packages, their prices and which plan
// includes which feature are data, set from the packages Excel
// (lib/b2bPackagesSheet.ts) and changed in admin (B2B > Premium Plans). None
// of that is here. What is here is what the app does for each feature, and
// how admin puts a business on a package. Nothing is paid in the app: an owner
// sends a request, and admin takes the payment and records it (routes/b2bPlans.ts).
//
// A business must have a package for buyers to see it: without one it gets
// the features of the "no package" row, which has Listing off (admin can tick
// it to bring free listing back). A Top package is a fixed position in the
// business's category, and comes with what every plan on sale includes.
//
// What the insights show comes from two records kept for every listing:
// B2BProfileView (a signed-in buyer opened its page) and B2BSearchAppearance
// (it was in a signed-in buyer's search results). Counts of both are shown to
// every owner; who they were, what they searched and the charts are features.

// The features the app knows how to do, and how the Excel's wording finds
// them (first match wins). A feature matching none of these is only shown on
// the package as a benefit.
export const B2B_CAPABILITIES: { key: string; match: RegExp; limitLabel?: string; limitHint?: string }[] = [
  { key: 'viewerPhones', match: /phone numbers?/i },
  { key: 'profileViewers', match: /who viewed/i, limitLabel: 'People shown', limitHint: 'The most recent people in the period. Blank: all of them.' },
  { key: 'searchAppearances', match: /who searched/i, limitLabel: 'People shown', limitHint: 'The most recent people in the period. Blank: all of them.' },
  { key: 'searchKeywords', match: /search(ed)? .*words?|words? .*search|keywords?/i, limitLabel: 'Words shown', limitHint: 'The most searched first. Blank: all of them.' },
  { key: 'analytics', match: /analytics?|charts?/i, limitLabel: 'Days of history', limitHint: 'How far back the owner can look, up to 365. Blank: 365.' },
  { key: 'priorityListing', match: /priority listing/i },
  { key: 'featuredListing', match: /featured/i },
  { key: 'enhancedVisibility', match: /visibility/i },
  { key: 'premiumPromotion', match: /promotion/i },
  { key: 'prioritySupport', match: /support/i },
  { key: 'photos', match: /photos?|images?/i },
  { key: 'contactDetails', match: /contact/i },
  { key: 'leadManagement', match: /leads?\b/i },
  { key: 'listing', match: /listing/i },
];

const KNOWN_KEYS = new Set(B2B_CAPABILITIES.map((c) => c.key));
export const isKnownFeature = (key: string) => KNOWN_KEYS.has(key);

export const featureKeyFor = (label: string): string => {
  const known = B2B_CAPABILITIES.find((c) => c.match.test(label));
  if (known) return known.key;
  return `custom-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50)}`;
};

export const limitLabelFor = (key: string) => B2B_CAPABILITIES.find((c) => c.key === key)?.limitLabel ?? null;
export const limitHintFor = (key: string) => B2B_CAPABILITIES.find((c) => c.key === key)?.limitHint ?? null;

export type B2BFeatureValue = { enabled: boolean; limit: number | null };
export type B2BPlanFeatures = Record<string, B2BFeatureValue>;

const HISTORY_MAX_DAYS = 365;
// Without the analytics feature, counts and lists cover this many days.
const DEFAULT_DAYS = 30;
// Reopening a page, or searching again, within this counts once.
const REPEAT_WINDOW_MS = 30 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const OFF: B2BFeatureValue = { enabled: false, limit: null };

// Read defensively: the column takes any JSON. Every feature the app knows is
// always present, off unless the row says otherwise.
export const parseFeatures = (raw: unknown): B2BPlanFeatures => {
  const source = raw && typeof raw === 'object' ? (raw as Record<string, any>) : {};
  const features: B2BPlanFeatures = {};
  for (const key of KNOWN_KEYS) features[key] = { ...OFF };
  for (const [key, value] of Object.entries(source)) {
    if (!/^[A-Za-z0-9-]{1,60}$/.test(key) || !value || typeof value !== 'object') continue;
    const limit = Math.floor(Number((value as any).limit));
    features[key] = {
      enabled: (value as any).enabled === true,
      limit: Number.isFinite(limit) && limit > 0 ? Math.min(limit, key === 'analytics' ? HISTORY_MAX_DAYS : 100000) : null,
    };
  }
  return features;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

// What a package costs: listing price + platform fee, and GST on both.
export const planCharges = (plan: { price: number; platformFee?: number | null; gstPercent?: number | null }) => {
  const listingPrice = round2(plan.price || 0);
  const platformFee = round2(plan.platformFee || 0);
  const taxable = round2(listingPrice + platformFee);
  const gstAmount = round2((taxable * (plan.gstPercent || 0)) / 100);
  return { listingPrice, platformFee, taxable, gstAmount, total: round2(taxable + gstAmount) };
};

// How long it runs: its days, then its free bonus days.
export const validityDays = (plan: { durationDays: number; bonusDays?: number | null }) =>
  Math.max(1, plan.durationDays || 0) + Math.max(0, plan.bonusDays || 0);

// The row that says what a business without a package gets.
let noPackageChecked = false;
export const noPackagePlan = async () => {
  if (!noPackageChecked) {
    if (!(await prisma.b2BPlan.count({ where: { isFree: true } }))) {
      await prisma.b2BPlan.createMany({
        data: [{ id: 'b2b-free', name: 'No package', price: 0, durationDays: 0, color: '#64748B', sortOrder: 0, isFree: true, active: true, features: {} }],
        skipDuplicates: true,
      });
    }
    noPackageChecked = true;
  }
  return prisma.b2BPlan.findFirst({ where: { isFree: true }, orderBy: { createdAt: 'asc' } });
};

// Started, not ended, not cancelled.
export const runningWhere = (now = new Date()) => ({ cancelledAt: null, startsAt: { lte: now }, endsAt: { gt: now } });

export const subscriptionStatus = (sub: { startsAt: Date; endsAt: Date; cancelledAt: Date | null }, now = new Date()) =>
  sub.cancelledAt ? 'Cancelled' : sub.endsAt <= now ? 'Expired' : sub.startsAt > now ? 'Scheduled' : 'Active';

export type BusinessEntitlement = { features: B2BPlanFeatures; hasPackage: boolean; topRank: number | null; topCategory: string | null };
export type B2BEntitlements = {
  get: (businessId: string) => BusinessEntitlement;
  // Whether buyers may see it at all.
  listed: (businessId: string) => boolean;
  // Every business buyers may see, when that is a short list to search in;
  // null when a business does not need a package to be seen.
  listedIds: string[] | null;
};

// What every plan on sale includes, at the lowest limit any of them gives.
const commonFeatures = (plans: B2BPlanFeatures[]): B2BPlanFeatures => {
  const common: B2BPlanFeatures = {};
  if (plans.length === 0) return common;
  for (const key of Object.keys(plans[0])) {
    if (!plans.every((p) => p[key]?.enabled)) continue;
    const limits = plans.map((p) => p[key].limit).filter((l): l is number => l !== null);
    common[key] = { enabled: true, limit: limits.length > 0 ? Math.min(...limits) : null };
  }
  return common;
};

// Who gets what, for every business at once: a search needs it for all of
// them. Kept for half a minute, and dropped when this server changes a package.
let entitlementCache: { at: number; value: B2BEntitlements } | null = null;
export const forgetEntitlements = () => { entitlementCache = null; };

// What a listing has always had: buyers can see it, its photos and its contact
// details, and can ask it for a quote.
const listingFeatures = () => parseFeatures({
  listing: { enabled: true }, photos: { enabled: true }, contactDetails: { enabled: true }, leadManagement: { enabled: true },
});

// Used when the packages cannot be read, and while none is on sale: with
// nothing to buy, a business cannot be asked to buy.
const everyoneListed = (): B2BEntitlements => {
  const features = listingFeatures();
  return { get: () => ({ features, hasPackage: false, topRank: null, topCategory: null }), listed: () => true, listedIds: null };
};

// Never stops a search: on any failure (say, just after a deploy, before the
// startup SQL has made the tables) every listing simply stays as it was.
export const loadEntitlements = async (): Promise<B2BEntitlements> => {
  if (entitlementCache && Date.now() - entitlementCache.at < 30_000) return entitlementCache.value;
  try {
    const [running, onSale, noPackage, freeListings] = await Promise.all([
      prisma.b2BSubscription.findMany({
        where: runningWhere(),
        select: { b2bBusinessId: true, rank: true, categoryName: true, plan: { select: { kind: true, sortOrder: true, features: true, isFree: true } } },
      }),
      prisma.b2BPlan.findMany({ where: { kind: 'plan', isFree: false, active: true, archivedAt: null }, select: { features: true } }),
      noPackagePlan(),
      prisma.b2BBusiness.findMany({ where: { freeListing: true }, select: { id: true } }),
    ]);

    const fallback = onSale.length > 0 ? parseFeatures(noPackage?.features) : everyoneListed().get('').features;
    const freeListed = new Set(freeListings.map((b) => b.id));
    const freeFeatures = { ...fallback, ...listingFeatures() };
    const withTop = commonFeatures(onSale.map((p) => parseFeatures(p.features)));
    const byBusiness = new Map<string, { sortOrder: number; features: B2BPlanFeatures | null; topRank: number | null; topCategory: string | null }>();
    for (const sub of running) {
      const entry = byBusiness.get(sub.b2bBusinessId) || { sortOrder: -1, features: null, topRank: null, topCategory: null };
      if (sub.plan.kind === 'top') {
        if (sub.rank != null && (entry.topRank === null || sub.rank < entry.topRank)) {
          entry.topRank = sub.rank;
          entry.topCategory = sub.categoryName;
        }
      } else if (!sub.plan.isFree && sub.plan.sortOrder >= entry.sortOrder) {
        // On two plans at once (admin gave one on top of a bought one), the higher counts.
        entry.sortOrder = sub.plan.sortOrder;
        entry.features = parseFeatures(sub.plan.features);
      }
      byBusiness.set(sub.b2bBusinessId, entry);
    }

    const get = (businessId: string): BusinessEntitlement => {
      const entry = byBusiness.get(businessId);
      const base = freeListed.has(businessId) ? freeFeatures : fallback;
      if (!entry) return { features: base, hasPackage: false, topRank: null, topCategory: null };
      const features = entry.features || (entry.topRank !== null ? { ...base, ...withTop } : base);
      return { features, hasPackage: !!entry.features || entry.topRank !== null, topRank: entry.topRank, topCategory: entry.topCategory };
    };
    const listed = (businessId: string) => !!get(businessId).features.listing?.enabled;
    const value: B2BEntitlements = {
      get,
      listed,
      listedIds: fallback.listing?.enabled ? null : [...new Set([...byBusiness.keys(), ...freeListed])].filter(listed),
    };
    entitlementCache = { at: Date.now(), value };
    return value;
  } catch (error: any) {
    console.warn('Could not read B2B packages:', error?.message || error);
    return everyoneListed();
  }
};

// A listing as a buyer may see it: without Contact Details or Photos in its
// package, those are left out. Also the Featured badge from its package.
export const forBuyers = <T extends Record<string, any>>(business: T, entitlement: BusinessEntitlement) => ({
  ...business,
  isSponsored: !!business.isSponsored || !!entitlement.features.featuredListing?.enabled,
  ...(entitlement.features.contactDetails?.enabled ? {} : { phone: null, altPhone: null, whatsapp: null, email: null, locationLink: null }),
  ...(entitlement.features.photos?.enabled ? {} : { images: [], coverImage: null, brochure: null }),
});

// The order paid visibility buys, before anything else is compared: a Top
// position, then Priority Listing, then Featured, then Enhanced Visibility.
export const visibilityScore = (business: { isSponsored?: boolean | null }, entitlement: BusinessEntitlement) => {
  const f = entitlement.features;
  return (f.priorityListing?.enabled ? 4 : 0) + (business.isSponsored ? 2 : 0) + (f.enhancedVisibility?.enabled ? 1 : 0);
};

// The plan a business is on now, its Top position if it holds one, and what
// it gets. With two plans running at once, the higher one.
export const planForBusiness = async (businessId: string) => {
  const [running, entitlements, noPackage] = await Promise.all([
    prisma.b2BSubscription.findMany({
      where: { b2bBusinessId: businessId, ...runningWhere() },
      orderBy: [{ plan: { sortOrder: 'desc' } }, { endsAt: 'desc' }],
      include: { plan: true },
    }),
    loadEntitlements(),
    noPackagePlan(),
  ]);
  const subscription = running.find((s) => s.plan.kind !== 'top') || null;
  const top = running.filter((s) => s.plan.kind === 'top').sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))[0] || null;
  const entitlement = entitlements.get(businessId);
  return {
    plan: subscription?.plan || noPackage,
    subscription,
    top,
    features: subscription ? parseFeatures(subscription.plan.features) : entitlement.features,
    listed: !!(subscription ? parseFeatures(subscription.plan.features) : entitlement.features).listing?.enabled,
  };
};

// The category a Top position is in: the business's main category, or the
// one its owner typed when it has none of admin's.
export const businessCategory = async (business: { category?: string | null; subCategory?: string | null }): Promise<string | null> => {
  const tree = await loadB2BCategoryTree();
  return resolveMainCategory(tree, business) || (business.category || '').trim() || null;
};

type Tx = Prisma.TransactionClient;
const lockPosition = (tx: Tx, category: string, rank: number) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`b2b-top:${category.toLowerCase()}:${rank}`}))`;

// Who has a position now, other than this business.
const otherHolder = (tx: Pick<Tx, 'b2BSubscription'>, category: string, rank: number, businessId: string, now = new Date()) =>
  tx.b2BSubscription.findFirst({
    where: {
      categoryName: { equals: category, mode: 'insensitive' },
      rank,
      b2bBusinessId: { not: businessId },
      cancelledAt: null,
      endsAt: { gt: now },
    },
    orderBy: { endsAt: 'desc' },
  });

export const positionTaken = async (category: string, rank: number, businessId: string) => otherHolder(prisma, category, rank, businessId);

export const dateText = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

// Admin puts a business on a package, after an owner's request or on their own
// account. The payment is outside the app; what admin records goes with it. A
// Top position has to be free. The same package again adds its days after the
// current period; another one takes over now.
export const givePackage = async (opts: {
  business: { id: string; category?: string | null; subCategory?: string | null };
  plan: { id: string; kind: string; rank: number | null; name: string; price: number; platformFee?: number | null; gstPercent?: number | null; durationDays: number; bonusDays?: number | null };
  days?: number | null;
  payment: PaymentFields;
  note: string | null;
}): Promise<{ error: string } | { subscription: any }> => {
  const { business, plan, days, payment, note } = opts;
  const isTop = plan.kind === 'top' && plan.rank != null;
  const category = isTop ? await businessCategory(business) : null;
  if (isTop && !category) return { error: 'This business has no category.' };
  const charges = planCharges(plan);
  const packageName = isTop ? `${plan.name} in ${category}` : `${plan.name} plan`;
  const now = new Date();
  const outcome = await prisma.$transaction(async (tx): Promise<{ error: string } | { subscription: any }> => {
    if (isTop) {
      await lockPosition(tx, category!, plan.rank!);
      const holder = await otherHolder(tx, category!, plan.rank!, business.id, now);
      if (holder) return { error: `${plan.name} in ${category} is taken until ${dateText(holder.endsAt)}.` };
    }
    const same = isTop
      ? { categoryName: { equals: category!, mode: 'insensitive' as const } }
      : { plan: { kind: 'plan' } };
    const current = await tx.b2BSubscription.findFirst({
      where: { b2bBusinessId: business.id, cancelledAt: null, endsAt: { gt: now }, ...same },
      orderBy: { endsAt: 'desc' },
    });
    let startsAt = now;
    if (current && current.planId === plan.id) {
      startsAt = current.endsAt;
    } else if (current) {
      await tx.b2BSubscription.updateMany({
        where: { b2bBusinessId: business.id, cancelledAt: null, endsAt: { gt: now }, ...same },
        data: { cancelledAt: now, note: `Replaced by ${packageName}` },
      });
    }
    const subscription = await tx.b2BSubscription.create({
      data: {
        b2bBusinessId: business.id,
        planId: plan.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + (days || validityDays(plan)) * DAY_MS),
        amountDue: payment.amountDue ?? charges.total,
        amountPaid: payment.amountPaid ?? 0,
        paymentMethod: payment.paymentMethod ?? null,
        paymentReference: payment.paymentReference ?? null,
        paidAt: payment.paidAt ?? (payment.amountPaid ? now : null),
        listingPrice: charges.listingPrice,
        platformFee: charges.platformFee,
        gstAmount: charges.gstAmount,
        source: 'admin',
        rank: isTop ? plan.rank : null,
        categoryName: category,
        note,
      },
    });
    return { subscription };
  });
  forgetEntitlements();
  return outcome;
};

// Whether this opening of the page counted (not a repeat within the window).
export const recordProfileView = async (businessId: string, viewerId: string): Promise<boolean> => {
  const recent = await prisma.b2BProfileView.findFirst({
    where: { viewerId, b2bBusinessId: businessId, createdAt: { gte: new Date(Date.now() - REPEAT_WINDOW_MS) } },
    select: { id: true },
  });
  if (recent) return false;
  await prisma.b2BProfileView.create({ data: { b2bBusinessId: businessId, viewerId } });
  return true;
};

export const searchLabel = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase().slice(0, 100);

export const recordSearchAppearances = async (searcherId: string, query: string, businessIds: string[]) => {
  const label = searchLabel(query);
  const ids = [...new Set(businessIds)].slice(0, 100);
  if (!label || ids.length === 0) return;
  const recent = await prisma.b2BSearchAppearance.findMany({
    where: { searcherId, b2bBusinessId: { in: ids }, createdAt: { gte: new Date(Date.now() - REPEAT_WINDOW_MS) } },
    select: { b2bBusinessId: true },
  });
  const seen = new Set(recent.map((r) => r.b2bBusinessId));
  const fresh = ids.filter((id) => !seen.has(id));
  if (fresh.length > 0) {
    await prisma.b2BSearchAppearance.createMany({ data: fresh.map((id) => ({ b2bBusinessId: id, searcherId, query: label })) });
  }
};

// Daily counts for one business, by Indian date.
const DAILY_TABLES = { views: 'B2BProfileView', searches: 'B2BSearchAppearance', enquiries: 'B2BQuote' } as const;
const dailyCounts = async (table: string, businessId: string, since: Date): Promise<Map<string, number>> => {
  const rows = await prisma.$queryRawUnsafe<{ day: string; n: number }[]>(
    `SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS day, count(*)::int AS n
       FROM "${table}" WHERE "b2bBusinessId" = $1 AND "createdAt" >= $2 GROUP BY 1`,
    businessId, since,
  );
  return new Map(rows.map((r) => [r.day, Number(r.n)]));
};

export const indianDay = (d: Date) => new Date(d.getTime() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
export const dayList = (days: number) => {
  const list: string[] = [];
  for (let i = days - 1; i >= 0; i--) list.push(indianDay(new Date(Date.now() - i * DAY_MS)));
  return list;
};

// What an owner sees about one business: counts always; who, what they
// searched and the charts as far as the plan allows. `hidden` is how many
// more there are than the plan shows, for the upgrade prompt.
export const businessInsights = async (businessId: string, requestedDays: number) => {
  const { plan, subscription, features } = await planForBusiness(businessId);
  const analytics = features.analytics || OFF;
  const maxDays = analytics.enabled ? analytics.limit || HISTORY_MAX_DAYS : DEFAULT_DAYS;
  const days = analytics.enabled
    ? Math.min(maxDays, Math.max(1, Math.floor(requestedDays) || DEFAULT_DAYS))
    : DEFAULT_DAYS;
  const since = new Date(Date.now() - days * DAY_MS);
  const where = { b2bBusinessId: businessId, createdAt: { gte: since } };

  const [views, viewerGroups, searches, searcherGroups, enquiries] = await Promise.all([
    prisma.b2BProfileView.count({ where }),
    prisma.b2BProfileView.groupBy({ by: ['viewerId'], where, _count: { _all: true }, _max: { createdAt: true } }),
    prisma.b2BSearchAppearance.count({ where }),
    prisma.b2BSearchAppearance.groupBy({ by: ['searcherId'], where, _count: { _all: true }, _max: { createdAt: true } }),
    prisma.b2BQuote.count({ where }),
  ]);

  const latestFirst = <T extends { _max: { createdAt: Date | null } }>(rows: T[]) =>
    [...rows].sort((a, b) => (b._max.createdAt?.getTime() || 0) - (a._max.createdAt?.getTime() || 0));
  const shown = (feature: B2BFeatureValue | undefined, total: number) =>
    feature?.enabled ? Math.min(total, feature.limit ?? total) : 0;

  const viewerRows = latestFirst(viewerGroups).slice(0, shown(features.profileViewers, viewerGroups.length));
  const searcherRows = latestFirst(searcherGroups).slice(0, shown(features.searchAppearances, searcherGroups.length));
  const peopleIds = [...new Set([...viewerRows.map((r) => r.viewerId), ...searcherRows.map((r) => r.searcherId)])];

  const [people, lastSearches, keywordGroups] = await Promise.all([
    peopleIds.length
      ? prisma.user.findMany({ where: { id: { in: peopleIds } }, select: { id: true, name: true, phone: true } })
      : [],
    searcherRows.length
      ? prisma.b2BSearchAppearance.findMany({
          where: { ...where, searcherId: { in: searcherRows.map((r) => r.searcherId) } },
          orderBy: { createdAt: 'desc' },
          distinct: ['searcherId'],
          select: { searcherId: true, query: true },
        })
      : [],
    // Counted even when the plan shows none, for "N more words".
    prisma.b2BSearchAppearance.groupBy({ by: ['query'], where, _count: { _all: true } }),
  ]);
  const person = new Map(people.map((p) => [p.id, p]));
  const lastQuery = new Map(lastSearches.map((s) => [s.searcherId, s.query]));
  const contact = (id: string) => (features.viewerPhones?.enabled ? person.get(id)?.phone || null : null);

  const keywords = [...keywordGroups].sort((a, b) => b._count._all - a._count._all);
  const keywordsShown = shown(features.searchKeywords, keywords.length);

  let series: { day: string; views: number; searches: number; enquiries: number }[] | null = null;
  if (analytics.enabled) {
    const [v, s, e] = await Promise.all([
      dailyCounts(DAILY_TABLES.views, businessId, since),
      dailyCounts(DAILY_TABLES.searches, businessId, since),
      dailyCounts(DAILY_TABLES.enquiries, businessId, since),
    ]);
    series = dayList(days).map((day) => ({ day, views: v.get(day) || 0, searches: s.get(day) || 0, enquiries: e.get(day) || 0 }));
  }

  return {
    plan: plan ? { id: plan.id, name: plan.name, color: plan.color, isFree: plan.isFree } : null,
    subscription: subscription ? { id: subscription.id, startsAt: subscription.startsAt, endsAt: subscription.endsAt } : null,
    features,
    days,
    maxDays,
    totals: { views, viewers: viewerGroups.length, searches, searchers: searcherGroups.length, enquiries },
    viewers: {
      enabled: !!features.profileViewers?.enabled,
      items: viewerRows.map((r) => ({
        name: person.get(r.viewerId)?.name || 'Needs2U user',
        phone: contact(r.viewerId),
        lastAt: r._max.createdAt,
        count: r._count._all,
      })),
      hidden: viewerGroups.length - viewerRows.length,
    },
    searchers: {
      enabled: !!features.searchAppearances?.enabled,
      items: searcherRows.map((r) => ({
        name: person.get(r.searcherId)?.name || 'Needs2U user',
        phone: contact(r.searcherId),
        query: lastQuery.get(r.searcherId) || null,
        lastAt: r._max.createdAt,
        count: r._count._all,
      })),
      hidden: searcherGroups.length - searcherRows.length,
    },
    keywords: {
      enabled: !!features.searchKeywords?.enabled,
      items: keywords.slice(0, keywordsShown).map((k) => ({ query: k.query, count: k._count._all })),
      hidden: keywords.length - keywordsShown,
    },
    series,
  };
};
