import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P, BOOKING_PAGES } from '../lib/adminPages';

const router = express.Router();

// Create/update/delete had NO auth at all — anyone, logged in or not, could
// create, edit, or delete subscription plans. GET stays public (the
// customer app's Subscriptions screen reads this with no login).
const requireSettingsWrite = (req: Request, res: Response, next: () => void) => {
  authenticateToken(req as AuthRequest, res, () => requirePermission(P.subscriptions)(req as AuthRequest, res, next));
};


const getSubscriptions: RequestHandler = async (req, res): Promise<void> => {
  try {
    const plans = await prisma.subscriptionPlan.findMany({
      orderBy: { createdAt: 'desc' }
    });
    res.json(plans);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

const createSubscription: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { name, price, status } = req.body;
    const plan = await prisma.subscriptionPlan.create({
      data: {
        name,
        price,
        status: status || 'Active',
      }
    });
    res.json(plan);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

const updateSubscription: RequestHandler = async (req, res): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { name, price, status } = req.body;
    const plan = await prisma.subscriptionPlan.update({
      where: { id },
      data: {
        name,
        price,
        status
      }
    });
    res.json(plan);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

const deleteSubscription: RequestHandler = async (req, res): Promise<void> => {
  try {
    const id = req.params.id as string;
    await prisma.subscriptionPlan.delete({ where: { id } });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

router.get('/', getSubscriptions);
router.post('/', requireSettingsWrite, createSubscription);
router.put('/:id', requireSettingsWrite, updateSubscription);
router.delete('/:id', requireSettingsWrite, deleteSubscription);

export default router;
