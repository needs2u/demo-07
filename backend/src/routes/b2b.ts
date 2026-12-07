import { Router, Request, Response, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../prismaClient';
import { authenticateToken, adminHasPage, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P } from '../lib/adminPages';
import { sendB2BVerificationEmail } from '../utils/emailService';
import { resolveBusinessType, resolveOffers, OFFERS, SUPPLY_RANGES, SERVICE_MODES } from '../lib/b2b';
import { optionalUser, isOpenNow, distanceKm, loadB2BCategoryTree, categoryMatchNames, businessInCategory, resolveMainCategory, notifyUser, isListingLive, ownFileUrl } from '../lib/b2b';
import { rateLimit } from '../lib/rateLimit';
import { forBuyers, forgetEntitlements, loadEntitlements, recordProfileView, recordSearchAppearances, visibilityScore } from '../lib/b2bPlans';
import { logAudit } from '../utils/auditLog';
import { jwtSecret } from '../lib/jwtSecret';

// Profile fields a listing's owner (or admin) may set, beyond the original
// name/category/contact set. Shared by create and update so the two accept
// exactly the same things.
const PROFILE_FIELDS = ['logo', 'coverImage', 'businessType', 'subCategory', 'whatsapp', 'openingTime', 'closingTime', 'workingDays', 'tags', 'highlights',
  'offers', 'brands', 'supplyRange', 'serviceModes', 'serviceAreas', 'experienceYears'] as const;
const pickProfileFields = (body: any) => {
  const data: any = {};
  for (const field of PROFILE_FIELDS) {
    if (body[field] === undefined) continue;
    if (field === 'offers') {
      data.offers = (OFFERS as readonly string[]).includes(body.offers) ? body.offers : null;
    } else if (field === 'supplyRange') {
      data.supplyRange = (SUPPLY_RANGES as readonly string[]).includes(body.supplyRange) ? body.supplyRange : null;
    } else if (field === 'serviceModes') {
      data.serviceModes = Array.isArray(body.serviceModes) ? [...new Set(body.serviceModes.filter((m: any) => (SERVICE_MODES as readonly string[]).includes(m)))] : [];
    } else if (field === 'brands') {
      data.brands = Array.isArray(body.brands)
        ? [...new Set(body.brands.map((v: any) => (typeof v === 'string' ? v.trim().slice(0, 60) : '')).filter(Boolean))].slice(0, 30)
        : [];
    } else if (field === 'experienceYears') {
      const n = Number(body.experienceYears);
      data.experienceYears = body.experienceYears === null || body.experienceYears === '' || !Number.isFinite(n) ? null : Math.max(0, Math.min(100, Math.round(n)));
    } else if (field === 'workingDays') {
      data.workingDays = Array.isArray(body.workingDays)
        ? body.workingDays.map((d: any) => Number(d)).filter((d: number) => Number.isInteger(d) && d >= 0 && d <= 6)
        : [];
    } else if (field === 'tags' || field === 'highlights') {
      data[field] = Array.isArray(body[field])
        ? body[field].map((v: any) => (typeof v === 'string' ? v.trim() : '')).filter(Boolean)
        : [];
    } else {
      data[field] = typeof body[field] === 'string' && body[field].trim() ? body[field].trim() : null;
    }
  }
  return data;
};

// What a create or update may contain, checked before anything is saved.
// Returns a message for the first problem, or null. A bad value used to
// reach the database and come back as a server error.
const MAX_IMAGES = 12;
// `existing` is the listing being edited: a file it already has is always
// kept, whatever its address, so an older listing can still be saved.
const listingProblem = (body: any, existing?: any): string | null => {
  const already = new Set<string>([...(existing?.images || []), existing?.brochure, existing?.logo, existing?.coverImage].filter(Boolean));
  const fileOk = (url: unknown) => (typeof url === 'string' && already.has(url)) || ownFileUrl(url) !== undefined;
  const text = (field: string, max: number) =>
    body[field] !== undefined && body[field] !== null && (typeof body[field] !== 'string' || body[field].length > max);
  if (text('name', 150)) return 'Business name is too long.';
  if (text('category', 100)) return 'Category is too long.';
  if (text('location', 500)) return 'Location is too long.';
  if (text('description', 5000)) return 'Description is too long.';
  if (text('email', 200) || text('phone', 30) || text('altPhone', 30) || text('locationLink', 1000)) return 'One of the contact details is not valid.';
  if (body.offers !== undefined && body.offers !== null && body.offers !== '' && !(OFFERS as readonly string[]).includes(body.offers)) return 'Please choose whether you offer products, services or both.';
  if (text('serviceAreas', 500)) return 'Areas served is too long.';
  for (const field of ['lat', 'lng']) {
    const value = body[field];
    if (value === undefined || value === null || value === '') continue;
    const n = Number(value);
    const limit = field === 'lat' ? 90 : 180;
    if (typeof value === 'boolean' || !Number.isFinite(n) || Math.abs(n) > limit) return 'The map position is not valid.';
  }
  if (body.images !== undefined && body.images !== null) {
    if (!Array.isArray(body.images) || body.images.length > MAX_IMAGES) return `You can add up to ${MAX_IMAGES} photos.`;
    if (body.images.some((url: unknown) => !url || !fileOk(url))) return 'One of the photos could not be accepted. Please upload it again.';
  }
  for (const field of ['brochure', 'logo', 'coverImage']) {
    if (!fileOk(body[field])) return 'One of the files could not be accepted. Please upload it again.';
  }
  return null;
};
const coordinate = (value: unknown): number | null =>
  value === undefined || value === null || value === '' ? null : Number(value);

// Admins may hand a listing to its real owner by that person's account
// email or phone number. Returns the account id, null to leave it unowned,
// or undefined when no such account exists.
const resolveOwnerAccount = async (value: unknown): Promise<string | null | undefined> => {
  if (value === null || value === '') return null;
  if (typeof value !== 'string') return undefined;
  const text = value.trim();
  if (!text) return null;
  const user = await prisma.user.findFirst({
    where: { OR: [{ email: { equals: text, mode: 'insensitive' } }, { phone: text }, { id: text }] },
    select: { id: true },
  });
  return user ? user.id : undefined;
};

const router = Router();

// GET B2B Dashboard stats for logged-in user.
// No screen in the current app calls this (the dashboard uses
// /b2b/owner-summary), but app versions already installed on phones do, so
// it stays.
router.get('/dashboard-stats', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const [businesses, user] = await Promise.all([
      (prisma as any).b2BBusiness.findMany({ where: { userId, archivedAt: null } }),
      prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
    ]);

    const businessIds = businesses.map((b: any) => b.id);
    
    // Sum views
    const totalViews = businesses.reduce((acc: number, b: any) => acc + (b.views || 0), 0);

    // Count new leads (quotes with status "Pending" or just any quotes)
    const newLeads = await (prisma as any).b2BQuote.count({
      where: {
        b2bBusinessId: { in: businessIds },
        status: 'Pending'
      }
    });

    // Optional: get recent leads
    const recentLeads = await (prisma as any).b2BQuote.findMany({
      where: { b2bBusinessId: { in: businessIds } },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: { customer: { select: { name: true } }, business: { select: { name: true } } }
    });

    const formattedLeads = recentLeads.map((quote: any) => ({
      id: quote.id,
      name: quote.customer.name,
      businessName: quote.business.name,
      req: quote.message,
      date: new Date(quote.createdAt).toLocaleDateString(),
      status: quote.status === 'Pending' ? 'New' : quote.status
    }));

    res.json({
      totalViews,
      newLeads,
      // Was `businesses[0]?.name` — the BUSINESS's name, not the logged-in
      // user's own name, so this dashboard's subtitle was mislabeling a
      // business as the owner.
      ownerName: user?.name || 'Owner',
      recentLeads: formattedLeads
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
});

// GET all B2B businesses, optional category filter — stays public/unauthenticated
// (both apps browse this without login), but includeUnverified must not be.
router.get('/', async (req: Request, res: Response) => {
  try {
    const { category, includeUnverified, subCategory, businessType, minRating, q, location, sort, lat, lng, openNow, limit, offset, track, promoted, offers } = req.query;

    // A removed listing kept for its history is never listed.
    let whereClause: any = { archivedAt: null };
    // Category/sub-category are matched after the query (see below): a
    // listing may hold the name in either `category` or `subCategory`.
    // Business type is filtered after the query (below): for a listing with
    // none saved it is worked out from the category, which the database
    // cannot match on.
    const wantedTypes = typeof businessType === 'string'
      ? businessType.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
      : [];
    if (Number(minRating) > 0) {
      // A rating only counts when reviews stand behind it: a listing can
      // carry a figure typed in admin with no reviews at all.
      whereClause.rating = { gte: Number(minRating) };
      whereClause.reviews = { gt: 0 };
    }
    if (typeof location === 'string' && location.trim()) {
      whereClause.location = { contains: location.trim(), mode: 'insensitive' };
    }
    if (typeof q === 'string' && q.trim()) {
      // Every word typed must be found somewhere on the listing, in any
      // order and in any of these fields — so "dental kukatpally" finds a
      // dental clinic in Kukatpally. The whole text used to be matched as
      // one phrase, and the address was not searched at all.
      const terms = q.trim().split(/\s+/).filter(Boolean).slice(0, 8);
      whereClause.AND = terms.map((term) => ({
        OR: [
          { name: { contains: term, mode: 'insensitive' } },
          { category: { contains: term, mode: 'insensitive' } },
          { subCategory: { contains: term, mode: 'insensitive' } },
          { description: { contains: term, mode: 'insensitive' } },
          { location: { contains: term, mode: 'insensitive' } },
          { tags: { has: term } },
          { items: { some: { active: true, name: { contains: term, mode: 'insensitive' } } } },
        ],
      }));
    }

    // includeUnverified used to be honored for anyone who passed it — this
    // route has no authenticateToken middleware (browsing must work without
    // login), so any anonymous request could add ?includeUnverified=true and
    // see every not-yet-approved listing. admin1's dashboard is the one real
    // caller of this (src/lib/api.ts getB2BBusinesses), which does send its
    // own admin token — verify that token and require role 'admin' before
    // honoring the flag; anyone else gets the normal verified-only result
    // regardless of what they pass.
    let isAdmin = false;
    if (includeUnverified === 'true') {
      const authHeader = req.headers['authorization'];
      const token = authHeader && authHeader.split(' ')[1];
      if (token) {
        try {
          const decoded = jwt.verify(token, jwtSecret()) as { id?: string; role?: string };
          isAdmin = decoded.role === 'admin' && !!decoded.id &&
            await adminHasPage({ user: { id: decoded.id, role: 'admin' } } as AuthRequest, [P.b2b, P.companies]);
        } catch {
          isAdmin = false;
        }
      }
    }
    if (!isAdmin) {
      whereClause.isVerified = true;
    }

    const viewer = optionalUser(req);
    const [rows, tree, savedRows, entitlements] = await Promise.all([
      prisma.b2BBusiness.findMany({ where: whereClause, orderBy: { createdAt: 'desc' } }),
      loadB2BCategoryTree(),
      viewer ? prisma.b2BSavedBusiness.findMany({ where: { userId: viewer.id }, select: { b2bBusinessId: true } }) : [],
      loadEntitlements(),
    ]);
    const savedIds = new Set(savedRows.map((r) => r.b2bBusinessId));
    const userLat = Number(lat);
    const userLng = Number(lng);
    const hasUserLocation = lat !== undefined && lng !== undefined && Number.isFinite(userLat) && Number.isFinite(userLng);

    // The rating used for ordering: nothing until someone has reviewed.
    const earnedRating = (b: { rating?: number | null; reviews?: number | null }) => ((b.reviews || 0) > 0 ? b.rating || 0 : 0);
    // Buyers only see a business with a package (lib/b2bPlans.ts), and only
    // what its package includes. Admin's list keeps every listing and the
    // saved values, as its form sends the row back.
    const visibleRows = isAdmin ? rows : rows.filter((b) => entitlements.listed(b.id));
    let businesses = visibleRows.map((b) => ({
      ...(isAdmin ? b : forBuyers(b, entitlements.get(b.id))),
      // Whose account a listing belongs to, and the figures kept for the
      // rating sum, are for admins only.
      ...(isAdmin ? {} : { userId: undefined, seedRating: undefined, seedReviews: undefined, freeListing: undefined }),
      // Admin's list keeps the saved value as it is: its edit form sends the
      // row back, which would otherwise save a worked-out type as if chosen.
      businessType: isAdmin ? b.businessType : resolveBusinessType(b),
      // Same for what it offers: admin's form gets the saved value.
      offers: isAdmin ? b.offers : resolveOffers(b),
      mainCategory: resolveMainCategory(tree, b),
      isOpenNow: isOpenNow(b),
      isSaved: savedIds.has(b.id),
      isOwner: !!viewer && !!b.userId && b.userId === viewer.id,
      distanceKm: hasUserLocation && b.lat != null && b.lng != null
        ? Math.round(distanceKm(userLat, userLng, b.lat, b.lng) * 10) / 10
        : null,
    }));

    if (typeof category === 'string' && category && category !== 'All') {
      const names = categoryMatchNames(tree, category);
      businesses = businesses.filter((b) => businessInCategory(b, names));
    }
    if (typeof subCategory === 'string' && subCategory) {
      businesses = businesses.filter((b) => businessInCategory(b, [subCategory.trim().toLowerCase()]));
    }
    // ?offers=products → businesses selling products (including those
    // offering both); ?offers=services likewise.
    if (offers === 'products' || offers === 'services') {
      businesses = businesses.filter((b) => {
        const o = resolveOffers(b);
        return o === offers || o === 'both';
      });
    }
    if (openNow === 'true') {
      businesses = businesses.filter((b) => b.isOpenNow === true);
    }
    if (wantedTypes.length > 0) {
      businesses = businesses.filter((b) => wantedTypes.includes(resolveBusinessType(b).toLowerCase()));
    }

    // The Premium Promotion strip on B2B Home.
    if (promoted === '1') {
      businesses = businesses
        .filter((b) => entitlements.get(b.id).features.premiumPromotion?.enabled)
        // A server without the strip ignores `promoted` and sends everyone,
        // so the app only shows rows marked as promoted.
        .map((b) => ({ ...b, isPromoted: true }));
    }

    if (sort === 'rating') {
      businesses.sort((a, b) => earnedRating(b) - earnedRating(a) || (b.reviews || 0) - (a.reviews || 0));
    } else if (sort === 'distance' && hasUserLocation) {
      // Listings with no coordinates go last rather than pretending to be near.
      businesses.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    } else if (sort === 'relevance') {
      // What packages buy first: Top positions in order, then Priority
      // Listing, Featured and Enhanced Visibility; then best rated. A Top
      // position counts while the business is still in that category. Without
      // a sort the list stays newest-first, as the current app expects.
      const topOf = (b: (typeof businesses)[number]) => {
        const { topRank, topCategory } = entitlements.get(b.id);
        const own = (b.mainCategory || b.category || '').trim().toLowerCase();
        return topRank !== null && (topCategory || '').trim().toLowerCase() === own ? topRank : 1e9;
      };
      businesses.sort((a, b) => topOf(a) - topOf(b)
        || visibilityScore(b, entitlements.get(b.id)) - visibilityScore(a, entitlements.get(a.id))
        || earnedRating(b) - earnedRating(a));
    }

    // A page at a time when the caller asks for one (`limit`, `offset`);
    // the whole list otherwise, as older app versions and admin expect.
    const pageSize = Number(limit);
    if (Number.isInteger(pageSize) && pageSize > 0) {
      const start = Math.max(0, Math.floor(Number(offset)) || 0);
      businesses = businesses.slice(start, start + Math.min(pageSize, 100));
    }
    res.json(businesses);

    // The app sends track=1 with results it shows a buyer (not with its
    // live result counts). Each business listed then learns that this buyer
    // found it, and with what, for the owner's insights (premium plans).
    const searched = typeof q === 'string' && q.trim() ? q
      : typeof subCategory === 'string' && subCategory ? subCategory
      : typeof category === 'string' && category && category !== 'All' ? category
      : '';
    if (track === '1' && searched && viewer?.role === 'customer' && !isAdmin) {
      recordSearchAppearances(viewer.id, searched, businesses.filter((b) => !b.isOwner).map((b) => b.id))
        .catch((error) => console.warn('Could not record B2B search appearances:', error?.message || error));
    }
  } catch (error: any) {
    console.error('Error fetching B2B businesses:', error);
    res.status(500).json({ message: 'Error fetching businesses', error: error.message });
  }
});

// GET my B2B businesses
router.get('/my-businesses', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const businesses = await (prisma as any).b2BBusiness.findMany({
      where: { userId: req.user?.id, archivedAt: null },
      orderBy: { createdAt: 'desc' }
    });
    res.json(businesses);
  } catch (error: any) {
    console.error('Error fetching my B2B businesses:', error);
    res.status(500).json({ message: 'Error fetching businesses', error: error.message });
  }
});

