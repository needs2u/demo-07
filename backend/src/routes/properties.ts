import { Router, Response, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../prismaClient';
import { sendRentalVerificationEmail } from '../utils/emailService';
import { authenticateToken, adminHasPage, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P } from '../lib/adminPages';
import { jwtSecret } from '../lib/jwtSecret';
import { cleanOccupancy, isListingLive, listingStateForNew, liveListingWhere, planTypeOf, quoteListing, refundRejectedListing, rentalTypeOf } from '../lib/rentalCosts';

const router = Router();

// These routes are intentionally public (no authenticateToken) so any customer
// can browse listings, but decode the token when one is present so we know
// who's asking — needed to decide whether to reveal the owner's phone/email.
const getRequester = (req: any): { id: string | null; isAdmin: boolean } => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return { id: null, isAdmin: false };
  try {
    const decoded = jwt.verify(token, jwtSecret()) as { id: string; role?: string };
    return { id: decoded.id, isAdmin: decoded.role === 'admin' };
  } catch {
    return { id: null, isAdmin: false };
  }
};

// Owner contact details (phone/email) should only be visible to the property's
// own owner, admins, or a customer who has an actual paid booking for that
// specific property — otherwise a customer could see the number on any
// listing and contact the owner directly, bypassing the visit-booking payment.
// Covers both the account owner's own contact (`.owner`) AND the per-listing
// override fields (`ownerName`/`ownerPhone`) — the latter are mandatory on
// every listing posted via the app, so skipping them here made the payment
// gate meaningless: the phone number was already visible before paying.
const redactOwnerContact = <T extends { ownerId?: string | null; owner?: any; ownerName?: string | null; ownerPhone?: string | null; ownerAltPhone?: string | null }>(
  property: T,
  requester: { id: string | null; isAdmin: boolean },
  paidPropertyIds: Set<string>,
  propertyIdKey: 'id' | '_id' = 'id'
): T => {
  const isOwner = requester.id && property.ownerId === requester.id;
  const hasPaidBooking = paidPropertyIds.has((property as any)[propertyIdKey]);
  if (isOwner || requester.isAdmin) return property;
  // What the owner paid to list it is nobody else's business.
  const listingPrivate = { listingAmount: undefined, listingOrderId: undefined, listingPaymentId: undefined, listingPaidAt: undefined, rentalPlanId: undefined, rentalSubscriptionId: undefined, subscription: undefined };
  if (hasPaidBooking) return { ...property, ...listingPrivate };

  // Name stays visible either way (same as owner.name below) — only the
  // phone number is the actual bypass risk.
  const redacted: T = { ...property, ...listingPrivate, ownerPhone: null, ownerAltPhone: null };
  if (property.owner) {
    redacted.owner = { ...property.owner, phone: null, email: null };
  }
  return redacted;
};


