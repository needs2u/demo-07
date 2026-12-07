// First: masks database passwords in everything logged after it.
import './lib/redactLogs';
import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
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
import rentalCostsRoutes from './routes/rentalCosts';
import companiesRoutes from './routes/companies';
import propertiesRoutes from './routes/properties';
import pgManagementRoutes from './routes/pgManagement';
import pgTenantRoutes from './routes/pgTenant';
import pgPlansRoutes from './routes/pgPlans';
import { remindEndingPgPlans } from './lib/pgPlans';
import favoritesRoutes from './routes/favorites';
import b2bRoutes from './routes/b2b';
import b2bMarketplaceRoutes from './routes/b2bMarketplace';
import b2bPlansRoutes from './routes/b2bPlans';
import { autoSetPackagesFromFile } from './lib/b2bPackagesSheet';
import payRoutes from './routes/pay';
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
import { checkJwtSecret } from './lib/jwtSecret';
import { allowTokenlessSockets, bookingRole, socketAdminHasPage, socketUser, SocketUser } from './lib/socketAuth';
import { authenticateToken, AuthRequest } from './middleware/auth';
import { ADMIN_PAGES as P } from './lib/adminPages';

dotenv.config();
checkJwtSecret();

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

// Decodes the sign-in token the apps pass at connection time
// (socket.handshake.auth.token) into socket.data.user. The connection is
// never refused; each event below checks what the sender may do (see
// lib/socketAuth.ts). A connection without a valid token can do nothing,
// unless ALLOW_OLD_APP_BUILDS is on.
io.use((socket, next) => {
  socketUser(socket.handshake.auth?.token)
    .then((user) => {
      socket.data.user = user;
      socket.data.userId = user?.id;
      socket.data.role = user?.role;
    })
    .catch(() => { socket.data.user = null; })
    .finally(() => next());
});

// Railway puts one proxy in front of the app. Trusting exactly that many
// hops makes req.ip the caller's real address; `trust proxy` = true trusted
// any X-Forwarded-For a caller sent, so per-address rate limits could be
// dodged by sending a made-up one. Set TRUST_PROXY_HOPS if another proxy
// (e.g. Cloudflare) is put in front.
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 1));
app.disable('x-powered-by');
app.set('io', io);
app.use(cors());
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Strict-Transport-Security', 'max-age=15552000');
  next();
});
// Request bodies were accepted up to 50 MB on every route, before any sign-in
// check, so a few large requests could tie up the server. Images go to
// storage first and requests carry their URLs; only the base64 image upload
// needs a larger body.
const jsonBody = express.json({ limit: '5mb' });
const largeJsonBody = express.json({ limit: '15mb' });
app.use((req, res, next) => (req.path === '/api/upload-base64' ? largeJsonBody : jsonBody)(req, res, next));
app.use(express.urlencoded({ limit: '5mb', extended: true }));
// Server errors (5xx) answer with a plain message. About a hundred handlers
// passed on the raw error (`error`, or its text as `message`), which for a
// database error spells out the query, tables and columns, and when the
// database can't be reached, its address. Other error answers (4xx) keep
// their own wording, but raw database text in them is replaced as well.
const looksInternal = (message: string) =>
  message.length > 300 || message.includes('\n')
  || /prisma|invocation|\bP\d{4}\b|ECONN|ETIMEDOUT|stack|postgres|pooler\.supabase|database server|datasource/i.test(message);