// GET my incoming B2B quotes
router.get('/my-quotes', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const quotes = await (prisma as any).b2BQuote.findMany({
      where: {
        business: {
          userId: req.user?.id
        }
      },
      include: {
        customer: {
          select: { name: true, phone: true, email: true }
        },
        business: {
          select: { name: true, location: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(quotes);
  } catch (error: any) {
    console.error('Error fetching incoming quotes:', error);
    res.status(500).json({ message: 'Error fetching quotes', error: error.message });
  }
});

// GET one thread-list row per customer who has messaged any of my
// businesses (the "In-App Chat" inbox) — previously there was no way for
// an owner to see or reply to these at all; GET /:id/chat only ever
// returned messages filtered by the CALLING user's own id, so an owner
// hitting it got their own (nonexistent) messages back, never a
// customer's. distinct(['b2bBusinessId','userId']) + orderBy desc gives
// the latest message per (business, customer) thread as a preview.
router.get('/my-chats', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const latestPerThread = await (prisma as any).message.findMany({
      where: {
        b2bBusinessId: { not: null },
        userId: { not: null },
        b2bBusiness: { userId: req.user?.id }
      },
      orderBy: { createdAt: 'desc' },
      distinct: ['b2bBusinessId', 'userId'],
      include: {
        user: { select: { name: true, phone: true } },
        b2bBusiness: { select: { name: true } }
      }
    });

    const threads = latestPerThread.map((m: any) => ({
      businessId: m.b2bBusinessId,
      businessName: m.b2bBusiness?.name || 'Business',
      customerId: m.userId,
      customerName: m.user?.name || 'Customer',
      customerPhone: m.user?.phone || null,
      lastMessage: m.text,
      lastMessageAt: m.createdAt,
      lastMessageIsUser: m.isUser,
    }));

    res.json(threads);
  } catch (error: any) {
    console.error('Error fetching B2B chat threads:', error);
    res.status(500).json({ message: 'Error fetching chat threads', error: error.message });
  }
});

// POST to add/list a new B2B business
router.post('/', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, category, location, locationLink, lat, lng, email, phone, altPhone, description, images, brochure, rating, reviews, isSponsored, isVerified } = req.body;

    // A fresh DB read, not the JWT's role (which can be stale for up to 30
    // days after an admin promotion) — same reasoning as properties.ts's
    // createProperty for its own isAgent check.
    const currentUser = req.user?.id
      ? await prisma.user.findUnique({ where: { id: req.user.id }, select: { role: true } })
      : null;
    // Admin-panel accounts live in AdminUser, not User, so they are
    // recognised by their token plus access to the B2B pages.
    const isAdmin = currentUser?.role === 'admin' ||
      (req.user?.role === 'admin' && await adminHasPage(req, [P.b2b, P.companies]));

    // Name, Category, and Location are required. Email is optional.
    if (!name || !category || !location || !String(name).trim() || !String(category).trim() || !String(location).trim()) {
      res.status(400).json({ message: 'Name, Category, and Location are required fields' });
      return;
    }
    const problem = listingProblem(req.body);
    if (problem) {
      res.status(400).json({ message: problem });
      return;
    }
    // An admin may name the account the listing belongs to.
    let ownerId: string | null = isAdmin ? (req.body.userId || null) : (req.user?.id || null);
    if (isAdmin && req.body.ownerAccount !== undefined) {
      const resolved = await resolveOwnerAccount(req.body.ownerAccount);
      if (resolved === undefined) {
        res.status(400).json({ message: 'No customer account was found with that email or phone number.' });
        return;
      }
      ownerId = resolved;
    }

    const newBusiness = await (prisma as any).b2BBusiness.create({
      data: {
        // Admins creating a business on someone else's behalf (or with no
        // specific owner) must not have it silently attributed to their own
        // admin account — only attach the creator's own id for a regular
        // user's own "list my business" flow.
        userId: ownerId,
        name,
        category,
        location,
        locationLink: locationLink || null,
        lat: coordinate(lat),
        lng: coordinate(lng),
        email: email || null,
        phone: phone || null,
        altPhone: altPhone || null,
        description,
        images: images || [],
        brochure,
        // Was a random 4.5-5.0 rating with 1-200 fake reviews on every new
        // listing — no real review system exists anywhere in the B2B flow
        // to have actually produced those numbers, so they were plausible-
        // looking fabricated data shown to buyers as if genuine. A brand
        // new listing genuinely has zero reviews.
        rating: isAdmin && rating !== undefined ? rating : 0,
        reviews: isAdmin && reviews !== undefined ? reviews : 0,
        isSponsored: isAdmin && isSponsored !== undefined ? isSponsored : false,
        // Only an admin may set approval, sponsorship or the rating figures.
        // These used to be taken from any caller's request, so a user could
        // list a business that was already verified and sponsored.
        // Regular users' own listings still default unverified until admin
        // approves; admin's own "New Business" form can submit isVerified
        // directly instead of always being silently forced to false.
        isVerified: isAdmin && isVerified !== undefined ? isVerified : false,
        // A listing posted for the platform (by an agent account, or from
        // admin with no owner) has nobody to buy a package for it, so it
        // stays visible without one. Admin can choose either way.
        freeListing: isAdmin
          ? (typeof req.body.freeListing === 'boolean' ? req.body.freeListing : !ownerId)
          : currentUser?.role === 'agent',
        ...pickProfileFields(req.body),
      }
    });
    if (newBusiness.freeListing) forgetEntitlements();

    res.status(201).json(newBusiness);
  } catch (error: any) {
    console.error('Error listing B2B business:', error);
    res.status(500).json({ message: 'Error listing business', error: error.message });
  }
});

