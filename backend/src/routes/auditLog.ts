import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P } from '../lib/adminPages';

const router = express.Router();

const requireRolesManage = (req: Request, res: Response, next: () => void) => {
  authenticateToken(req as AuthRequest, res, () => requirePermission(P.roles)(req as AuthRequest, res, next));
};

// GET /api/audit-log — newest first, paged and filtered:
//   ?actorId=&section=&status=ok|failed&q=&from=YYYY-MM-DD&to=YYYY-MM-DD&page=1&limit=50
// Entries come from adminAuditMiddleware (every admin change and sign-in)
// and from routes that call logAudit() themselves.
const getAuditLog: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { actorId, section, status, q, from, to } = req.query as Record<string, string | undefined>;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));

    const where: any = { AND: [] as any[] };
    if (actorId) where.AND.push({ actorId });
    if (section) where.AND.push({ targetType: section });
    if (status === 'ok') where.AND.push({ NOT: { details: { path: ['ok'], equals: false } } });
    if (status === 'failed') where.AND.push({ details: { path: ['ok'], equals: false } });
    if (from || to) {
      const createdAt: any = {};
      if (from && !Number.isNaN(Date.parse(from))) createdAt.gte = new Date(`${from}T00:00:00`);
      if (to && !Number.isNaN(Date.parse(to))) createdAt.lte = new Date(`${to}T23:59:59.999`);
      where.AND.push({ createdAt });
    }
    if (q && q.trim()) {
      const text = q.trim();
      where.AND.push({
        OR: [
          { action: { contains: text, mode: 'insensitive' } },
          { actorName: { contains: text, mode: 'insensitive' } },
          { targetLabel: { contains: text, mode: 'insensitive' } },
          { targetId: { contains: text, mode: 'insensitive' } },
        ],
      });
    }

    const [entries, total] = await Promise.all([
      prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      prisma.auditLog.count({ where }),
    ]);
    res.json({ entries, total, page, limit });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/audit-log/filters — admins and sections that appear in the log
const getAuditFilters: RequestHandler = async (_req, res): Promise<void> => {
  try {
    const [actors, sections] = await Promise.all([
      prisma.auditLog.groupBy({ by: ['actorId', 'actorName'], _count: { _all: true }, _max: { createdAt: true } }),
      prisma.auditLog.groupBy({ by: ['targetType'], _count: { _all: true } }),
    ]);
    res.json({
      actors: actors
        .filter((a) => a.actorId)
        .map((a) => ({ id: a.actorId, name: a.actorName, count: a._count._all, lastAt: a._max.createdAt }))
        .sort((a, b) => b.count - a.count),
      sections: sections.map((s) => ({ name: s.targetType, count: s._count._all })).sort((a, b) => b.count - a.count),
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

router.get('/filters', requireRolesManage as RequestHandler, getAuditFilters);
router.get('/', requireRolesManage as RequestHandler, getAuditLog);

export default router;