app.use((req, res, next) => {
  const json = res.json.bind(res);
  res.json = (body?: any) => {
    if (res.statusCode >= 400 && body && typeof body === 'object' && !Array.isArray(body)) {
      const serverError = res.statusCode >= 500;
      const plain = serverError ? 'Server error' : 'This could not be completed. Please check the details and try again.';
      const { error, stack, ...rest } = body;
      if (typeof rest.message === 'string' ? looksInternal(rest.message) : serverError) rest.message = plain;
      // A short `error` text of our own stays (the admin shows it); raw errors don't.
      if (!serverError && typeof error === 'string') rest.error = looksInternal(error) ? plain : error;
      return json(rest);
    }
    return json(body);
  };
  next();
});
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
app.use('/api/rental-costs', rentalCostsRoutes);
app.use('/api/companies', companiesRoutes);
app.use('/api/properties', propertiesRoutes);
app.use('/api/pg', pgManagementRoutes);
// A tenant's own PG stay (customer app: Profile → My PG).
app.use('/api/my-pg', pgTenantRoutes);
// PG Management plans: owners' Plan screen and admin's plans and subscriptions.
app.use('/api/pg-plans', pgPlansRoutes);
app.use('/api/favorites', favoritesRoutes);
app.use('/api/b2b', b2bRoutes);
// After b2bRoutes on purpose — see the note at the top of b2bMarketplace.ts.
app.use('/api/b2b', b2bMarketplaceRoutes);
app.use('/api/b2b-plans', b2bPlansRoutes);
// Online payment: Razorpay (lib/onlinePayments.ts).
app.use('/api/pay', payRoutes);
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
import { cloudStorage, contentTypeOf, publicDir as uploadsDir, putFile, readFile, syncDiskToCloud } from './lib/fileStore';

// Railway's filesystem is wiped on every redeploy, so uploads are kept in
// Supabase Storage when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set
// (lib/fileStore.ts). Without them (local development) they go to this disk:
// UPLOADS_DIR, else backend/uploads. Links stay /uploads/<name> either way.
const uploadDir = uploadsDir;
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Uploads used to need no sign-in and took any file of any size, saved under
// the extension the sender chose, so anyone could put an .html page on this
// domain or fill the disk. Now: signed-in callers only, images (and, from
// admins, PDFs and SVGs), 10 MB at most, saved with the extension of their
// type.
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const UPLOAD_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'image/heic': '.heic', 'image/heif': '.heif',
};
const ADMIN_UPLOAD_TYPES: Record<string, string> = { ...UPLOAD_TYPES, 'application/pdf': '.pdf', 'image/svg+xml': '.svg' };
const uploadTypesFor = (req: express.Request) => ((req as AuthRequest).user?.role === 'admin' ? ADMIN_UPLOAD_TYPES : UPLOAD_TYPES);
const uniqueSuffix = () => `${Date.now()}-${Math.round(Math.random() * 1E9)}`;

// Kept in memory (10 MB at most), then saved by putFile.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (req, file, cb) => cb(null, !!uploadTypesFor(req)[file.mimetype]),
});

// Serve static files from uploads. Files of any other type (left from
// before the checks above) are downloaded rather than shown, and an SVG
// cannot run scripts.
const SHOWN_INLINE = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.heic', '.heif', '.pdf']);
const uploadHeaders = (res: express.Response, filePath: string) => {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.svg') res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
  else if (!SHOWN_INLINE.has(ext)) res.setHeader('Content-Disposition', 'attachment');
};
// On this disk first (local development, and files from before Supabase).
app.use('/uploads', express.static(uploadDir, { setHeaders: uploadHeaders }));
// Then in Supabase Storage. Names never change, so they can be cached long.
app.get('/uploads/:name', async (req, res) => {
  const name = String(req.params.name);
  const body = cloudStorage() && /^[\w-]+(\.[\w-]+)*$/.test(name) ? await readFile('public', name).catch(() => null) : null;
  if (!body) {
    res.status(404).json({ message: 'File not found.' });
    return;
  }
  uploadHeaders(res, name);
  res.setHeader('Content-Type', contentTypeOf(name));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(body);
});

// Serve static files for WebView Calling
const publicDir = path.join(__dirname, '../public');
app.use('/public', express.static(publicDir));