// Update a B2B business
router.put('/:id', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    
    const existing = await (prisma as any).b2BBusiness.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    
    if (req.user?.role === 'admin' && !(await adminHasPage(req, [P.b2b, P.companies]))) {
      res.status(403).json({ message: 'Access denied. Your role does not have access to this page.' });
      return;
    }
    if (req.user?.role !== 'admin' && existing.userId !== req.user?.id) {
      res.status(403).json({ message: 'Forbidden: You do not own this business' });
      return;
    }

    // Whitelisted, not a raw spread of req.body — an admin edit form
    // round-tripping the full row (id, userId, createdAt, views, ...) back
    // to this route previously had no guard against those protected fields
    // getting overwritten by whatever the request body happened to contain.
    const editableFields = [
      'name', 'category', 'location', 'locationLink', 'lat', 'lng', 'email', 'phone', 'altPhone', 'description',
      // rating / reviews are not here: they are calculated from the review
      // rows (lib/b2b.ts refreshBusinessRating). The admin form sends the
      // whole row back on every save, which would overwrite them.
      'images', 'brochure', 'isSponsored', 'isVerified', 'freeListing',
    ];
    if (existing.archivedAt) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    const problem = listingProblem(req.body, existing);
    if (problem) {
      res.status(400).json({ message: problem });
      return;
    }
    for (const field of ['name', 'category', 'location']) {
      if (req.body[field] !== undefined && !String(req.body[field] ?? '').trim()) {
        res.status(400).json({ message: 'Name, Category, and Location cannot be empty' });
        return;
      }
    }
    const updateData: any = {};
    for (const field of editableFields) {
      if (req.body[field] !== undefined) updateData[field] = req.body[field];
    }
    if (updateData.lat !== undefined) updateData.lat = coordinate(updateData.lat);
    if (updateData.lng !== undefined) updateData.lng = coordinate(updateData.lng);
    // Only an admin can hand a listing to another account.
    if (req.user?.role === 'admin' && req.body.ownerAccount !== undefined) {
      const resolved = await resolveOwnerAccount(req.body.ownerAccount);
      if (resolved === undefined) {
        res.status(400).json({ message: 'No customer account was found with that email or phone number.' });
        return;
      }
      updateData.userId = resolved;
    }
    if (req.body.verified !== undefined) {
      updateData.isVerified = req.body.verified;
    }
    Object.assign(updateData, pickProfileFields(req.body));
    // Approval, sponsorship and the rating figures are the platform's to
    // set: an owner editing their own listing could send isVerified /
    // isSponsored / rating in the same request and have them saved.
    if (req.user?.role !== 'admin') {
      delete updateData.isVerified;
      delete updateData.isSponsored;
      delete updateData.freeListing;
      delete updateData.rating;
      delete updateData.reviews;
    }

    // When admin has switched it on (setting B2B_REAPPROVE_ON_EDIT), an
    // owner changing the name or category of an approved listing sends it
    // back for approval. Off by default: the change is only logged.
    let sentBackForApproval = false;
    if (req.user?.role !== 'admin' && existing.isVerified) {
      const renamed = ['name', 'category'].some(
        (field) => updateData[field] !== undefined && String(updateData[field] ?? '').trim() !== String(existing[field] ?? '').trim()
      );
      if (renamed) {
        const setting = await prisma.setting.findUnique({ where: { key: 'B2B_REAPPROVE_ON_EDIT' } });
        if (setting?.value === 'true') {
          updateData.isVerified = false;
          sentBackForApproval = true;
        }
      }
    }

    const business = await (prisma as any).b2BBusiness.update({
      where: { id },
      data: updateData
    });

    // An owner changing what an approved listing says it is leaves a record
    // admin can read (Audit log): the listing stays live, but the change is
    // no longer invisible.
    if (req.user?.role !== 'admin' && existing.isVerified) {
      const changed = ['name', 'category', 'location', 'phone', 'email'].filter(
        (field) => updateData[field] !== undefined && String(updateData[field] ?? '') !== String(existing[field] ?? '')
      );
      if (changed.length > 0) {
        logAudit(req, 'b2b.owner_edited_approved_listing', 'b2bBusiness', existing.id, business.name, {
          changed,
          before: Object.fromEntries(changed.map((field) => [field, existing[field]])),
          after: Object.fromEntries(changed.map((field) => [field, updateData[field]])),
        });
      }
    }
    // The owner is told in the app when admin approves or withdraws approval.
    if (sentBackForApproval) {
      await notifyUser(
        business.userId,
        `${business.name} is waiting for approval`,
        'You changed the name or category, so your business will be live again once our team has checked it.',
        { type: 'b2b_listing', businessId: business.id }
      );
    } else if (updateData.isVerified !== undefined && !!updateData.isVerified !== !!existing.isVerified) {
      await notifyUser(
        business.userId,
        updateData.isVerified ? `${business.name} is approved` : `${business.name} is no longer approved`,
        updateData.isVerified
          ? 'Your business is now live on Needs2U B2B and buyers can find it.'
          : 'Your business is hidden from buyers for now. Please contact support if you have questions.',
        { type: 'b2b_listing', businessId: business.id }
      );
    }

    if (existing && !existing.isVerified && updateData.isVerified === true) {
      let ownerEmail = existing.email;
      let ownerName = existing.name || 'Business Owner';

      // userId is optional on this model (admin-created businesses can be
      // unowned) — findUnique({ where: { id: null } }) throws, which was
      // taking down this whole route (and masking the update that had
      // already succeeded) whenever an unowned business got verified.
      const user = existing.userId
        ? await prisma.user.findUnique({ where: { id: existing.userId } })
        : null;
      if (user && user.email) {
        ownerEmail = ownerEmail || user.email;
        ownerName = user.name || ownerName;
      }

      if (ownerEmail) {
        await sendB2BVerificationEmail(ownerEmail, ownerName, business.name);
      }
    }

    if (updateData.freeListing !== undefined) forgetEntitlements();

    res.json({ ...business, sentBackForApproval });
  } catch (error) {
    console.error('Error updating B2B business:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST to record a profile view — nothing previously incremented `views`
// anywhere, so the dashboard's "Profile Views" stat (which sums this field)
// was always 0. Called by the customer app when a business profile is
// opened. Doesn't count the owner viewing their own listing, an admin, or
// the same buyer reopening it within half an hour. Who viewed is kept for
// the owner's insights (premium plans, lib/b2bPlans.ts).
router.post('/:id/view', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const existing = await (prisma as any).b2BBusiness.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }

    if (existing.archivedAt || req.user?.role !== 'customer' || (existing.userId && existing.userId === req.user?.id)) {
      res.json({ views: existing.views });
      return;
    }
    if (!(await recordProfileView(existing.id, req.user.id))) {
      res.json({ views: existing.views });
      return;
    }

    const updated = await (prisma as any).b2BBusiness.update({
      where: { id },
      data: { views: { increment: 1 } }
    });
    res.json({ views: updated.views });
  } catch (error: any) {
    console.error('Error recording B2B view:', error);
    res.status(500).json({ message: 'Error recording view', error: error.message });
  }
});

