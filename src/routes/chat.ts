import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';

const router = express.Router();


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
const getChatUsers: RequestHandler = async (req, res): Promise<void> => {
  try {
    const users = await prisma.user.findMany({
      where: {
        messages: {
          some: {} // Has at least one message
        }
      },
      select: {
        id: true,
        name: true,
        email: true,
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1, // Get the latest message for preview
        }
      },
      orderBy: { updatedAt: 'desc' }
    });

    const workers = await prisma.worker.findMany({
      where: {
        messages: {
          some: {}
        }
      },
      select: {
        id: true,
        name: true,
        email: true,
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        }
      },
      orderBy: { updatedAt: 'desc' }
    });

    res.json({ users, workers });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Get booking chat history
const getBookingChatHistory: RequestHandler = async (req, res): Promise<void> => {
  try {
    const bookingId = req.params.bookingId as string;
    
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
const getPropertyChats: RequestHandler = async (req, res): Promise<void> => {
  try {
    const userId = req.params.userId as string;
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
const getPropertyChatMessages: RequestHandler = async (req, res): Promise<void> => {
  try {
    const chatId = req.params.chatId as string;
    const messages = await prisma.propertyMessage.findMany({
      where: { chatId },
      orderBy: { createdAt: 'asc' },
    });
    res.json(messages);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Start or get existing property chat
const startPropertyChat: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { propertyId, enquirerId, ownerId } = req.body;

    // Check if chat already exists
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
const sendPropertyMessage: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { chatId, senderId, text } = req.body;
    if (!chatId || !senderId || !text) {
      res.status(400).json({ message: 'chatId, senderId and text are required' });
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

router.get('/history/:userId', getChatHistory);
router.get('/booking/:bookingId', getBookingChatHistory);
router.get('/users', getChatUsers);

router.get('/property/user/:userId', getPropertyChats);
router.get('/property/messages/:chatId', getPropertyChatMessages);
router.post('/property/start', startPropertyChat);
router.post('/property/send', sendPropertyMessage);

export default router;