app.post('/api/upload', authenticateToken as express.RequestHandler, (req, res) => {
  upload.single('image')(req, res, async (err: any) => {
    if (err) {
      const tooLarge = err.code === 'LIMIT_FILE_SIZE';
      res.status(tooLarge ? 413 : 400).json({ message: tooLarge ? 'The file is too large (10 MB at most).' : 'The file could not be uploaded.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ message: 'No file uploaded, or this type of file cannot be uploaded.' });
      return;
    }
    const filename = `${req.file.fieldname}-${uniqueSuffix()}${uploadTypesFor(req)[req.file.mimetype]}`;
    try {
      await putFile('public', filename, req.file.buffer, req.file.mimetype);
    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({ message: 'The file could not be saved. Please try again.' });
      return;
    }
    res.json({ url: `${req.protocol}://${req.get('host')}/uploads/${filename}` });
  });
});

// The image's type is read from its first bytes, not from the name sent.
const imageExtension = (buf: Buffer): string | null => {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return '.png';
  if (buf.length > 6 && ['GIF87a', 'GIF89a'].includes(buf.subarray(0, 6).toString('latin1'))) return '.gif';
  if (buf.length > 12 && buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return '.webp';
  if (buf.length > 12 && buf.subarray(4, 8).toString('latin1') === 'ftyp' && ['heic', 'heix', 'mif1', 'heif'].includes(buf.subarray(8, 12).toString('latin1'))) return '.heic';
  return null;
};

app.post('/api/upload-base64', authenticateToken as express.RequestHandler, async (req, res) => {
  try {
    const { image } = req.body;
    if (!image || typeof image !== 'string') {
      res.status(400).json({ message: 'No image data provided' });
      return;
    }

    // image might be prefixed with "data:image/jpeg;base64,"
    const base64Data = image.replace(/^data:image\/[\w.+-]+;base64,/, "");
    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length > MAX_UPLOAD_BYTES) {
      res.status(413).json({ message: 'The image is too large (10 MB at most).' });
      return;
    }
    const ext = imageExtension(buffer);
    if (!ext) {
      res.status(400).json({ message: 'Only JPEG, PNG, WebP, GIF or HEIC images can be uploaded.' });
      return;
    }

    const finalFilename = `base64-${uniqueSuffix()}${ext}`;
    await putFile('public', finalFilename, buffer);

    const fileUrl = `${req.protocol}://${req.get('host')}/uploads/${finalFilename}`;
    res.json({ url: fileUrl });
  } catch (error) {
    console.error('Base64 upload error:', error);
    res.status(500).json({ message: 'Error saving image' });
  }
});

// Errors no route handled (a malformed or too-large request body, ...).
// Express's own handler answers with the error's stack trace unless
// NODE_ENV is 'production'.
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) { next(err); return; }
  const status = Number(err?.status || err?.statusCode) || 500;
  if (status >= 500) console.error('Unhandled request error:', err);
  res.status(status).json({ message: status === 413 ? 'The request is too large.' : status < 500 ? 'The request could not be read.' : 'Server error' });
});

// Socket.IO for Live Tracking & Support Chat. Who may do what is checked
// per event against the sender's sign-in token (see lib/socketAuth.ts).
const MAX_MESSAGE_LENGTH = 4000;
const messageText = (text: unknown): string | null =>
  typeof text === 'string' && text.trim() ? text.slice(0, MAX_MESSAGE_LENGTH) : null;
