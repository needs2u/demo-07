import { Router, Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, adminHasPage, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P } from '../lib/adminPages';
import {
  optionalUser, isOpenNow, resolveOffers, loadB2BCategoryTree, categoryMatchNames, businessInCategory, resolveMainCategory, notifyUser, refreshBusinessRating, resolveBusinessType, renameB2BCategoryEverywhere, isListingLive, ownFileUrl, announceB2BCatalogChange,
} from '../lib/b2b';
import { rateLimit } from '../lib/rateLimit';
import { invalidateCatalogCache } from '../lib/catalogCache';
import { forBuyers, loadEntitlements } from '../lib/b2bPlans';

// The B2B marketplace on top of the listings in routes/b2b.ts: categories,
// a business's products/services, reviews, saved businesses and the
// quote request -> owner reply -> buyer confirmation flow.
//
// Mounted at /api/b2b AFTER routes/b2b.ts, and every fixed path here is
// declared before the '/:id' routes, so neither router's fixed paths are
// ever read as a business id.

const router = Router();
const auth = authenticateToken as RequestHandler;
const adminOnly = requirePermission(P.b2b, P.n2u, P.companies) as RequestHandler;

const QUOTE_STATUSES = ['Pending', 'Quote Received', 'Confirmed', 'Rejected'] as const;
const ITEM_TYPES = ['product', 'service'];

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);
// An uploaded icon's address, or null to go back to the built-in icon.
const imageUrl = (v: unknown): string | null | 'bad' => {
  const s = str(v);
  if (!s) return null;
  return /^https?:\/\/\S+$/.test(s) && s.length <= 1000 ? s : 'bad';
};
const num = (v: unknown): number | null => {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? x.trim() : '')).filter(Boolean) : [];

// Owner of the business, or an admin with access to the B2B pages.
const canManageBusiness = async (req: AuthRequest, business: { userId: string | null }) => {
  if (req.user?.role === 'admin') return adminHasPage(req, [P.b2b, P.companies]);
  return !!business.userId && business.userId === req.user?.id;
};

const businessCard = { id: true, name: true, location: true, logo: true, images: true, isVerified: true, rating: true, reviews: true } as const;

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

