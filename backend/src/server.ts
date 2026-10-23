import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import cors from 'cors';
import dotenv from 'dotenv';
import prisma from './prismaClient';
import { toPagePermissions } from './lib/adminPages';
import { purgeUserAccount, purgeWorkerAccount } from './utils/accountPurge';



// Import Routes
import authRoutes from './routes/auth';
import categoryRoutes from './routes/categories';
import workerRoutes from './routes/workers';
import bookingRoutes from './routes/bookings';
import addOnRoutes from './routes/addons';
import walletRoutes from './routes/wallet';
import statsRoutes from './routes/stats';
import usersRoutes from './routes/users';
import chatRoutes from './routes/chat';
import ticketsRoutes from './routes/tickets';
import notificationRoutes from './routes/notifications';
import paymentRoutes from './routes/payments';
import rolesRoutes from './routes/roles';
import adminUsersRoutes from './routes/adminUsers';
import auditLogRoutes from './routes/auditLog';
import { adminAuditMiddleware } from './utils/adminAuditMiddleware';
import subscriptionsRoutes from './routes/subscriptions';
import companiesRoutes from './routes/companies';
import propertiesRoutes from './routes/properties';
import favoritesRoutes from './routes/favorites';
import b2bRoutes from './routes/b2b';
import b2bMarketplaceRoutes from './routes/b2bMarketplace';
import razorpayRoutes from './routes/razorpay';
import couponsRoutes from './routes/coupons';
import settingsRoutes from './routes/settings';
import milestonesRoutes from './routes/milestones';
import membershipRoutes from './routes/membership';
import analyticsRoutes from './routes/analytics';
import payoutRoutes from './routes/payouts';
import refundRoutes from './routes/refunds';
import cartRoutes from './routes/cart';
import translateRoutes from './routes/translate';
import accountDeletionRoutes from './routes/accountDeletion';
import mapsRoutes from './routes/maps';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Create HTTP server for Socket.IO
const server = http.createServer(app);
export const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
  }
});

// Decodes an optional JWT passed at connection time (socket.handshake.auth.token)
// into socket.data.userId/role — never rejects the connection outright (several
// existing socket features, e.g. worker location tracking, connect without any
// token today), but any handler that needs to know who's actually on the other
// end (send_property_message below) can now check socket.data.userId instead of
// trusting a client-supplied senderId in the message payload, which let anyone
// with a raw socket connection impersonate any user in any property chat.
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret') as { id: string; role: string };
      socket.data.userId = decoded.id;
      socket.data.role = decoded.role;
    } catch {
      // Invalid/expired token — leave socket.data.userId unset rather than
      // rejecting the connection, so unauthenticated socket features already
      // relying on this server keep working.
    }
  }
  next();
});

app.enable('trust proxy');
app.set('io', io);
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
// Every admin create/update/delete and admin sign-in → AuditLog
app.use(adminAuditMiddleware);

app.use((req, res, next) => {
  // Trigger auto-reload after prisma generation
  next();
});

// Basic Route
app.get('/', (req, res) => {
  res.send('Needs2U API is running');
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/workers', workerRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/bookings', addOnRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/tickets', ticketsRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/roles', rolesRoutes);
app.use('/api/admins', adminUsersRoutes);
app.use('/api/audit-log', auditLogRoutes);
app.use('/api/subscriptions', subscriptionsRoutes);
app.use('/api/companies', companiesRoutes);
app.use('/api/properties', propertiesRoutes);
app.use('/api/favorites', favoritesRoutes);
app.use('/api/b2b', b2bRoutes);
// After b2bRoutes on purpose — see the note at the top of b2bMarketplace.ts.
app.use('/api/b2b', b2bMarketplaceRoutes);
app.use('/api/razorpay', razorpayRoutes);
app.use('/api/coupons', couponsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/milestones', milestonesRoutes);
app.use('/api/membership', membershipRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/payouts', payoutRoutes);
app.use('/api/refunds', refundRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/translate', translateRoutes);
app.use('/api/account-deletion', accountDeletionRoutes);
app.use('/api/maps', mapsRoutes);

// Image Upload Configuration
import multer from 'multer';
import path from 'path';
import fs from 'fs';

// Railway's default filesystem is ephemeral — anything written to local
// disk (including this folder) is wiped on every redeploy, silently
// breaking every previously-uploaded image URL still referenced in the
// database. UPLOADS_DIR lets ops point this at a mounted persistent
// Volume (e.g. "/data/uploads") without another code change; it falls
// back to the old relative path so local dev is unaffected.
const uploadDir = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage: storage });

// Serve static files from uploads
app.use('/uploads', express.static(uploadDir));

// Serve static files for WebView Calling
const publicDir = path.join(__dirname, '../public');
app.use('/public', express.static(publicDir));

app.post('/api/upload', upload.single('image'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ message: 'No file uploaded' });
    return;
  }
  // Construct the URL to access the uploaded file
  const fileUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
  res.json({ url: fileUrl });
});