// POST to request a quote
const MAX_OPEN_REQUESTS = 5;
router.post('/:id/quote', authenticateToken as RequestHandler, rateLimit('b2b-quote', 10, 60 * 1000), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { message, requestType, itemId, itemName, quantity, unit, deliveryDate, deliveryDateIso, budgetRange, attachment } = req.body;
    const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

    // The older app sends only a free-text message; the structured form may
    // leave "additional requirements" blank, so one of the two is enough.
    if (!text(message) && !text(itemName)) {
      res.status(400).json({ message: 'Tell the business what you need' });
      return;
    }

    const business = await prisma.b2BBusiness.findUnique({ where: { id } });
    // A listing that is not approved (or was removed), or has no package,
    // cannot be sent requests.
    const entitlements = await loadEntitlements();
    if (!business || !isListingLive(business) || !entitlements.listed(business.id)) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    if (!entitlements.get(business.id).features.leadManagement?.enabled) {
      res.status(403).json({ message: 'This business is not taking enquiries right now.' });
      return;
    }
    if (business.userId && business.userId === req.user!.id) {
      res.status(403).json({ message: 'You cannot send a request to your own business.' });
      return;
    }
    // One buyer may keep a few requests open with one business at a time;
    // without a ceiling a single account could bury an owner in requests.
    const openRequests = await prisma.b2BQuote.count({
      where: { b2bBusinessId: id, customerId: req.user!.id, status: { in: ['Pending', 'Quote Received', 'Replied'] } },
    });
    if (openRequests >= MAX_OPEN_REQUESTS) {
      res.status(429).json({ message: `You already have ${MAX_OPEN_REQUESTS} open requests with this business. Please wait for a reply, or withdraw one.` });
      return;
    }
    // The item named must be one of this business's own.
    let linkedItemId: string | null = null;
    if (text(itemId)) {
      const item = await prisma.b2BItem.findUnique({ where: { id: text(itemId) as string }, select: { b2bBusinessId: true } });
      if (item && item.b2bBusinessId === id) linkedItemId = text(itemId);
    }
    const attachmentUrl = ownFileUrl(attachment);
    if (attachmentUrl === undefined) {
      res.status(400).json({ message: 'The attached file could not be accepted. Please attach it again.' });
      return;
    }

    const qty = quantity === '' || quantity == null ? null : Number(quantity);
    const parsedDate = text(deliveryDateIso) ? new Date(text(deliveryDateIso) as string) : null;
    const deliveryOn = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : null;
    const newQuote = await prisma.b2BQuote.create({
      data: {
        b2bBusinessId: id,
        customerId: req.user!.id,
        message: text(message) || `Quote request for ${text(itemName)}`,
        status: 'Pending',
        requestType: text(requestType),
        itemId: linkedItemId,
        itemName: text(itemName),
        quantity: qty != null && Number.isFinite(qty) && qty > 0 ? qty : null,
        unit: text(unit),
        deliveryDate: text(deliveryDate),
        deliveryOn: deliveryOn,
        budgetRange: text(budgetRange),
        attachment: attachmentUrl,
      }
    });

    // The request goes to the business's owner: an in-app notification plus
    // a push. Unowned (admin-created) listings have nobody to notify; the
    // request still shows in admin.
    const buyer = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { name: true } });
    const about = newQuote.itemName || 'your business';
    const amount = newQuote.quantity ? ` (${newQuote.quantity}${newQuote.unit ? ` ${newQuote.unit}` : ''})` : '';
    await notifyUser(
      business.userId,
      `New quote request for ${business.name}`,
      `${buyer?.name || 'A buyer'} asked about ${about}${amount}.`,
      { type: 'b2b_quote', audience: 'owner', quoteId: newQuote.id }
    );

    res.status(201).json(newQuote);
  } catch (error: any) {
    console.error('Error creating B2B quote:', error);
    res.status(500).json({ message: 'Error submitting quote', error: error.message });
  }
});

