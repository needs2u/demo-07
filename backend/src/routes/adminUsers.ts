import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import bcrypt from 'bcryptjs';
import { authenticateToken, requirePermission, invalidateAdminAccessCache, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P } from '../lib/adminPages';
import { logAudit } from '../utils/auditLog';

const router = express.Router();

// Had NO auth at all — anyone could list every admin account, create new
// ones (choosing their own roleId), or delete existing admins. Gated
// behind the same 'roles.manage' permission as roles.ts, since creating/
// deleting admin accounts is effectively role assignment.
const requireRolesManage = (req: Request, res: Response, next: () => void) => {
  authenticateToken(req as AuthRequest, res, () => requirePermission(P.roles)(req as AuthRequest, res, next));
};


const getAdminUsers: RequestHandler = async (req, res): Promise<void> => {
  try {
    // The admins, their roles and their categories at once: `include` read
    // them one after the other, each a round trip to the database.
    const [admins, roles, categories] = await Promise.all([
      prisma.adminUser.findMany(),
      prisma.role.findMany({ where: { adminUsers: { some: {} } } }),
      prisma.category.findMany({ where: { adminUsers: { some: {} } } }),
    ]);
    const roleById = new Map(roles.map((r) => [r.id, r]));
    const categoryById = new Map(categories.map((c) => [c.id, c]));
    // Remove passwordHash before sending
    const safeAdmins = admins.map(({ passwordHash, ...rest }) => ({
      ...rest,
      role: roleById.get(rest.roleId) || null,
      category: (rest.categoryId && categoryById.get(rest.categoryId)) || null,
    }));
    res.json(safeAdmins);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

const createAdminUser: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { username, password, roleId, categoryId } = req.body;
    
    const existing = await prisma.adminUser.findUnique({ where: { username } });
    if (existing) {
      res.status(400).json({ message: 'Username already exists' });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const admin = await prisma.adminUser.create({
      data: {
        username,
        passwordHash,
        roleId,
        categoryId: categoryId || null
      },
      include: {
        role: true,
        category: true
      }
    });

    logAudit(req as AuthRequest, 'admin.created', 'AdminUser', admin.id, admin.username, { role: admin.role.name, category: admin.category?.title || null });
    const { passwordHash: _, ...safeAdmin } = admin;
    res.json(safeAdmin);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

const deleteAdminUser: RequestHandler = async (req, res): Promise<void> => {
  try {
    const id = req.params.id as string;
    const admin = await prisma.adminUser.findUnique({ where: { id } });
    await prisma.adminUser.delete({ where: { id } });
    invalidateAdminAccessCache();
    logAudit(req as AuthRequest, 'admin.deleted', 'AdminUser', id, admin?.username || null);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

router.get('/', requireRolesManage as RequestHandler, getAdminUsers);
router.post('/', requireRolesManage as RequestHandler, createAdminUser);
router.delete('/:id', requireRolesManage as RequestHandler, deleteAdminUser);

export default router;