app.post('/api/upload-base64', (req, res) => {
  try {
    const { image, filename } = req.body;
    if (!image) {
      res.status(400).json({ message: 'No image data provided' });
      return;
    }
    
    // image might be prefixed with "data:image/jpeg;base64,"
    const base64Data = image.replace(/^data:image\/\w+;base64,/, "");
    const buffer = Buffer.from(base64Data, 'base64');
    
    const ext = path.extname(filename || 'upload.jpg') || '.jpg';
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const finalFilename = 'base64-' + uniqueSuffix + ext;
    const finalPath = path.join(uploadDir, finalFilename);
    
    fs.writeFileSync(finalPath, buffer);
    
    const fileUrl = `${req.protocol}://${req.get('host')}/uploads/${finalFilename}`;
    res.json({ url: fileUrl });
  } catch (error) {
    console.error('Base64 upload error:', error);
    res.status(500).json({ message: 'Error saving image' });
  }
});

// Socket.IO for Live Tracking & Support Chat
io.on('connection', (socket) => {

  // -------------------------
  // Live Tracking
  // -------------------------
  socket.on('join_tracking_room', (bookingId: string) => {
    socket.join(`tracking_${bookingId}`);
  });

  socket.on('join_admin_room', () => {
    socket.join('admin_ops');
  });

  socket.on('worker_location_update', (data: { workerId: string, bookingId: string, lat: number, lng: number }) => {
    // Legacy global broadcast (optional)
    if (data.workerId) io.emit(`location_changed_${data.workerId}`, data);
    
    // New room-based broadcast
    if (data.bookingId) {
      io.to(`tracking_${data.bookingId}`).emit(`worker_location_${data.bookingId}`, data);
    }
    
    // Broadcast to admin room
    io.to('admin_ops').emit('admin_worker_update', data);
  });

  socket.on('customer_location_update', (data: { bookingId: string, lat: number, lng: number }) => {
    if (data.bookingId) {
      io.to(`tracking_${data.bookingId}`).emit(`customer_location_${data.bookingId}`, data);
    }
  });

  socket.on('request_worker_location_update', (data: { bookingId: string }) => {
    if (data.bookingId) {
      io.to(`tracking_${data.bookingId}`).emit('force_location_ping');
    }
  });

  socket.on('update_booking_status', (data: any) => {
    if (data.bookingId) {
      io.to(`tracking_${data.bookingId}`).emit(`booking_status_updated_${data.bookingId}`, data);
    }
  });

  socket.on('join_room', (room: string) => {
    if (room && typeof room === 'string') {
      socket.join(room);
    }
  });

  // -------------------------
  // Support Chat
  // -------------------------
  socket.on('join_support_room', (data: { userId?: string, workerId?: string }) => {
    const roomId = data.userId ? `support_${data.userId}` : `support_worker_${data.workerId}`;
    socket.join(roomId);
  });

  socket.on('send_support_message', async (data: { userId?: string, workerId?: string, text: string, isUser: boolean }) => {
    try {
      const newMessage = await prisma.message.create({
        data: {
          text: data.text,
          isUser: data.isUser,
          userId: data.userId || null,
          workerId: data.workerId || null,
        }
      });
      
      const roomId = data.userId ? `support_${data.userId}` : `support_worker_${data.workerId}`;
      io.to(roomId).emit('receive_support_message', newMessage);
    } catch (err) {
      console.error('Error saving message:', err);
    }
  });

  // -------------------------
  // Booking Chat
  // -------------------------
  socket.on('join_booking_chat', (bookingId: string) => {
    socket.join(`booking_chat_${bookingId}`);
  });

  socket.on('send_booking_message', async (data: { bookingId: string, text: string, senderId: string, senderRole: string }) => {
    try {
      const newMessage = await prisma.bookingMessage.create({
        data: {
          text: data.text,
          senderId: data.senderId,
          senderRole: data.senderRole,
          bookingId: data.bookingId
        }
      });
      
      io.to(`booking_chat_${data.bookingId}`).emit('receive_booking_message', newMessage);
    } catch (err) {
      console.error('Error saving booking message:', err);
    }
  });

  // -------------------------
  // Property Chat
  // -------------------------
  socket.on('join_property_chat', (chatId: string) => {
    socket.join(`property_chat_${chatId}`);
  });

  // The app itself sends property chat messages over REST (POST
  // /chat/property/send, see routes/chat.ts) — that route already derives
  // senderId from the authenticated token and checks the sender is an
  // actual chat participant. This socket event used to duplicate that:
  // the client called both, each independently created its own
  // PropertyMessage row, so every message sent showed up twice. Left here
  // (not removed) only because it's a public, reachable socket event
  // regardless of what this app's own client does — a stray/other client
  // could still hit it directly — so it's now locked down the same way
  // the REST route is, using the token-derived socket.data.userId instead
  // of trusting the client-supplied `senderId` in the payload.
  socket.on('send_property_message', async (data: { chatId: string, text: string }) => {
    try {
      const senderId = socket.data.userId;
      if (!senderId) {
        socket.emit('property_message_error', { message: 'Authentication required.' });
        return;
      }
      const chat = await prisma.propertyChat.findUnique({ where: { id: data.chatId } });
      if (!chat || (senderId !== chat.enquirerId && senderId !== chat.ownerId)) {
        socket.emit('property_message_error', { message: 'You are not part of this chat.' });
        return;
      }

      const newMessage = await prisma.propertyMessage.create({
        data: {
          text: data.text,
          senderId,
          chatId: data.chatId
        }
      });

      await prisma.propertyChat.update({
        where: { id: data.chatId },
        data: { updatedAt: new Date() }
      });

      io.to(`property_chat_${data.chatId}`).emit('receive_property_message', newMessage);
    } catch (err) {
      console.error('Error saving property message:', err);
    }
  });

  socket.on('disconnect', () => {
  });
});