// The category tree with how many verified businesses sit in each node —
// drives Home's "Popular Categories", All Categories and a category's
// landing page.
router.get('/categories', async (_req: Request, res: Response) => {
  try {
    const [tree, allBusinesses, offCategories, offSubCategories, entitlements, customIcons] = await Promise.all([
      loadB2BCategoryTree(),
      prisma.b2BBusiness.findMany({ where: { isVerified: true, archivedAt: null }, select: { id: true, category: true, subCategory: true } }),
      prisma.subcategory.findMany({ where: { categoryId: 'b2b', active: false }, select: { id: true, name: true } }),
      prisma.b2BSubCategory.findMany({ select: { name: true, active: true, categoryId: true } }),
      loadEntitlements(),
      prisma.b2BCustomCategoryIcon.findMany({ select: { key: true, image: true } }),
    ]);
    const customIcon = new Map(customIcons.map((row) => [row.key, row.image]));
    // Counted only when buyers can see them.
    const businesses = allBusinesses.filter((b) => entitlements.listed(b.id));
    // A category or sub-category admin switched off must not come back
    // through the "owner-typed" list below just because businesses still
    // carry its name. Switching a category off takes its sub-categories
    // with it, whether or not each of those is switched off itself.
    const offCategoryIds = new Set(offCategories.map((row) => row.id));
    const switchedOff = new Set(
      [...offCategories, ...offSubCategories.filter((row) => !row.active || offCategoryIds.has(row.categoryId))]
        .map((row) => row.name.trim().toLowerCase())
    );
    const managed = tree.map((c) => ({
      ...c,
      custom: false,
      businessCount: businesses.filter((b) => businessInCategory(b, categoryMatchNames(tree, c.name))).length,
      subCategories: c.subCategories.map((s) => ({
        ...s,
        businessCount: businesses.filter((b) => businessInCategory(b, [s.name.trim().toLowerCase()])).length,
      })),
    }));

    // A category an owner typed in under "Other" while registering is a
    // real, live category the moment their listing is approved: it is
    // listed here too (after admin's own), so those businesses can be
    // browsed to instead of only being findable by search. Admin can adopt
    // one at any time by adding it as a category or sub-category, at which
    // point it stops being listed separately.
    const customCounts = new Map<string, { name: string; count: number }>();
    for (const b of businesses) {
      const name = (b.category || '').trim();
      if (!name || resolveMainCategory(tree, b)) continue;
      const key = name.toLowerCase();
      if (switchedOff.has(key)) continue;
      const entry = customCounts.get(key);
      if (entry) entry.count += 1;
      else customCounts.set(key, { name, count: 1 });
    }
    const custom = [...customCounts.entries()]
      .map(([key, entry]) => ({
        id: `custom-${key.replace(/[^a-z0-9]+/g, '-')}`,
        name: entry.name,
        icon: 'Briefcase',
        image: customIcon.get(key) ?? null,
        custom: true,
        businessCount: entry.count,
        subCategories: [],
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    res.json([...managed, ...custom]);
  } catch (error: any) {
    console.error('Error fetching B2B categories:', error);
    res.status(500).json({ message: 'Error fetching categories', error: error.message });
  }
});

// Admin: move every listing and item filed under one category name to
// another. For tidying up names owners typed in ("Hospital", "Hospitals",
// "hospital ") into a category or sub-category admin manages.
router.post('/categories/merge', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const from = str(req.body.from);
    const to = str(req.body.to);
    if (!from || !to) {
      res.status(400).json({ message: 'Choose the name to move and the category to move it into' });
      return;
    }
    if (from.toLowerCase() === to.toLowerCase()) {
      res.status(400).json({ message: 'Those are the same category' });
      return;
    }
    // The destination must be one admin manages, so a move cannot create
    // another stray name.
    const norm = (v: string | null | undefined) => (v || '').trim().toLowerCase();
    const tree = await loadB2BCategoryTree();
    const mainNode = tree.find((c) => norm(c.name) === norm(to));
    const subOwner = mainNode ? null : tree.find((c) => c.subCategories.some((sub) => norm(sub.name) === norm(to)));
    const node = mainNode || subOwner;
    if (!node) {
      // Into another owner-typed category ("Car decor" into "Car decors"):
      // the listings take that name, and nothing else changes.
      const target = await prisma.b2BBusiness.findFirst({ where: { category: { equals: to, mode: 'insensitive' }, archivedAt: null }, select: { category: true } })
        ?? await prisma.b2BBusiness.findFirst({ where: { category: { contains: to, mode: 'insensitive' }, archivedAt: null }, select: { category: true } }).then((row) => (row && norm(row.category) === norm(to) ? row : null));
      if (!target) {
        res.status(400).json({ message: 'The destination must be one of your B2B categories, sub-categories or an owner-typed category in use' });
        return;
      }
      const toName = target.category.trim();
      const near = { contains: from, mode: 'insensitive' as const };
      const same = (v: string | null) => norm(v) === norm(from);
      const [rows, itemSpellings, topSpellings, fromIcon, toIcon] = await Promise.all([
        prisma.b2BBusiness.findMany({ where: { OR: [{ category: near }, { subCategory: near }] }, select: { id: true, category: true, subCategory: true } }),
        prisma.b2BItem.findMany({ where: { category: near }, select: { category: true }, distinct: ['category'] }).then((r) => r.map((x) => x.category).filter(same) as string[]),
        prisma.b2BSubscription.findMany({ where: { categoryName: near }, select: { categoryName: true }, distinct: ['categoryName'] }).then((r) => r.map((x) => x.categoryName).filter(same) as string[]),
        prisma.b2BCustomCategoryIcon.findUnique({ where: { key: from.toLowerCase() } }),
        prisma.b2BCustomCategoryIcon.findUnique({ where: { key: toName.toLowerCase() } }),
      ]);
      const asCategory = rows.filter((r) => same(r.category)).map((r) => r.id);
      const asSub = rows.filter((r) => !same(r.category) && same(r.subCategory)).map((r) => r.id);
      await prisma.$transaction([
        prisma.b2BBusiness.updateMany({ where: { id: { in: asCategory } }, data: { category: toName } }),
        prisma.b2BBusiness.updateMany({ where: { id: { in: asSub } }, data: { subCategory: toName } }),
        prisma.b2BItem.updateMany({ where: { category: { in: itemSpellings } }, data: { category: toName } }),
        prisma.b2BSubscription.updateMany({ where: { categoryName: { in: topSpellings } }, data: { categoryName: toName } }),
        // Its uploaded icon goes along when the destination has none.
        ...(fromIcon && !toIcon ? [prisma.b2BCustomCategoryIcon.create({ data: { key: toName.toLowerCase(), name: toName, image: fromIcon.image } })] : []),
        prisma.b2BCustomCategoryIcon.deleteMany({ where: { key: from.toLowerCase() } }),
      ]);
      invalidateCatalogCache();
      announceB2BCatalogChange(req);
      res.json({ success: true, moved: asCategory.length + asSub.length, into: toName, mainCategory: null, subCategory: null, subCategoryCreated: false });
      return;
    }

    // Into a main category: the owner-typed name becomes a sub-category of it
    // (made now, or the one already there), so it shows as a sub-category in
    // admin and in the app. Into a sub-category: filed under that one.
    const customIcon = await prisma.b2BCustomCategoryIcon.findUnique({ where: { key: from.toLowerCase() } });
    let subName: string;
    let createdSub = false;
    if (mainNode) {
      const existing = (await prisma.b2BSubCategory.findMany({ where: { categoryId: mainNode.id } })).find((row) => norm(row.name) === norm(from));
      if (existing) {
        subName = existing.name;
        if (!existing.active || (!existing.image && customIcon)) {
          await prisma.b2BSubCategory.update({ where: { id: existing.id }, data: { active: true, ...(!existing.image && customIcon ? { image: customIcon.image } : {}) } });
        }
      } else {
        const created = await prisma.b2BSubCategory.create({ data: { categoryId: mainNode.id, name: from, icon: 'Briefcase', image: customIcon?.image ?? null, active: true } });
        subName = created.name;
        createdSub = true;
      }
    } else {
      subName = subOwner!.subCategories.find((sub) => norm(sub.name) === norm(to))!.name;
      // The uploaded icon goes with it when the sub-category has none.
      const target = await prisma.b2BSubCategory.findFirst({ where: { categoryId: subOwner!.id, name: subName } });
      if (target && !target.image && customIcon) await prisma.b2BSubCategory.update({ where: { id: target.id }, data: { image: customIcon.image } });
    }
    const mainName = node.name;

    // Every business carrying the name (any capitals or stray spaces): its
    // category becomes the main category and its sub-category this one. A
    // different sub-category the owner chose themselves is kept.
    const near = { contains: from, mode: 'insensitive' as const };
    const same = (v: string | null) => norm(v) === norm(from);
    const rows = await prisma.b2BBusiness.findMany({ where: { OR: [{ category: near }, { subCategory: near }] }, select: { id: true, category: true, subCategory: true } });
    const both = rows.filter((r) => same(r.category) && (!r.subCategory?.trim() || same(r.subCategory))).map((r) => r.id);
    const ownSub = rows.filter((r) => same(r.category) && r.subCategory?.trim() && !same(r.subCategory)).map((r) => r.id);
    const asSub = rows.filter((r) => !same(r.category) && same(r.subCategory)).map((r) => r.id);
    const itemSpellings = (await prisma.b2BItem.findMany({ where: { category: near }, select: { category: true }, distinct: ['category'] }))
      .map((row) => row.category).filter(same) as string[];
    const topSpellings = (await prisma.b2BSubscription.findMany({ where: { categoryName: near }, select: { categoryName: true }, distinct: ['categoryName'] }))
      .map((row) => row.categoryName).filter(same) as string[];
    await prisma.$transaction([
      prisma.b2BBusiness.updateMany({ where: { id: { in: both } }, data: { category: mainName, subCategory: subName } }),
      prisma.b2BBusiness.updateMany({ where: { id: { in: ownSub } }, data: { category: mainName } }),
      prisma.b2BBusiness.updateMany({ where: { id: { in: asSub } }, data: { subCategory: subName } }),
      prisma.b2BItem.updateMany({ where: { category: { in: itemSpellings } }, data: { category: subName } }),
      // A Top position goes to the category page it is shown on.
      prisma.b2BSubscription.updateMany({ where: { categoryName: { in: topSpellings } }, data: { categoryName: mainName } }),
      // Not a category of its own any more; its icon went to the sub-category.
      prisma.b2BCustomCategoryIcon.deleteMany({ where: { key: from.toLowerCase() } }),
    ]);
    invalidateCatalogCache();
    announceB2BCatalogChange(req);
    res.json({ success: true, moved: both.length + ownSub.length + asSub.length, into: `${mainName} › ${subName}`, mainCategory: mainName, subCategory: subName, subCategoryCreated: createdSub });
  } catch (error: any) {
    res.status(500).json({ message: 'Error merging categories', error: error.message });
  }
});

// Admin (B2B page): the app icon of a category an owner typed in ("Other").
// { name, image: url | null }; null goes back to the built-in icon. Kept by
// the name as it is matched (trimmed, any capitals), so every business
// carrying that name shows under the same icon.
router.put('/custom-categories/icon', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const name = str(req.body?.name);
    if (!name || name.length > 120) {
      res.status(400).json({ message: 'Which category is this icon for?' });
      return;
    }
    const image = imageUrl(req.body?.image);
    if (image === 'bad') {
      res.status(400).json({ message: 'The icon could not be saved. Please upload it again.' });
      return;
    }
    const key = name.toLowerCase();
    if (image === null) {
      await prisma.b2BCustomCategoryIcon.deleteMany({ where: { key } });
    } else {
      await prisma.b2BCustomCategoryIcon.upsert({ where: { key }, create: { key, name, image }, update: { name, image } });
    }
    announceB2BCatalogChange(req);
    res.json({ success: true, name, image });
  } catch (error: any) {
    res.status(500).json({ message: 'Error saving the icon', error: error.message });
  }
});