// Get all verified properties (for customer app)
router.get('/', async (req, res) => {
  try {
    const { includeUnverified, userId } = req.query;
    const requester = getRequester(req);

    // `includeUnverified=true` used to be honored unconditionally for
    // anyone, on this public (no-auth-required) endpoint — a pending or
    // rejected listing's full title/price/photos/description was fetchable
    // by literally anyone who added that query param, not just admins or
    // the listing's own owner reviewing their pending submission. The
    // customer app itself always requested it this way (to fold "my own
    // pending listings" into the same list it browses everyone else's
    // verified ones from), so every visit to the Rentals tab was quietly
    // sending every unreviewed listing on the platform to every user's
    // device, hidden only by a client-side filter that anyone could bypass.
    //
    // Now: an admin still sees everything (optionally scoped to one owner
    // via `userId`, e.g. the moderation queue). An authenticated non-admin
    // sees every verified property from anyone, PLUS their own regardless
    // of status — enough for "browse the marketplace" and "see my pending
    // listings" to share one query, without ever exposing anyone else's
    // unverified listing. Anyone else (no token, or requesting a different
    // user's `userId` without being that user) gets verified-only, same as
    // if the flag was never sent.
    //
    // Buyers only see a listing that is also paid for: see lib/rentalCosts.ts.
    let whereClause: any = {};
    const wantsUnverified = includeUnverified === 'true';

    const adminCanSeeAll = requester.isAdmin && requester.id
      ? await adminHasPage({ user: { id: requester.id, role: 'admin' } } as AuthRequest, [P.properties, P.users])
      : false;
    if (wantsUnverified && adminCanSeeAll) {
      if (userId) whereClause.ownerId = userId as string;
    } else if (wantsUnverified && requester.id && (!userId || userId === requester.id)) {
      whereClause = { OR: [liveListingWhere(), { ownerId: requester.id }] };
    } else {
      whereClause = liveListingWhere();
      if (userId) whereClause.ownerId = userId as string;
    }

    const properties = await prisma.property.findMany({
      where: whereClause,
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
          }
        },
        subscription: { select: { id: true, endsAt: true, cancelledAt: true, plan: { select: { id: true, name: true, propertyType: true, maxRooms: true, maxBeds: true, maxFlats: true } } } },
      },
      orderBy: { createdAt: 'desc' }
    });

    let paidPropertyIds = new Set<string>();
    if (requester.id && !requester.isAdmin) {
      const paidBookings = await prisma.booking.findMany({
        where: { userId: requester.id, propertyId: { not: null }, paymentStatus: 'Paid' },
        select: { propertyId: true }
      });
      paidPropertyIds = new Set(paidBookings.map((b) => b.propertyId as string));
    }

    res.json(properties.map((p) => redactOwnerContact(p, requester, paidPropertyIds)));
  } catch (error) {
    console.error('Error fetching properties:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Get a single property by ID
router.get('/:id', async (req, res) => {
  try {
    const property = await prisma.property.findUnique({
      where: { id: req.params.id },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
          }
        },
        subscription: { select: { id: true, endsAt: true, cancelledAt: true, plan: { select: { id: true, name: true, propertyType: true, maxRooms: true, maxBeds: true, maxFlats: true } } } },
      }
    });

    if (!property) {
      return res.status(404).json({ error: 'Property not found' });
    }

    const requester = getRequester(req);
    const isOwner = requester.id && property.ownerId === requester.id;

    // Same visibility rule the list endpoint applies via whereClause.verified
    // — a pending/rejected listing's full details (title, photos,
    // description, price) shouldn't be fetchable by id just because
    // owner-contact redaction was already handled separately. 404, not 403,
    // so a stranger can't tell the difference between "never existed" and
    // "exists but isn't public."
    if (!isListingLive(property) && !isOwner && !requester.isAdmin) {
      return res.status(404).json({ error: 'Property not found' });
    }

    let paidPropertyIds = new Set<string>();
    if (requester.id && !requester.isAdmin) {
      const paidBooking = await prisma.booking.findFirst({
        where: { userId: requester.id, propertyId: property.id, paymentStatus: 'Paid' },
        select: { propertyId: true }
      });
      if (paidBooking?.propertyId) paidPropertyIds.add(paidBooking.propertyId);
    }

    res.json(redactOwnerContact(property, requester, paidPropertyIds));
  } catch (error) {
    console.error('Error fetching property:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Create a new property. Auth required so ownerId can't be spoofed by the
// client — every property is owned by whoever's token created it (including
// admin, giving admin-created listings a real, valid owner instead of the
// placeholder id the admin panel used to send). A regular customer's
// verified/rejected are always forced to false — a listing only goes live
// once an admin reviews it via updateProperty below. Admin's own "New
// Property" form is exempt, since there's no point making admin review
// something admin just authored themselves.
const createProperty: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    // role in req.user comes from the JWT, which is minted at login and
    // can live for 30 days — if admin promotes an already-logged-in user
    // to 'agent' (or changes any role), their current session's token
    // still carries the old value until they log out and back in. A
    // fresh DB read here means a promotion takes effect on the very next
    // listing they post, not on their next login.
    const currentUser = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { role: true }
    });

    if (!currentUser) {
      res.status(401).json({ error: 'User account not found in database. Please re-login.' });
      return;
    }

    const isAdmin = currentUser.role === 'admin';
    const isAgent = currentUser.role === 'agent';

    const {
      title,
      location,
      locationLink,
      lat,
      lng,
      price,
      area,
      furnishing,
      bedrooms,
      bathrooms,
      bathroomType,
      sharing,
      type,
      seats,
      purpose,
      noBrokerage,
      images,
      description,
      amenities,
      hostelType,
      ownerName,
      ownerPhone,
      ownerAltPhone,
      tenantPreference,
      availability,
      landmark,
      hasKitchen,
      hasDiningArea,
      hasBalcony,
      familyMembers,
      homeSize,
      occupancy,
      rentalPlanId
    } = req.body || {};

    const propertyData: any = {
      title: String(title || ''),
      location: String(location || ''),
      locationLink: locationLink ? String(locationLink).trim() : null,
      lat: typeof lat === 'number' ? lat : (lat ? parseFloat(lat) : null),
      lng: typeof lng === 'number' ? lng : (lng ? parseFloat(lng) : null),
      price: typeof price === 'number' ? price : (parseFloat(price) || 0),
      area: area ? String(area) : null,
      furnishing: furnishing ? String(furnishing) : null,
      // Was `parseInt(x) || 1` — coerced a real, intentional 0 (Warehouse/
      // Commercial Space/Coworking) or a non-numeric value like PG/Hostel's
      // bathrooms ('Common'/'Attached', parseInt -> NaN, which the client
      // now honestly sends as null) into a fabricated 1. `0` already passes
      // through via the `typeof === 'number'` branch, but `null` doesn't,
      // so it still fell into the buggy branch for every PG/Hostel listing.
      bedrooms: typeof bedrooms === 'number' ? bedrooms : (bedrooms === null || bedrooms === undefined || bedrooms === '' ? null : (Number.isNaN(parseInt(bedrooms, 10)) ? null : parseInt(bedrooms, 10))),
      bathrooms: typeof bathrooms === 'number' ? bathrooms : (bathrooms === null || bathrooms === undefined || bathrooms === '' ? null : (Number.isNaN(parseInt(bathrooms, 10)) ? null : parseInt(bathrooms, 10))),
      bathroomType: bathroomType ? String(bathroomType) : null,
      sharing: Array.isArray(sharing) ? sharing.map(String) : [],
      type: String(type || 'Apartments'),
      seats: typeof seats === 'number' ? seats : (seats ? parseInt(seats) : null),
      purpose: purpose ? String(purpose) : 'Rent',
      // Was `: true` — silently forced every listing whose client omitted
      // this field to "No Brokerage" regardless of reality (and the
      // client, RentalsPostScreen, previously always omitted a real value
      // and hardcoded true itself). Now an honest false-by-default, same
      // as the Property model's own schema default.
      noBrokerage: typeof noBrokerage === 'boolean' ? noBrokerage : false,
      verified: isAdmin ? true : false,
      rejected: false,
      postedByAgent: isAgent,
      images: Array.isArray(images) ? images : [],
      description: description ? String(description) : '',
      amenities: Array.isArray(amenities) ? amenities : [],
      hostelType: hostelType ? String(hostelType) : null,
      tenantPreference: tenantPreference ? String(tenantPreference) : null,
      availability: availability ? String(availability) : null,
      landmark: landmark ? String(landmark).trim() || null : null,
      // Only a real true/false is stored; anything else means "not specified".
      hasKitchen: typeof hasKitchen === 'boolean' ? hasKitchen : null,
      hasDiningArea: typeof hasDiningArea === 'boolean' ? hasDiningArea : null,
      hasBalcony: typeof hasBalcony === 'boolean' ? hasBalcony : null,
      familyMembers: Number.isInteger(Number(familyMembers)) && Number(familyMembers) > 0 ? Number(familyMembers) : null,
      ownerName: ownerName ? String(ownerName) : null,
      ownerPhone: ownerPhone ? String(ownerPhone) : null,
      ownerAltPhone: ownerAltPhone ? String(ownerAltPhone) : null,
      ownerId: req.user.id,
      homeSize: homeSize === '1RK' ? '1RK' : null,
    };
    const cleanedOccupancy = cleanOccupancy(occupancy);
    if (rentalTypeOf(propertyData.type) === 'PG/Hostel' && cleanedOccupancy.length > 0) {
      propertyData.occupancy = cleanedOccupancy;
      propertyData.sharing = cleanedOccupancy.map((r) => String(r.sharing));
    }

    // What this listing costs is worked out here, never taken from the app. An
    // agent lists for the platform, so there is nobody to charge.
    if (!isAdmin && !isAgent) {
      const listing = await listingStateForNew({ ...propertyData, rentalPlanId }, req.user.id);
      if ('error' in listing) {
        res.status(400).json({ error: listing.error });
        return;
      }
      Object.assign(propertyData, listing.data);
    }

    const property = await prisma.property.create({
      data: propertyData
    });

    if (!isAdmin) {
      await prisma.notification.create({
        data: {
          userId: property.ownerId,
          title: 'Listing Submitted',
          message: property.listingPayment === 'Pending'
            ? `"${property.title}" is saved. Pay for it from My Properties to send it for admin review.`
            : `"${property.title}" has been submitted and is pending admin review.`,
          type: 'system'
        }
      });
    }

    res.status(201).json(property);
  } catch (error: any) {
    console.error('Error creating property:', error);
    res.status(500).json({ error: error?.message || 'Internal Server Error' });
  }
};

