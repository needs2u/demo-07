import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';

const router = express.Router();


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

router.get('/', getRoles);
router.post('/', createRole);
router.put('/:id', updateRole);
router.delete('/:id', deleteRole);

export default router;
