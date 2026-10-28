import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { Prisma, type Message } from '@prisma/client';
import { authenticateToken, requirePermission, adminHasPage, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P, BOOKING_PAGES } from '../lib/adminPages';

const router = express.Router();

// Support Chat page.
function requireAdminAuth(req: Request, res: Response, next: () => void) {
  authenticateToken(req as AuthRequest, res, () => requirePermission(P.support)(req as AuthRequest, res, next));
}


// Get chat history for a specific user
const getChatHistory: RequestHandler = async (req, res): Promise<void> => {
  try {
    const userId = req.params.userId as string;
    const { type } = req.query;

    let messages;
    if (type === 'worker') {
      messages = await prisma.message.findMany({
        where: { workerId: userId },
        orderBy: { createdAt: 'asc' },
      });
    } else {
      messages = await prisma.message.findMany({
        where: { userId },
        orderBy: { createdAt: 'asc' },
      });
    }
    
    res.json(messages);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Get list of users who have chat history (for Admin Portal)
// Everyone's latest message, for the preview, in one query: as a nested
// `take: 1` it was one round trip to the database for each person, one after
// another. Columns are Prisma's own field list, so rows look like findMany's.
const latestMessages = (by: 'userId' | 'workerId') => {
  const columns = Prisma.join(Object.values(Prisma.MessageScalarFieldEnum).map((f) => Prisma.raw(`"${f}"`)));
  const key = Prisma.raw(`"${by}"`);
  return prisma.$queryRaw<Message[]>`
    SELECT DISTINCT ON (${key}) ${columns} FROM "Message"
    WHERE ${key} IS NOT NULL
    ORDER BY ${key}, "createdAt" DESC`;
};

const getChatUsers: RequestHandler = async (req, res): Promise<void> => {
  try {
    const [userRows, workerRows, userMessages, workerMessages] = await Promise.all([
      prisma.user.findMany({
        where: {
          messages: {
            some: {} // Has at least one message
          }
        },
        select: { id: true, name: true, email: true },
        orderBy: { updatedAt: 'desc' }
      }),
      prisma.worker.findMany({
        where: {
          messages: {
            some: {}
          }
        },
        select: { id: true, name: true, email: true },
        orderBy: { updatedAt: 'desc' }
      }),
      latestMessages('userId'),
      latestMessages('workerId'),
    ]);
    const latestOfUser = new Map(userMessages.map((m) => [m.userId, m]));
    const latestOfWorker = new Map(workerMessages.map((m) => [m.workerId, m]));
    const users = userRows.map((u) => ({ ...u, messages: latestOfUser.has(u.id) ? [latestOfUser.get(u.id)!] : [] }));
    const workers = workerRows.map((w) => ({ ...w, messages: latestOfWorker.has(w.id) ? [latestOfWorker.get(w.id)!] : [] }));

    res.json({ users, workers });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Get booking chat history
const getBookingChatHistory: RequestHandler = async (req, res): Promise<void> => {
  try {
    const bookingId = req.params.bookingId as string;
    // The booking's customer, partner or property owner, or a Bookings or
    // Support admin. Any signed-in account could read any booking's chat.
    const user = (req as AuthRequest).user;
    const booking = await prisma.booking.findUnique({ where: { id: bookingId }, select: { userId: true, workerId: true, propertyOwnerId: true } });
    const allowed = !!booking && !!user && (
      user.role === 'admin'
        ? await adminHasPage(req as AuthRequest, [...BOOKING_PAGES, P.support, P.liveOps])
        : [booking.userId, booking.workerId, booking.propertyOwnerId].includes(user.id)
    );
    if (!allowed) {
      res.status(booking ? 403 : 404).json({ message: booking ? 'Forbidden' : 'Booking not found' });
      return;
    }

    const messages = await prisma.bookingMessage.findMany({
      where: { bookingId },
      orderBy: { createdAt: 'asc' },
    });
    
    res.json(messages);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// --- PROPERTY CHAT ROUTES ---

// Get all property chats for a specific user (either as enquirer or owner)
const getPropertyChats: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.params.userId as string;
    if (req.user?.role !== 'admin' && req.user?.id !== userId) {
      res.status(403).json({ message: 'You can only view your own chats' });
      return;
    }
    const chats = await prisma.propertyChat.findMany({
      where: {
        OR: [
          { enquirerId: userId },
          { ownerId: userId }
        ]
      },
      include: {
        property: { select: { id: true, title: true, images: true } },
        enquirer: { select: { id: true, name: true, email: true } },
        owner: { select: { id: true, name: true, email: true } },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      },
      orderBy: { updatedAt: 'desc' }
    });
    res.json(chats);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Get messages for a specific property chat
const getPropertyChatMessages: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const chatId = req.params.chatId as string;
    const chat = await prisma.propertyChat.findUnique({ where: { id: chatId } });
    if (!chat) {
      res.status(404).json({ message: 'Chat not found' });
      return;
    }
    const isParticipant = req.user?.id === chat.enquirerId || req.user?.id === chat.ownerId;
    if (req.user?.role !== 'admin' && !isParticipant) {
      res.status(403).json({ message: 'You are not part of this chat' });
      return;
    }

    const messages = await prisma.propertyMessage.findMany({
      where: { chatId },
      orderBy: { createdAt: 'asc' },
    });
    res.json(messages);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Start or get existing property chat. enquirerId/ownerId are derived
// server-side from the authenticated requester and the property's real
// owner, never trusted from the request body — otherwise anyone could
// create a chat that impersonates either party, or one that never
// actually reaches the real owner.
const startPropertyChat: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { propertyId } = req.body;
    if (!propertyId || !req.user?.id) {
      res.status(400).json({ message: 'propertyId is required' });
      return;
    }

    const property = await prisma.property.findUnique({ where: { id: propertyId }, select: { ownerId: true, postedByAgent: true } });
    if (!property) {
      res.status(404).json({ message: 'Property not found' });
      return;
    }

    // Agent-posted listings have no real point of contact on the other
    // end — ownerId is the agent's own account, not someone who should be
    // fielding customer enquiries about this specific property.
    if (property.postedByAgent) {
      res.status(403).json({ message: 'Chat is not available for this listing.' });
      return;
    }

    const enquirerId = req.user.id;
    const ownerId = property.ownerId;
    if (enquirerId === ownerId) {
      res.status(400).json({ message: 'You cannot chat with yourself about your own property' });
      return;
    }

    // Same rule as owner-contact visibility (redactOwnerContact in
    // properties.ts): chat only opens once this customer has an actual
    // paid visit booking for this property — enforced here too, not just
    // hidden client-side, otherwise a direct API call bypasses it entirely.
    if (req.user.role !== 'admin') {
      const paidBooking = await prisma.booking.findFirst({
        where: { userId: enquirerId, propertyId, paymentStatus: 'Paid' },
        select: { id: true }
      });
      if (!paidBooking) {
        res.status(403).json({ message: 'Schedule and pay for a visit before contacting the owner.' });
        return;
      }
    }

    let chat = await prisma.propertyChat.findFirst({
      where: { propertyId, enquirerId, ownerId }
    });

    if (!chat) {
      chat = await prisma.propertyChat.create({
        data: { propertyId, enquirerId, ownerId }
      });
    }

    res.json(chat);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Send a property chat message over REST — same persistence + real-time
// broadcast as the 'send_property_message' socket event (server.ts), for
// callers that can't rely on holding a live socket connection open (e.g. a
// one-shot form submission) or as a fallback if the socket is down.
// senderId comes from the authenticated requester, never the request body —
// otherwise anyone could post messages impersonating either party.
const sendPropertyMessage: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { chatId, text } = req.body;
    const senderId = req.user?.id;
    if (!chatId || !senderId || !text) {
      res.status(400).json({ message: 'chatId and text are required' });
      return;
    }

    const chat = await prisma.propertyChat.findUnique({ where: { id: chatId } });
    if (!chat) {
      res.status(404).json({ message: 'Chat not found' });
      return;
    }
    if (senderId !== chat.enquirerId && senderId !== chat.ownerId) {
      res.status(403).json({ message: 'You are not part of this chat' });
      return;
    }

    const newMessage = await prisma.propertyMessage.create({
      data: { chatId, senderId, text }
    });

    await prisma.propertyChat.update({
      where: { id: chatId },
      data: { updatedAt: new Date() }
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`property_chat_${chatId}`).emit('receive_property_message', newMessage);
    }

    res.status(201).json(newMessage);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// /history/:userId and /users back the admin support-chat page and
// previously had no auth at all — anyone could read any customer's full
// message history, or every customer's name/email/latest message. /booking
// chat now at least requires a logged-in caller instead of being fully
// public.
router.get('/history/:userId', requireAdminAuth, getChatHistory);
router.get('/booking/:bookingId', authenticateToken as RequestHandler, getBookingChatHistory);
router.get('/users', requireAdminAuth, getChatUsers);

router.get('/property/user/:userId', authenticateToken as RequestHandler, getPropertyChats);
router.get('/property/messages/:chatId', authenticateToken as RequestHandler, getPropertyChatMessages);
router.post('/property/start', authenticateToken as RequestHandler, startPropertyChat);
router.post('/property/send', authenticateToken as RequestHandler, sendPropertyMessage);

export default router;
