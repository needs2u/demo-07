import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { BOOKING_PAYMENT } from '../lib/razorpayOrders';
import { authenticateToken, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P } from '../lib/adminPages';


const router = express.Router();

// Was completely unauthenticated — every user's name and every
// transaction amount on the platform, readable by anyone with the URL.
function requireFinanceRead(req: Request, res: Response, next: () => void) {
  authenticateToken(req as AuthRequest, res, () => requirePermission(P.payments)(req as AuthRequest, res, next));
}

const getPayments: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    // Completed bookings (Service Payments) and transactions (Wallet
    // Recharges, etc.) at once, then the names they need at once: each query
    // is a round trip to the database, which in production is far from the
    // server, and these ran one after another, fetching whole customer and
    // partner records to show a name.
    const [completedBookings, transactions] = await Promise.all([
      prisma.booking.findMany({
        where: { status: 'Completed' },
        select: { id: true, userId: true, paymentMethod: true, totalAmount: true, status: true, createdAt: true },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.transaction.findMany({
        // Bills paid online are listed through their booking above.
        where: { type: { not: BOOKING_PAYMENT } },
        select: { id: true, userId: true, workerId: true, title: true, type: true, amount: true, status: true, createdAt: true },
        orderBy: { createdAt: 'desc' }
      }),
    ]);
    const userIds = [...new Set([...completedBookings.map(b => b.userId), ...transactions.map(t => t.userId)].filter(Boolean))] as string[];
    const workerIds = [...new Set(transactions.map(t => t.workerId).filter(Boolean))] as string[];
    const [users, workers] = await Promise.all([
      prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } }),
      prisma.worker.findMany({ where: { id: { in: workerIds } }, select: { id: true, name: true } }),
    ]);
    const userMap = new Map(users.map(u => [u.id, u.name]));
    const workerMap = new Map(workers.map(w => [w.id, w.name]));

    // Map bookings to unified payment format
    const bookingPayments = completedBookings.map(b => ({
      id: b.id,
      type: 'Service Payment',
      user: userMap.get(b.userId) || 'Customer',
      method: b.paymentMethod || 'UPI',
      amount: b.totalAmount,
      status: b.status,
      date: b.createdAt
    }));

    // Map transactions to unified payment format
    const transactionPayments = transactions.map(t => ({
      id: t.id,
      type: t.title || 'Wallet Recharge',
      // The real Transaction.type enum ('earning' | 'payout' | 'recharge'
      // etc.) — kept separate from the display `type` above (which is
      // actually the human-readable title) so callers that need to filter
      // by kind (e.g. admin's payout history) don't have to pattern-match
      // on title text.
      txType: t.type,
      user: t.userId ? userMap.get(t.userId) || 'Customer' : ((t.workerId && workerMap.get(t.workerId)) || 'Partner'),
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

router.get('/', requireFinanceRead as RequestHandler, getPayments as RequestHandler);

export default router;
