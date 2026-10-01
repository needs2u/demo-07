import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requireAdmin, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P, BOOKING_PAGES } from '../lib/adminPages';
import { sendBatchExpoPushNotifications, sendExpoPushNotification, PushMessagePayload } from '../utils/push';

const router = express.Router();

// Campaigns — Notifications page (Dashboard also sends a quick broadcast).
function requireAdminAuth(req: Request, res: Response, next: () => void) {
  authenticateToken(req as AuthRequest, res, () => requirePermission(P.notifications, P.dashboard)(req as AuthRequest, res, next));
}

// The notification's own userId/workerId (a route param here) belongs to
// the caller, or the caller is an admin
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

// Template Interface
export interface NotificationTemplate {
  id: string;
  name: string;
  title: string;
  body: string;
  category: 'Offer' | 'Update' | 'Reminder' | 'Alert' | 'Promo';
  targetAudience: 'ALL' | 'CUSTOMERS' | 'WORKERS';
  icon?: string;
  imageUrl?: string;
  route?: string;
  createdAt: string;
  updatedAt: string;
}

// Helper to get templates from Setting table
const getStoredTemplates = async (): Promise<NotificationTemplate[]> => {
  try {
    const setting = await prisma.setting.findUnique({
      where: { key: 'NOTIFICATION_TEMPLATES' },
    });
    if (setting && setting.value) {
      const parsed = JSON.parse(setting.value);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
    return [];
  } catch (err) {
    console.error('Error fetching notification templates:', err);
    return [];
  }
};

const saveStoredTemplates = async (templates: NotificationTemplate[]): Promise<void> => {
  await prisma.setting.upsert({
    where: { key: 'NOTIFICATION_TEMPLATES' },
    update: { value: JSON.stringify(templates) },
    create: {
      key: 'NOTIFICATION_TEMPLATES',
      value: JSON.stringify(templates),
      description: 'Saved push notification templates for campaigns and offers',
    },
  });
};

// -------------------------------------------------------------
// USER & WORKER NOTIFICATION FETCHING / READ STATUS
// -------------------------------------------------------------

// Get all notifications for a user
const getUserNotifications: RequestHandler = async (req, res): Promise<void> => {
  try {
    const userId = req.params.userId as string;
    const notifications = await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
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
      orderBy: { createdAt: 'desc' },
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
      data: { isRead: true },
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
      data: { isRead: true },
    });
    res.json({ message: 'All notifications marked as read' });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Mark all notifications as read for a worker
const markAllAsReadForWorker: RequestHandler = async (req, res): Promise<void> => {
  try {
    const workerId = req.params.workerId as string;
    await prisma.notification.updateMany({
      where: { workerId, isRead: false },
      data: { isRead: true },
    });
    res.json({ message: 'All notifications marked as read' });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// -------------------------------------------------------------
// CAMPAIGN DISPATCH (IN-APP + REAL EXPO MOBILE PUSH)
// -------------------------------------------------------------

const createCampaign: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { title, message, channel, audience, category, imageUrl, route } = req.body;

    if (!title || !message) {
      res.status(400).json({ message: 'Title and message are required' });
      return;
    }

    const targetAudience = (audience || 'ALL').toUpperCase();
    const notificationType = (category || 'promo').toLowerCase();

    // 1. Fetch target recipients
    const shouldTargetUsers = targetAudience === 'ALL' || targetAudience === 'CUSTOMERS' || targetAudience === 'ALL ACTIVE USERS';
    const shouldTargetWorkers = targetAudience === 'ALL' || targetAudience === 'WORKERS' || targetAudience === 'ALL ACTIVE USERS';

    const [users, workers] = await Promise.all([
      shouldTargetUsers
        ? prisma.user.findMany({
            where: { isDeleted: false },
            select: { id: true, expoPushToken: true },
          })
        : Promise.resolve([]),
      shouldTargetWorkers
        ? prisma.worker.findMany({
            where: { isDeleted: false },
            select: { id: true, expoPushToken: true },
          })
        : Promise.resolve([]),
    ]);

    // 2. Create in-app notifications
    const notificationsToCreate: Array<{ title: string; message: string; type: string; userId?: string; workerId?: string }> = [];

    users.forEach((u) => {
      notificationsToCreate.push({
        title,
        message,
        type: notificationType,
        userId: u.id,
      });
    });

    workers.forEach((w) => {
      notificationsToCreate.push({
        title,
        message,
        type: notificationType,
        workerId: w.id,
      });
    });

    if (notificationsToCreate.length > 0) {
      await prisma.notification.createMany({
        data: notificationsToCreate,
      });
    }

    // 3. Collect mobile Expo push tokens and dispatch real push notifications
    const userPushMessages: PushMessagePayload[] = [];
    const workerPushMessages: PushMessagePayload[] = [];

    users.forEach((u) => {
      if (u.expoPushToken && u.expoPushToken.trim()) {
        userPushMessages.push({
          to: u.expoPushToken.trim(),
          title,
          body: message,
          sound: 'default',
          priority: 'high',
          channelId: 'default',
          data: {
            type: notificationType,
            route: route || undefined,
            imageUrl: imageUrl || undefined,
            target: 'user',
            createdAt: new Date().toISOString(),
          },
        });
      }
    });

    workers.forEach((w) => {
      if (w.expoPushToken && w.expoPushToken.trim()) {
        workerPushMessages.push({
          to: w.expoPushToken.trim(),
          title,
          body: message,
          sound: 'default',
          priority: 'high',
          channelId: 'default',
          data: {
            type: notificationType,
            route: route || undefined,
            imageUrl: imageUrl || undefined,
            target: 'worker',
            createdAt: new Date().toISOString(),
          },
        });
      }
    });

    let pushResult = { successCount: 0, failureCount: 0 };
    if (userPushMessages.length > 0) {
      const uRes = await sendBatchExpoPushNotifications(userPushMessages);
      pushResult.successCount += uRes.successCount;
      pushResult.failureCount += uRes.failureCount;
    }
    if (workerPushMessages.length > 0) {
      const wRes = await sendBatchExpoPushNotifications(workerPushMessages);
      pushResult.successCount += wRes.successCount;
      pushResult.failureCount += wRes.failureCount;
    }

    const totalAudience = users.length + workers.length;

    const newCampaign = {
      id: `CMP-${Date.now().toString().slice(-6)}`,
      name: title.trim(),
      message: message.trim(),
      channel: 'Push',
      category: (category || 'Offer').toUpperCase(),
      audience: totalAudience.toString(),
      sent: totalAudience.toString(),
      readCount: 0,
      readRate: '0.0%',
      status: 'Completed',
      createdAt: new Date().toISOString(),
    };

    try {
      const setting = await prisma.setting.findUnique({ where: { key: 'NOTIFICATION_CAMPAIGNS' } });
      const existing = setting?.value ? JSON.parse(setting.value) : [];
      if (Array.isArray(existing)) {
        existing.unshift(newCampaign);
        await prisma.setting.upsert({
          where: { key: 'NOTIFICATION_CAMPAIGNS' },
          update: { value: JSON.stringify(existing.slice(0, 50)) },
          create: {
            key: 'NOTIFICATION_CAMPAIGNS',
            value: JSON.stringify([newCampaign]),
            description: 'History of dispatched push notification campaigns',
          },
        });
      }
    } catch (saveErr) {
      console.warn('Error saving campaign to history:', saveErr);
    }

    res.status(201).json({
      success: true,
      message: 'Campaign dispatched successfully',
      campaign: newCampaign,
      audience: totalAudience,
      sent: totalAudience,
      channel: channel || 'Push',
      pushTokensFound: userPushMessages.length + workerPushMessages.length,
      pushDelivered: pushResult.successCount,
    });
  } catch (err: any) {
    console.error('Error dispatching campaign:', err);
    res.status(500).json({ message: err.message || 'Failed to dispatch campaign' });
  }
};

// Get aggregated campaigns (excludes internal system alerts like 'Listing Submitted' and includes message body)
const getCampaigns: RequestHandler = async (req, res): Promise<void> => {
  try {
    // 1. Fetch campaigns from stored history
    const setting = await prisma.setting.findUnique({ where: { key: 'NOTIFICATION_CAMPAIGNS' } });
    if (setting?.value) {
      const parsed = JSON.parse(setting.value);
      if (Array.isArray(parsed) && parsed.length > 0) {
        res.json(parsed);
        return;
      }
    }

    // 2. Fallback: Aggregate only promotional/broadcast campaign types (exclude internal 'system' and booking alerts)
    const grouped = await prisma.notification.groupBy({
      by: ['title', 'message', 'type', 'isRead'],
      where: {
        type: { in: ['offer', 'promo', 'broadcast', 'update', 'campaign'] },
      },
      _count: {
        _all: true,
      },
      _max: {
        createdAt: true,
      },
      orderBy: {
        _max: {
          createdAt: 'desc',
        },
      },
      take: 50,
    });

    const campaignMap = new Map<
      string,
      {
        title: string;
        message: string;
        category: string;
        sent: number;
        readCount: number;
        createdAt?: Date | null;
      }
    >();

    for (const g of grouped) {
      const key = `${g.title}:::${g.message}:::${g.type}`;
      const existing = campaignMap.get(key);
      const count = g._count._all || 0;
      const isRead = g.isRead;
      const latestDate = g._max.createdAt;

      if (!existing) {
        campaignMap.set(key, {
          title: g.title,
          message: g.message,
          category: g.type,
          sent: count,
          readCount: isRead ? count : 0,
          createdAt: latestDate,
        });
      } else {
        existing.sent += count;
        if (isRead) {
          existing.readCount += count;
        }
        if (latestDate && (!existing.createdAt || latestDate > existing.createdAt)) {
          existing.createdAt = latestDate;
        }
      }
    }

    const campaigns = Array.from(campaignMap.values())
      .sort((a, b) => {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return timeB - timeA;
      })
      .map((c, i) => {
        const sentCount = c.sent;
        const readCount = c.readCount;
        return {
          id: `CMP-${c.createdAt ? new Date(c.createdAt).getTime().toString().slice(-6) : i}`,
          name: c.title,
          message: c.message,
          channel: 'Push',
          category: c.category,
          audience: sentCount.toString(),
          sent: sentCount.toString(),
          readCount,
          readRate: sentCount > 0 ? ((readCount / sentCount) * 100).toFixed(1) + '%' : '0.0%',
          status: 'Completed',
          createdAt: c.createdAt,
        };
      });

    res.json(campaigns);
  } catch (err: any) {
    console.error('Error fetching campaigns:', err);
    res.status(500).json({ message: err.message || 'Failed to fetch campaigns' });
  }
};

// Get overall stats (audience counts, push token devices, etc.)
const getNotificationStats: RequestHandler = async (req, res): Promise<void> => {
  try {
    const [totalUsers, totalWorkers, usersWithPush, workersWithPush, totalNotifications, unreadCount] =
      await Promise.all([
        prisma.user.count({ where: { isDeleted: false } }).catch(() => 0),
        prisma.worker.count({ where: { isDeleted: false } }).catch(() => 0),
        prisma.user.count({ where: { isDeleted: false, expoPushToken: { not: null } } }).catch(() => 0),
        prisma.worker.count({ where: { isDeleted: false, expoPushToken: { not: null } } }).catch(() => 0),
        prisma.notification.count().catch(() => 0),
        prisma.notification.count({ where: { isRead: false } }).catch(() => 0),
      ]);

    const totalAudience = totalUsers + totalWorkers;
    const totalPushDevices = usersWithPush + workersWithPush;
    const readNotifications = Math.max(0, totalNotifications - unreadCount);
    const avgReadRate =
      totalNotifications > 0 ? ((readNotifications / totalNotifications) * 100).toFixed(1) : '0.0';

    res.json({
      totalAudience,
      totalUsers,
      totalWorkers,
      usersWithPush,
      workersWithPush,
      totalPushDevices,
      totalNotifications,
      readNotifications,
      unreadNotifications: unreadCount,
      avgReadRate: `${avgReadRate}%`,
    });
  } catch (err: any) {
    console.error('Error fetching notification stats:', err);
    res.status(500).json({ message: err.message || 'Failed to fetch stats' });
  }
};

// -------------------------------------------------------------
// TEMPLATES CRUD
// -------------------------------------------------------------

// GET all templates
const getTemplates: RequestHandler = async (req, res): Promise<void> => {
  try {
    const templates = await getStoredTemplates();
    res.json(templates);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// CREATE new template
const createTemplate: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { name, title, body, category, targetAudience, icon, imageUrl, route } = req.body;

    if (!name || !title || !body) {
      res.status(400).json({ message: 'Name, title, and body are required' });
      return;
    }

    const templates = await getStoredTemplates();

    const newTemplate: NotificationTemplate = {
      id: `tpl-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      name: name.trim(),
      title: title.trim(),
      body: body.trim(),
      category: category || 'Offer',
      targetAudience: targetAudience || 'ALL',
      icon: icon || 'Tag',
      imageUrl: imageUrl?.trim() || undefined,
      route: route?.trim() || undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    templates.unshift(newTemplate);
    await saveStoredTemplates(templates);

    res.status(201).json(newTemplate);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// UPDATE template
const updateTemplate: RequestHandler = async (req, res): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { name, title, body, category, targetAudience, icon, imageUrl, route } = req.body;

    const templates = await getStoredTemplates();
    const index = templates.findIndex((t) => t.id === id);

    if (index === -1) {
      res.status(404).json({ message: 'Template not found' });
      return;
    }

    templates[index] = {
      ...templates[index],
      name: name !== undefined ? name.trim() : templates[index].name,
      title: title !== undefined ? title.trim() : templates[index].title,
      body: body !== undefined ? body.trim() : templates[index].body,
      category: category || templates[index].category,
      targetAudience: targetAudience || templates[index].targetAudience,
      icon: icon !== undefined ? icon : templates[index].icon,
      imageUrl: imageUrl !== undefined ? imageUrl?.trim() : templates[index].imageUrl,
      route: route !== undefined ? route?.trim() : templates[index].route,
      updatedAt: new Date().toISOString(),
    };

    await saveStoredTemplates(templates);
    res.json(templates[index]);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// DELETE template
const deleteTemplate: RequestHandler = async (req, res): Promise<void> => {
  try {
    const id = req.params.id as string;
    const templates = await getStoredTemplates();
    const filtered = templates.filter((t) => t.id !== id);

    if (filtered.length === templates.length) {
      res.status(404).json({ message: 'Template not found' });
      return;
    }

    await saveStoredTemplates(filtered);
    res.json({ success: true, message: 'Template deleted successfully' });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// SEND DIRECTLY FROM TEMPLATE
const sendFromTemplate: RequestHandler = async (req, res): Promise<void> => {
  try {
    const id = req.params.id as string;
    const templates = await getStoredTemplates();
    const template = templates.find((t) => t.id === id);

    if (!template) {
      res.status(404).json({ message: 'Template not found' });
      return;
    }

    // Reuse createCampaign logic
    req.body = {
      title: template.title,
      message: template.body,
      channel: 'Push',
      audience: template.targetAudience,
      category: template.category,
      imageUrl: template.imageUrl,
      route: template.route,
    };

    await createCampaign(req, res, () => {});
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// -------------------------------------------------------------
// ROUTES REGISTRATION
// -------------------------------------------------------------

router.post('/', requireAdminAuth, createCampaign);
router.get('/campaigns', requireAdminAuth, getCampaigns);
router.get('/stats', requireAdminAuth, getNotificationStats);

// Templates CRUD routes
router.get('/templates', requireAdminAuth, getTemplates);
router.post('/templates', requireAdminAuth, createTemplate);
router.put('/templates/:id', requireAdminAuth, updateTemplate);
router.delete('/templates/:id', requireAdminAuth, deleteTemplate);
router.post('/templates/:id/send', requireAdminAuth, sendFromTemplate);

// User & Worker personal notification routes
router.get('/user/:userId', requireOwnerOrAdmin('userId'), getUserNotifications);
router.get('/worker/:workerId', requireOwnerOrAdmin('workerId'), getWorkerNotifications);
router.patch('/:id/read', authenticateToken as RequestHandler, markAsRead);
router.patch('/user/:userId/read-all', requireOwnerOrAdmin('userId'), markAllAsRead);
router.patch('/worker/:workerId/read-all', requireOwnerOrAdmin('workerId'), markAllAsReadForWorker);

export default router;
