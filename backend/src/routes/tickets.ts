import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requireAdmin, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P, BOOKING_PAGES } from '../lib/adminPages';

const router = express.Router();

// Admin ticket list/update — Emergency, Live Operations and Complaints pages.
function requireAdminAuth(req: Request, res: Response, next: () => void) {
  authenticateToken(req as AuthRequest, res, () => requirePermission(P.emergency, P.liveOps, P.complaints)(req as AuthRequest, res, next));
}

// The ticket's own userId/workerId (a route param here) belongs to the
// caller, or the caller is an admin — GET /user/:userId and
// GET /worker/:workerId previously had no auth at all, so any caller who
// knew/guessed an id could read that person's full support ticket history.
function requireOwnerOrAdmin(paramName: string) {
  return (req: Request, res: Response, next: () => void) => {
    authenticateToken(req as AuthRequest, res, () => {
      const authedReq = req as AuthRequest;
      if (authedReq.user?.role === 'admin' || authedReq.user?.id === req.params[paramName]) {
        next();
        return;
      }
      res.status(403).json({ message: 'Forbidden: not your account.' });
    });
  };
}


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

// Previously all five routes had zero auth — any caller could read every
// ticket (names/emails included), silently change a ticket's status, or
// read a specific person's ticket history by guessing their id.
router.post('/', authenticateToken as RequestHandler, createTicket);
router.get('/', requireAdminAuth, getTickets);
router.get('/user/:userId', requireOwnerOrAdmin('userId'), getUserTickets);
router.get('/worker/:workerId', requireOwnerOrAdmin('workerId'), getWorkerTickets);
router.patch('/:id', requireAdminAuth, updateTicket);

export default router;
