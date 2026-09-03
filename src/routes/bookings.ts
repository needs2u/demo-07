import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requireAdmin, AuthRequest } from '../middleware/auth';
import { getDistanceFromLatLonInKm } from '../utils/geo';
import { sanitizeWorker } from '../utils/sanitizeWorker';


const router = express.Router();

const getMyBookings: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const bookings = await prisma.booking.findMany({
      where: req.user?.role === 'admin' ? undefined : {
        OR: [
          { userId: req.user?.id },
          { propertyOwnerId: req.user?.id }
        ]
      },
      include: {
        worker: true,
        subcategory: true,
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
    });
    // map id to _id for frontend backward compatibility
    const mapped = bookings.map(b => ({
      ...b,
      _id: b.id,
      worker: b.worker ? sanitizeWorker(b.worker) : null,
      workerId: b.worker ? { ...sanitizeWorker(b.worker), _id: b.worker.id } : null,
      subcategoryId: b.subcategory ? { ...b.subcategory, _id: b.subcategory.id } : null,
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

const getAllBookings: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const bookings = await prisma.booking.findMany({
      include: {
        worker: true,
        subcategory: true,
        // select, not `true` — see identical note in getMyBookings above.
        user: { select: { id: true, name: true, phone: true } },
        property: true,
        propertyOwner: { select: { id: true, name: true, phone: true } },
        callLogs: true
      },
      orderBy: { createdAt: 'desc' }
    });
    const mapped = bookings.map(b => ({
      ...b,
      _id: b.id,
      worker: b.worker ? sanitizeWorker(b.worker) : null,
      workerId: b.worker ? { ...sanitizeWorker(b.worker), _id: b.worker.id } : null,
      subcategoryId: b.subcategory ? { ...b.subcategory, _id: b.subcategory.id } : null,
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

const createBooking: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { subcategoryId, workerId, propertyId, propertyOwnerId, date, time, address, totalAmount, paymentMethod, priorityFee, lat, lng, baseAmount, gstAmount, convenienceFee, insuranceFee, chargesType, subServicePreference, couponCode, discountAmount, coinsUsed, finalAmount, quantity } = req.body;
    
    // Ensure user exists before connecting
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    let finalTotalAmount = totalAmount !== undefined ? totalAmount : 0;
    let finalBaseAmount = baseAmount || 0;
    let finalGstAmount = gstAmount || 0;
    let finalConvenienceFee = convenienceFee || 0;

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
        finalGstAmount = isFree ? 0 : (finalBaseAmount * ((subcategory.gstRate || 0) / 100));
        finalConvenienceFee = isFree ? 0 : (finalBaseAmount * ((subcategory.convenienceRate || 0) / 100));
        finalTotalAmount = finalBaseAmount + finalGstAmount + finalConvenienceFee;
      }
    }

    // Deduct from wallet if using wallet
    if (paymentMethod === 'Wallet' && finalTotalAmount > 0) {
      if (user.walletBalance < finalTotalAmount) {
        res.status(400).json({ message: 'Insufficient wallet balance. Please recharge.' });
        return;
      }
      // Deduct the balance
      await prisma.user.update({
        where: { id: user.id },
        data: { walletBalance: { decrement: finalTotalAmount } }
      });
      // Create transaction
      await prisma.transaction.create({
        data: {
          userId: user.id,
          title: propertyId ? 'Property Visit Payment' : 'Service Booking Payment',
          amount: finalTotalAmount,
          type: 'debit',
          status: 'Success'
        }
      });
    }

    // Deduct Reward Coins if used
    if (coinsUsed && coinsUsed > 0) {
      if (user.rewardCoins < coinsUsed) {
        res.status(400).json({ message: 'Insufficient reward coins.' });
        return;
      }
      await prisma.user.update({
        where: { id: user.id },
        data: { rewardCoins: { decrement: coinsUsed } }
      });
    }

    const startOtp = Math.floor(1000 + Math.random() * 9000).toString();

    const booking = await prisma.booking.create({
      data: {
        user: { connect: { id: req.user.id } },
        subcategory: subcategoryId ? { connect: { id: subcategoryId } } : undefined,
        worker: workerId ? { connect: { id: workerId } } : undefined,
        property: propertyId ? { connect: { id: propertyId } } : undefined,
        propertyOwner: propertyOwnerId ? { connect: { id: propertyOwnerId } } : undefined,
        date,
        time,
        address,
        totalAmount: finalTotalAmount,
        baseAmount: finalBaseAmount,
        gstAmount: finalGstAmount,
        convenienceFee: finalConvenienceFee,
        insuranceFee: insuranceFee || 0,
        chargesType: chargesType || 'Inclusive',
        paymentMethod: paymentMethod || 'UPI',
        priorityFee: priorityFee || 0,
        quantity: quantity || 1,
        subServicePreference,
        lat,
        lng,
        couponCode,
        discountAmount: discountAmount || 0,
        coinsUsed: coinsUsed || 0,
        finalAmount: finalAmount !== undefined ? finalAmount : finalTotalAmount,
        status: 'Pending',
        // Wallet is deducted synchronously above, so it's genuinely paid the
        // moment the row is created. UPI/Card start Pending and only become
        // Paid once /api/razorpay/verify-payment confirms a real signature
        // for this booking — Cash stays Pending until cash/QR is collected.
        paymentStatus: paymentMethod === 'Wallet' ? 'Paid' : 'Pending',
        startOtp
      },
      include: {
        worker: true,
        subcategory: true
      }
    });
    res.status(201).json({
      ...booking,
      _id: booking.id,
      worker: booking.worker ? sanitizeWorker(booking.worker) : null,
      workerId: booking.worker ? { ...sanitizeWorker(booking.worker), _id: booking.worker.id } : null,
      subcategoryId: booking.subcategory ? { ...booking.subcategory, _id: booking.subcategory.id } : null
    });

    // A property-visit booking always routes to the property owner (set above
    // via propertyOwnerId), and a service explicitly marked "Our Team" routes
    // to admin for manual call + assignment — neither should page workers.
    const isPropertyBooking = !!propertyId;
    const isOurTeam = !isPropertyBooking && subcategory?.serviceRequestType === 'Our Team';

    if (!isPropertyBooking && !isOurTeam) {
      // Notify workers via Socket.io
      const ioInstance = req.app.get('io');
      if (ioInstance) {
        ioInstance.emit('new_job_request', {
          bookingId: booking.id,
          subcategoryId: booking.subcategoryId,
          serviceName: booking.subcategory?.name || 'Service Request',
          address: booking.address,
          totalAmount: booking.totalAmount,
          date: booking.date,
          time: booking.time,
          quantity: booking.quantity,
          message: 'New job available in your area!'
        });
      } else {
        console.warn('Socket.io instance not found on app!');
      }

      // Send Expo Push Notifications
      if (booking.subcategoryId) {
        try {
          const eligibleWorkers = await prisma.worker.findMany({
            where: {
              onlineStatus: true,
              expoPushToken: { not: null },
              subcategories: {
                some: { id: booking.subcategoryId }
              }
            }
          });

          let finalWorkers = eligibleWorkers;
          if (lat !== undefined && lng !== undefined) {
            finalWorkers = eligibleWorkers.filter(w => {
              if (w.lat === null || w.lng === null) return false;
              const dist = getDistanceFromLatLonInKm(lat, lng, w.lat, w.lng);
              return dist <= 5;
            });
          }

          const messages = finalWorkers.map(worker => ({
            to: worker.expoPushToken,
            sound: 'default',
            title: 'New Job Request!',
            body: `A customer requested ${booking.subcategory?.name || 'a service'} nearby. Tap to view.`,
            data: { bookingId: booking.id, type: 'new_job' },
          }));

          if (messages.length > 0) {
            await fetch('https://exp.host/--/api/v2/push/send', {
              method: 'POST',
              headers: {
                'Accept': 'application/json',
                'Accept-encoding': 'gzip, deflate',
                'Content-Type': 'application/json',
              },
              body: JSON.stringify(messages),
            });
            console.log(`Sent push notifications to ${messages.length} workers.`);
          }
        } catch (pushError) {
          console.error('Error sending push notifications:', pushError);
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
          prisma.property.findUnique({ where: { id: propertyId }, select: { title: true } })
        ]);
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

    const booking = await prisma.booking.update({
      where: { id: req.params.id as string },
      data: { status, rating, review, cancelReason },
      include: { worker: true, subcategory: true }
    });

    if (status === 'Cancelled') {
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
        priorityFee: (existing.priorityFee || 0) + amount,
        totalAmount: existing.totalAmount + amount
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

router.get('/all', authenticateToken as RequestHandler, requireAdmin as RequestHandler, getAllBookings as RequestHandler);
router.get('/', authenticateToken as RequestHandler, getMyBookings as RequestHandler);
router.post('/', authenticateToken as RequestHandler, createBooking as RequestHandler);
router.patch('/:id/status', authenticateToken as RequestHandler, updateBookingStatus as RequestHandler);
router.patch('/:id/assign-worker', authenticateToken as RequestHandler, requireAdmin as RequestHandler, assignWorkerToBooking as RequestHandler);
router.patch('/:id/tip', authenticateToken as RequestHandler, addTip as RequestHandler);
router.patch('/:id/review', authenticateToken as RequestHandler, addReview as RequestHandler);

export default router;
