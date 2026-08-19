import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';

const router = express.Router();


// Create a new ticket
const createTicket: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { subject, description, userId, workerId, issueType } = req.body;
    
    if (!subject || !description || (!userId && !workerId)) {
      res.status(400).json({ message: 'Missing required fields' });
      return;
    }

    const ticket = await prisma.ticket.create({
      data: {
        subject,
        description,
        issueType: issueType || 'Other',
        userId,
        workerId,
        status: 'Open',
        priority: 'Medium'
      }
    });

    res.status(201).json(ticket);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Get all tickets (for admin)
const getTickets: RequestHandler = async (req, res): Promise<void> => {
  try {
    const tickets = await prisma.ticket.findMany({
      include: {
        user: {
          select: { name: true, email: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(tickets);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Update ticket status (for admin)
const updateTicket: RequestHandler = async (req, res): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { status } = req.body;

    const ticket = await prisma.ticket.update({
      where: { id },
      data: { status }
    });

    res.json(ticket);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Get tickets for a specific user
const getUserTickets: RequestHandler = async (req, res): Promise<void> => {
  try {
    const userId = req.params.userId as string;
    const tickets = await prisma.ticket.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    });
    res.json(tickets);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Get tickets for a specific worker
const getWorkerTickets: RequestHandler = async (req, res): Promise<void> => {
  try {
    const workerId = req.params.workerId as string;
    const tickets = await prisma.ticket.findMany({
      where: { workerId },
      orderBy: { createdAt: 'desc' }
    });
    res.json(tickets);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

router.post('/', createTicket);
router.get('/', getTickets);
router.get('/user/:userId', getUserTickets);
router.get('/worker/:workerId', getWorkerTickets);
router.patch('/:id', updateTicket);

export default router;
