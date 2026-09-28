import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P, BOOKING_PAGES } from '../lib/adminPages';

const router = express.Router();

const requireRolesManage = (req: Request, res: Response, next: () => void) => {
  authenticateToken(req as AuthRequest, res, () => requirePermission(P.roles)(req as AuthRequest, res, next));
};

const getAuditLog: RequestHandler = async (req, res): Promise<void> => {
  try {
    // Newest first, capped — this is a read-only history view, not
    // something that needs full pagination yet at this admin count.
    const entries = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    res.json(entries);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

router.get('/', requireRolesManage as RequestHandler, getAuditLog);

export default router;