const coordinate = (value: unknown): number | null => {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

io.on('connection', (socket) => {
  const user: SocketUser | null = socket.data.user || null;

  // The sender's part in this booking ('customer', 'partner', 'owner',
  // 'admin'), 'legacy' for a tokenless old app build while
  // ALLOW_OLD_APP_BUILDS is on, or null.
  const roleOn = async (bookingId: unknown) => {
    if (typeof bookingId !== 'string' || !bookingId) return null;
    if (user) return bookingRole(socket, bookingId);
    return allowTokenlessSockets() ? 'legacy' : null;
  };
  const isAdminWith = async (page: string) => !!user && user.role === 'admin' && (await socketAdminHasPage(user, [page]));

  // -------------------------
  // Live Tracking
  // -------------------------
  socket.on('join_tracking_room', async (bookingId: string) => {
    if (await roleOn(bookingId)) socket.join(`tracking_${bookingId}`);
  });

  // Streams every partner's live location: Live Ops admins only.
  socket.on('join_admin_room', async () => {
    if (user ? await isAdminWith(P.liveOps) : allowTokenlessSockets()) socket.join('admin_ops');
  });

  socket.on('worker_location_update', async (data: { workerId: string, bookingId: string, lat: number, lng: number }) => {
    const lat = coordinate(data?.lat), lng = coordinate(data?.lng);
    if (lat === null || lng === null) return;
    const role = await roleOn(data.bookingId);
    // Only the partner assigned to the booking (or an old tokenless build).
    if (user ? !(user.role === 'worker' && role === 'partner') : role !== 'legacy') return;
    const workerId = user ? user.id : String(data.workerId || '');
    const update = { workerId, bookingId: data.bookingId, lat, lng };

    io.to(`tracking_${data.bookingId}`).emit(`worker_location_${data.bookingId}`, update);
    // Was sent to every connected socket; only the customer tracking this
    // booking (who is in its room) listens for it.
    if (workerId) io.to(`tracking_${data.bookingId}`).emit(`location_changed_${workerId}`, update);

    // Broadcast to admin room
    io.to('admin_ops').emit('admin_worker_update', update);
  });

  socket.on('customer_location_update', async (data: { bookingId: string, lat: number, lng: number }) => {
    const lat = coordinate(data?.lat), lng = coordinate(data?.lng);
    if (lat === null || lng === null) return;
    const role = await roleOn(data.bookingId);
    if (role !== 'customer' && role !== 'legacy') return;
    io.to(`tracking_${data.bookingId}`).emit(`customer_location_${data.bookingId}`, { bookingId: data.bookingId, lat, lng });
  });

  socket.on('request_worker_location_update', async (data: { bookingId: string }) => {
    if (await roleOn(data?.bookingId)) {
      io.to(`tracking_${data.bookingId}`).emit('force_location_ping');
    }
  });

  socket.on('update_booking_status', async (data: any) => {
    if (await roleOn(data?.bookingId)) {
      io.to(`tracking_${data.bookingId}`).emit(`booking_status_updated_${data.bookingId}`, data);
    }
  });

  // A signed-in partner's or customer's own room only (worker_<id> /
  // user_<id>). Any room could be joined before, other people's chats and
  // the admin room included.
  socket.on('join_room', (room: string) => {
    if (!user || typeof room !== 'string') return;
    const own = user.role === 'worker' ? `worker_${user.id}` : user.role === 'admin' ? null : `user_${user.id}`;
    if (room === own) socket.join(room);
  });

  // -------------------------
  // Support Chat
  // -------------------------
  // A customer or partner reaches their own support conversation; Support
  // admins reach anyone's.
  const supportAccess = async (data: { userId?: string, workerId?: string }) => {
    if (!data?.userId && !data?.workerId) return false;
    if (!user) return allowTokenlessSockets();
    if (user.role === 'admin') return isAdminWith(P.support);
    if (user.role === 'worker') return !data.userId && data.workerId === user.id;
    return data.userId === user.id;
  };

  socket.on('join_support_room', async (data: { userId?: string, workerId?: string }) => {
    if (!(await supportAccess(data))) return;
    const roomId = data.userId ? `support_${data.userId}` : `support_worker_${data.workerId}`;
    socket.join(roomId);
  });

  socket.on('send_support_message', async (data: { userId?: string, workerId?: string, text: string, isUser: boolean }) => {
    try {
      const text = messageText(data?.text);
      if (!text || !(await supportAccess(data))) return;
      // Who wrote it comes from the token: a customer or partner can no
      // longer post as support (isUser: false), or into someone else's chat.
      const isUser = user ? user.role !== 'admin' : data.isUser;
      const newMessage = await prisma.message.create({
        data: {
          text,
          isUser,
          userId: data.userId || null,
          workerId: data.userId ? null : data.workerId || null,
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
  socket.on('join_booking_chat', async (bookingId: string) => {
    if (await roleOn(bookingId)) socket.join(`booking_chat_${bookingId}`);
  });

  socket.on('send_booking_message', async (data: { bookingId: string, text: string, senderId: string, senderRole: string }) => {
    try {
      const text = messageText(data?.text);
      const role = await roleOn(data?.bookingId);
      if (!text || !role) return;
      // The sender is whoever the token belongs to, with the role names the
      // apps already use ('user' for the customer, 'worker' for the partner).
      const senderId = user ? user.id : data.senderId;
      const senderRole = user ? (role === 'partner' ? 'worker' : role === 'admin' ? 'admin' : 'user') : data.senderRole;
      const newMessage = await prisma.bookingMessage.create({
        data: {
          text,
          senderId,
          senderRole,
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
  // The two people in the chat (or an admin) only.
  socket.on('join_property_chat', async (chatId: string) => {
    try {
      if (!user || typeof chatId !== 'string') return;
      const chat = await prisma.propertyChat.findUnique({ where: { id: chatId }, select: { enquirerId: true, ownerId: true } });
      if (!chat) return;
      if (user.id === chat.enquirerId || user.id === chat.ownerId || (user.role === 'admin' && await socketAdminHasPage(user, [P.properties]))) {
        socket.join(`property_chat_${chatId}`);
      }
    } catch (err) {
      console.error('Error joining property chat:', err);
    }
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

// PG Management plans and trials ending soon: the owner is reminded once.
if (process.env.DISABLE_BACKGROUND_JOBS !== 'true') {
  const remind = () => remindEndingPgPlans().catch((error) => console.error('[PG plans] Reminders failed:', error));
  setTimeout(remind, 60 * 1000);
  setInterval(remind, 3 * 60 * 60 * 1000);
}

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
// Accounts already reported as held back: the sweep retries them every hour,
// and saying so each time only fills the log. Said once per server start.
const purgeDeferralsReported = new Set<string>();
const reportPurgeDeferral = (kind: 'user' | 'worker', id: string, blockers?: string[]) => {
  if (purgeDeferralsReported.has(`${kind}:${id}`)) return;
  purgeDeferralsReported.add(`${kind}:${id}`);
  console.log(`[Account purge] Keeping deleted ${kind} ${id} for now: it still has ${blockers?.join(', ')}, which are not removed automatically. An admin can review it; this is not an error.`);
};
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
          reportPurgeDeferral('user', u.id, result.blockers);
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
          reportPurgeDeferral('worker', w.id, result.blockers);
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
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "priorityFee" DOUBLE PRECISION DEFAULT 0;`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "additionalCharges" DOUBLE PRECISION DEFAULT 0;`,
    `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "additionalChargesNote" TEXT;`,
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
  // The newer tables and columns (B2B marketplace, wallet offers,
  // card ratings, orders, ...) are listed in one place,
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
  // Needs the tables above.
  await autoSetPackagesFromFile();
};
ensureDatabaseColumns();

// Set SKIP_ROLE_MIGRATION=true for a local copy against the live database, so
// roles are only converted when the new code is actually deployed.
if (process.env.SKIP_ROLE_MIGRATION !== 'true') migrateLegacyRolePermissions();

server.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});

// Uploads: with Supabase Storage on, copy up any file still only on this disk
// (it is wiped on the next redeploy). Only adds; never deletes or replaces.
if (cloudStorage()) {
  syncDiskToCloud()
    .then((r) => r && console.log(`[Uploads] Supabase Storage: ${r.copied} copied, ${r.already} already there${r.failed ? `, ${r.failed} FAILED (see above)` : ''}.`))
    .catch((error) => console.error('[Uploads] Could not copy files to Supabase Storage:', error?.message || error));
} else if (Object.keys(process.env).some((k) => k.startsWith('RAILWAY_'))) {
  console.warn('[Uploads] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set: uploads are on this disk and are wiped on the next redeploy.');
}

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