// Admin (B2B page): a B2B category's app icon only. { image: url | null };
// null goes back to the built-in icon. Everything else about the category is
// edited in Catalog.
router.put('/categories/:categoryId/icon', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const image = imageUrl(req.body?.image);
    if (image === 'bad') {
      res.status(400).json({ message: 'The icon could not be saved. Please upload it again.' });
      return;
    }
    const { count } = await prisma.subcategory.updateMany({ where: { id: String(req.params.categoryId), categoryId: 'b2b' }, data: { imageKey: image ?? '' } });
    if (!count) {
      res.status(404).json({ message: 'B2B category not found' });
      return;
    }
    invalidateCatalogCache();
    announceB2BCatalogChange(req);
    res.json({ success: true, image });
  } catch (error: any) {
    res.status(500).json({ message: 'Error saving the icon', error: error.message });
  }
});

// Admin view: includes switched-off sub-categories.
router.get('/subcategories', auth, adminOnly, async (_req: Request, res: Response) => {
  try {
    res.json(await prisma.b2BSubCategory.findMany({ orderBy: [{ categoryId: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }] }));
  } catch (error: any) {
    res.status(500).json({ message: 'Error fetching sub-categories', error: error.message });
  }
});

router.post('/subcategories', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const categoryId = str(req.body.categoryId);
    const name = str(req.body.name);
    if (!categoryId || !name) {
      res.status(400).json({ message: 'Category and name are required' });
      return;
    }
    const parent = await prisma.subcategory.findUnique({ where: { id: categoryId } });
    if (!parent || parent.categoryId !== 'b2b') {
      res.status(400).json({ message: 'That is not a B2B category' });
      return;
    }
    const image = imageUrl(req.body.image);
    if (image === 'bad') {
      res.status(400).json({ message: 'The icon could not be saved. Please upload it again.' });
      return;
    }
    const created = await prisma.b2BSubCategory.create({
      data: { categoryId, name, icon: str(req.body.icon), image, sortOrder: num(req.body.sortOrder) ?? 0, active: req.body.active !== false },
    });
    announceB2BCatalogChange(req);
    res.status(201).json(created);
  } catch (error: any) {
    res.status(500).json({ message: 'Error creating sub-category', error: error.message });
  }
});

router.put('/subcategories/:subId', auth, adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const data: any = {};
    if (req.body.name !== undefined) {
      const name = str(req.body.name);
      if (!name) {
        res.status(400).json({ message: 'Name cannot be empty' });
        return;
      }
      data.name = name;
    }
    if (req.body.icon !== undefined) data.icon = str(req.body.icon);
    if (req.body.image !== undefined) {
      const image = imageUrl(req.body.image);
      if (image === 'bad') {
        res.status(400).json({ message: 'The icon could not be saved. Please upload it again.' });
        return;
      }
      data.image = image;
    }
    if (req.body.sortOrder !== undefined) data.sortOrder = num(req.body.sortOrder) ?? 0;
    if (req.body.active !== undefined) data.active = !!req.body.active;
    const before = await prisma.b2BSubCategory.findUnique({ where: { id: req.params.subId as string }, select: { name: true } });
    const updated = await prisma.b2BSubCategory.update({ where: { id: req.params.subId as string }, data });
    if (before && before.name !== updated.name) await renameB2BCategoryEverywhere(before.name, updated.name);
    announceB2BCatalogChange(req);
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ message: 'Error updating sub-category', error: error.message });
  }
});

