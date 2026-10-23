import prisma from '../prismaClient';
import { AuthRequest } from '../middleware/auth';
import { markAuditLogged } from './adminAuditMiddleware';

// Fire-and-forget by design — a logging failure must never block or fail
// the actual role/admin change it's recording. actorId comes from the
// request's own JWT (whoever is currently authenticated), never from the
// request body, so an admin can't misattribute an action to someone else.
// The JWT itself only carries id/role/permissions/categoryId, not a
// username, so actorName is looked up fresh here rather than added to
// every token — this only runs on the handful of low-frequency
// role/admin-management actions, not a hot path.
export const logAudit = async (
  req: AuthRequest,
  action: string,
  targetType: string,
  targetId: string | null,
  targetLabel: string | null,
  details?: Record<string, unknown>
): Promise<void> => {
  const actorId = req.user?.id || null;
  // This entry replaces the generic one adminAuditMiddleware would write.
  markAuditLogged(req);
  try {
    const actor = actorId
      ? await prisma.adminUser.findUnique({ where: { id: actorId }, select: { username: true } })
      : null;
    await prisma.auditLog.create({
      data: {
        actorId,
        actorName: actor?.username || 'unknown',
        action,
        targetType,
        targetId,
        targetLabel,
        details: details ? (details as any) : undefined,
      },
    });
  } catch (err) {
    console.error('Failed to write audit log entry:', err);
  }
};
