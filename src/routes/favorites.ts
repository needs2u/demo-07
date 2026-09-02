import { Router, Response } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authenticateToken as any);

// List the current user's favorited property ids — kept minimal since the
// customer app already holds full property data via GET /api/properties and
// just needs to know which ids to mark as favorited.
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const favorites = await prisma.favorite.findMany({
      where: { userId: req.user!.id },
      select: { propertyId: true }
    });
    res.json(favorites.map((f) => f.propertyId));
  } catch (error) {
    console.error('Error fetching favorites:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.post('/:propertyId', async (req: AuthRequest, res: Response) => {
  try {
    const { propertyId } = req.params;
    await prisma.favorite.upsert({
      where: { userId_propertyId: { userId: req.user!.id, propertyId } },
      update: {},
      create: { userId: req.user!.id, propertyId }
    });
    res.status(201).json({ success: true });
  } catch (error) {
    console.error('Error adding favorite:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.delete('/:propertyId', async (req: AuthRequest, res: Response) => {
  try {
    const { propertyId } = req.params;
    await prisma.favorite.deleteMany({
      where: { userId: req.user!.id, propertyId }
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Error removing favorite:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

export default router;
