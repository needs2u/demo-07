import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requireAdmin, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P, BOOKING_PAGES } from '../lib/adminPages';

const router = express.Router();

// Campaigns — Notifications page (Dashboard also sends a quick broadcast).
function requireAdminAuth(req: Request, res: Response, next: () => void) {
  authenticateToken(req as AuthRequest, res, () => requirePermission(P.notifications, P.dashboard)(req as AuthRequest, res, next));
}

// The notification's own userId/workerId (a route param here) belongs to
// the caller, or the caller is an admin — GET /user/:userId, GET
// /worker/:workerId, and the two read-all routes previously had no auth at
// all, so any caller who knew/guessed an id could read or mark-read that
// person's full notification history (which includes booking details).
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


// Get all notifications for a user
const getUserNotifications: RequestHandler = async (req, res): Promise<void> => {
  try {
    const userId = req.params.userId as string;
    const notifications = await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    });
    res.json(notifications);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Get all notifications for a worker
const getWorkerNotifications: RequestHandler = async (req, res): Promise<void> => {
  try {
    const workerId = req.params.workerId as string;
    const notifications = await prisma.notification.findMany({
      where: { workerId },
      orderBy: { createdAt: 'desc' }
    });
    res.json(notifications);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Mark a specific notification as read
const markAsRead: RequestHandler = async (req, res): Promise<void> => {
  try {
    const id = req.params.id as string;
    const authedReq = req as AuthRequest;
    const existing = await prisma.notification.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ message: 'Notification not found' });
      return;
    }
    const isOwner = existing.userId === authedReq.user?.id || existing.workerId === authedReq.user?.id;
    if (authedReq.user?.role !== 'admin' && !isOwner) {
      res.status(403).json({ message: 'Forbidden: not your notification.' });
      return;
    }
    const notification = await prisma.notification.update({
      where: { id },
      data: { isRead: true }
    });
    res.json(notification);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Mark all notifications as read for a user
const markAllAsRead: RequestHandler = async (req, res): Promise<void> => {
  try {
    const userId = req.params.userId as string;
    await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true }
    });
    res.json({ message: 'All notifications marked as read' });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Mark all notifications as read for a worker — workerapp's Notifications
// screen only had a customer-facing "read-all" route to call, so its own
// "Mark all read" button only updated local state and never persisted.
const markAllAsReadForWorker: RequestHandler = async (req, res): Promise<void> => {
  try {
    const workerId = req.params.workerId as string;
    await prisma.notification.updateMany({
      where: { workerId, isRead: false },
      data: { isRead: true }
    });
    res.json({ message: 'All notifications marked as read' });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Broadcast a new notification campaign to all users
const createCampaign: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { title, message, channel, audience } = req.body;
    
    // In a real app we would use a queue and audience targeting. 
    // For this prototype, we'll fetch all users (or workers) and create notifications.
    const users = await prisma.user.findMany({ select: { id: true } });
    
    const notificationsToCreate = users.map(user => ({
      title,
      message,
      type: 'promo',
      userId: user.id
    }));

    if (notificationsToCreate.length > 0) {
      await prisma.notification.createMany({
        data: notificationsToCreate
      });
    }

    res.status(201).json({ message: 'Campaign dispatched', audience: users.length });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Get aggregated campaigns (group by title)
const getCampaigns: RequestHandler = async (req, res): Promise<void> => {
  try {
    const grouped = await prisma.notification.groupBy({
      by: ['title', 'message', 'type'],
      _count: {
        _all: true
      },
      _max: {
        createdAt: true
      },
      orderBy: {
        _max: {
          createdAt: 'desc'
        }
      }
    });

    // Was `ctr: (Math.random() * 5 + 1).toFixed(1) + "%"` — a fake number
    // re-rolled on every request, never based on anything a user did. There's
    // no click-tracking in this app (no notification links carry tracking
    // ids), but `isRead` genuinely reflects whether the user opened it, so
    // "read rate" is a real, if narrower, substitute — one extra count query
    // per campaign group (campaign lists are small/admin-only, so this is fine).
    const campaigns = await Promise.all(grouped.map(async (g, i) => {
      const readCount = await prisma.notification.count({
        where: { title: g.title, message: g.message, type: g.type, isRead: true }
      });
      const sentCount = g._count._all;
      return {
        id: `CMP-${g._max.createdAt ? new Date(g._max.createdAt).getTime().toString().slice(-6) : i}`,
        name: g.title,
        channel: "Push", // The only channel this app actually sends through — createCampaign only ever creates in-app Notification rows, regardless of what channel was requested.
        audience: sentCount.toString(),
        sent: sentCount.toString(),
        readCount,
        readRate: sentCount > 0 ? ((readCount / sentCount) * 100).toFixed(1) + "%" : "0.0%",
        status: "Completed",
        createdAt: g._max.createdAt
      };
    }));

    res.json(campaigns);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// POST / previously had no auth at all — anyone who found the API base URL
// could push arbitrary notification content to every registered user with
// a single request.
router.post('/', requireAdminAuth, createCampaign);
router.get('/campaigns', requireAdminAuth, getCampaigns);
router.get('/user/:userId', requireOwnerOrAdmin('userId'), getUserNotifications);
router.get('/worker/:workerId', requireOwnerOrAdmin('workerId'), getWorkerNotifications);
router.patch('/:id/read', authenticateToken as RequestHandler, markAsRead);
router.patch('/user/:userId/read-all', requireOwnerOrAdmin('userId'), markAllAsRead);
router.patch('/worker/:workerId/read-all', requireOwnerOrAdmin('workerId'), markAllAsReadForWorker);

export default router;
