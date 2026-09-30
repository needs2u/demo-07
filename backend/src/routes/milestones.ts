import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P, BOOKING_PAGES } from '../lib/adminPages';

const router = express.Router();

// GET /all, POST/PUT/DELETE were all marked "(Admin)" in their own comments
// below but had NO auth at all — anyone could list, create, edit or delete
// milestones/reward tiers with a single unauthenticated request.
const requireSettingsWrite = (req: Request, res: Response, next: () => void) => {
  authenticateToken(req as AuthRequest, res, () => requirePermission(P.rewards)(req as AuthRequest, res, next));
};

// GET /user/:userId previously had no auth either, so any caller who
// knew/guessed a userId could read which reward milestones that person had
// earned.
function requireOwnerOrAdmin(paramName: string) {
  return (req: Request, res: Response, next: () => void) => {
    authenticateToken(req as AuthRequest, res, () => {
      const authedReq = req as AuthRequest;
      if (authedReq.user?.role === 'admin' || authedReq.user?.id === req.params[paramName]) {
        next();
        return;
      }
      res.status(403).json({ message: 'Forbidden: not your account.' });
    });
  };
}

// GET all active milestones (For Customers)
const getActiveMilestones: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const milestones = await prisma.milestone.findMany({
      where: { isActive: true },
      orderBy: { conditionValue: 'asc' }
    });
    res.json(milestones);
  } catch (error) {
    console.error('Error fetching active milestones:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET all milestones (For Admin)
const getAllMilestones: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const milestones = await prisma.milestone.findMany({
      orderBy: { createdAt: 'desc' }
    });
    res.json(milestones);
  } catch (error) {
    console.error('Error fetching all milestones:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// POST create milestone (Admin)
const createMilestone: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const { title, description, conditionType, conditionValue, rewardCoins, isActive, targetCategoryId, targetSubcategoryId } = req.body;
    const newMilestone = await prisma.milestone.create({
      data: { title, description, conditionType, conditionValue: parseFloat(conditionValue), rewardCoins: parseFloat(rewardCoins), isActive: isActive ?? true, targetCategoryId, targetSubcategoryId }
    });
    res.status(201).json(newMilestone);
  } catch (error) {
    console.error('Error creating milestone:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// PUT update milestone (Admin)
const updateMilestone: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { title, description, conditionType, conditionValue, rewardCoins, isActive, targetCategoryId, targetSubcategoryId } = req.body;
    
    const updated = await prisma.milestone.update({
      where: { id },
      data: { title, description, conditionType, conditionValue: parseFloat(conditionValue), rewardCoins: parseFloat(rewardCoins), isActive, targetCategoryId, targetSubcategoryId }
    });
    res.json(updated);
  } catch (error) {
    console.error('Error updating milestone:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// DELETE milestone (Admin)
const deleteMilestone: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    // Delete associated UserMilestones first
    await prisma.userMilestone.deleteMany({ where: { milestoneId: id } });
    await prisma.milestone.delete({ where: { id } });
    res.json({ message: 'Milestone deleted successfully' });
  } catch (error) {
    console.error('Error deleting milestone:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET User Milestones
const getUserMilestones: RequestHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.params.userId as string;
    const userMilestones = await prisma.userMilestone.findMany({
      where: { userId },
      include: { milestone: true }
    });
    res.json(userMilestones);
  } catch (error) {
    console.error('Error fetching user milestones:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

router.get('/active', getActiveMilestones);
router.get('/all', requireSettingsWrite, getAllMilestones);
router.post('/', requireSettingsWrite, createMilestone);
router.put('/:id', requireSettingsWrite, updateMilestone);
router.delete('/:id', requireSettingsWrite, deleteMilestone);
router.get('/user/:userId', requireOwnerOrAdmin('userId'), getUserMilestones);

export default router;
