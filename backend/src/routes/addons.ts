import express, { Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { notifyUser } from '../lib/b2b';
import { sendExpoPushNotification } from '../utils/push';
import { ADDON_OPEN_BOOKING_STATUSES, acceptAddOn, closeAddOn, priceAddOn } from '../lib/addons';
import { resolveEffectivePricing, resolveDiscountedUnitPrice, resolveFeeAmount } from './bookings';

// Add-ons on a booking that is under way. What an add-on is, and what each
// status means, is in lib/addons.ts. Mounted at /api/bookings.
const router = express.Router();
const auth = authenticateToken as RequestHandler;

const MAX_LIVE_ADDONS = 10;

// Who is asking, in relation to this booking.
const roleOn = (req: AuthRequest, booking: { userId: string; workerId: string | null }) => {
  if (req.user?.role === 'admin') return 'admin';
  if (req.user?.id && req.user.id === booking.userId) return 'customer';
  if (req.user?.id && req.user.id === booking.workerId) return 'partner';
  return null;
};

const tell = (req: AuthRequest, bookingId: string) => {
  // Both apps listen for this and reload the booking's add-ons.
  req.app.get('io')?.emit(`booking_addons_${bookingId}`, { bookingId });
};

// The add-ons on a booking, and what this partner can be asked to do.
router.get('/:id/addons', auth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: req.params.id as string },
      include: { worker: { include: { subcategories: { select: { id: true } } } } },
    });
    if (!booking) {
      res.status(404).json({ message: 'Booking not found' });
      return;
    }
    if (!roleOn(req, booking)) {
      res.status(403).json({ message: 'Forbidden: not your booking.' });
      return;
    }
    const addOns = await prisma.bookingAddOn.findMany({ where: { bookingId: booking.id }, orderBy: { createdAt: 'desc' } });
    res.json({
      addOns,
      // Add-ons can be asked for once a partner has taken the job and until it is finished.
      canAdd: !!booking.workerId && ADDON_OPEN_BOOKING_STATUSES.includes(booking.status) && !booking.propertyId,
      // The services this partner is registered for. Anything else is booked
      // separately and goes to another partner.
      partnerSubcategoryIds: (booking.worker?.subcategories || []).map((s) => s.id),
    });
  } catch (error: any) {
    console.error('Error listing add-ons:', error);
    res.status(500).json({ message: 'Could not load add-ons' });
  }
});

// The customer asks for an add-on.
router.post('/:id/addons', auth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: req.params.id as string },
      include: { worker: { include: { subcategories: { select: { id: true } } } } },
    });
    if (!booking) {
      res.status(404).json({ message: 'Booking not found' });
      return;
    }
    if (roleOn(req, booking) !== 'customer') {
      res.status(403).json({ message: 'Only the customer who made the booking can add to it.' });
      return;
    }
    if (!booking.workerId || !ADDON_OPEN_BOOKING_STATUSES.includes(booking.status) || booking.propertyId) {
      res.status(400).json({ message: 'Services can be added once a partner has taken the job and until it is finished.' });
      return;
    }

    const subcategoryId = String(req.body?.subcategoryId || '');
    const subServiceName = typeof req.body?.subService === 'string' ? req.body.subService.trim() : '';
    const quantity = Math.min(20, Math.max(1, Math.floor(Number(req.body?.quantity) || 1)));
    const paymentMethod = req.body?.paymentMethod === 'Wallet' ? 'Wallet' : req.body?.paymentMethod === 'COD' ? 'COD' : '';
    if (!subcategoryId || !paymentMethod) {
      res.status(400).json({ message: 'Choose a service and how you will pay for it.' });
      return;
    }

    const subcategory = await prisma.subcategory.findUnique({ where: { id: subcategoryId } });
    if (!subcategory || (subcategory as any).active === false) {
      res.status(404).json({ message: 'That service is not available.' });
      return;
    }
    // Not something this partner does: the app books it separately instead.
    if (!(booking.worker?.subcategories || []).some((s) => s.id === subcategoryId)) {
      res.status(409).json({ code: 'OTHER_PARTNER', message: 'Your partner does not do this service. Book it separately and another partner will be assigned.' });
      return;
    }

    let subService: any = null;
    if (subServiceName) {
      subService = await prisma.subService.findFirst({ where: { subcategoryId, name: { equals: subServiceName, mode: 'insensitive' } } });
      if (!subService || subService.active === false) {
        res.status(404).json({ message: 'That option is not available.' });
        return;
      }
    }
    const pricing = resolveEffectivePricing(subService, subcategory);
    const unitPrice = resolveDiscountedUnitPrice(pricing);
    if (!(unitPrice > 0)) {
      res.status(400).json({ message: 'This service has no fixed price, so it cannot be added here. Please book it separately.' });
      return;
    }
    const amounts = priceAddOn(pricing, unitPrice, quantity, resolveFeeAmount);
    const name = subService ? `${subcategory.name} - ${subService.name}` : subcategory.name;

    const live = await prisma.bookingAddOn.count({ where: { bookingId: booking.id, status: { in: ['Requested', 'Accepted'] } } });
    if (live >= MAX_LIVE_ADDONS) {
      res.status(400).json({ message: 'This booking already has the most add-ons it can take.' });
      return;
    }

    const addOn = await prisma.$transaction(async (tx) => {
      if (paymentMethod === 'Wallet') {
        // Taken now and held; returned at once if the partner declines.
        // Conditional on the balance, so it can never go below zero.
        const taken = await tx.user.updateMany({
          where: { id: booking.userId, walletBalance: { gte: amounts.totalAmount } },
          data: { walletBalance: { decrement: amounts.totalAmount } },
        });
        if (taken.count === 0) return null;
        await tx.transaction.create({
          data: { userId: booking.userId, title: `Add-on: ${name}`, amount: amounts.totalAmount, type: 'debit', status: 'Success', bookingId: booking.id },
        });
      }
      return tx.bookingAddOn.create({
        data: { bookingId: booking.id, subcategoryId, subService: subService?.name || null, name, quantity, paymentMethod, status: 'Requested', ...amounts },
      });
    });
    if (!addOn) {
      res.status(400).json({ code: 'LOW_WALLET', message: 'Your wallet balance is not enough for this. Add money, or choose to pay the partner at the end.' });
      return;
    }

    tell(req, booking.id);
    const worker = await prisma.worker.findUnique({ where: { id: booking.workerId }, select: { expoPushToken: true } });
    if (worker?.expoPushToken) {
      await sendExpoPushNotification(worker.expoPushToken, 'Customer wants to add a service', `${name}${quantity > 1 ? ` × ${quantity}` : ''} · ₹${amounts.totalAmount.toFixed(2)}. Open the job to accept or decline.`, { type: 'BOOKING_ADDON', bookingId: booking.id, addOnId: addOn.id });
    }
    res.status(201).json(addOn);
  } catch (error: any) {
    console.error('Error creating add-on:', error);
    res.status(500).json({ message: 'Could not add the service' });
  }
});

