import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';

const router = express.Router();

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
router.get('/all', getAllMilestones);
router.post('/', createMilestone);
router.put('/:id', updateMilestone);
router.delete('/:id', deleteMilestone);
router.get('/user/:userId', getUserMilestones);

export default router;