router.delete('/subcategories/:subId', auth, adminOnly, async (req: Request, res: Response) => {
  try {
    await prisma.b2BSubCategory.delete({ where: { id: req.params.subId as string } });
    announceB2BCatalogChange(req);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ message: 'Error deleting sub-category', error: error.message });
  }
});

// ---------------------------------------------------------------------------
// Products & services
// ---------------------------------------------------------------------------

// Cross-business browse (the Products and Services screens and Search's
// Products/Services tabs). Only active items of verified businesses.
router.get('/items', async (req: Request, res: Response) => {
  try {
    const { q, type, category, businessId, minPrice, maxPrice, sort } = req.query;
    const entitlements = await loadEntitlements();
    const where: any = { active: true, business: { isVerified: true, archivedAt: null } };
    if (typeof type === 'string' && ITEM_TYPES.includes(type)) where.type = type;
    if (typeof businessId === 'string' && businessId) where.b2bBusinessId = businessId;
    // Only from businesses buyers can see, looked for in the query itself so
    // that hidden ones don't use up the 200 below.
    else if (entitlements.listedIds) where.b2bBusinessId = { in: entitlements.listedIds };
    let inCategory: any = null;
    if (typeof category === 'string' && category && category !== 'All') {
      // Like businesses: the category or any of its sub-categories, on the
      // item itself or on the business that lists it (so a business moved
      // into a category brings its products and services with it).
      const tree = await loadB2BCategoryTree();
      const names = categoryMatchNames(tree, category);
      const businesses = await prisma.b2BBusiness.findMany({ where: { archivedAt: null }, select: { id: true, category: true, subCategory: true } });
      const ids = businesses.filter((b) => businessInCategory(b, names)).map((b) => b.id);
      inCategory = { OR: [{ b2bBusinessId: { in: ids } }, ...names.map((n) => ({ category: { equals: n, mode: 'insensitive' } }))] };
    }
    const min = num(minPrice);
    const max = num(maxPrice);
    if (min != null || max != null) where.price = { ...(min != null ? { gte: min } : {}), ...(max != null ? { lte: max } : {}) };
    if (typeof q === 'string' && q.trim()) {
      // Each word must match the item or the business that lists it, in any
      // order (see the same rule on the business search in routes/b2b.ts).
      const terms = q.trim().split(/\s+/).filter(Boolean).slice(0, 8);
      where.AND = terms.map((term) => ({
        OR: [
          { name: { contains: term, mode: 'insensitive' } },
          { description: { contains: term, mode: 'insensitive' } },
          { category: { contains: term, mode: 'insensitive' } },
          { tag: { contains: term, mode: 'insensitive' } },
          { business: { name: { contains: term, mode: 'insensitive' } } },
        ],
      }));
    }
    if (inCategory) where.AND = [...(where.AND || []), inCategory];
    const orderBy = sort === 'price_asc' ? { price: 'asc' as const }
      : sort === 'price_desc' ? { price: 'desc' as const }
      : { createdAt: 'desc' as const };
    const items = await prisma.b2BItem.findMany({ where, orderBy, take: 200, include: { business: { select: businessCard } } });
    res.json(items.filter((item) => entitlements.listed(item.b2bBusinessId)));
  } catch (error: any) {
    console.error('Error fetching B2B items:', error);
    res.status(500).json({ message: 'Error fetching items', error: error.message });
  }
});

// Everything the owner has listed across their businesses, inactive included.
router.get('/my-items', auth, async (req: AuthRequest, res: Response) => {
  try {
    const where: any = { business: { userId: req.user?.id, archivedAt: null } };
    if (typeof req.query.businessId === 'string' && req.query.businessId) where.b2bBusinessId = req.query.businessId;
    res.json(await prisma.b2BItem.findMany({ where, orderBy: { createdAt: 'desc' }, include: { business: { select: { id: true, name: true } } } }));
  } catch (error: any) {
    res.status(500).json({ message: 'Error fetching items', error: error.message });
  }
});

const itemDataFromBody = (body: any, partial: boolean) => {
  const data: any = {};
  const set = (key: string, value: unknown) => { if (!partial || body[key] !== undefined) data[key] = value; };
  set('type', ITEM_TYPES.includes(body.type) ? body.type : 'product');
  set('name', str(body.name));
  set('description', str(body.description));
  set('category', str(body.category));
  set('price', num(body.price));
  set('unit', str(body.unit));
  set('moq', num(body.moq));
  set('moqUnit', str(body.moqUnit));
  set('images', strList(body.images).filter((url) => !!ownFileUrl(url)).slice(0, 8));
  set('tag', str(body.tag));
  set('active', body.active !== false);
  return data;
};

router.put('/items/:itemId', auth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const item = await prisma.b2BItem.findUnique({ where: { id: req.params.itemId as string }, include: { business: true } });
    if (!item) {
      res.status(404).json({ message: 'Item not found' });
      return;
    }
    if (!(await canManageBusiness(req, item.business))) {
      res.status(403).json({ message: 'Forbidden: You do not own this business' });
      return;
    }
    const data = itemDataFromBody(req.body, true);
    if (data.name === null) {
      res.status(400).json({ message: 'Name cannot be empty' });
      return;
    }
    res.json(await prisma.b2BItem.update({ where: { id: item.id }, data }));
  } catch (error: any) {
    res.status(500).json({ message: 'Error updating item', error: error.message });
  }
});

router.delete('/items/:itemId', auth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const item = await prisma.b2BItem.findUnique({ where: { id: req.params.itemId as string }, include: { business: true } });
    if (!item) {
      res.status(404).json({ message: 'Item not found' });
      return;
    }
    if (!(await canManageBusiness(req, item.business))) {
      res.status(403).json({ message: 'Forbidden: You do not own this business' });
      return;
    }
    await prisma.b2BItem.delete({ where: { id: item.id } });
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ message: 'Error deleting item', error: error.message });
  }
});

// ---------------------------------------------------------------------------
// Saved businesses and reviews (buyer)
// ---------------------------------------------------------------------------

