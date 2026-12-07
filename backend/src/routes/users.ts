import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requireAdmin, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P } from '../lib/adminPages';
import { purgeUserAccount } from '../utils/accountPurge';
import { logAudit } from '../utils/auditLog';

const router = express.Router();

// Roles this endpoint is allowed to set — deliberately not open to any
// string, so a typo or bad client payload can't grant someone 'admin' (or
// any other privileged role that isn't meant to be assignable here).
const ASSIGNABLE_ROLES = ['customer', 'agent'];

// Promote/demote a user between 'customer' and 'agent' — this is what lets
// admin actually designate real agent accounts, so their listings get the
// postedByAgent treatment in properties.ts (hidden from their own "My
// Properties", routed into admin's separate Agent-Posted section, chat
// disabled) instead of that being unreachable with no way to ever set it.
const updateUserRole: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { role } = req.body;
    if (!ASSIGNABLE_ROLES.includes(role)) {
      res.status(400).json({ message: `role must be one of: ${ASSIGNABLE_ROLES.join(', ')}` });
      return;
    }
    const user = await prisma.user.update({
      where: { id: req.params.id as string },
      data: { role },
      select: { id: true, name: true, role: true },
    });
    res.json(user);
  } catch (err: any) {
    if (err.code === 'P2025') {
      res.status(404).json({ message: 'User not found' });
      return;
    }
    res.status(500).json({ message: err.message });
  }
};


const getUsers: RequestHandler = async (req, res): Promise<void> => {
  try {
    const users = await prisma.user.findMany({
      include: {
        _count: {
          select: { bookings: true, properties: true, b2bBusinesses: true, tickets: true, pgHostels: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    // For admin portal we map properties so it expects what the DataTable uses
    const mappedUsers = users.map(u => ({
      _id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone || "N/A",
      wallet: `₹${u.walletBalance}`,
      role: u.role,
      bookings: u._count.bookings,
      createdAt: u.createdAt,
      // Was hardcoded "Active"/"Verified"/"Low"/"Hyderabad" for every user
      // regardless of the actual record. `isDeleted` is real; there's no
      // per-customer KYC or risk-scoring concept anywhere in this app (only
      // workers have KYC), and no city/address field on User at all, so
      // those three are dropped rather than faked.
      status: u.isDeleted ? "Deleted" : "Active",
      // The rest of the account, for the admin's full export (never the
      // password hash or the push token).
      avatar: u.avatar,
      walletBalance: u.walletBalance,
      rewardCoins: u.rewardCoins,
      updatedAt: u.updatedAt,
      deletedAt: u.deletedAt,
      permanentDeleteAt: u.permanentDeleteAt,
      rentalListings: u._count.properties,
      b2bBusinesses: u._count.b2bBusinesses,
      supportTickets: u._count.tickets,
      pgsRun: u._count.pgHostels,
    }));
    res.json(mappedUsers);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Immediate, admin-triggered permanent deletion — separate from and doesn't
// require the customer's own 30-day soft-delete request flow
// (accountDeletion.ts). Its own dedicated permission ('users.delete'), not
// folded into 'users.write', since this is irreversible where an edit
// isn't. Reuses the exact same safety check the scheduled purge sweep
// uses (server.ts) — refuses rather than force-cascading away bookings/
// properties/B2B businesses still attached to the account.
const deleteUserPermanently: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const user = await prisma.user.findUnique({ where: { id }, select: { name: true } });
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }
    const result = await purgeUserAccount(id);
    if (!result.success) {
      res.status(409).json({
        message: `Cannot delete — this account still has ${result.blockers?.join(', ')}. Resolve those first.`
      });
      return;
    }
    logAudit(req, 'user.deleted_permanently', 'User', id, user.name);
    res.json({ success: true });
  } catch (err: any) {
    console.error('Error permanently deleting user:', err);
    res.status(500).json({ message: err.message });
  }
};

// Update User Push Token (Called by customerapp on login or token refresh)
router.post('/:id/push-token', authenticateToken as RequestHandler, async (req: Request, res: Response): Promise<void> => {
  try {
    const { token } = req.body;
    const id = req.params.id as string;
    const authedReq = req as AuthRequest;

    if (authedReq.user?.role !== 'admin' && authedReq.user?.id !== id) {
      res.status(403).json({ message: 'Forbidden' });
      return;
    }

    await prisma.user.update({
      where: { id },
      data: { expoPushToken: token || null },
    });

    console.log(`[Push Token] Saved push token for user ${id}:`, token ? `${token.slice(0, 25)}...` : 'cleared');
    res.json({ success: true, message: 'Push token updated successfully' });
  } catch (error: any) {
    console.error('Error updating user push token:', error);
    res.status(500).json({ message: 'Error updating push token' });
  }
});

// Previously had no auth — every user's name, email, phone, and wallet
// balance was readable by anyone.
router.get('/', authenticateToken, requireAdmin, requirePermission(P.users), getUsers);
router.patch('/:id/role', authenticateToken, requireAdmin, requirePermission(P.users), updateUserRole);
router.delete('/:id', authenticateToken, requireAdmin, requirePermission(P.users), deleteUserPermanently);

export default router;
