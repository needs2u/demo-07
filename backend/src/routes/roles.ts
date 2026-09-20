import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requirePermission, AuthRequest } from '../middleware/auth';

const router = express.Router();

// These routes had NO auth at all — anyone could create/update/delete
// roles, including granting arbitrary permissions via PUT /roles/:id,
// which would have defeated the whole permission-matrix fix in auth.ts.
const requireRolesManage = (req: Request, res: Response, next: () => void) => {
  authenticateToken(req as AuthRequest, res, () => requirePermission('roles.manage')(req as AuthRequest, res, next));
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
        permissions: permissions || []
      }
    });
    res.json(role);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

const updateRole: RequestHandler = async (req, res): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { name, description, permissions } = req.body;
    const role = await prisma.role.update({
      where: { id },
      data: {
        name,
        description,
        permissions
      }
    });
    res.json(role);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

const deleteRole: RequestHandler = async (req, res): Promise<void> => {
  try {
    const id = req.params.id as string;
    await prisma.role.delete({ where: { id } });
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