router.get('/saved', auth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await prisma.b2BSavedBusiness.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      include: { business: true },
    });
    const entitlements = await loadEntitlements();
    res.json(rows.filter((r) => isListingLive(r.business) && entitlements.listed(r.business.id)).map((r) => ({ ...forBuyers(r.business, entitlements.get(r.business.id)), userId: undefined, seedRating: undefined, seedReviews: undefined, isSaved: true, isOpenNow: isOpenNow(r.business), savedAt: r.createdAt })));
  } catch (error: any) {
    res.status(500).json({ message: 'Error fetching saved businesses', error: error.message });
  }
});

router.get('/my-reviews', auth, async (req: AuthRequest, res: Response) => {
  try {
    res.json(await prisma.b2BReview.findMany({
      where: { userId: req.user!.id },
      orderBy: { updatedAt: 'desc' },
      include: { business: { select: businessCard } },
    }));
  } catch (error: any) {
    res.status(500).json({ message: 'Error fetching reviews', error: error.message });
  }
});

// Reviews left on the caller's own businesses (owner's "View Reviews").
router.get('/received-reviews', auth, async (req: AuthRequest, res: Response) => {
  try {
    res.json(await prisma.b2BReview.findMany({
      where: { business: { userId: req.user!.id } },
      orderBy: { updatedAt: 'desc' },
      include: { user: { select: { name: true } }, business: { select: { id: true, name: true } } },
    }));
  } catch (error: any) {
    res.status(500).json({ message: 'Error fetching reviews', error: error.message });
  }
});

router.delete('/reviews/:reviewId', auth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const review = await prisma.b2BReview.findUnique({ where: { id: req.params.reviewId as string } });
    if (!review) {
      res.status(404).json({ message: 'Review not found' });
      return;
    }
    const isAdmin = req.user?.role === 'admin' && (await adminHasPage(req, [P.b2b, P.companies]));
    if (!isAdmin && review.userId !== req.user?.id) {
      res.status(403).json({ message: 'Forbidden' });
      return;
    }
    await prisma.b2BReview.delete({ where: { id: review.id } });
    await refreshBusinessRating(review.b2bBusinessId);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ message: 'Error deleting review', error: error.message });
  }
});

// ---------------------------------------------------------------------------
// Quote requests
// ---------------------------------------------------------------------------

const quoteInclude = {
  business: { select: { ...businessCard, userId: true, phone: true } },
  customer: { select: { id: true, name: true, phone: true, email: true } },
} as const;

// The buyer's own requests — "My Enquiries" (Pending), "My Quotes" (Quote
// Received) and "My Orders" (Confirmed) are this list filtered by status.
router.get('/my-enquiries', auth, async (req: AuthRequest, res: Response) => {
  try {
    const where: any = { customerId: req.user!.id };
    if (typeof req.query.status === 'string' && req.query.status) where.status = req.query.status;
    res.json(await prisma.b2BQuote.findMany({ where, orderBy: { createdAt: 'desc' }, include: quoteInclude }));
  } catch (error: any) {
    res.status(500).json({ message: 'Error fetching enquiries', error: error.message });
  }
});

// The numbers and "Recent Enquiries" on the buyer's My B2B screen.
router.get('/my-summary', auth, async (req: AuthRequest, res: Response) => {
  try {
    const customerId = req.user!.id;
    const [byStatus, saved, reviews, recent] = await Promise.all([
      prisma.b2BQuote.groupBy({ by: ['status'], where: { customerId }, _count: { _all: true } }),
      prisma.b2BSavedBusiness.count({ where: { userId: customerId } }),
      prisma.b2BReview.count({ where: { userId: customerId } }),
      prisma.b2BQuote.findMany({ where: { customerId }, orderBy: { updatedAt: 'desc' }, take: 5, include: quoteInclude }),
    ]);
    const count = (...statuses: string[]) => byStatus.filter((r) => statuses.includes(r.status)).reduce((n, r) => n + r._count._all, 0);
    res.json({
      enquiries: count('Pending'),
      quotes: count('Quote Received', 'Replied'),
      orders: count('Confirmed'),
      saved,
      reviews,
      recentEnquiries: recent,
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Error fetching summary', error: error.message });
  }
});

// The owner's side of the dashboard: counters over a date range, plus the
// live totals that are not time-bound (items listed, current rating).
router.get('/owner-summary', auth, async (req: AuthRequest, res: Response) => {
  try {
    const days = Math.min(365, Math.max(1, Number(req.query.days) || 30));
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const businesses = await prisma.b2BBusiness.findMany({
      where: { userId: req.user!.id, archivedAt: null },
      select: { id: true, name: true, logo: true, images: true, businessType: true, rating: true, reviews: true, views: true, isVerified: true },
    });
    const ids = businesses.map((b) => b.id);
    const [byStatus, items, recent] = await Promise.all([
      prisma.b2BQuote.groupBy({ by: ['status'], where: { b2bBusinessId: { in: ids }, createdAt: { gte: since } }, _count: { _all: true } }),
      prisma.b2BItem.count({ where: { b2bBusinessId: { in: ids } } }),
      prisma.b2BQuote.findMany({ where: { b2bBusinessId: { in: ids } }, orderBy: { createdAt: 'desc' }, take: 5, include: quoteInclude }),
    ]);
    const count = (...statuses: string[]) => byStatus.filter((r) => statuses.includes(r.status)).reduce((n, r) => n + r._count._all, 0);
    const totalReviews = businesses.reduce((n, b) => n + (b.reviews || 0), 0);
    res.json({
      days,
      businesses,
      // Every request received in the period, whatever happened to it since.
      enquiries: byStatus.reduce((n, r) => n + r._count._all, 0),
      // Still waiting for the owner to answer.
      newQuotes: count('Pending'),
      orders: count('Confirmed'),
      products: items,
      // Review-weighted, so a business with one review doesn't count the
      // same as one with fifty.
      rating: totalReviews > 0
        ? Math.round((businesses.reduce((n, b) => n + (b.rating || 0) * (b.reviews || 0), 0) / totalReviews) * 10) / 10
        : 0,
      leads: businesses.reduce((n, b) => n + (b.views || 0), 0),
      recentEnquiries: recent,
    });
  } catch (error: any) {
    console.error('Error fetching B2B owner summary:', error);
    res.status(500).json({ message: 'Error fetching summary', error: error.message });
  }
});

// One request, for the buyer who sent it, the owner it went to, or an admin.
// The request page opens from a list row and would otherwise never learn
// that the other side had acted on it.
router.get('/quotes/:quoteId', auth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const quote = await prisma.b2BQuote.findUnique({ where: { id: req.params.quoteId as string }, include: quoteInclude });
    if (!quote) {
      res.status(404).json({ message: 'Request not found' });
      return;
    }
    const isBuyer = quote.customerId === req.user?.id;
    if (!isBuyer && !(await canManageBusiness(req, quote.business))) {
      res.status(403).json({ message: 'Forbidden' });
      return;
    }
    res.json(quote);
  } catch (error: any) {
    res.status(500).json({ message: 'Error fetching request', error: error.message });
  }
});

