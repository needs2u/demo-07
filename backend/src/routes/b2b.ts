import { Router, Request, Response, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../prismaClient';
import { authenticateToken, adminHasPage, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P } from '../lib/adminPages';
import { sendB2BVerificationEmail } from '../utils/emailService';
import { resolveBusinessType } from '../lib/b2b';
import { optionalUser, isOpenNow, distanceKm, loadB2BCategoryTree, categoryMatchNames, businessInCategory, resolveMainCategory, notifyUser } from '../lib/b2b';

// Profile fields a listing's owner (or admin) may set, beyond the original
// name/category/contact set. Shared by create and update so the two accept
// exactly the same things.
const PROFILE_FIELDS = ['logo', 'coverImage', 'businessType', 'subCategory', 'whatsapp', 'openingTime', 'closingTime', 'workingDays', 'tags', 'highlights'] as const;
const pickProfileFields = (body: any) => {
  const data: any = {};
  for (const field of PROFILE_FIELDS) {
    if (body[field] === undefined) continue;
    if (field === 'workingDays') {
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

const router = Router();

// GET B2B Dashboard stats for logged-in user
router.get('/dashboard-stats', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const [businesses, user] = await Promise.all([
      (prisma as any).b2BBusiness.findMany({ where: { userId } }),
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
    const { category, includeUnverified, subCategory, businessType, minRating, q, location, sort, lat, lng, openNow } = req.query;

    let whereClause: any = {};
    // Category/sub-category are matched after the query (see below): a
    // listing may hold the name in either `category` or `subCategory`.
    // Business type is filtered after the query (below): for a listing with
    // none saved it is worked out from the category, which the database
    // cannot match on.
    const wantedTypes = typeof businessType === 'string'
      ? businessType.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
      : [];
    if (Number(minRating) > 0) {
      whereClause.rating = { gte: Number(minRating) };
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
          const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret') as { id?: string; role?: string };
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
    const [rows, tree, savedRows] = await Promise.all([
      prisma.b2BBusiness.findMany({ where: whereClause, orderBy: { createdAt: 'desc' } }),
      loadB2BCategoryTree(),
      viewer ? prisma.b2BSavedBusiness.findMany({ where: { userId: viewer.id }, select: { b2bBusinessId: true } }) : [],
    ]);
    const savedIds = new Set(savedRows.map((r) => r.b2bBusinessId));
    const userLat = Number(lat);
    const userLng = Number(lng);
    const hasUserLocation = lat !== undefined && lng !== undefined && Number.isFinite(userLat) && Number.isFinite(userLng);

    let businesses = rows.map((b) => ({
      ...b,
      // Admin's list keeps the saved value as it is: its edit form sends the
      // row back, which would otherwise save a worked-out type as if chosen.
      businessType: isAdmin ? b.businessType : resolveBusinessType(b),
      mainCategory: resolveMainCategory(tree, b),
      isOpenNow: isOpenNow(b),
      isSaved: savedIds.has(b.id),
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
    if (openNow === 'true') {
      businesses = businesses.filter((b) => b.isOpenNow === true);
    }
    if (wantedTypes.length > 0) {
      businesses = businesses.filter((b) => wantedTypes.includes(resolveBusinessType(b).toLowerCase()));
    }

    if (sort === 'rating') {
      businesses.sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.reviews || 0) - (a.reviews || 0));
    } else if (sort === 'distance' && hasUserLocation) {
      // Listings with no coordinates go last rather than pretending to be near.
      businesses.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    } else if (sort === 'relevance') {
      // Sponsored first, then best rated. Without a sort the list stays
      // newest-first, as the current app expects.
      businesses.sort((a, b) => Number(b.isSponsored) - Number(a.isSponsored) || (b.rating || 0) - (a.rating || 0));
    }

    res.json(businesses);
  } catch (error: any) {
    console.error('Error fetching B2B businesses:', error);
    res.status(500).json({ message: 'Error fetching businesses', error: error.message });
  }
});

// GET my B2B businesses
router.get('/my-businesses', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const businesses = await (prisma as any).b2BBusiness.findMany({
      where: { userId: req.user?.id },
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
    if (!name || !category || !location) {
      res.status(400).json({ message: 'Name, Category, and Location are required fields' });
      return;
    }

    const newBusiness = await (prisma as any).b2BBusiness.create({
      data: {
        // Admins creating a business on someone else's behalf (or with no
        // specific owner) must not have it silently attributed to their own
        // admin account — only attach the creator's own id for a regular
        // user's own "list my business" flow.
        userId: isAdmin ? (req.body.userId || null) : req.user?.id,
        name,
        category,
        location,
        locationLink: locationLink || null,
        lat: lat !== undefined ? lat : null,
        lng: lng !== undefined ? lng : null,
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
        ...pickProfileFields(req.body),
      }
    });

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
      'images', 'brochure', 'isSponsored', 'isVerified',
    ];
    const updateData: any = {};
    for (const field of editableFields) {
      if (req.body[field] !== undefined) updateData[field] = req.body[field];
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
      delete updateData.rating;
      delete updateData.reviews;
    }

    const business = await (prisma as any).b2BBusiness.update({
      where: { id },
      data: updateData
    });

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

    res.json(business);
  } catch (error) {
    console.error('Error updating B2B business:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST to record a profile view — nothing previously incremented `views`
// anywhere, so the dashboard's "Profile Views" stat (which sums this field)
// was always 0. Called by the customer app when a business profile is
// opened. Doesn't count the owner viewing their own listing.
router.post('/:id/view', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const existing = await (prisma as any).b2BBusiness.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }

    if (existing.userId && existing.userId === req.user?.id) {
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
router.post('/:id/quote', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { message, requestType, itemId, itemName, quantity, unit, deliveryDate, budgetRange, attachment } = req.body;
    const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

    // The older app sends only a free-text message; the structured form may
    // leave "additional requirements" blank, so one of the two is enough.
    if (!text(message) && !text(itemName)) {
      res.status(400).json({ message: 'Tell the business what you need' });
      return;
    }

    const business = await prisma.b2BBusiness.findUnique({ where: { id } });
    if (!business) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }

    const qty = quantity === '' || quantity == null ? null : Number(quantity);
    const newQuote = await prisma.b2BQuote.create({
      data: {
        b2bBusinessId: id,
        customerId: req.user!.id,
        message: text(message) || `Quote request for ${text(itemName)}`,
        status: 'Pending',
        requestType: text(requestType),
        itemId: text(itemId),
        itemName: text(itemName),
        quantity: qty != null && Number.isFinite(qty) && qty > 0 ? qty : null,
        unit: text(unit),
        deliveryDate: text(deliveryDate),
        budgetRange: text(budgetRange),
        attachment: text(attachment),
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

    await (prisma as any).b2BBusiness.delete({ where: { id } });
    res.json({ success: true });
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
router.post('/:id/chat', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { text } = req.body;
    
    if (!text) {
      res.status(400).json({ message: 'Text is required' });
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
router.post('/:id/chat/:customerId', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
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

    const newMessage = await (prisma as any).message.create({
      data: {
        b2bBusinessId: id,
        userId: customerId,
        text,
        isUser: false // Sent by the business owner, not the customer
      }
    });

    // Same "let the recipient know without polling" pattern as
    // properties.ts's verify/reject notifications.
    try {
      await prisma.notification.create({
        data: {
          userId: customerId,
          title: `New reply from ${business.name}`,
          message: text.length > 100 ? `${text.slice(0, 100)}…` : text,
          type: 'system'
        }
      });
    } catch (notifyError) {
      console.error('Error creating B2B reply notification:', notifyError);
    }

    res.status(201).json(newMessage);
  } catch (error: any) {
    console.error('Error sending B2B chat reply:', error);
    res.status(500).json({ message: 'Error sending message', error: error.message });
  }
});

export default router;
