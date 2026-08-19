import express, { Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, AuthRequest } from '../middleware/auth';

const router = express.Router();

const getCart: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const items = await prisma.cartItem.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'asc' }
    });
    res.json(items.map(i => ({ ...i, id: i.itemKey, _id: i.id })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// Upsert: adding an item already in the cart increments its quantity instead
// of creating a duplicate row, mirroring the previous client-only behavior.
const addItem: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id, categoryId, subcategoryId, name, description, icon, imageKey, price, estimatedTime } = req.body;
    if (!id || !name) {
      res.status(400).json({ message: 'id and name are required' });
      return;
    }

    const existing = await prisma.cartItem.findUnique({
      where: { userId_itemKey: { userId: req.user!.id, itemKey: id } }
    });

    const item = existing
      ? await prisma.cartItem.update({
          where: { id: existing.id },
          data: { quantity: existing.quantity + 1 }
        })
      : await prisma.cartItem.create({
          data: {
            userId: req.user!.id,
            itemKey: id,
            categoryId,
            subcategoryId,
            name,
            description,
            icon,
            imageKey,
            price: price || 0,
            estimatedTime,
            quantity: 1
          }
        });

    res.status(201).json({ ...item, id: item.itemKey, _id: item.id });
  } catch (error) {
    console.error('Error adding cart item:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const updateQuantity: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { quantity } = req.body;
    if (!quantity || quantity < 1) {
      res.status(400).json({ message: 'quantity must be at least 1' });
      return;
    }
    const existing = await prisma.cartItem.findUnique({
      where: { userId_itemKey: { userId: req.user!.id, itemKey: req.params.itemKey as string } }
    });
    if (!existing) {
      res.status(404).json({ message: 'Cart item not found' });
      return;
    }
    const item = await prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity }
    });
    res.json({ ...item, id: item.itemKey, _id: item.id });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const removeItem: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await prisma.cartItem.deleteMany({
      where: { userId: req.user!.id, itemKey: req.params.itemKey as string }
    });
    res.json({ message: 'Removed' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const clearCart: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await prisma.cartItem.deleteMany({ where: { userId: req.user!.id } });
    res.json({ message: 'Cart cleared' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

router.use(authenticateToken as RequestHandler);
router.get('/', getCart);
router.post('/', addItem);
router.patch('/:itemKey', updateQuantity);
router.delete('/:itemKey', removeItem);
router.delete('/', clearCart);

export default router;