// Admin: every request on the platform.
router.get('/admin/quotes', auth, adminOnly, async (_req: Request, res: Response) => {
  try {
    res.json(await prisma.b2BQuote.findMany({ orderBy: { createdAt: 'desc' }, take: 500, include: quoteInclude }));
  } catch (error: any) {
    res.status(500).json({ message: 'Error fetching quotes', error: error.message });
  }
});

// Admin: every item (for moderation), inactive and unverified included.
router.get('/admin/items', auth, adminOnly, async (_req: Request, res: Response) => {
  try {
    res.json(await prisma.b2BItem.findMany({ orderBy: { createdAt: 'desc' }, take: 1000, include: { business: { select: businessCard } } }));
  } catch (error: any) {
    res.status(500).json({ message: 'Error fetching items', error: error.message });
  }
});

// Admin: every review (for moderation).
router.get('/admin/reviews', auth, adminOnly, async (_req: Request, res: Response) => {
  try {
    res.json(await prisma.b2BReview.findMany({
      orderBy: { createdAt: 'desc' },
      take: 500,
      include: { user: { select: { name: true, phone: true } }, business: { select: { id: true, name: true } } },
    }));
  } catch (error: any) {
    res.status(500).json({ message: 'Error fetching reviews', error: error.message });
  }
});

// Owner answers a request with a price and/or a note.
router.put('/quotes/:quoteId/reply', auth, rateLimit('b2b-reply', 60, 60 * 1000), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const quote = await prisma.b2BQuote.findUnique({ where: { id: req.params.quoteId as string }, include: { business: true } });
    if (!quote) {
      res.status(404).json({ message: 'Request not found' });
      return;
    }
    if (!(await canManageBusiness(req, quote.business))) {
      res.status(403).json({ message: 'Forbidden: You do not own this business' });
      return;
    }
    if (quote.status === 'Confirmed') {
      res.status(400).json({ message: 'This request is already confirmed by the buyer.' });
      return;
    }
    // Declined is final too. A price sent on a declined request used to
    // reopen it, and the buyer could then confirm something they had refused.
    if (quote.status === 'Rejected') {
      res.status(400).json({ message: 'This request was declined and is closed.' });
      return;
    }
    if (quote.business.archivedAt) {
      res.status(400).json({ message: 'This business is no longer listed.' });
      return;
    }
    const quotedPrice = num(req.body.quotedPrice);
    const ownerReply = str(req.body.ownerReply);
    if (quotedPrice == null && !ownerReply) {
      res.status(400).json({ message: 'Enter a price or a reply' });
      return;
    }
    const updated = await prisma.b2BQuote.update({
      where: { id: quote.id },
      data: { quotedPrice, ownerReply, repliedAt: new Date(), status: 'Quote Received' },
      include: quoteInclude,
    });
    await notifyUser(
      quote.customerId,
      `Quote received from ${quote.business.name}`,
      quotedPrice != null ? `${quote.itemName || 'Your request'}: ₹${quotedPrice}` : (ownerReply as string).slice(0, 120),
      { type: 'b2b_quote', audience: 'buyer', quoteId: quote.id }
    );
    res.json(updated);
  } catch (error: any) {
    console.error('Error replying to B2B quote:', error);
    res.status(500).json({ message: 'Error sending quote', error: error.message });
  }
});

// Buyer confirms or rejects a received quote; the owner may also reject a
// request they cannot fulfil. Confirmed is final.
router.put('/quotes/:quoteId/status', auth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const status = req.body.status;
    if (status !== 'Confirmed' && status !== 'Rejected') {
      res.status(400).json({ message: 'Status must be Confirmed or Rejected' });
      return;
    }
    const quote = await prisma.b2BQuote.findUnique({ where: { id: req.params.quoteId as string }, include: { business: true } });
    if (!quote) {
      res.status(404).json({ message: 'Request not found' });
      return;
    }
    const isBuyer = quote.customerId === req.user?.id;
    const isOwner = await canManageBusiness(req, quote.business);
    if (!isBuyer && !isOwner) {
      res.status(403).json({ message: 'Forbidden' });
      return;
    }
    if (quote.status === 'Confirmed') {
      res.status(400).json({ message: 'This request is already confirmed.' });
      return;
    }
    if (quote.status === 'Rejected') {
      res.status(400).json({ message: 'This request was already declined.' });
      return;
    }
    if (status === 'Confirmed') {
      if (!isBuyer) {
        res.status(403).json({ message: 'Only the buyer can confirm a quote' });
        return;
      }
      if (quote.status !== 'Quote Received' && quote.status !== 'Replied') {
        res.status(400).json({ message: 'There is no quote from the business to confirm yet.' });
        return;
      }
    }
    const updated = await prisma.b2BQuote.update({
      where: { id: quote.id },
      // A confirmed quote becomes an order in progress.
      data: { status, ...(status === 'Confirmed' ? { orderStatus: 'Processing', orderUpdatedAt: new Date() } : {}) },
      include: quoteInclude,
    });
    const subject = quote.itemName || 'the request';
    if (isBuyer) {
      await notifyUser(
        quote.business.userId,
        status === 'Confirmed' ? 'Quote confirmed' : 'Quote declined',
        `${updated.customer.name} ${status === 'Confirmed' ? 'confirmed' : 'declined'} your quote for ${subject}.`,
        { type: 'b2b_quote', audience: 'owner', quoteId: quote.id }
      );
    } else {
      await notifyUser(quote.customerId, `${quote.business.name} declined your request`, `Your request for ${subject} was declined.`, { type: 'b2b_quote', audience: 'buyer', quoteId: quote.id });
    }
    res.json(updated);
  } catch (error: any) {
    console.error('Error updating B2B quote status:', error);
    res.status(500).json({ message: 'Error updating request', error: error.message });
  }
});

