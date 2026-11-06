import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P } from '../lib/adminPages';
import { notifyUser } from '../lib/b2b';
import { loadEntitlements } from '../lib/b2bPlans';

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


const PRIORITIES = ['Low', 'Normal', 'Medium', 'High', 'Urgent'];
const STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed'];

// A short optional text field from the form: trimmed, capped, or null.
const optionalText = (value: unknown, max: number): string | null => {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text ? text.slice(0, max) : null;
};

// Create a new ticket
const createTicket: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { subject, description, userId, workerId, issueType, priority } = req.body;
    
    if (!subject || !description || (!userId && !workerId)) {
      res.status(400).json({ message: 'Missing required fields' });
      return;
    }

    // Priority Support: a ticket from the owner of a business whose package
    // includes it goes to the front of the queue (admin: Support).
    let wanted = PRIORITIES.includes(priority) ? priority : 'Medium';
    if (userId && wanted !== 'Urgent') {
      const [owned, entitlements] = await Promise.all([
        prisma.b2BBusiness.findMany({ where: { userId, archivedAt: null }, select: { id: true } }),
        loadEntitlements(),
      ]);
      if (owned.some((b) => entitlements.get(b.id).features.prioritySupport?.enabled)) wanted = 'High';
    }

    const ticket = await prisma.ticket.create({
      data: {
        subject,
        description,
        issueType: issueType || 'Other',
        userId,
        workerId,
        status: 'Open',
        // Apps that send no priority (the in-booking support form, the
        // partner app) keep the old default.
        priority: wanted,
        category: optionalText(req.body.category, 120),
        subcategory: optionalText(req.body.subcategory, 120),
        subService: optionalText(req.body.subService, 120),
        bookingId: optionalText(req.body.bookingId, 64),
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
    // The tickets, their customers and their partners are read at once:
    // `include` read them one after the other, each a round trip to the
    // database, and Emergency asks for this list every 5 seconds.
    const [rows, users, workers] = await Promise.all([
      prisma.ticket.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.user.findMany({ where: { tickets: { some: {} } }, select: { id: true, name: true, email: true, phone: true } }),
      prisma.worker.findMany({ where: { tickets: { some: {} } }, select: { id: true, name: true, phone: true } }),
    ]);
    const userById = new Map(users.map(({ id, ...u }) => [id, u]));
    const workerById = new Map(workers.map(({ id, ...w }) => [id, w]));
    const tickets = rows.map(t => ({
      ...t,
      user: (t.userId && userById.get(t.userId)) || null,
      worker: (t.workerId && workerById.get(t.workerId)) || null,
    }));
    res.json(tickets);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Update a ticket's status, priority or support reply (for admin)
const updateTicket: RequestHandler = async (req, res): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { status, priority, adminResponse } = req.body;

    const data: { status?: string; priority?: string; adminResponse?: string | null } = {};
    if (status !== undefined) {
      if (!STATUSES.includes(status)) {
        res.status(400).json({ message: 'Unknown status' });
        return;
      }
      data.status = status;
    }
    if (priority !== undefined) {
      if (!PRIORITIES.includes(priority)) {
        res.status(400).json({ message: 'Unknown priority' });
        return;
      }
      data.priority = priority;
    }
    if (adminResponse !== undefined) data.adminResponse = optionalText(adminResponse, 2000);
    if (Object.keys(data).length === 0) {
      res.status(400).json({ message: 'Nothing to update' });
      return;
    }

    const before = await prisma.ticket.findUnique({ where: { id } });
    if (!before) {
      res.status(404).json({ message: 'Ticket not found' });
      return;
    }

    const ticket = await prisma.ticket.update({
      where: { id },
      data
    });

    // Tell the customer when support replies or the status moves.
    const ref = `#${ticket.id.substring(0, 8).toUpperCase()}`;
    const replied = !!ticket.adminResponse && ticket.adminResponse !== before.adminResponse;
    if (replied) {
      await notifyUser(ticket.userId, 'Support replied to your ticket', `${ref}: ${ticket.adminResponse!.slice(0, 140)}`, { type: 'ticket', ticketId: ticket.id });
    } else if (ticket.status !== before.status) {
      await notifyUser(ticket.userId, 'Ticket update', `Your ticket ${ref} is now ${ticket.status}.`, { type: 'ticket', ticketId: ticket.id });
    }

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
