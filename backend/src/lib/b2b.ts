import { Request } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../prismaClient';
import { sendExpoPushNotification } from '../utils/push';
import { jwtSecret } from './jwtSecret';

// Shared by routes/b2b.ts (listings) and routes/b2bMarketplace.ts (items,
// reviews, saved, quotes) so both describe a business the same way.

// B2B browsing works without login, but a few responses are richer for a
// signed-in user (is this saved? is this mine?). Returns null for no/invalid
// token instead of rejecting the request.
export const optionalUser = (req: Request): { id: string; role?: string } | null => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, jwtSecret()) as { id?: string; role?: string };
    return decoded.id ? { id: decoded.id, role: decoded.role } : null;
  } catch {
    return null;
  }
};

// Listings created before "business type" existed have none saved, which
// would leave every type filter empty. Until an owner or admin picks one,
// the type is read off the listing's category: clear makers, wholesalers,
// suppliers and shops are recognised by name, and anything else — clinics,
// schools, banks, salons, repair — is a service provider. A type that was
// actually chosen always wins.
// (Keep this list identical in backend/src/lib/b2b.ts and the customer app's
// b2bApi.ts.)
const BUSINESS_TYPE_RULES: [string, RegExp][] = [
  ['Manufacturer', /manufactur|factory|machinery|packaging|processing|fabricat|industr|solar/],
  ['Wholesaler', /wholesale|distribut|trader|trading/],
  ['Supplier', /supplier|supplies|medical equipment|agricultur|pharmaceutical|milk|dairy/],
  ['Retailer', /store|shop|boutique|jewel|textile|garment|electronic|toys?\b|bags?\b|luggage|optical|kirana|decor|furniture|cafe|chai|\btea\b|food court|restaurant|bakery|mobile|footwear|saree|fashion|mart\b/],
];

export const resolveBusinessType = (business: { businessType?: string | null; category?: string | null; subCategory?: string | null }): string => {
  if (business.businessType) return business.businessType;
  const text = `${business.category || ''} ${business.subCategory || ''}`.toLowerCase();
  const match = BUSINESS_TYPE_RULES.find(([, pattern]) => pattern.test(text));
  return match ? match[0] : 'Service Provider';
};

// What a business offers. Asked when it is posted; an older listing has
// none saved, so it is read off its products/services when it has any, else
// off its business type (a service provider offers services, the rest
// products).
export const OFFERS = ['products', 'services', 'both'] as const;
export const SUPPLY_RANGES = ['Local city', 'Across the state', 'Across India', 'India & abroad'] as const;
export const SERVICE_MODES = ["At customer's place", 'At our office', 'Online'] as const;
export const resolveOffers = (
  business: { offers?: string | null; businessType?: string | null; category?: string | null; subCategory?: string | null },
  itemTypes?: string[],
): 'products' | 'services' | 'both' => {
  if (business.offers && (OFFERS as readonly string[]).includes(business.offers)) return business.offers as any;
  if (itemTypes?.length) {
    const products = itemTypes.includes('product');
    const services = itemTypes.includes('service');
    if (products && services) return 'both';
    if (products || services) return products ? 'products' : 'services';
  }
  return resolveBusinessType(business) === 'Service Provider' ? 'services' : 'products';
};

const toMinutes = (hhmm: string | null | undefined): number | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h > 23 || min > 59 ? null : h * 60 + min;
};

// null = hours not given, so the apps show neither "Open Now" nor "Closed".
// Evaluated in India time: every listing is in India and the server runs UTC.
export const isOpenNow = (business: { openingTime?: string | null; closingTime?: string | null; workingDays?: number[] | null }, now = new Date()): boolean | null => {
  const open = toMinutes(business.openingTime);
  const close = toMinutes(business.closingTime);
  if (open == null || close == null) return null;
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const day = ist.getUTCDay();
  const minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  const days = business.workingDays || [];
  if (days.length > 0 && !days.includes(day)) return false;
  // A closing time at or before opening means the business runs past midnight.
  return close > open ? minutes >= open && minutes < close : minutes >= open || minutes < close;
};

export const distanceKm = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const norm = (v: string | null | undefined) => (v || '').trim().toLowerCase();

