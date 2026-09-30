import { Router, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authenticateToken as RequestHandler);

// List the current user's favorited property ids — kept minimal since the
// customer app already holds full property data via GET /api/properties and
// just needs to know which ids to mark as favorited.
const listFavorites: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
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
};

const addFavorite: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const propertyId = req.params.propertyId as string;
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
};

const removeFavorite: RequestHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const propertyId = req.params.propertyId as string;
    await prisma.favorite.deleteMany({
      where: { userId: req.user!.id, propertyId }
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Error removing favorite:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
};

router.get('/', listFavorites as RequestHandler);
router.post('/:propertyId', addFavorite as RequestHandler);
router.delete('/:propertyId', removeFavorite as RequestHandler);

export default router;