// Delete a B2B business
router.delete('/:id', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    
    const existing = await (prisma as any).b2BBusiness.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    
    if (req.user?.role === 'admin' && !(await adminHasPage(req, [P.b2b, P.companies]))) {
      res.status(403).json({ message: 'Access denied. Your role does not have access to this page.' });
      return;
    }
    if (req.user?.role !== 'admin' && existing.userId !== req.user?.id) {
      res.status(403).json({ message: 'Forbidden: You do not own this business' });
      return;
    }

    // A listing with requests, chats or reviews is not deleted outright:
    // that used to wipe every buyer's request (confirmed ones included)
    // along with it. It is taken down and archived instead, so both sides
    // keep their records; a listing nobody ever dealt with is simply deleted.
    const [quotes, messages, reviews] = await Promise.all([
      prisma.b2BQuote.count({ where: { b2bBusinessId: id as string } }),
      prisma.message.count({ where: { b2bBusinessId: id as string } }),
      prisma.b2BReview.count({ where: { b2bBusinessId: id as string } }),
    ]);
    if (quotes + messages + reviews > 0) {
      await prisma.$transaction([
        prisma.b2BBusiness.update({ where: { id: id as string }, data: { archivedAt: new Date(), isVerified: false, isSponsored: false } }),
        // Nothing can be bought from it any more.
        prisma.b2BItem.updateMany({ where: { b2bBusinessId: id as string }, data: { active: false } }),
        prisma.b2BSavedBusiness.deleteMany({ where: { b2bBusinessId: id as string } }),
        // Requests still waiting cannot be answered now; close them.
        prisma.b2BQuote.updateMany({ where: { b2bBusinessId: id as string, status: { in: ['Pending', 'Quote Received', 'Replied'] } }, data: { status: 'Rejected' } }),
      ]);
      res.json({ success: true, archived: true });
      return;
    }
    await (prisma as any).b2BBusiness.delete({ where: { id } });
    res.json({ success: true, archived: false });
  } catch (error) {
    console.error('Error deleting B2B business:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET chat messages for a specific business and user
router.get('/:id/chat', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const messages = await (prisma as any).message.findMany({
      where: {
        b2bBusinessId: id,
        userId: req.user?.id
      },
      orderBy: { createdAt: 'asc' }
    });
    res.json(messages);
  } catch (error: any) {
    console.error('Error fetching chat:', error);
    res.status(500).json({ message: 'Error fetching chat', error: error.message });
  }
});