// A B2B category is a Subcategory row under the 'b2b' Category (managed in
// admin's Catalog); its second level is B2BSubCategory. Listings created
// before sub-categories existed often carry a sub-category-style value
// ("Clinic", "Hospital") in `category` itself, so "is this business in
// Healthcare?" has to accept the category name or any of its sub-category
// names, in either field.
export const loadB2BCategoryTree = async () => {
  const [categories, subCategories] = await Promise.all([
    prisma.subcategory.findMany({ where: { categoryId: 'b2b', active: true }, orderBy: { name: 'asc' } }),
    prisma.b2BSubCategory.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }),
  ]);
  return categories.map((c) => ({
    id: c.id,
    name: c.name,
    icon: c.icon,
    image: c.imageKey && c.imageKey.startsWith('http') ? c.imageKey : null,
    subCategories: subCategories
      .filter((s) => s.categoryId === c.id)
      .map((s) => ({ id: s.id, name: s.name, icon: s.icon, image: s.image && /^https?:\/\//.test(s.image) ? s.image : null })),
  }));
};

export type B2BCategoryNode = Awaited<ReturnType<typeof loadB2BCategoryTree>>[number];

// Every name a business may carry to count as being in `categoryName`.
export const categoryMatchNames = (tree: B2BCategoryNode[], categoryName: string): string[] => {
  const node = tree.find((c) => norm(c.name) === norm(categoryName));
  if (!node) return [norm(categoryName)];
  return [norm(node.name), ...node.subCategories.map((s) => norm(s.name))];
};

export const businessInCategory = (business: { category?: string | null; subCategory?: string | null }, names: string[]) =>
  names.includes(norm(business.category)) || names.includes(norm(business.subCategory));

// The main category a business belongs to, resolved through the tree (so a
// legacy listing whose category is "Clinic" still reports "Healthcare").
export const resolveMainCategory = (tree: B2BCategoryNode[], business: { category?: string | null; subCategory?: string | null }): string | null => {
  const node = tree.find((c) => businessInCategory(business, [norm(c.name), ...c.subCategories.map((s) => norm(s.name))]));
  return node ? node.name : null;
};

// A business belongs to a category by NAME (B2BBusiness.category /
// subCategory, B2BItem.category), not by id. So when admin renames a B2B
// category or sub-category, everything filed under the old name is moved to
// the new one — otherwise the renamed category would show as empty and the
// old name would reappear as a separate, owner-typed category.
export const renameB2BCategoryEverywhere = async (oldName: string, newName: string) => {
  const from = (oldName || '').trim();
  const to = (newName || '').trim();
  if (!from || !to || from.toLowerCase() === to.toLowerCase()) return;
  // The stored text is whatever was typed, so the same name turns up with
  // different capitals and stray spaces ("hospitals ", " Hospitals"). Every
  // spelling that is the same name once trimmed is moved, not only an exact
  // match, which used to leave those behind.
  const near = { contains: from, mode: 'insensitive' as const };
  const same = (value: string | null) => (value || '').trim().toLowerCase() === from.toLowerCase();
  const [categories, subCategories, itemCategories, topCategories] = await Promise.all([
    prisma.b2BBusiness.findMany({ where: { category: near }, select: { category: true }, distinct: ['category'] }),
    prisma.b2BBusiness.findMany({ where: { subCategory: near }, select: { subCategory: true }, distinct: ['subCategory'] }),
    prisma.b2BItem.findMany({ where: { category: near }, select: { category: true }, distinct: ['category'] }),
    prisma.b2BSubscription.findMany({ where: { categoryName: near }, select: { categoryName: true }, distinct: ['categoryName'] }),
  ]);
  const spellings = (values: (string | null)[]) => values.filter(same) as string[];
  await prisma.$transaction([
    prisma.b2BBusiness.updateMany({ where: { category: { in: spellings(categories.map((row) => row.category)) } }, data: { category: to } }),
    prisma.b2BBusiness.updateMany({ where: { subCategory: { in: spellings(subCategories.map((row) => row.subCategory)) } }, data: { subCategory: to } }),
    prisma.b2BItem.updateMany({ where: { category: { in: spellings(itemCategories.map((row) => row.category)) } }, data: { category: to } }),
    // A Top position stays with its category.
    prisma.b2BSubscription.updateMany({ where: { categoryName: { in: spellings(topCategories.map((row) => row.categoryName)) } }, data: { categoryName: to } }),
  ]);
};

// In-app notification row plus a push, the same pair bookings use. Never
// throws: a failed notification must not fail the request that caused it.
// Tells every open app that B2B categories, sub-categories or their icons
// changed, so B2B screens reload them at once (event 'b2b_catalog_updated').
// Carries nothing private; never throws.
export const announceB2BCatalogChange = (req: Request) => {
  try {
    req.app.get('io')?.emit('b2b_catalog_updated', { at: Date.now() });
  } catch {
    // A missed announcement only means the app updates on its next visit.
  }
};

export const notifyUser = async (userId: string | null | undefined, title: string, message: string, data?: Record<string, unknown>) => {
  if (!userId) return;
  try {
    // `data` is kept on the row too, so the notification can be opened
    // from the list in the app, not only from the push.
    await prisma.notification.create({ data: { userId, title, message, type: 'system', ...(data ? { data: data as any } : {}) } });
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { expoPushToken: true } });
    if (user?.expoPushToken) await sendExpoPushNotification(user.expoPushToken, title, message, data);
  } catch (error) {
    console.error('Error sending B2B notification:', error);
  }
};