// The partner accepts or declines; the customer can withdraw a request that
// has not been answered yet.
router.patch('/:id/addons/:addOnId', auth, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const addOn = await prisma.bookingAddOn.findUnique({ where: { id: req.params.addOnId as string }, include: { booking: true } });
    if (!addOn || addOn.bookingId !== req.params.id) {
      res.status(404).json({ message: 'Add-on not found' });
      return;
    }
    const role = roleOn(req, addOn.booking);
    const action = String(req.body?.action || '');
    const allowed = (role === 'partner' && (action === 'accept' || action === 'decline')) || (role === 'customer' && action === 'cancel');
    if (!allowed) {
      res.status(403).json({ message: role ? 'You cannot do that with this add-on.' : 'Forbidden: not your booking.' });
      return;
    }
    if (addOn.status !== 'Requested') {
      res.status(409).json({ message: `This add-on is already ${addOn.status.toLowerCase()}.` });
      return;
    }
    if (action === 'accept' && !ADDON_OPEN_BOOKING_STATUSES.includes(addOn.booking.status)) {
      res.status(400).json({ message: 'The job is no longer open, so this cannot be added.' });
      return;
    }

    const done = action === 'accept'
      ? await acceptAddOn(addOn.id)
      : await closeAddOn(addOn.id, action === 'decline' ? 'Declined' : 'Cancelled', typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : undefined);
    if (!done) {
      res.status(409).json({ message: 'This add-on was already dealt with.' });
      return;
    }

    tell(req, addOn.bookingId);
    const back = addOn.paymentMethod === 'Wallet' ? ` ₹${addOn.totalAmount.toFixed(2)} is back in your wallet.` : '';
    if (action === 'accept') {
      await notifyUser(addOn.booking.userId, 'Add-on accepted', `Your partner will also do ${addOn.name}.${addOn.paymentMethod === 'COD' ? ` Pay ₹${addOn.totalAmount.toFixed(2)} to the partner when the job is finished.` : ''}`, { type: 'addon', bookingId: addOn.bookingId });
    } else if (action === 'decline') {
      await notifyUser(addOn.booking.userId, 'Add-on declined', `Your partner cannot do ${addOn.name} on this visit.${back}`, { type: 'addon', bookingId: addOn.bookingId });
    }
    res.json(await prisma.bookingAddOn.findUnique({ where: { id: addOn.id } }));
  } catch (error: any) {
    console.error('Error updating add-on:', error);
    res.status(500).json({ message: 'Could not update the add-on' });
  }
});

export default router;