// Update a property (e.g. for admin verification/rejection, or the owner
// editing their own listing details). Only the property's own owner or an
// admin may update it — otherwise anyone with a valid token could edit (or
// silently self-verify) someone else's listing.
const updateProperty: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const updateData = req.body;

    const existing = await prisma.property.findUnique({
      where: { id },
      include: { owner: true }
    });

    if (!existing) {
      res.status(404).json({ error: 'Property not found' });
      return;
    }

    const isAdmin = req.user?.role === 'admin';
    if (isAdmin && !(await adminHasPage(req, [P.properties]))) {
      res.status(403).json({ error: 'Access denied. Your role does not have access to this page.' });
      return;
    }
    if (!isAdmin && existing.ownerId !== req.user?.id) {
      res.status(403).json({ error: 'You do not have permission to update this property' });
      return;
    }

    // Remove relational and read-only fields before updating — postedByAgent
    // is set once at creation from the poster's role and never editable
    // afterward, same as ownerId.
    delete updateData.owner;
    delete updateData.id;
    delete updateData.ownerId;
    delete updateData.postedByAgent;
    delete updateData.createdAt;
    delete updateData.updatedAt;
    delete updateData.subscription;
    delete updateData.listingAmount;
    delete updateData.listingOrderId;
    delete updateData.listingPaymentId;
    delete updateData.listingPaidAt;
    delete updateData.rentalPlanId;
    delete updateData.rentalSubscriptionId;
    if ('homeSize' in updateData) updateData.homeSize = updateData.homeSize === '1RK' ? '1RK' : null;

    // What a listing has paid is not the owner's to change. Admin can only
    // waive it, by setting it Free.
    if (!isAdmin || updateData.listingPayment !== 'Free') delete updateData.listingPayment;
    // Vacancy has its own route, which checks the plan's limits.
    // Admin's form sends the whole row back, and a null is not a value for it.
    if (!isAdmin || updateData.occupancy == null) delete updateData.occupancy;

    // A size or type that costs more than was paid for cannot be changed into.
    if (!isAdmin && existing.listingPayment !== 'Free' && ['type', 'hostelType', 'bedrooms', 'homeSize', 'area'].some((field) => field in updateData)) {
      const after = { ...existing, ...updateData };
      const sameType = rentalTypeOf(after.type) === rentalTypeOf(existing.type) && planTypeOf(after.type, after.hostelType) === planTypeOf(existing.type, existing.hostelType);
      if (!sameType) {
        res.status(400).json({ error: 'A paid listing cannot change its property type. Please remove it and post a new one.' });
        return;
      }
      const quote = await quoteListing(after, null);
      const total = quote.mode === 'perProperty' ? quote.charges?.total : undefined;
      if (existing.listingPayment === 'Paid' && !existing.rentalSubscriptionId && total !== undefined && total > (existing.listingAmount || 0) + 1) {
        res.status(400).json({ error: `This change raises the listing cost from ₹${existing.listingAmount} to ₹${total}. Please contact support to change it.` });
        return;
      }
      if (existing.listingPayment === 'Pending' && !existing.rentalPlanId && total !== undefined) updateData.listingAmount = total;
    }

    // Only an admin may move a listing between Pending/Verified/Rejected —
    // an owner editing their own title/price/photos can't self-approve.
    if (!isAdmin) {
      delete updateData.verified;
      delete updateData.rejected;
    } else {
      if (updateData.verified === true && !existing.verified && existing.listingPayment === 'Pending' && updateData.listingPayment !== 'Free') {
        res.status(400).json({ error: 'This listing is not paid for yet. Wait for the owner to pay, or waive the payment first.' });
        return;
      }
      // Verified and rejected are mutually exclusive statuses.
      if (updateData.verified === true) updateData.rejected = false;
      if (updateData.rejected === true) updateData.verified = false;
    }

    // Sanitize phone fields if provided
    if ('ownerPhone' in updateData) {
      updateData.ownerPhone = updateData.ownerPhone ? String(updateData.ownerPhone).trim() : null;
    }
    if ('ownerAltPhone' in updateData) {
      updateData.ownerAltPhone = updateData.ownerAltPhone ? String(updateData.ownerAltPhone).trim() : null;
    }

    const property = await prisma.property.update({
      where: { id },
      data: updateData
    });

    if (isAdmin && !existing.verified && updateData.verified === true) {
      if (existing.owner?.email) {
        await sendRentalVerificationEmail(existing.owner.email, existing.owner.name || 'Property Owner', property.title || 'Your Property');
      }
      await prisma.notification.create({
        data: {
          userId: property.ownerId,
          title: 'Listing Verified',
          message: `"${property.title}" has been verified and is now live for renters to see.`,
          type: 'system'
        }
      });
    } else if (isAdmin && !existing.rejected && updateData.rejected === true) {
      const refund = await refundRejectedListing(property.id);
      await prisma.notification.create({
        data: {
          userId: property.ownerId,
          title: 'Listing Not Approved',
          message: `"${property.title}" was not approved by our team.${refund > 0 ? ` Your payment of ₹${refund} will be refunded.` : ''} Please review and edit your listing, or contact support for details.`,
          type: 'system'
        }
      });
    }

    res.json(property);
  } catch (error) {
    console.error('Error updating property:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
};

// Delete a property. Same owner-or-admin check as update.
const deleteProperty: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const existing = await prisma.property.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Property not found' });
      return;
    }

    const isAdmin = req.user?.role === 'admin';
    if (isAdmin && !(await adminHasPage(req, [P.properties]))) {
      res.status(403).json({ error: 'Access denied. Your role does not have access to this page.' });
      return;
    }
    if (!isAdmin && existing.ownerId !== req.user?.id) {
      res.status(403).json({ error: 'You do not have permission to delete this property' });
      return;
    }

    await prisma.property.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Internal Server Error' });
  }
};

router.post('/', authenticateToken as RequestHandler, createProperty as RequestHandler);
router.put('/:id', authenticateToken as RequestHandler, updateProperty as RequestHandler);
router.delete('/:id', authenticateToken as RequestHandler, deleteProperty as RequestHandler);

export default router;

