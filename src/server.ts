import express, { Request, Response } from 'express';
import http from 'http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import cors from 'cors';
import dotenv from 'dotenv';
import prisma from './prismaClient';



// Import Routes
import authRoutes from './routes/auth';
import categoryRoutes from './routes/categories';
import workerRoutes from './routes/workers';
import bookingRoutes from './routes/bookings';
import walletRoutes from './routes/wallet';
import statsRoutes from './routes/stats';
import usersRoutes from './routes/users';
import chatRoutes from './routes/chat';
import ticketsRoutes from './routes/tickets';
import notificationRoutes from './routes/notifications';
import paymentRoutes from './routes/payments';
import rolesRoutes from './routes/roles';
import adminUsersRoutes from './routes/adminUsers';
import subscriptionsRoutes from './routes/subscriptions';
import companiesRoutes from './routes/companies';
import propertiesRoutes from './routes/properties';
import favoritesRoutes from './routes/favorites';
import b2bRoutes from './routes/b2b';
import voiceRoutes from './routes/voice';
import razorpayRoutes from './routes/razorpay';
import couponsRoutes from './routes/coupons';
import settingsRoutes from './routes/settings';
import milestonesRoutes from './routes/milestones';
import payoutRoutes from './routes/payouts';
import cartRoutes from './routes/cart';
import translateRoutes from './routes/translate';
import accountDeletionRoutes from './routes/accountDeletion';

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

io.on('connection', (socket) => {
  console.log('Worker/Client connected to socket:', socket.id);
  socket.on('disconnect', () => {
    console.log('Worker/Client disconnected:', socket.id);
  });
});

app.enable('trust proxy');
app.set('io', io);
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

