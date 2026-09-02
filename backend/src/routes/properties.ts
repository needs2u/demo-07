import { Router, Response, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../prismaClient';
import { sendRentalVerificationEmail } from '../utils/emailService';
import { authenticateToken, AuthRequest } from '../middleware/auth';

const router = Router();

// These routes are intentionally public (no authenticateToken) so any customer
// can browse listings, but decode the token when one is present so we know
// who's asking — needed to decide whether to reveal the owner's phone/email.
const getRequester = (req: any): { id: string | null; isAdmin: boolean } => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return { id: null, isAdmin: false };
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret') as { id: string; role?: string };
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
const redactOwnerContact = <T extends { ownerId?: string | null; owner?: any; ownerName?: string | null; ownerPhone?: string | null }>(
  property: T,
  requester: { id: string | null; isAdmin: boolean },
  paidPropertyIds: Set<string>,
  propertyIdKey: 'id' | '_id' = 'id'
): T => {
  const isOwner = requester.id && property.ownerId === requester.id;
  const hasPaidBooking = paidPropertyIds.has((property as any)[propertyIdKey]);
  if (isOwner || requester.isAdmin || hasPaidBooking) return property;

  // Name stays visible either way (same as owner.name below) — only the
  // phone number is the actual bypass risk.
  const redacted: T = { ...property, ownerPhone: null };
  if (property.owner) {
    redacted.owner = { ...property.owner, phone: null, email: null };
  }
  return redacted;
};


// Get all verified properties (for customer app)
router.get('/', async (req, res) => {
  try {
    const { includeUnverified, userId } = req.query;
    let whereClause: any = {};
    
    // By default only fetch verified properties, unless includeUnverified is true (e.g. for Admin)
    if (includeUnverified !== 'true') {
      whereClause.verified = true;
    }

    if (userId) {
      whereClause.ownerId = userId as String;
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
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const requester = getRequester(req);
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
        }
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
    if (!property.verified && !isOwner && !requester.isAdmin) {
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
    const isAdmin = req.user?.role === 'admin';
    const propertyData = isAdmin
      ? { ...req.body, ownerId: req.user!.id }
      : { ...req.body, ownerId: req.user!.id, verified: false, rejected: false };
    const property = await prisma.property.create({
      data: propertyData
    });

    if (!isAdmin) {
      await prisma.notification.create({
        data: {
          userId: property.ownerId,
          title: 'Listing Submitted',
          message: `"${property.title}" has been submitted and is pending admin review.`,
          type: 'system'
        }
      });
    }

    res.status(201).json(property);
  } catch (error) {
    console.error('Error creating property:', error);
    res.status(500).json({ error: 'Internal Server Error' });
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
    if (!isAdmin && existing.ownerId !== req.user?.id) {
      res.status(403).json({ error: 'You do not have permission to update this property' });
      return;
    }

    // Remove relational and read-only fields before updating
    delete updateData.owner;
    delete updateData.id;
    delete updateData.ownerId;
    delete updateData.createdAt;
    delete updateData.updatedAt;

    // Only an admin may move a listing between Pending/Verified/Rejected —
    // an owner editing their own title/price/photos can't self-approve.
    if (!isAdmin) {
      delete updateData.verified;
      delete updateData.rejected;
    } else {
      // Verified and rejected are mutually exclusive statuses.
      if (updateData.verified === true) updateData.rejected = false;
      if (updateData.rejected === true) updateData.verified = false;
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
      await prisma.notification.create({
        data: {
          userId: property.ownerId,
          title: 'Listing Not Approved',
          message: `"${property.title}" was not approved by our team. Please review and edit your listing, or contact support for details.`,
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

