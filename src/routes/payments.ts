import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';


const router = express.Router();

const getPayments: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    // Fetch all completed bookings (Service Payments)
    const completedBookings = await prisma.booking.findMany({
      where: { status: 'Completed' },
      include: {
        user: true,
        worker: true
      },
      orderBy: { createdAt: 'desc' }
    });

    // Fetch all transactions (Wallet Recharges, etc.)
    const transactions = await prisma.transaction.findMany({
      include: {
        worker: true
      },
      orderBy: { createdAt: 'desc' }
    });

    // Map bookings to unified payment format
    const bookingPayments = completedBookings.map(b => ({
      id: b.id,
      type: 'Service Payment',
      user: b.user?.name || 'Customer',
      method: (b as any).paymentMethod || 'UPI',
      amount: b.totalAmount,
      status: b.status,
      date: b.createdAt
    }));

    // Map transactions to unified payment format
    const userIds = transactions.map(t => t.userId).filter(Boolean) as string[];
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } }
    });
    const userMap = new Map(users.map(u => [u.id, u.name]));

    const transactionPayments = transactions.map(t => ({
      id: t.id,
      type: t.title || 'Wallet Recharge',
      user: t.userId ? userMap.get(t.userId) || 'Customer' : (t.worker?.name || 'Partner'),
      method: 'Online',
      amount: t.amount,
      status: t.status,
      date: t.createdAt
    }));

    // Combine and sort by date descending
    const allPayments = [...bookingPayments, ...transactionPayments].sort((a, b) => b.date.getTime() - a.date.getTime());

    res.json(allPayments);
  } catch (error) {
    console.error('Error fetching payments:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

router.get('/', getPayments as RequestHandler);

export default router;
