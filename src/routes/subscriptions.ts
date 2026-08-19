import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';

const router = express.Router();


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
router.post('/', createSubscription);
router.put('/:id', updateSubscription);
router.delete('/:id', deleteSubscription);

export default router;
