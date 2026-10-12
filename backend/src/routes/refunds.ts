import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P } from '../lib/adminPages';
import { notifyUser } from '../lib/b2b';
import { REFUND_STATUSES } from '../lib/refunds';
import { dayBoundary } from './payouts';

// Refunds for the admin Payments page: the list for a period (also what the
// calendar and the downloaded file are built from), and marking them. How a
// refund comes to exist is in lib/refunds.ts.
const router = express.Router();

function requireFinanceAuth(req: Request, res: Response, next: () => void) {
  authenticateToken(req as AuthRequest, res, () => requirePermission(P.payments)(req as AuthRequest, res, next));
}

const statusOf = (status: string | null | undefined): string =>
  REFUND_STATUSES.includes(String(status)) ? String(status) : 'Pending';

const listRefunds: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const from = dayBoundary(req.query.from, false);
    const to = dayBoundary(req.query.to, true);
    const rows = await prisma.transaction.findMany({
      where: {
        category: 'refund',
        ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 5000,
    });

    const userIds = Array.from(new Set(rows.map((r) => r.userId).filter(Boolean))) as string[];
    const users = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true, phone: true, email: true } });
    const userById = new Map(users.map((u) => [u.id, u]));

    const wanted = typeof req.query.status === 'string' && req.query.status !== 'All' ? req.query.status : null;
    const refunds = rows.map((t) => {
      const saved: any = t.details || {};
      const user = t.userId ? userById.get(t.userId) : undefined;
      return {
        id: t.id,
        bookingId: t.bookingId || '',
        customer: user?.name || 'Customer',
        phone: user?.phone || '',
        email: user?.email || '',
        amount: t.amount,
        status: statusOf(t.status),
        // 'wallet': returned to the customer's wallet. 'source': to be sent
        // back to the card / UPI it was paid with.
        method: saved.method === 'wallet' ? 'wallet' : 'source',
        paidWith: saved.paidWith || '',
        paymentId: saved.paymentId || '',
        requestedAt: t.createdAt,
        settledAt: t.settledAt,
        reference: t.reference || '',
        note: t.note || '',
      };
    }).filter((r) => !wanted || r.status === wanted);

    res.json({ refunds });
  } catch (error) {
    console.error('Error listing refunds:', error);
    res.status(500).json({ message: 'Failed to load refunds' });
  }
};

// action:
//   'refunded'    sent back to the original payment method (needs a reference)
//   'wallet'      put in the customer's wallet instead, now
//   'processing'  included in a downloaded file
//   'rejected'    not to be refunded (needs a reason)
const markRefunds: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids.filter((x: unknown) => typeof x === 'string').slice(0, 2000) : [];
    const action = String(req.body?.action || '');
    const reference = typeof req.body?.reference === 'string' ? req.body.reference.trim().slice(0, 120) : '';
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 500) : '';
    const settledAt = req.body?.settledAt ? new Date(req.body.settledAt) : new Date();

    if (ids.length === 0 || !['refunded', 'wallet', 'processing', 'rejected'].includes(action)) {
      res.status(400).json({ message: 'Choose the refunds and what to do with them.' });
      return;
    }
    if (action === 'refunded' && !reference) {
      res.status(400).json({ message: 'Enter the reference for the refund.' });
      return;
    }
    if (action === 'rejected' && !note) {
      res.status(400).json({ message: 'Enter the reason the refund is rejected.' });
      return;
    }
    if (Number.isNaN(settledAt.getTime())) {
      res.status(400).json({ message: 'The refund date is not a valid date.' });
      return;
    }

    const rows = await prisma.transaction.findMany({ where: { id: { in: ids }, category: 'refund' } });
    let changed = 0;
    const skipped: { id: string; reason: string }[] = [];

    for (const row of rows) {
      const current = statusOf(row.status);
      if (current === 'Refunded' || current === 'Rejected') {
        skipped.push({ id: row.id, reason: `Already ${current}` });
        continue;
      }
      const ref = row.bookingId ? `#${row.bookingId.slice(-6).toUpperCase()}` : '';

      if (action === 'wallet') {
        // Guarded on the status it was read with, so the wallet can only be
        // credited once however many times this is pressed.
        const done = await prisma.$transaction(async (tx) => {
          const flipped = await tx.transaction.updateMany({
            where: { id: row.id, status: row.status },
            data: { status: 'Refunded', type: 'credit', settledAt, details: { ...((row.details as any) || {}), method: 'wallet' }, ...(note ? { note } : {}) },
          });
          if (flipped.count === 0 || !row.userId) return flipped.count > 0;
          await tx.user.update({ where: { id: row.userId }, data: { walletBalance: { increment: row.amount } } });
          return true;
        });
        if (done) {
          changed++;
          await notifyUser(row.userId, 'Refund added to your wallet', `₹${row.amount.toFixed(2)} for your cancelled booking ${ref} is in your wallet.`, { type: 'refund', bookingId: row.bookingId });
        } else skipped.push({ id: row.id, reason: 'Changed by someone else just now' });
        continue;
      }

      const data = action === 'refunded' ? { status: 'Refunded', reference, settledAt, ...(note ? { note } : {}) }
        : action === 'rejected' ? { status: 'Rejected', note, settledAt }
        : { status: 'Processing' };
      if (action === 'processing' && current === 'Processing') {
        skipped.push({ id: row.id, reason: 'Already Processing' });
        continue;
      }
      const flipped = await prisma.transaction.updateMany({ where: { id: row.id, status: row.status }, data });
      if (flipped.count === 0) {
        skipped.push({ id: row.id, reason: 'Changed by someone else just now' });
        continue;
      }
      changed++;
      if (action === 'refunded') {
        await notifyUser(row.userId, 'Refund sent', `₹${row.amount.toFixed(2)} for your cancelled booking ${ref} has been sent back to your original payment method.`, { type: 'refund', bookingId: row.bookingId });
      }
    }

    res.json({ success: true, changed, skipped, notFound: ids.length - rows.length });
  } catch (error) {
    console.error('Error marking refunds:', error);
    res.status(500).json({ message: 'Failed to update refunds' });
  }
};

router.get('/', requireFinanceAuth, listRefunds);
router.post('/mark', requireFinanceAuth, markRefunds);

export default router;