// Auto-expire bookings that sat Pending (no worker accepted) past the
// timeout, and actually tell both sides — the previous version here did a
// bulk updateMany with zero notification, so a customer whose request timed
// out just saw it go silently stale, and any worker still seeing it in their
// available-jobs list / IncomingJobModal never had it removed.
const PENDING_TIMEOUT_MS = 10 * 60 * 1000; // 10 mins
const EXPIRY_REASON = 'No worker accepted this request in time.';

// Set DISABLE_BACKGROUND_JOBS=true when running a local copy against the live
// database, so these sweeps only run on the deployed server.
if (process.env.DISABLE_BACKGROUND_JOBS !== 'true') setInterval(async () => {
  try {
    const timeoutThreshold = new Date(Date.now() - PENDING_TIMEOUT_MS);
    const candidates = await prisma.booking.findMany({
      // propertyId: null excludes rental/property-visit bookings, and the
      // NOT excludes B2B bookings — B2B categories aren't just the single
      // 'b2b' id, some subcategories sit under vertical-specific category
      // ids too (e.g. 'b2b-textiles'), so this matches any category id that
      // starts with 'b2b'. Neither rentals nor B2B have a worker "accepting"
      // a broadcast job the way a regular home-service booking does, so
      // without these filters they were getting force-marked Expired after
      // just 10 minutes with this service-booking-specific reason, which is
      // wrong for both.
      where: {
        status: 'Pending',
        createdAt: { lt: timeoutThreshold },
        propertyId: null,
        NOT: { subcategory: { categoryId: { startsWith: 'b2b' } } },
      },
      include: { user: true, subcategory: true }
    });

    for (const booking of candidates) {
      // Individually re-check status on the write (not just the read above)
      // so a worker who accepts in the same instant this loop is running
      // can't have their acceptance clobbered by a stale bulk update.
      const claimed = await prisma.booking.updateMany({
        where: { id: booking.id, status: 'Pending' },
        data: { status: 'Expired', cancelReason: EXPIRY_REASON }
      });
      if (claimed.count === 0) continue; // a worker accepted it just before us

      console.log(`Auto-expired booking ${booking.id} (no worker accepted within ${PENDING_TIMEOUT_MS / 60000} min)`);

      // Tell any worker currently seeing this job (Dashboard's available-jobs
      // list, or an open IncomingJobModal popup) to drop it — same broadcast
      // the customer-cancel-before-accept path uses, but flagged as
      // system-initiated so the worker app removes it silently instead of
      // popping an alert at every idle worker who merely saw it in a list.
      io.emit('job_cancelled', { bookingId: booking.id, cancelReason: EXPIRY_REASON, cancelledBy: 'System' });

      // Tell the customer, in case they're still sitting on the tracking
      // screen waiting for a match.
      io.emit(`booking_status_updated_${booking.id}`, { status: 'Expired', cancelledBy: 'System', cancelReason: EXPIRY_REASON });

      if (booking.user?.expoPushToken) {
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
              title: 'No Worker Found',
              body: `We couldn't find a partner for your ${booking.subcategory?.name || 'service'} request in time. Please try booking again.`,
              data: { type: 'BOOKING_EXPIRED', bookingId: booking.id, cancelReason: EXPIRY_REASON },
            }]),
          });
        } catch (pushError) {
          console.error('Error sending auto-expiry push notification:', pushError);
        }
      }
    }
  } catch (error) {
    console.error('Error auto-expiring bookings:', error);
  }
}, 15 * 1000); // Check every 15s — keeps the gap between the customer's countdown hitting 0:00 and the actual auto-cancel firing small

