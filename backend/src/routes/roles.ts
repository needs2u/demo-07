import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requirePermission, invalidateAdminAccessCache, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P, toPagePermissions } from '../lib/adminPages';
import { logAudit } from '../utils/auditLog';

const router = express.Router();

// These routes had NO auth at all — anyone could create/update/delete
// roles, including granting arbitrary permissions via PUT /roles/:id,
// which would have defeated the whole permission-matrix fix in auth.ts.
const requireRolesManage = (req: Request, res: Response, next: () => void) => {
  authenticateToken(req as AuthRequest, res, () => requirePermission(P.roles)(req as AuthRequest, res, next));
};


const getRoles: RequestHandler = async (req, res): Promise<void> => {
  try {
    const roles = await prisma.role.findMany({
      include: {
        _count: {
          select: { adminUsers: true }
        }
      }
    });
    res.json(roles);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

const createRole: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { name, description, permissions } = req.body;
    const role = await prisma.role.create({
      data: {
        name,
        description,
        // Only valid page keys are stored (legacy keys are converted).
        permissions: toPagePermissions(permissions)
      }
    });
    logAudit(req as AuthRequest, 'role.created', 'Role', role.id, role.name, { permissions: role.permissions });
    res.json(role);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

const updateRole: RequestHandler = async (req, res): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { name, description, permissions } = req.body;
    // Fetched before the update purely so the audit entry can record what
    // actually changed (e.g. which permissions were added/removed), not
    // just the end state — "gave finance.refunds to Support Agent" is a lot
    // more useful later than just the final permissions array.
    const before = await prisma.role.findUnique({ where: { id } });
    const nextPermissions = permissions === undefined ? undefined : toPagePermissions(permissions);

    // Don't let an admin remove Roles & Access from their OWN role — that
    // would lock them out of the page needed to undo it.
    const me = (req as AuthRequest).user?.id
      ? await prisma.adminUser.findUnique({ where: { id: (req as AuthRequest).user!.id }, select: { roleId: true } })
      : null;
    if (me?.roleId === id && nextPermissions && !nextPermissions.includes(P.roles)) {
      res.status(400).json({ message: 'You cannot remove Roles & Access from your own role.' });
      return;
    }

    const role = await prisma.role.update({
      where: { id },
      data: {
        name,
        description,
        permissions: nextPermissions
      }
    });
    invalidateAdminAccessCache();
    if (before) {
      const beforePerms = new Set(before.permissions);
      const afterPerms = new Set(role.permissions);
      const added = role.permissions.filter((p) => !beforePerms.has(p));
      const removed = before.permissions.filter((p) => !afterPerms.has(p));
      logAudit(req as AuthRequest, 'role.updated', 'Role', role.id, role.name, { added, removed });
    }
    res.json(role);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

const deleteRole: RequestHandler = async (req, res): Promise<void> => {
  try {
    const id = req.params.id as string;
    const role = await prisma.role.findUnique({ where: { id } });
    await prisma.role.delete({ where: { id } });
    invalidateAdminAccessCache();
    logAudit(req as AuthRequest, 'role.deleted', 'Role', id, role?.name || null);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

router.get('/', requireRolesManage as RequestHandler, getRoles);
router.post('/', requireRolesManage as RequestHandler, createRole);
router.put('/:id', requireRolesManage as RequestHandler, updateRole);
router.delete('/:id', requireRolesManage as RequestHandler, deleteRole);

export default router;
