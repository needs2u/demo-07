import { Router, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requireAdmin, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P, BOOKING_PAGES } from '../lib/adminPages';

const router = Router();

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

// A customer requests deletion of their own account. Never deletes
// anything immediately — just files a Pending request for admin to review,
// same as the flow the DeleteAccountModal in both apps walks the user
// through.
const requestUserDeletion: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }
    // A 30-day-valid JWT outlives the account it was issued for once that
    // account is soft-deleted (nothing revokes the token itself) — without
    // this, a device that never reopened the app since deletion (so never
    // hit the isDeleted check on /auth/me) could still file a redundant
    // request against an account that's already gone.
    const account = await prisma.user.findUnique({ where: { id: req.user.id }, select: { isDeleted: true } });
    if (!account || account.isDeleted) {
      res.status(403).json({ message: 'This account has been deleted.' });
      return;
    }
    const existing = await prisma.accountDeletionRequest.findFirst({
      where: { accountType: 'user', accountId: req.user.id, status: 'Pending' }
    });
    if (existing) {
      res.status(200).json(existing);
      return;
    }
    const { reason } = req.body;
    const request = await prisma.accountDeletionRequest.create({
      data: { accountType: 'user', accountId: req.user.id, reason: reason || null }
    });
    res.status(201).json(request);
  } catch (error) {
    console.error('Error creating user deletion request:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

// A worker requests deletion of their own account. workerapp's routes are
// now JWT-authenticated (see workers.ts) — this previously had no auth at
// all, meaning any caller could file a deletion request against any
// worker's account just by knowing/guessing their id.
const requestWorkerDeletion: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { workerId, reason } = req.body;
    if (!workerId) {
      res.status(400).json({ message: 'workerId is required' });
      return;
    }
    if (req.user?.role !== 'admin' && req.user?.id !== workerId) {
      res.status(403).json({ message: 'Forbidden: not your account.' });
      return;
    }
    const worker = await prisma.worker.findUnique({ where: { id: workerId } });
    if (!worker) {
      res.status(404).json({ message: 'Worker not found' });
      return;
    }
    if (worker.isDeleted) {
      res.status(403).json({ message: 'This account has been deleted.' });
      return;
    }
    const existing = await prisma.accountDeletionRequest.findFirst({
      where: { accountType: 'worker', accountId: workerId, status: 'Pending' }
    });
    if (existing) {
      res.status(200).json(existing);
      return;
    }
    const request = await prisma.accountDeletionRequest.create({
      data: { accountType: 'worker', accountId: workerId, reason: reason || null }
    });
    res.status(201).json(request);
  } catch (error) {
    console.error('Error creating worker deletion request:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

// Admin: list deletion requests, newest first, each resolved against the
// actual account's current name/phone/email (accountId is a polymorphic
// reference, not a real FK, so this can't be done via `include`).
const listDeletionRequests: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { status } = req.query;
    const requests = await prisma.accountDeletionRequest.findMany({
      where: status ? { status: status as string } : undefined,
      orderBy: { requestedAt: 'desc' }
    });

    const userIds = requests.filter(r => r.accountType === 'user').map(r => r.accountId);
    const workerIds = requests.filter(r => r.accountType === 'worker').map(r => r.accountId);

    const [users, workers] = await Promise.all([
      userIds.length > 0
        ? prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true, email: true, phone: true } })
        : Promise.resolve([]),
      workerIds.length > 0
        ? prisma.worker.findMany({ where: { id: { in: workerIds } }, select: { id: true, name: true, email: true, phone: true } })
        : Promise.resolve([])
    ]);
    const accountsById = new Map<string, { id: string; name: string; email: string | null; phone: string | null }>();
    [...users, ...workers].forEach(a => accountsById.set(a.id, a));

    const enriched = requests.map(r => ({
      ...r,
      account: accountsById.get(r.accountId) || null
    }));

    res.json(enriched);
  } catch (error) {
    console.error('Error listing deletion requests:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

// Admin: approve a request — this is the actual soft-delete. The live
// User/Worker row is kept (isDeleted=true blocks login/access immediately;
// every booking/financial relation to it stays intact), and a snapshot is
// filed in DeletedAccount as the durable "who/when/why" record, independent
// of that row. Both get permanently purged by the scheduled sweep in
// server.ts once permanentDeleteAt passes (30 days from now).
const approveDeletionRequest: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const request = await prisma.accountDeletionRequest.findUnique({ where: { id } });
    if (!request) {
      res.status(404).json({ message: 'Request not found' });
      return;
    }
    if (request.status !== 'Pending') {
      res.status(400).json({ message: `Request is already ${request.status}` });
      return;
    }

    const now = new Date();
    const permanentDeleteAt = new Date(now.getTime() + THIRTY_DAYS_MS);

    if (request.accountType === 'user') {
      const user = await prisma.user.findUnique({ where: { id: request.accountId } });
      if (!user) {
        res.status(404).json({ message: 'Account no longer exists' });
        return;
      }
      await prisma.$transaction([
        prisma.user.update({
          where: { id: user.id },
          data: { isDeleted: true, deletedAt: now, permanentDeleteAt }
        }),
        prisma.deletedAccount.create({
          data: {
            accountType: 'user',
            originalAccountId: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            walletBalance: user.walletBalance,
            expoPushToken: user.expoPushToken,
            originalCreatedAt: user.createdAt,
            originalUpdatedAt: user.updatedAt,
            role: user.role,
            rewardCoins: user.rewardCoins,
            reason: request.reason,
            requestedAt: request.requestedAt,
            approvedAt: now,
            approvedBy: req.user?.id || null,
            permanentDeleteAt
          }
        }),
        prisma.accountDeletionRequest.update({
          where: { id },
          data: { status: 'Approved', reviewedAt: now, reviewedBy: req.user?.id || null }
        })
      ]);
    } else {
      const worker = await prisma.worker.findUnique({ where: { id: request.accountId } });
      if (!worker) {
        res.status(404).json({ message: 'Account no longer exists' });
        return;
      }
      await prisma.$transaction([
        prisma.worker.update({
          where: { id: worker.id },
          data: { isDeleted: true, deletedAt: now, permanentDeleteAt, isAvailable: false, onlineStatus: false }
        }),
        prisma.deletedAccount.create({
          data: {
            accountType: 'worker',
            originalAccountId: worker.id,
            name: worker.name,
            email: worker.email,
            phone: worker.phone,
            walletBalance: worker.walletBalance,
            expoPushToken: worker.expoPushToken,
            originalCreatedAt: worker.createdAt,
            originalUpdatedAt: worker.updatedAt,
            isVerified: worker.isVerified,
            onlineStatus: worker.onlineStatus,
            rating: worker.rating,
            reviews: worker.reviews,
            completedJobs: worker.completedJobs,
            isAvailable: worker.isAvailable,
            avatar: worker.avatar,
            qrCode: worker.qrCode,
            lat: worker.lat,
            lng: worker.lng,
            address: worker.address,
            experienceYears: worker.experienceYears,
            about: worker.about,
            skills: worker.skills,
            dob: worker.dob,
            gender: worker.gender,
            languages: worker.languages,
            prefArea: worker.prefArea,
            reason: request.reason,
            requestedAt: request.requestedAt,
            approvedAt: now,
            approvedBy: req.user?.id || null,
            permanentDeleteAt
          }
        }),
        prisma.accountDeletionRequest.update({
          where: { id },
          data: { status: 'Approved', reviewedAt: now, reviewedBy: req.user?.id || null }
        })
      ]);
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error approving deletion request:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

// Admin: reject a request — closes it out with no changes to the account.
const rejectDeletionRequest: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const request = await prisma.accountDeletionRequest.findUnique({ where: { id } });
    if (!request) {
      res.status(404).json({ message: 'Request not found' });
      return;
    }
    if (request.status !== 'Pending') {
      res.status(400).json({ message: `Request is already ${request.status}` });
      return;
    }
    await prisma.accountDeletionRequest.update({
      where: { id },
      data: { status: 'Rejected', reviewedAt: new Date(), reviewedBy: req.user?.id || null }
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Error rejecting deletion request:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

router.post('/user-request', authenticateToken as RequestHandler, requestUserDeletion as RequestHandler);
router.post('/worker-request', authenticateToken as RequestHandler, requestWorkerDeletion as RequestHandler);
router.get('/requests', authenticateToken as RequestHandler, requirePermission(P.accountDeletions) as RequestHandler, listDeletionRequests as RequestHandler);
router.post('/requests/:id/approve', authenticateToken as RequestHandler, requirePermission(P.accountDeletions) as RequestHandler, approveDeletionRequest as RequestHandler);
router.post('/requests/:id/reject', authenticateToken as RequestHandler, requirePermission(P.accountDeletions) as RequestHandler, rejectDeletionRequest as RequestHandler);

export default router;