// Permanently purge accounts whose 30-day soft-delete window has passed —
// deletes both the live User/Worker row (freeing its email/phone/unique
// constraints for reuse) and its DeletedAccount archive snapshot. Runs
// hourly since, unlike the booking timers above, a day-scale window has no
// need to be checked every few seconds.
//
// User/Worker have several *required*, non-cascading relations (Booking,
// Property, PropertyChat, B2BBusiness, Transaction) — Postgres defaults to
// RESTRICT, so a plain prisma.user.delete()/worker.delete() throws a
// foreign-key error for almost any account that was ever actually used,
// and previously that error was just caught-and-logged, silently leaving
// the account soft-deleted forever instead of ever really purging it.
//
// Those particular relations are financial/business records (bookings,
// live property listings, B2B businesses) or hold their own further
// dependents — deleting them automatically as a side effect of "purge this
// account" risks destroying data that needs to survive the account (audit
// trail) or has its own consequences (yanking a live listing). So instead:
// purge what's genuinely just personal/operational data alongside the
// account, but leave accounts that still have any business-critical
// records deferred (still soft-deleted, not purged) for manual admin
// review rather than guessing at what's safe to cascade away.
const ACCOUNT_PURGE_INTERVAL_MS = 60 * 60 * 1000; // 1 hour
// Set DISABLE_BACKGROUND_JOBS=true when running a local copy against the live
// database, so these sweeps only run on the deployed server.
if (process.env.DISABLE_BACKGROUND_JOBS !== 'true') setInterval(async () => {
  try {
    const now = new Date();

    const usersDue = await prisma.user.findMany({
      where: { isDeleted: true, permanentDeleteAt: { lte: now } },
      select: { id: true }
    });
    for (const u of usersDue) {
      try {
        const result = await purgeUserAccount(u.id);
        if (!result.success) {
          console.warn(`Deferring permanent purge of user ${u.id}: still has ${result.blockers?.join(', ')} — needs manual admin review before this can be safely deleted.`);
          continue;
        }
        console.log(`Permanently deleted user account ${u.id} (30-day soft-delete window elapsed)`);
      } catch (err) {
        console.error(`Failed to permanently delete user ${u.id}:`, err);
      }
    }

    const workersDue = await prisma.worker.findMany({
      where: { isDeleted: true, permanentDeleteAt: { lte: now } },
      select: { id: true }
    });
    for (const w of workersDue) {
      try {
        const result = await purgeWorkerAccount(w.id);
        if (!result.success) {
          console.warn(`Deferring permanent purge of worker ${w.id}: still has ${result.blockers?.join(', ')} — needs manual admin review before this can be safely deleted.`);
          continue;
        }
        console.log(`Permanently deleted worker account ${w.id} (30-day soft-delete window elapsed)`);
      } catch (err) {
        console.error(`Failed to permanently delete worker ${w.id}:`, err);
      }
    }
  } catch (error) {
    console.error('Error running account-purge sweep:', error);
  }
}, ACCOUNT_PURGE_INTERVAL_MS);