// The order that follows a confirmed quote.
//   Owner:  Processing -> Dispatched -> Completed (forwards only), or Cancelled
//   Buyer:  may cancel while it is still Processing
// Nothing changes once it is Completed or Cancelled. There is no payment
// here: the price was agreed in the quote and is settled between the two.
const ORDER_STEPS = ['Processing', 'Dispatched', 'Completed'];
router.put('/quotes/:quoteId/order', auth, rateLimit('b2b-order', 60, 60 * 1000), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const next = req.body.orderStatus;
    if (![...ORDER_STEPS, 'Cancelled'].includes(next)) {
      res.status(400).json({ message: 'Order status must be Processing, Dispatched, Completed or Cancelled' });
      return;
    }
    const quote = await prisma.b2BQuote.findUnique({ where: { id: req.params.quoteId as string }, include: { business: true } });
    if (!quote) {
      res.status(404).json({ message: 'Order not found' });
      return;
    }
    const isBuyer = quote.customerId === req.user?.id;
    const isOwner = await canManageBusiness(req, quote.business);
    if (!isBuyer && !isOwner) {
      res.status(403).json({ message: 'Forbidden' });
      return;
    }
    if (quote.status !== 'Confirmed') {
      res.status(400).json({ message: 'There is no order yet: the buyer has not confirmed a quote.' });
      return;
    }
    const current = quote.orderStatus || 'Processing';
    if (current === 'Completed' || current === 'Cancelled') {
      res.status(400).json({ message: `This order is already ${current.toLowerCase()}.` });
      return;
    }
    if (next === 'Cancelled') {
      // The buyer can back out only before anything has been sent.
      if (!isOwner && current !== 'Processing') {
        res.status(400).json({ message: 'This order has already been dispatched. Please contact the business.' });
        return;
      }
    } else {
      if (!isOwner) {
        res.status(403).json({ message: 'Only the business can update the order\'s progress' });
        return;
      }
      if (ORDER_STEPS.indexOf(next) <= ORDER_STEPS.indexOf(current)) {
        res.status(400).json({ message: `This order is already ${current.toLowerCase()}.` });
        return;
      }
    }
    const updated = await prisma.b2BQuote.update({ where: { id: quote.id }, data: { orderStatus: next, orderUpdatedAt: new Date() }, include: quoteInclude });
    const subject = quote.itemName || 'your order';
    // Whoever did not make the change is told.
    await notifyUser(
      isOwner ? quote.customerId : quote.business.userId,
      `Order ${next.toLowerCase()}`,
      isOwner ? `${quote.business.name}: ${subject} is now ${next.toLowerCase()}.` : `${updated.customer.name} cancelled the order for ${subject}.`,
      { type: 'b2b_quote', audience: isOwner ? 'buyer' : 'owner', quoteId: quote.id }
    );
    res.json(updated);
  } catch (error: any) {
    console.error('Error updating B2B order:', error);
    res.status(500).json({ message: 'Error updating order', error: error.message });
  }
});

// ---------------------------------------------------------------------------
// Per-business routes (keep these after every fixed path above)
// ---------------------------------------------------------------------------

// Full profile: the listing, its items, latest reviews and, for a signed-in
// caller, whether they saved it / own it / have reviewed it. An unverified
// listing is visible only to its owner and admins.
router.get('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const viewer = optionalUser(req);
    const [business, entitlements] = await Promise.all([prisma.b2BBusiness.findUnique({ where: { id } }), loadEntitlements()]);
    const isOwner = !!business?.userId && business.userId === viewer?.id;
    const seesAll = isOwner || viewer?.role === 'admin';
    const listed = !!business?.isVerified && entitlements.listed(id);
    if (!business || business.archivedAt || (!listed && !seesAll)) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    const entitlement = entitlements.get(id);
    const [items, reviewList, saved, tree] = await Promise.all([
      prisma.b2BItem.findMany({ where: { b2bBusinessId: id, ...(isOwner ? {} : { active: true }) }, orderBy: { createdAt: 'desc' } }),
      prisma.b2BReview.findMany({ where: { b2bBusinessId: id }, orderBy: { updatedAt: 'desc' }, take: 50, include: { user: { select: { name: true } } } }),
      viewer ? prisma.b2BSavedBusiness.findUnique({ where: { userId_b2bBusinessId: { userId: viewer.id, b2bBusinessId: id } } }) : null,
      loadB2BCategoryTree(),
    ]);
    res.json({
      // A buyer gets what its package includes, and the owner everything.
      ...(seesAll ? business : forBuyers(business, entitlement)),
      isSponsored: business.isSponsored || !!entitlement.features.featuredListing?.enabled,
      // For the owner: whether buyers can see this listing at all.
      listedForBuyers: listed,
      // Whose account it is stays private; `isOwner` below is all a screen needs.
      userId: undefined,
      freeListing: undefined,
      seedRating: undefined,
      seedReviews: undefined,
      businessType: resolveBusinessType(business),
      // The owner's edit form needs what was actually chosen (null = not yet).
      offers: isOwner ? business.offers : resolveOffers(business, [...new Set(items.filter((i) => i.active).map((i) => i.type))]),
      offersResolved: resolveOffers(business, [...new Set(items.filter((i) => i.active).map((i) => i.type))]),
      mainCategory: resolveMainCategory(tree, business),
      isOpenNow: isOpenNow(business),
      isSaved: !!saved,
      isOwner,
      myReview: viewer ? reviewList.find((r) => r.userId === viewer.id) || null : null,
      items,
      reviewList,
    });
  } catch (error: any) {
    console.error('Error fetching B2B business:', error);
    res.status(500).json({ message: 'Error fetching business', error: error.message });
  }
});