// Recomputed from the review rows on every write, so B2BBusiness.rating /
// reviews (which every list card reads) can never drift from them.
//
// A listing may already carry a rating and review count from before buyers
// could review (admin entered them). Those are captured once, the first
// time a review is written, and every real review is then added on top —
// so those figures are built on, not thrown away.
export const refreshBusinessRating = async (b2bBusinessId: string) => {
  const [business, agg] = await Promise.all([
    prisma.b2BBusiness.findUnique({ where: { id: b2bBusinessId }, select: { rating: true, reviews: true, seedRating: true, seedReviews: true } }),
    prisma.b2BReview.aggregate({ where: { b2bBusinessId }, _sum: { rating: true }, _count: { _all: true } }),
  ]);
  if (!business) return;
  const seedTaken = business.seedReviews != null;
  // A rating with no reviews behind it (the admin form's default 5.0) has
  // no weight and is not carried over.
  const seedReviews = seedTaken ? business.seedReviews! : Math.max(0, business.reviews || 0);
  const seedRating = seedTaken ? business.seedRating || 0 : seedReviews > 0 ? business.rating || 0 : 0;
  const total = seedReviews + agg._count._all;
  await prisma.b2BBusiness.update({
    where: { id: b2bBusinessId },
    data: {
      seedRating,
      seedReviews,
      rating: total > 0 ? Math.round(((seedRating * seedReviews + (agg._sum.rating || 0)) / total) * 10) / 10 : 0,
      reviews: total,
    },
  });
};

// A listing buyers may see and contact: approved, and not removed.
// (A removed listing that has requests, chats or reviews is archived
// instead of deleted, so that history survives; see DELETE /b2b/:id.)
export const isListingLive = (business: { isVerified?: boolean | null; archivedAt?: Date | null } | null | undefined): boolean =>
  !!business && !!business.isVerified && !business.archivedAt;

// Files (photos, logo, brochure, a request's attachment) are uploaded to
// our own storage and only their address is sent here. An address pointing
// anywhere else is refused, so a listing or a request cannot carry a link
// to an arbitrary site dressed up as a file.
const storageHosts = (): string[] => {
  const hosts: string[] = [];
  for (const value of [process.env.SUPABASE_URL, process.env.PUBLIC_BASE_URL, process.env.RAILWAY_PUBLIC_DOMAIN]) {
    if (!value) continue;
    try {
      hosts.push(new URL(value.includes('://') ? value : `https://${value}`).host.toLowerCase());
    } catch {
      // Not a usable address; ignore it.
    }
  }
  return hosts;
};

// Returns the address when it is acceptable, null when it is empty, and
// undefined when it must be refused.
export const ownFileUrl = (value: unknown): string | null | undefined => {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || value.length > 1000) return undefined;
  const text = value.trim();
  if (!text) return null;
  // A path on this server ("/uploads/...") is ours by definition.
  if (text.startsWith('/') && !text.startsWith('//')) return text;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return undefined;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined;
  const hosts = storageHosts();
  // With no storage address configured there is nothing to compare with,
  // so only the form of the address is checked.
  if (hosts.length === 0) return text;
  return hosts.includes(url.host.toLowerCase()) ? text : undefined;
};