// One-time conversion of roles saved with the old fine-grained permission
// keys ('workers.read', 'settings.write', …) to page keys ('page.partners',
// 'page.settings', …) — only the matching pages, nothing extra. Safe to run
// on every start: roles that already use page keys are left unchanged.
const migrateLegacyRolePermissions = async () => {
  try {
    const roles = await prisma.role.findMany();
    for (const role of roles) {
      const converted = toPagePermissions(role.permissions);
      const same = converted.length === role.permissions.length && converted.every((p) => role.permissions.includes(p));
      if (!same) {
        await prisma.role.update({ where: { id: role.id }, data: { permissions: converted } });
        console.log(`[Roles] Converted "${role.name}" to page access: ${converted.join(', ') || '(no pages)'}`);
      }
    }
  } catch (err) {
    console.error('[Roles] Could not convert legacy role permissions:', err);
  }
};
// Auto-migrate schema: ensure columns and tables exist in production database so Prisma queries never fail with P2022
const ensureDatabaseColumns = async () => {
  const statements = [
    // Subcategory columns
    `ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "visitationFee" DOUBLE PRECISION DEFAULT 0;`,
    `ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "strikeoutPrice" DOUBLE PRECISION;`,
    `ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "gstRate" DOUBLE PRECISION DEFAULT 18;`,
    `ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "gstType" TEXT DEFAULT 'percent';`,
    `ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "convenienceRate" DOUBLE PRECISION DEFAULT 10;`,
    `ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "convenienceType" TEXT DEFAULT 'percent';`,
    `ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "insuranceFee" DOUBLE PRECISION DEFAULT 0;`,
    `ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "insuranceType" TEXT DEFAULT 'flat';`,
    `ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "platformFee" DOUBLE PRECISION DEFAULT 0;`,
    `ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "platformFeeType" TEXT DEFAULT 'flat';`,
    `ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "chargesType" TEXT DEFAULT 'Inclusive';`,
    `ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "serviceRequestType" TEXT DEFAULT 'Direct Worker';`,
    `ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "serviceCode" TEXT;`,

    // Booking columns
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "visitationFee" DOUBLE PRECISION DEFAULT 0;`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "baseAmount" DOUBLE PRECISION DEFAULT 0;`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "gstAmount" DOUBLE PRECISION DEFAULT 0;`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "convenienceFee" DOUBLE PRECISION DEFAULT 0;`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "insuranceFee" DOUBLE PRECISION DEFAULT 0;`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "platformFee" DOUBLE PRECISION DEFAULT 0;`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "chargesType" TEXT DEFAULT 'Inclusive';`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "dropAddress" TEXT;`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "dropLat" DOUBLE PRECISION;`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "dropLng" DOUBLE PRECISION;`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "priorityFee" DOUBLE PRECISION DEFAULT 0;`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "additionalCharges" DOUBLE PRECISION DEFAULT 0;`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "additionalChargesNote" TEXT;`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "parcelDeclaration" JSONB;`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "subServicePreference" TEXT;`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "qualityStatus" TEXT;`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "propertyId" TEXT;`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "propertyOwnerId" TEXT;`,

    // Property columns
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "ownerAltPhone" TEXT;`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "postedByAgent" BOOLEAN DEFAULT false;`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "ownerName" TEXT;`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "ownerPhone" TEXT;`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "bathroomType" TEXT;`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "sharing" TEXT[] DEFAULT ARRAY[]::TEXT[];`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "seats" INTEGER;`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "purpose" TEXT DEFAULT 'Rent';`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "tenantPreference" TEXT;`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "availability" TEXT;`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "rejected" BOOLEAN DEFAULT false;`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "noBrokerage" BOOLEAN DEFAULT false;`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "locationLink" TEXT;`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "lat" DOUBLE PRECISION;`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "lng" DOUBLE PRECISION;`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "isRented" BOOLEAN DEFAULT false;`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "landmark" TEXT;`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "hasKitchen" BOOLEAN;`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "hasDiningArea" BOOLEAN;`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "hasBalcony" BOOLEAN;`,
    `ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "familyMembers" INTEGER;`,

    // B2BBusiness columns
    `ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "altPhone" TEXT;`,
    `ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "locationLink" TEXT;`,
    `ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "lat" DOUBLE PRECISION;`,
    `ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "lng" DOUBLE PRECISION;`,
    `ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "isSponsored" BOOLEAN DEFAULT false;`,
    `ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "isVerified" BOOLEAN DEFAULT false;`,

    // User & Worker soft-delete & fields
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "avatar" TEXT;`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "isDeleted" BOOLEAN DEFAULT false;`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);`,
    `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "permanentDeleteAt" TIMESTAMP(3);`,
    `ALTER TABLE "Worker" ADD COLUMN IF NOT EXISTS "isDeleted" BOOLEAN DEFAULT false;`,
    `ALTER TABLE "Worker" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);`,
    `ALTER TABLE "Worker" ADD COLUMN IF NOT EXISTS "permanentDeleteAt" TIMESTAMP(3);`,
    `ALTER TABLE "Worker" ADD COLUMN IF NOT EXISTS "prefArea" TEXT DEFAULT '';`,

    // App usage analytics (routes/analytics.ts)
    `CREATE TABLE IF NOT EXISTS "AnalyticsEvent" (
      "id" TEXT PRIMARY KEY,
      "app" TEXT NOT NULL,
      "type" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "screen" TEXT,
      "durationMs" INTEGER,
      "actorId" TEXT,
      "actorRole" TEXT,
      "deviceId" TEXT NOT NULL,
      "sessionId" TEXT NOT NULL,
      "platform" TEXT,
      "appVersion" TEXT,
      "props" JSONB,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    );`,
    `CREATE INDEX IF NOT EXISTS "AnalyticsEvent_app_createdAt_idx" ON "AnalyticsEvent"("app", "createdAt");`,
    `CREATE INDEX IF NOT EXISTS "AnalyticsEvent_type_createdAt_idx" ON "AnalyticsEvent"("type", "createdAt");`,
    `CREATE INDEX IF NOT EXISTS "AnalyticsEvent_createdAt_idx" ON "AnalyticsEvent"("createdAt");`,

    // Create SubService table if not exists
    `CREATE TABLE IF NOT EXISTS "SubService" (
      "id" TEXT PRIMARY KEY,
      "subcategoryId" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "description" TEXT,
      "imageUrl" TEXT,
      "price" DOUBLE PRECISION,
      "discount" DOUBLE PRECISION,
      "discountType" TEXT,
      "strikeoutPrice" DOUBLE PRECISION,
      "gstRate" DOUBLE PRECISION,
      "gstType" TEXT,
      "convenienceRate" DOUBLE PRECISION,
      "convenienceType" TEXT,
      "insuranceFee" DOUBLE PRECISION,
      "insuranceType" TEXT,
      "platformFee" DOUBLE PRECISION,
      "platformFeeType" TEXT,
      "visitationFee" DOUBLE PRECISION,
      "chargesType" TEXT,
      "estimatedTime" TEXT,
      "serviceCode" TEXT UNIQUE,
      "isTrending" BOOLEAN NOT NULL DEFAULT false,
      "isRecommended" BOOLEAN NOT NULL DEFAULT false,
      "serviceRequestType" TEXT DEFAULT 'Direct Worker',
      "whatsIncluded" TEXT[] DEFAULT ARRAY[]::TEXT[],
      "whatsNotIncluded" TEXT[] DEFAULT ARRAY[]::TEXT[],
      "whyChooseUs" TEXT[] DEFAULT ARRAY[]::TEXT[],
      "trustSafety" TEXT[] DEFAULT ARRAY[]::TEXT[],
      "active" BOOLEAN NOT NULL DEFAULT true,
      "sortOrder" INTEGER NOT NULL DEFAULT 0,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "SubService_subcategoryId_fkey" FOREIGN KEY ("subcategoryId") REFERENCES "Subcategory"("id") ON DELETE CASCADE ON UPDATE CASCADE
    );`,
    `CREATE INDEX IF NOT EXISTS "SubService_subcategoryId_idx" ON "SubService"("subcategoryId");`,
    // Audit Log page: newest first, filtered by admin or section.
    `CREATE INDEX IF NOT EXISTS "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");`,
    `CREATE INDEX IF NOT EXISTS "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");`,
    `CREATE INDEX IF NOT EXISTS "AuditLog_targetType_createdAt_idx" ON "AuditLog"("targetType", "createdAt");`,
    `ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "visitationFee" DOUBLE PRECISION;`
  ];

  for (const sql of statements) {
    try {
      await prisma.$executeRawUnsafe(sql);
    } catch (err: any) {
      console.warn(`[DB Sync] Notice executing command:`, err?.message || err);
    }
  }
  // The newer tables and columns (B2B marketplace, wallet offers, delivery
  // plans, card ratings, orders, ...) are listed in one place,
  // prisma/b2b_marketplace_migration.sql, which is also what is run by hand
  // in the SQL editor. It is applied here as well, so a deploy that reaches
  // production before anyone has run it does not leave the code looking for
  // columns that are not there. Every statement in it only adds things and
  // is "IF NOT EXISTS", so running it again changes nothing.
  try {
    const file = path.join(__dirname, '..', 'prisma', 'b2b_marketplace_migration.sql');
    if (fs.existsSync(file)) {
      const sqlText = fs.readFileSync(file, 'utf8')
        .split(/\r?\n/)
        .filter((line) => !line.trim().startsWith('--'))
        .join('\n');
      const extra = sqlText.split(/;\s*(?:\n|$)/).map((statement) => statement.trim()).filter(Boolean);
      let applied = 0;
      for (const statement of extra) {
        try {
          await prisma.$executeRawUnsafe(statement);
          applied += 1;
        } catch (err: any) {
          console.warn('[DB Sync] Notice executing migration statement:', err?.message || err);
        }
      }
      console.log(`[DB Sync] Applied ${applied} of ${extra.length} statements from b2b_marketplace_migration.sql.`);
    } else {
      console.warn('[DB Sync] prisma/b2b_marketplace_migration.sql was not found next to the server; run it by hand in the SQL editor.');
    }
  } catch (err: any) {
    console.warn('[DB Sync] Could not apply b2b_marketplace_migration.sql:', err?.message || err);
  }
  console.log('[DB Sync] Verified and ensured all required database columns and tables exist.');
};
ensureDatabaseColumns();

// Set SKIP_ROLE_MIGRATION=true for a local copy against the live database, so
// roles are only converted when the new code is actually deployed.
if (process.env.SKIP_ROLE_MIGRATION !== 'true') migrateLegacyRolePermissions();

server.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});

// Fallback servers to catch misrouted Railway traffic. These previously
// only wrapped `app` (plain REST), never `io` — if Railway's actual
// exposed/proxied port ever turned out to be one of these instead of
// `PORT`, every REST call would keep working (all listeners share the same
// Express `app`) while EVERY Socket.IO request 404'd, since `io` was only
// ever attached to the primary `server` object above. That exact symptom
// was confirmed in production (GET /socket.io/*  -> 404 on every request).
// `io.attach()` binds the same Socket.IO instance to an additional
// http.Server, so whichever port traffic actually lands on, sockets work.
const fallbackPorts = [3000, 5000, 8080].filter(p => p !== Number(PORT));
fallbackPorts.forEach(port => {
  const fallbackServer = http.createServer(app);
  io.attach(fallbackServer);
  fallbackServer.listen(port, '0.0.0.0', () => {
    console.log(`Fallback server running on port ${port}`);
  }).on('error', () => { /* ignore if already in use */ });
});