// POST a new chat message to a business
router.post('/:id/chat', authenticateToken as RequestHandler, rateLimit('b2b-chat', 30, 60 * 1000), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';

    if (!text) {
      res.status(400).json({ message: 'Text is required' });
      return;
    }
    if (text.length > 2000) {
      res.status(400).json({ message: 'That message is too long.' });
      return;
    }
    // The listing must exist and be live. This used to write the message
    // without looking, so an unknown id came back as a server error.
    const business = await prisma.b2BBusiness.findUnique({ where: { id: id as string } });
    const entitlements = await loadEntitlements();
    if (!business || !isListingLive(business) || !entitlements.listed(business.id)) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    if (!entitlements.get(business.id).features.leadManagement?.enabled) {
      res.status(403).json({ message: 'This business is not taking enquiries right now.' });
      return;
    }
    if (business.userId && business.userId === req.user?.id) {
      res.status(403).json({ message: 'This is your own business. Replies to buyers are under Chats.' });
      return;
    }

    const newMessage = await (prisma as any).message.create({
      data: {
        b2bBusinessId: id,
        userId: req.user?.id,
        text,
        isUser: true // Indicates it was sent by the customer app user
      }
    });
    // The owner is told: an in-app notification and a push. Nothing told
    // them before, so a message waited until they happened to open Chats.
    const sender = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { name: true } });
    await notifyUser(
      business.userId,
      `New message for ${business.name}`,
      `${sender?.name || 'A buyer'}: ${text.length > 100 ? `${text.slice(0, 100)}…` : text}`,
      { type: 'b2b_chat', audience: 'owner', businessId: business.id, businessName: business.name, customerId: req.user!.id, customerName: sender?.name || 'Customer' }
    );
    res.status(201).json(newMessage);
  } catch (error: any) {
    console.error('Error sending chat message:', error);
    res.status(500).json({ message: 'Error sending message', error: error.message });
  }
});

