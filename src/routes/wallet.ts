import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, AuthRequest } from '../middleware/auth';


const router = express.Router();

const getTransactions: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }
    const transactions = await prisma.transaction.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' }
    });
    res.json(transactions.map(t => ({ ...t, _id: t.id })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const addFunds: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { amount } = req.body;
    if (amount <= 0) {
      res.status(400).json({ message: 'Amount must be greater than zero' });
      return;
    }
    
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    // Add transaction and update balance atomically
    const [transaction, user] = await prisma.$transaction([
      prisma.transaction.create({
        data: {
          userId: req.user.id,
          title: 'Wallet Recharge',
          amount,
          type: 'credit',
          status: 'Success'
        }
      }),
      prisma.user.update({
        where: { id: req.user.id },
        data: { walletBalance: { increment: amount } }
      })
    ]);

    res.status(200).json({ transaction: { ...transaction, _id: transaction.id }, walletBalance: user.walletBalance });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

router.use(authenticateToken as RequestHandler);
router.get('/transactions', getTransactions as RequestHandler);
router.post('/add-funds', addFunds as RequestHandler);

export default router;