router.post('/:id/items', auth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const business = await prisma.b2BBusiness.findUnique({ where: { id: req.params.id as string } });
    if (!business) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    if (!(await canManageBusiness(req, business))) {
      res.status(403).json({ message: 'Forbidden: You do not own this business' });
      return;
    }
    if (business.archivedAt) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    const data = itemDataFromBody(req.body, false);
    if (!data.name) {
      res.status(400).json({ message: 'Name is required' });
      return;
    }
    // Defaults to the business's own category so the item shows under the
    // right chip on the browse screens without the owner picking it again.
    if (!data.category) data.category = resolveMainCategory(await loadB2BCategoryTree(), business) || business.category;
    res.status(201).json(await prisma.b2BItem.create({ data: { ...data, b2bBusinessId: business.id } }));
  } catch (error: any) {
    console.error('Error creating B2B item:', error);
    res.status(500).json({ message: 'Error creating item', error: error.message });
  }
});

router.get('/:id/reviews', async (req: Request, res: Response): Promise<void> => {
  try {
    const viewer = optionalUser(req);
    const [listing, entitlements] = await Promise.all([
      prisma.b2BBusiness.findUnique({ where: { id: req.params.id as string }, select: { isVerified: true, archivedAt: true, userId: true } }),
      loadEntitlements(),
    ]);
    const mine = !!listing?.userId && listing.userId === viewer?.id;
    const listed = !!listing?.isVerified && entitlements.listed(req.params.id as string);
    if (!listing || listing.archivedAt || (!listed && !mine && viewer?.role !== 'admin')) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    res.json(await prisma.b2BReview.findMany({
      where: { b2bBusinessId: req.params.id as string },
      orderBy: { updatedAt: 'desc' },
      include: { user: { select: { name: true } } },
    }));
  } catch (error: any) {
    res.status(500).json({ message: 'Error fetching reviews', error: error.message });
  }
});

// Posting again replaces the caller's earlier review of the same business.
router.post('/:id/reviews', auth, rateLimit('b2b-review', 10, 60 * 1000), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const b2bBusinessId = req.params.id as string;
    const userId = req.user!.id;
    const rating = Math.round(Number(req.body.rating));
    if (!(rating >= 1 && rating <= 5)) {
      res.status(400).json({ message: 'Rating must be between 1 and 5' });
      return;
    }
    const business = await prisma.b2BBusiness.findUnique({ where: { id: b2bBusinessId } });
    if (!business || !isListingLive(business) || !(await loadEntitlements()).listed(business.id)) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    if (business.userId && business.userId === userId) {
      res.status(403).json({ message: 'You cannot review your own business' });
      return;
    }
    // Only someone who has actually dealt with the business through the app
    // (sent it a quote request or a chat message) can review it. Without
    // this, any account could rate any business.
    const [quoted, chatted] = await Promise.all([
      prisma.b2BQuote.findFirst({ where: { b2bBusinessId, customerId: userId }, select: { id: true } }),
      prisma.message.findFirst({ where: { b2bBusinessId, userId, isUser: true }, select: { id: true } }),
    ]);
    if (!quoted && !chatted) {
      res.status(403).json({ message: 'You can review a business after contacting it here, by chat or a quote request.' });
      return;
    }
    const comment = str(req.body.comment);
    const review = await prisma.b2BReview.upsert({
      where: { b2bBusinessId_userId: { b2bBusinessId, userId } },
      create: { b2bBusinessId, userId, rating, comment },
      update: { rating, comment },
    });
    await refreshBusinessRating(b2bBusinessId);
    const reviewer = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
    await notifyUser(
      business.userId,
      `New review for ${business.name}`,
      `${reviewer?.name || 'A buyer'} gave ${rating} star${rating === 1 ? '' : 's'}${comment ? `: ${comment.slice(0, 100)}` : '.'}`,
      { type: 'b2b_review', businessId: business.id }
    );
    res.status(201).json(review);
  } catch (error: any) {
    console.error('Error saving B2B review:', error);
    res.status(500).json({ message: 'Error saving review', error: error.message });
  }
});

// Heart toggle. Body { saved: true|false } sets it explicitly; no body flips it.
router.post('/:id/save', auth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const b2bBusinessId = req.params.id as string;
    const userId = req.user!.id;
    const key = { userId_b2bBusinessId: { userId, b2bBusinessId } };
    const existing = await prisma.b2BSavedBusiness.findUnique({ where: key });
    const want = typeof req.body?.saved === 'boolean' ? req.body.saved : !existing;
    if (want && !existing) {
      const business = await prisma.b2BBusiness.findUnique({ where: { id: b2bBusinessId }, select: { id: true, isVerified: true, archivedAt: true } });
      if (!business || !isListingLive(business) || !(await loadEntitlements()).listed(business.id)) {
        res.status(404).json({ message: 'Business not found' });
        return;
      }
      await prisma.b2BSavedBusiness.create({ data: { userId, b2bBusinessId } });
    } else if (!want && existing) {
      await prisma.b2BSavedBusiness.delete({ where: key });
    }
    res.json({ saved: want });
  } catch (error: any) {
    console.error('Error saving B2B business:', error);
    res.status(500).json({ message: 'Error saving business', error: error.message });
  }
});

export { QUOTE_STATUSES };
export default router;
