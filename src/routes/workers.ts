import express, { Request, Response, RequestHandler } from 'express';
import bcrypt from 'bcryptjs';
import prisma from '../prismaClient';
import { sendTwilioOTP, verifyTwilioOTP } from '../lib/twilioVerify';
import { sendInvoiceToCustomer, sendEarningStatementToWorker } from '../utils/emailService';
import { sendKycEmail } from '../utils/email';
import { sanitizeWorker, sanitizeBookingWorker } from '../utils/sanitizeWorker';

const router = express.Router();

const getWorkers: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { subcategoryId } = req.query;
    let query: any = {};
    if (subcategoryId && typeof subcategoryId === 'string') {
      query = {
        subcategories: {
          some: {
            id: subcategoryId
          }
        }
      };
    }
    const workers = await prisma.worker.findMany({
      where: query,
      include: {
        subcategories: true,
        vehicles: true,
        kyc: true,
        bankInfo: true,
        transactions: { orderBy: { createdAt: 'desc' }, take: 10 },
      }
    });
    res.json(workers.map(w => ({
      ...sanitizeWorker(w),
      _id: w.id,
      kycStatus: w.isVerified ? 'Verified' : 'Pending'
    })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const getWorkerById: RequestHandler = async (req, res): Promise<void> => {
  try {
    const worker = await prisma.worker.findUnique({
      where: { id: req.params.id as string },
      include: { subcategories: true }
    });
    if (!worker) {
      res.status(404).json({ message: 'Worker not found' });
      return;
    }
    
    // Dynamically calculate actual completed jobs count
    const completedCount = await prisma.booking.count({
      where: { workerId: worker.id, status: 'Completed' }
    });

    res.json({ ...sanitizeWorker(worker), _id: worker.id, completedJobs: completedCount });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const updateWorkerProfile: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { name, email, avatar, subcategories, phone, address, experienceYears, about, skills, qrCode, dob, gender, languages, prefArea } = req.body;
    const { id } = req.params;

    const subcategoryData: any = {};
    if (subcategories && Array.isArray(subcategories)) {
      subcategoryData.subcategories = {
        set: subcategories.map((subId: string) => ({ id: subId }))
      };
    }

    const worker = await prisma.worker.update({
      where: { id: id as string },
      data: {
        name,
        email,
        avatar,
        phone,
        address,
        experienceYears: experienceYears !== undefined ? parseInt(experienceYears) : undefined,
        about,
        skills,
        dob,
        gender,
        languages,
        prefArea,
        ...(qrCode !== undefined && { qrCode }),
        ...subcategoryData
      },
      include: { subcategories: true }
    });

    // Dynamically calculate actual completed jobs count
    const completedCount = await prisma.booking.count({
      where: { workerId: worker.id, status: 'Completed' }
    });

    res.json({ ...sanitizeWorker(worker), _id: worker.id, completedJobs: completedCount });
  } catch (error) {
    console.error('Error updating worker profile:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

router.get('/', getWorkers);
router.get('/:id', getWorkerById);
router.put('/:id', updateWorkerProfile);



// Send OTP
router.post('/send-otp', async (req, res): Promise<void> => {
  try {
    const { phone } = req.body;
    if (!phone) {
      res.status(400).json({ message: 'Phone number or email is required' });
      return;
    }

    let identifier = phone;
    if (!identifier.includes('@')) {
      identifier = identifier.replace(/\D/g, '').slice(-10);
      if (identifier.length !== 10) {
        res.status(400).json({ message: 'Please enter a valid 10-digit phone number or email address' });
        return;
      }
    }

    await sendTwilioOTP(identifier);

    res.json({
      success: true,
      message: `OTP sent successfully to ${identifier}.`
    });
  } catch (error) {
    console.error('Error in send-otp:', error);
    res.status(500).json({ message: 'Server error generating OTP' });
  }
});

// Verify OTP
router.post('/verify-otp', async (req, res): Promise<void> => {
  try {
    const { phone, otp } = req.body;
    if (!phone || !otp) {
      res.status(400).json({ message: 'Phone/Email and OTP are required' });
      return;
    }

    let identifier = phone;
    if (!identifier.includes('@')) {
      identifier = identifier.replace(/\D/g, '').slice(-10);
    }

    const verification = await verifyTwilioOTP(identifier, otp);
    if (verification.status !== 'approved') {
      res.status(400).json({ message: 'Invalid OTP code' });
      return;
    }

    const worker = await prisma.worker.findFirst({
      where: identifier.includes('@')
        ? { email: identifier }
        : {
            OR: [
              { phone: identifier },
              { phone: `+91${identifier}` },
              { phone: `+91 ${identifier.substring(0, 5)} ${identifier.substring(5)}` },
              { phone: { endsWith: identifier } }
            ]
          },
      include: { subcategories: true }
    });

    if (worker) {
      await prisma.worker.update({
        where: { id: worker.id },
        data: { onlineStatus: true, isAvailable: true }
      });
      res.json({
        success: true,
        exists: true,
        message: 'OTP verified. Worker logged in.',
        worker: { ...sanitizeWorker(worker), _id: worker.id, onlineStatus: true, isAvailable: true }
      });
    } else {
      res.json({
        success: true,
        exists: false,
        message: 'OTP verified. Account not registered. Please complete onboarding.'
      });
    }
  } catch (error) {
    console.error('Error in verify-otp:', error);
    res.status(500).json({ message: 'Server error verifying OTP' });
  }
});

// Register via phone
router.post('/register', async (req, res): Promise<void> => {
  try {
    const { phone, name, email, password } = req.body;
    
    let registrationPhone = phone;
    let registrationEmail = email;
    let registrationName = name;

    if (!registrationPhone || !registrationName) {
      res.status(400).json({ message: 'Phone and name are required' });
      return;
    }
    
    const cleanPhone = registrationPhone.replace(/\D/g, '').slice(-10);
    const normalizedDbPhone = `+91${cleanPhone}`;
    
    const existing = await prisma.worker.findFirst({ 
      where: { 
        OR: [
          { phone: normalizedDbPhone },
          { phone: cleanPhone },
          { phone: { endsWith: cleanPhone } }
        ]
      } 
    });
    
    if (existing) {
      res.status(400).json({ message: 'Worker with this phone already exists' });
      return;
    }
    
    const hashedPassword = password ? await bcrypt.hash(password, await bcrypt.genSalt(10)) : '';

    const worker = await prisma.worker.create({
      data: {
        phone: normalizedDbPhone,
        name: registrationName,
        email: registrationEmail,
        passwordHash: hashedPassword,
        avatar: '👨‍🔧',
        isAvailable: true
      }
    });
    res.json({ ...sanitizeWorker(worker), _id: worker.id });
  } catch (error) {
    console.error('Error registering worker:', error);
    res.status(500).json({ message: 'Server error' });
  }
});




// Login via phone
router.post('/login', async (req, res): Promise<void> => {
  try {
    const { phone } = req.body;
    if (!phone) {
      res.status(400).json({ message: 'Phone or Email is required' });
      return;
    }
    
    const isEmail = phone.includes('@');
    let identifier = phone;
    if (!isEmail) {
      identifier = phone.replace(/\D/g, '').slice(-10);
    }
    
    const worker = await prisma.worker.findFirst({
      where: isEmail 
        ? { email: identifier } 
        : {
            OR: [
              { phone: identifier },
              { phone: `+91${identifier}` },
              { phone: `+91 ${identifier.substring(0, 5)} ${identifier.substring(5)}` },
              { phone: { endsWith: identifier } }
            ]
          },
      include: { subcategories: true }
    });
    
    if (!worker) {
      res.status(404).json({ message: 'Worker not found' });
      return;
    }
    if (worker.isDeleted) {
      res.status(403).json({ message: 'This account has been deleted.' });
      return;
    }
    // A filed-but-not-yet-approved deletion request shouldn't let the
    // worker keep logging in normally in the meantime (same gap the
    // customer login had — see auth.ts's isBlockedByDeletion).
    const pendingDeletion = await prisma.accountDeletionRequest.findFirst({
      where: { accountType: 'worker', accountId: worker.id, status: 'Pending' },
      select: { id: true }
    });
    if (pendingDeletion) {
      res.status(403).json({ message: 'This account has been deleted.' });
      return;
    }

    // Update online status
    await prisma.worker.update({
      where: { id: worker.id },
      data: { onlineStatus: true, isAvailable: true }
    });

    // Dynamically calculate actual completed jobs count
    const completedCount = await prisma.booking.count({
      where: { workerId: worker.id, status: 'Completed' }
    });

    res.json({ ...sanitizeWorker(worker), _id: worker.id, completedJobs: completedCount, onlineStatus: true, isAvailable: true });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get assigned bookings
router.get('/:id/bookings', async (req, res): Promise<void> => {
  try {
    const bookings = await prisma.booking.findMany({
      where: { workerId: req.params.id },
      include: { user: true, subcategory: true },
      orderBy: { createdAt: 'desc' }
    });
    res.json(bookings.map(b => ({ ...b, _id: b.id })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update booking status
router.patch('/:id/bookings/:bookingId/status', async (req, res): Promise<void> => {
  try {
    const { status, otp, startedAt, beforeImage, afterImage, customerRating, cancelReason } = req.body;

    const bookingRecord = await prisma.booking.findUnique({ where: { id: req.params.bookingId } });
    if (!bookingRecord) {
      res.status(404).json({ message: 'Booking not found' });
      return;
    }

    if (bookingRecord.workerId !== req.params.id) {
      res.status(403).json({ message: 'You are not assigned to this booking.' });
      return;
    }

    if (bookingRecord.status === 'Cancelled') {
      res.status(400).json({ message: 'Cannot update a cancelled booking' });
      return;
    }

    if (status === 'InProgress') {
      if (bookingRecord.startOtp && bookingRecord.startOtp !== otp) {
        res.status(400).json({ message: 'Invalid OTP' });
        return;
      }
    }

    // A worker can only back out before they've actually started the job —
    // the same cutoff the customer-facing cancel endpoint uses (see
    // updateBookingStatus in bookings.ts). Once InProgress/Completed/
    // PaymentPending, cancelling needs a real refund/dispute flow, not a
    // silent status flip.
    if (status === 'Cancelled' && ['InProgress', 'Completed', 'PaymentPending'].includes(bookingRecord.status)) {
      res.status(400).json({ message: `Cannot cancel a booking that is already ${bookingRecord.status}.` });
      return;
    }

    const booking = await prisma.booking.update({
      where: { id: req.params.bookingId },
      data: {
        status,
        ...(startedAt && { startedAt }),
        ...(status === 'Completed' && { completedAt: new Date() }),
        ...(beforeImage && { beforeImage }),
        ...(afterImage && { afterImage }),
        ...(customerRating !== undefined && { customerRating }),
        ...(status === 'Cancelled' && { cancelReason: cancelReason || null }),
      },
      include: { worker: true, user: true, subcategory: true }
    });

    if (status === 'Completed') {
      sendInvoiceToCustomer(booking).catch(console.error);
      sendEarningStatementToWorker(booking).catch(console.error);

      // Increment completedJobs
      if (booking.workerId) {
        await prisma.worker.update({
          where: { id: booking.workerId },
          data: { completedJobs: { increment: 1 } }
        });
      }
    }

    // Notify customer app
    const io = req.app.get('io');
    if (io) {
      io.emit(`booking_status_updated_${booking.id}`, {
        status: booking.status,
        startedAt: booking.startedAt,
        worker: booking.worker,
        ...(status === 'Cancelled' && { cancelledBy: 'Worker', cancelReason: booking.cancelReason })
      });
      io.emit('update_booking_status', {
        bookingId: booking.id,
        status: booking.status,
        startedAt: booking.startedAt,
        worker: booking.worker
      });
    }

    // Push notification so a backgrounded/closed customer app still finds
    // out — the socket event above only reaches an app that's currently
    // connected.
    if (status === 'Cancelled' && booking.user?.expoPushToken) {
      try {
        await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: {
            'Accept': 'application/json',
            'Accept-encoding': 'gzip, deflate',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify([{
            to: booking.user.expoPushToken,
            sound: 'default',
            title: 'Booking Cancelled',
            body: booking.cancelReason
              ? `Your assigned professional has cancelled the ${booking.subcategory?.name || 'service'} booking. Reason: ${booking.cancelReason}`
              : `Your assigned professional has cancelled the ${booking.subcategory?.name || 'service'} booking.`,
            data: { type: 'BOOKING_CANCELLED', bookingId: booking.id, cancelReason: booking.cancelReason || null },
          }]),
        });
      } catch (pushError) {
        console.error('Error sending worker-cancellation push notification:', pushError);
      }
    }

    res.json(sanitizeBookingWorker({ ...booking, _id: booking.id }));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update availability and location
router.patch('/:id/availability', async (req, res): Promise<void> => {
  try {
    const { isAvailable, onlineStatus, lat, lng } = req.body;
    const worker = await prisma.worker.update({
      where: { id: req.params.id },
      data: {
        ...(isAvailable !== undefined && { isAvailable }),
        ...(onlineStatus !== undefined && { onlineStatus }),
        ...(lat !== undefined && { lat }),
        ...(lng !== undefined && { lng })
      }
    });
    res.json({ ...sanitizeWorker(worker), _id: worker.id });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Vehicles
router.get('/:id/vehicles', async (req, res): Promise<void> => {
  try {
    const vehicles = await prisma.vehicle.findMany({
      where: { workerId: req.params.id }
    });
    res.json(vehicles);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/:id/vehicles', async (req, res): Promise<void> => {
  try {
    const { type, model, plate, capacity, rcImage, vehicleImage } = req.body;
    
    // Check if worker already has a vehicle
    const existingVehicle = await prisma.vehicle.findFirst({
      where: { workerId: req.params.id }
    });

    let vehicle;
    if (existingVehicle) {
      vehicle = await prisma.vehicle.update({
        where: { id: existingVehicle.id },
        data: {
          type,
          model,
          plate,
          capacity,
          rcImage,
          vehicleImage,
          status: 'Pending'
        }
      });
    } else {
      vehicle = await prisma.vehicle.create({
        data: {
          workerId: req.params.id,
          type,
          model,
          plate,
          capacity,
          rcImage,
          vehicleImage,
          rcStatus: 'Pending',
          insuranceStatus: 'Pending',
          status: 'Pending'
        }
      });
    }
    res.json(vehicle);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update Vehicle Status (Admin)
router.patch('/:id/vehicles/:vehicleId/status', async (req, res): Promise<void> => {
  try {
    const { status } = req.body;
    const { vehicleId } = req.params;

    const vehicle = await prisma.vehicle.update({
      where: { id: vehicleId },
      data: { 
        status,
        rcStatus: status === 'Approved' ? 'Verified' : 'Rejected',
        insuranceStatus: status === 'Approved' ? 'Active' : 'Expired'
      }
    });

    res.json(vehicle);
  } catch (error) {
    res.status(500).json({ message: 'Server error updating vehicle status' });
  }
});

// Earnings / Wallet
router.get('/:id/earnings', async (req, res): Promise<void> => {
  try {
    const worker = await prisma.worker.findUnique({
      where: { id: req.params.id },
      select: { walletBalance: true, completedJobs: true, transactions: { orderBy: { createdAt: 'desc' } } }
    });
    res.json(worker);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Available Jobs
router.get('/:id/jobs/available', async (req, res): Promise<void> => {
  try {
    const worker = await prisma.worker.findUnique({
      where: { id: req.params.id },
      include: { subcategories: true }
    });
    
    if (!worker) {
      res.status(404).json({ message: 'Worker not found' });
      return;
    }
    
    const subcategoryIds = worker.subcategories.map(s => s.id);
    
    // Find pending bookings matching worker's subcategories, or all pending if worker has explicitly been assigned.
    // Property-visit bookings (propertyId set) always route to the property owner, not a worker — see bookings.ts.
    let whereClause: any = {
      status: 'Pending',
      propertyId: null,
      OR: [
        { workerId: null },
        { workerId: req.params.id }
      ]
    };
    
    if (subcategoryIds.length > 0) {
      whereClause.subcategoryId = { in: subcategoryIds };
    }
    
    const bookings = await prisma.booking.findMany({
      where: whereClause,
      include: { user: true, subcategory: true },
      orderBy: { createdAt: 'desc' }
    });
    
    res.json(bookings.map(b => ({ ...b, _id: b.id })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Accept Job
router.post('/:id/jobs/:bookingId/accept', async (req, res): Promise<void> => {
  try {
    const { bookingId, id: workerId } = req.params;
    const fs = require('fs');
    const logMsg = `[Accept Job] Params received - WorkerID: ${workerId} | BookingID: ${bookingId} | Time: ${new Date().toISOString()}\n`;
    fs.appendFileSync('accept_logs.txt', logMsg);
    
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    const lookupMsg = `[Accept Job] Booking lookup result: ${JSON.stringify(booking)}\n`;
    fs.appendFileSync('accept_logs.txt', lookupMsg);

    if (!booking || booking.status !== 'Pending') {
      const rejectMsg = `[Accept Job] Rejection reason: Booking not found or status is not Pending. Booking: ${JSON.stringify(booking)}\n`;
      fs.appendFileSync('accept_logs.txt', rejectMsg);
      res.status(400).json({ message: 'Booking not available' });
      return;
    }

    const worker = await prisma.worker.findUnique({
      where: { id: workerId },
      include: { subcategories: { select: { id: true } } }
    });

    // The real-time job feed and push notifications are both scoped to a
    // worker's registered subcategories, but accepting itself never
    // verified that — any online worker who saw a job (via the earlier
    // unscoped broadcast, or by any other means) could accept work they
    // have no registered skill for. Enforced here too, not just by not
    // showing it to them.
    if (booking.subcategoryId && !worker?.subcategories.some(s => s.id === booking.subcategoryId)) {
      res.status(403).json({ message: 'You are not registered for this service category.' });
      return;
    }

    // Conditional update, not a plain update — the status check above reads
    // the row, but nothing stops a customer's cancellation (or another
    // worker's accept) from landing in the gap between that read and this
    // write. Scoping the WHERE to status: 'Pending' makes the write itself
    // atomic: it only succeeds if the booking is still Pending at the moment
    // Postgres actually applies it, so a losing race here can never silently
    // resurrect a booking someone just cancelled.
    const acceptResult = await prisma.booking.updateMany({
      where: { id: bookingId, status: 'Pending' },
      data: {
        workerId,
        status: 'Accepted',
        workerStartLat: worker?.lat || null,
        workerStartLng: worker?.lng || null,
        workerStartAddress: 'Location Unknown'
      }
    });

    if (acceptResult.count === 0) {
      res.status(400).json({ message: 'Booking not available' });
      return;
    }

    // workerStartAddress is display-only (shown on invoice/history screens),
    // never used by any logic — so it must not block the accept response on
    // a synchronous call to a third-party geocoding API. Reverse-geocode
    // after responding and patch it in once it resolves.
    const updated = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { user: true, subcategory: true, worker: true }
    });
    if (!updated) {
      res.status(404).json({ message: 'Booking not found' });
      return;
    }

    // Notify customer app
    const io = req.app.get('io');
    if (io) {
      io.emit(`booking_status_updated_${updated.id}`, {
        status: 'Accepted',
        worker: updated.worker
      });
      io.emit('update_booking_status', {
        bookingId: updated.id,
        status: 'Accepted',
        worker: updated.worker
      });
      // Tell every other worker's app this job is gone, so a stale
      // "New Job Request" popup or Dashboard card doesn't sit there looking
      // acceptable until their next incidental refresh.
      io.emit('job_taken', { bookingId: updated.id });
    }

    if (worker?.lat && worker?.lng) {
      (async () => {
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 5000);
          const response = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${worker.lat}&lon=${worker.lng}&format=json`, {
            headers: { 'User-Agent': 'Needs2U App' },
            signal: controller.signal
          });
          clearTimeout(timeout);
          const data = await response.json();
          if (data && data.display_name) {
            await prisma.booking.update({
              where: { id: bookingId },
              data: { workerStartAddress: data.display_name }
            });
          }
        } catch (e) {
          console.error('Geocoding error:', e);
        }
      })();
    }
    
    res.json(sanitizeBookingWorker({ ...updated, _id: updated.id }));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update Push Token
router.post('/:id/push-token', async (req, res): Promise<void> => {
  try {
    const { token } = req.body;
    await prisma.worker.update({
      where: { id: req.params.id },
      data: { expoPushToken: token }
    });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ message: 'Error updating push token' });
  }
});

// KYC Info
router.get('/:id/kyc', async (req, res): Promise<void> => {
  try {
    const kyc = await prisma.workerKYC.findUnique({
      where: { workerId: req.params.id }
    });
    res.json(kyc || {});
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/:id/kyc', async (req, res): Promise<void> => {
  try {
    const { aadhaarNumber, panNumber, aadhaarImage, aadhaarBackImage, panImage, drivingLicense } = req.body;
    const kyc = await prisma.workerKYC.upsert({
      where: { workerId: req.params.id },
      update: { 
        aadhaarNumber, 
        panNumber, 
        aadhaarImage, 
        aadhaarBackImage, 
        panImage, 
        drivingLicense, 
        status: 'Pending' 
      },
      create: {
        workerId: req.params.id,
        aadhaarNumber,
        panNumber,
        aadhaarImage,
        aadhaarBackImage,
        panImage,
        drivingLicense,
        status: 'Pending'
      }
    });
    res.json(kyc);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Bank Info
router.get('/:id/bank', async (req, res): Promise<void> => {
  try {
    const bank = await prisma.workerBankInfo.findUnique({
      where: { workerId: req.params.id }
    });
    res.json(bank || {});
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/:id/bank', async (req, res): Promise<void> => {
  try {
    const { bankName, accountNumber, ifscCode, upiId } = req.body;
    const bank = await prisma.workerBankInfo.upsert({
      where: { workerId: req.params.id },
      update: { bankName, accountNumber, ifscCode, upiId, status: 'Pending' },
      create: {
        workerId: req.params.id,
        bankName,
        accountNumber,
        ifscCode,
        upiId,
        status: 'Pending'
      }
    });
    res.json(bank);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update KYC Status (Admin)
router.patch('/:id/kyc/status', async (req, res): Promise<void> => {
  try {
    const { status, reason } = req.body;
    const workerId = req.params.id;

    const kyc = await prisma.workerKYC.update({
      where: { workerId },
      data: { status }
    });

    if (status === 'Verified') {
      await prisma.worker.update({
        where: { id: workerId },
        data: { isVerified: true }
      });
    } else if (status === 'Rejected') {
      await prisma.worker.update({
        where: { id: workerId },
        data: { isVerified: false }
      });
    }

    // Try sending notification email to worker
      try {
        const worker = await prisma.worker.findUnique({
          where: { id: workerId },
          select: { name: true, phone: true, email: true }
        });
        
        const workerEmail = worker?.email || `${worker?.phone || workerId}@needs2u.com`;
      
      if (status === 'Verified' || status === 'Rejected') {
        await sendKycEmail(workerEmail, status, worker?.name || 'Partner', reason);
      }
    } catch (emailErr) {
      console.warn('Failed to send KYC status email:', emailErr);
    }

    res.json(kyc);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update Bank Status (Admin)
router.patch('/:id/bank/status', async (req, res): Promise<void> => {
  try {
    const { status } = req.body;
    const bank = await prisma.workerBankInfo.update({
      where: { workerId: req.params.id },
      data: { status }
    });
    res.json(bank);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