app.use((req, res, next) => {
  // Trigger auto-reload after prisma generation
  console.log(`[API REQUEST] ${req.method} ${req.url}`);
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
app.use('/api/wallet', walletRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/tickets', ticketsRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/roles', rolesRoutes);
app.use('/api/admins', adminUsersRoutes);
app.use('/api/subscriptions', subscriptionsRoutes);
app.use('/api/companies', companiesRoutes);
app.use('/api/properties', propertiesRoutes);
app.use('/api/favorites', favoritesRoutes);
app.use('/api/b2b', b2bRoutes);
app.use('/api/voice', voiceRoutes);
app.use('/api/razorpay', razorpayRoutes);
app.use('/api/coupons', couponsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/milestones', milestonesRoutes);
app.use('/api/payouts', payoutRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/translate', translateRoutes);
app.use('/api/account-deletion', accountDeletionRoutes);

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
  console.log(`Socket connected: ${socket.id}`);

  // -------------------------
  // Live Tracking
  // -------------------------
  socket.on('join_tracking_room', (bookingId: string) => {
    socket.join(`tracking_${bookingId}`);
    console.log(`Socket ${socket.id} joined tracking room: tracking_${bookingId}`);
  });

  socket.on('join_admin_room', () => {
    socket.join('admin_ops');
    console.log(`Socket ${socket.id} joined admin room`);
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

  // -------------------------
  // In-App Calling (Twilio Voice signaling)
  //
  // Twilio's Voice SDK only pushes an incoming call to a Device that is
  // already registered with the right identity. Since neither app keeps
  // call.html loaded in the background, the caller's app announces the call
  // over this socket first so the callee's app can open its InAppCallScreen
  // (which registers a Twilio Device) in time to receive the real call.
  // Clients compute the exact destination room themselves (e.g. `worker_<id>`
  // or `user_<id>`) and send it as `targetRoom`; we just relay to it.
  // -------------------------
  socket.on('join_room', (room: string) => {
    if (room && typeof room === 'string') {
      socket.join(room);
    }
  });

  const relayIncomingCall = (data: any) => {
    if (!data || !data.targetRoom || typeof data.targetRoom !== 'string') return;
    io.to(data.targetRoom).emit('incoming_call', data);
  };
  socket.on('incoming_call', relayIncomingCall);
  socket.on('call_user', relayIncomingCall);
  socket.on('start_call', relayIncomingCall);

  // -------------------------
  // Support Chat
  // -------------------------
  socket.on('join_support_room', (data: { userId?: string, workerId?: string }) => {
    const roomId = data.userId ? `support_${data.userId}` : `support_worker_${data.workerId}`;
    socket.join(roomId);
    console.log(`Socket ${socket.id} joined support room: ${roomId}`);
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
    console.log(`Socket ${socket.id} joined booking chat: booking_chat_${bookingId}`);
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
    console.log(`Socket ${socket.id} joined property chat: property_chat_${chatId}`);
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
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

// Auto-expire bookings that sat Pending (no worker accepted) past the
// timeout, and actually tell both sides — the previous version here did a
// bulk updateMany with zero notification, so a customer whose request timed
// out just saw it go silently stale, and any worker still seeing it in their
// available-jobs list / IncomingJobModal never had it removed.
const PENDING_TIMEOUT_MS = 10 * 60 * 1000; // 10 mins
const EXPIRY_REASON = 'No worker accepted this request in time.';

setInterval(async () => {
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
setInterval(async () => {
  try {
    const now = new Date();

    const usersDue = await prisma.user.findMany({
      where: { isDeleted: true, permanentDeleteAt: { lte: now } },
      select: { id: true }
    });
    for (const u of usersDue) {
      try {
        const [bookingCount, propertyCount, chatCount, businessCount] = await Promise.all([
          prisma.booking.count({ where: { OR: [{ userId: u.id }, { propertyOwnerId: u.id }] } }),
          prisma.property.count({ where: { ownerId: u.id } }),
          prisma.propertyChat.count({ where: { OR: [{ enquirerId: u.id }, { ownerId: u.id }] } }),
          prisma.b2BBusiness.count({ where: { userId: u.id } }),
        ]);
        if (bookingCount || propertyCount || chatCount || businessCount) {
          console.warn(
            `Deferring permanent purge of user ${u.id}: still has ${bookingCount} booking(s), ` +
            `${propertyCount} propert(y/ies), ${chatCount} property chat(s), ${businessCount} B2B business(es) — ` +
            `needs manual admin review before this can be safely deleted.`
          );
          continue;
        }
        await prisma.$transaction([
          prisma.ticket.deleteMany({ where: { userId: u.id } }),
          prisma.message.deleteMany({ where: { userId: u.id } }),
          prisma.notification.deleteMany({ where: { userId: u.id } }),
          prisma.userMilestone.deleteMany({ where: { userId: u.id } }),
          prisma.deletedAccount.deleteMany({ where: { accountType: 'user', originalAccountId: u.id } }),
          prisma.user.delete({ where: { id: u.id } }),
        ]);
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
        const [bookingCount, transactionCount] = await Promise.all([
          prisma.booking.count({ where: { workerId: w.id } }),
          prisma.transaction.count({ where: { workerId: w.id } }),
        ]);
        if (bookingCount || transactionCount) {
          console.warn(
            `Deferring permanent purge of worker ${w.id}: still has ${bookingCount} booking(s), ` +
            `${transactionCount} transaction(s) — needs manual admin review before this can be safely deleted.`
          );
          continue;
        }
        await prisma.$transaction([
          prisma.ticket.deleteMany({ where: { workerId: w.id } }),
          prisma.message.deleteMany({ where: { workerId: w.id } }),
          prisma.notification.deleteMany({ where: { workerId: w.id } }),
          prisma.vehicle.deleteMany({ where: { workerId: w.id } }),
          prisma.workerKYC.deleteMany({ where: { workerId: w.id } }),
          prisma.workerBankInfo.deleteMany({ where: { workerId: w.id } }),
          prisma.deletedAccount.deleteMany({ where: { accountType: 'worker', originalAccountId: w.id } }),
          prisma.worker.delete({ where: { id: w.id } }),
        ]);
        console.log(`Permanently deleted worker account ${w.id} (30-day soft-delete window elapsed)`);
      } catch (err) {
        console.error(`Failed to permanently delete worker ${w.id}:`, err);
      }
    }
  } catch (error) {
    console.error('Error running account-purge sweep:', error);
  }
}, ACCOUNT_PURGE_INTERVAL_MS);

server.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});

// Fallback servers to catch misrouted Railway traffic
const fallbackPorts = [3000, 5000, 8080].filter(p => p !== Number(PORT));
fallbackPorts.forEach(port => {
  const fallbackServer = http.createServer(app);
  fallbackServer.listen(port, '0.0.0.0', () => {
    console.log(`Fallback server running on port ${port}`);
  }).on('error', () => { /* ignore if already in use */ });
});