// GET the full thread with one specific customer — the owner side of
// GET /:id/chat above (which only ever returns the CALLING user's own
// messages, so it can't serve this).
router.get('/:id/chat/:customerId', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id, customerId } = req.params;
    const business = await (prisma as any).b2BBusiness.findUnique({ where: { id } });
    if (!business) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    if (req.user?.role === 'admin' && !(await adminHasPage(req, [P.b2b, P.companies]))) {
      res.status(403).json({ message: 'Access denied. Your role does not have access to this page.' });
      return;
    }
    if (req.user?.role !== 'admin' && business.userId !== req.user?.id) {
      res.status(403).json({ message: 'Forbidden: You do not own this business' });
      return;
    }
    const messages = await (prisma as any).message.findMany({
      where: { b2bBusinessId: id, userId: customerId },
      orderBy: { createdAt: 'asc' }
    });
    res.json(messages);
  } catch (error: any) {
    console.error('Error fetching B2B customer chat:', error);
    res.status(500).json({ message: 'Error fetching chat', error: error.message });
  }
});

// POST the owner's reply to a specific customer's thread.
router.post('/:id/chat/:customerId', authenticateToken as RequestHandler, rateLimit('b2b-chat-owner', 60, 60 * 1000), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const customerId = req.params.customerId as string;
    const { text } = req.body;

    if (!text) {
      res.status(400).json({ message: 'Text is required' });
      return;
    }

    const business = await (prisma as any).b2BBusiness.findUnique({ where: { id } });
    if (!business) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    if (req.user?.role === 'admin' && !(await adminHasPage(req, [P.b2b, P.companies]))) {
      res.status(403).json({ message: 'Access denied. Your role does not have access to this page.' });
      return;
    }
    if (req.user?.role !== 'admin' && business.userId !== req.user?.id) {
      res.status(403).json({ message: 'Forbidden: You do not own this business' });
      return;
    }

    if (typeof text !== 'string' || text.length > 2000) {
      res.status(400).json({ message: 'That message is too long.' });
      return;
    }
    // An owner may write only to someone who contacted this business first,
    // by chat or by a quote request. Without this an owner could message,
    // and send a notification to, any account at all.
    const [wroteFirst, askedFirst] = await Promise.all([
      prisma.message.findFirst({ where: { b2bBusinessId: id, userId: customerId, isUser: true }, select: { id: true } }),
      prisma.b2BQuote.findFirst({ where: { b2bBusinessId: id, customerId }, select: { id: true } }),
    ]);
    if (!wroteFirst && !askedFirst) {
      res.status(403).json({ message: 'You can message a buyer only after they have contacted this business.' });
      return;
    }

    const newMessage = await (prisma as any).message.create({
      data: {
        b2bBusinessId: id,
        userId: customerId,
        text,
        isUser: false // Sent by the business owner, not the customer
      }
    });

    // The buyer is told in the app and by a push (it used to be an in-app
    // row only, which nobody sees until they open the app).
    await notifyUser(
      customerId,
      `New reply from ${business.name}`,
      text.length > 100 ? `${text.slice(0, 100)}…` : text,
      { type: 'b2b_chat', audience: 'buyer', businessId: business.id }
    );

    res.status(201).json(newMessage);
  } catch (error: any) {
    console.error('Error sending B2B chat reply:', error);
    res.status(500).json({ message: 'Error sending message', error: error.message });
  }
});

export default router;
