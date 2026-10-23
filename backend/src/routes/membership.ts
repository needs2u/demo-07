import express, { Response } from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { getUserMembership, loadMembershipTiers } from '../lib/membershipTiers';

const router = express.Router();

// GET /api/membership/tiers — the tier ladder (public: no personal data)
router.get('/tiers', async (_req, res: Response): Promise<void> => {
  try {
    res.json(await loadMembershipTiers());
  } catch (error) {
    console.error('Error loading membership tiers:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/membership/me — the signed-in customer's tier and progress
router.get('/me', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }
    res.json(await getUserMembership(req.user.id));
  } catch (error) {
    console.error('Error loading membership status:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
