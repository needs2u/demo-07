import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import bcrypt from 'bcryptjs';

const router = express.Router();


const getAdminUsers: RequestHandler = async (req, res): Promise<void> => {
  try {
    const admins = await prisma.adminUser.findMany({
      include: {
        role: true,
        category: true
      }
    });
    // Remove passwordHash before sending
    const safeAdmins = admins.map(({ passwordHash, ...rest }) => rest);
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

    const { passwordHash: _, ...safeAdmin } = admin;
    res.json(safeAdmin);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

const deleteAdminUser: RequestHandler = async (req, res): Promise<void> => {
  try {
    const id = req.params.id as string;
    await prisma.adminUser.delete({ where: { id } });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

router.get('/', getAdminUsers);
router.post('/', createAdminUser);
router.delete('/:id', deleteAdminUser);

export default router;
