import { Router, Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { sendB2BVerificationEmail } from '../utils/emailService';

const router = Router();

// GET B2B Dashboard stats for logged-in user
router.get('/dashboard-stats', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const businesses = await (prisma as any).b2BBusiness.findMany({
      where: { userId }
    });

    const businessIds = businesses.map((b: any) => b.id);
    
    // Sum views
    const totalViews = businesses.reduce((acc: number, b: any) => acc + (b.views || 0), 0);

    // Count new leads (quotes with status "Pending" or just any quotes)
    const newLeads = await (prisma as any).b2BQuote.count({
      where: {
        b2bBusinessId: { in: businessIds },
        status: 'Pending'
      }
    });

    // Optional: get recent leads
    const recentLeads = await (prisma as any).b2BQuote.findMany({
      where: { b2bBusinessId: { in: businessIds } },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: { customer: { select: { name: true } }, business: { select: { name: true } } }
    });

    const formattedLeads = recentLeads.map((quote: any) => ({
      id: quote.id,
      name: quote.customer.name,
      businessName: quote.business.name,
      req: quote.message,
      date: new Date(quote.createdAt).toLocaleDateString(),
      status: quote.status === 'Pending' ? 'New' : quote.status
    }));

    res.json({
      totalViews,
      newLeads,
      ownerName: businesses[0]?.name || 'Owner',
      recentLeads: formattedLeads
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
});

// GET all B2B businesses, optional category filter
router.get('/', async (req: Request, res: Response) => {
  try {
    const { category, includeUnverified } = req.query;
    
    let whereClause: any = {};
    if (category && category !== 'All') {
      whereClause.category = String(category);
    }
    
    // Only show verified businesses by default (for customer app)
    if (includeUnverified !== 'true') {
      whereClause.isVerified = true;
    }

    const businesses = await (prisma as any).b2BBusiness.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' }
    });

    res.json(businesses);
  } catch (error: any) {
    console.error('Error fetching B2B businesses:', error);
    res.status(500).json({ message: 'Error fetching businesses', error: error.message });
  }
});

// GET my B2B businesses
router.get('/my-businesses', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const businesses = await (prisma as any).b2BBusiness.findMany({
      where: { userId: req.user?.id },
      orderBy: { createdAt: 'desc' }
    });
    res.json(businesses);
  } catch (error: any) {
    console.error('Error fetching my B2B businesses:', error);
    res.status(500).json({ message: 'Error fetching businesses', error: error.message });
  }
});

// GET my incoming B2B quotes
router.get('/my-quotes', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const quotes = await (prisma as any).b2BQuote.findMany({
      where: {
        business: {
          userId: req.user?.id
        }
      },
      include: {
        customer: {
          select: { name: true, phone: true, email: true }
        },
        business: {
          select: { name: true, location: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(quotes);
  } catch (error: any) {
    console.error('Error fetching incoming quotes:', error);
    res.status(500).json({ message: 'Error fetching quotes', error: error.message });
  }
});

// POST to add/list a new B2B business
router.post('/', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, category, location, email, phone, description, images, brochure, rating, reviews, isSponsored, isVerified } = req.body;

    if (!name || !category || !location || !email) {
      res.status(400).json({ message: 'Name, Category, Location, and Email are required fields' });
      return;
    }

    const newBusiness = await (prisma as any).b2BBusiness.create({
      data: {
        userId: req.user?.id,
        name,
        category,
        location,
        email,
        phone,
        description,
        images: images || [],
        brochure,
        rating: rating !== undefined ? rating : (4.5 + Math.random() * 0.5), 
        reviews: reviews !== undefined ? reviews : (Math.floor(Math.random() * 200) + 1),
        isSponsored: isSponsored !== undefined ? isSponsored : false,
        isVerified: false // default false until admin approves
      }
    });

    res.status(201).json(newBusiness);
  } catch (error: any) {
    console.error('Error listing B2B business:', error);
    res.status(500).json({ message: 'Error listing business', error: error.message });
  }
});

// Update a B2B business
router.put('/:id', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    
    const existing = await (prisma as any).b2BBusiness.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    
    if (req.user?.role !== 'admin' && existing.userId !== req.user?.id) {
      res.status(403).json({ message: 'Forbidden: You do not own this business' });
      return;
    }

    const updateData = { ...req.body };
    if (updateData.verified !== undefined) {
      updateData.isVerified = updateData.verified;
      delete updateData.verified;
    }

    const business = await (prisma as any).b2BBusiness.update({
      where: { id },
      data: updateData
    });

    if (existing && !existing.isVerified && updateData.isVerified === true) {
      let ownerEmail = existing.email;
      let ownerName = existing.name || 'Business Owner';
      
      const user = await prisma.user.findUnique({ where: { id: existing.userId } });
      if (user && user.email) {
        ownerEmail = ownerEmail || user.email;
        ownerName = user.name || ownerName;
      }
      
      if (ownerEmail) {
        await sendB2BVerificationEmail(ownerEmail, ownerName, business.name);
      }
    }

    res.json(business);
  } catch (error) {
    console.error('Error updating B2B business:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST to request a quote
router.post('/:id/quote', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params; 
    const { message } = req.body;

    if (!message) {
      res.status(400).json({ message: 'Message is required' });
      return;
    }

    const newQuote = await (prisma as any).b2BQuote.create({
      data: {
        b2bBusinessId: id,
        customerId: req.user?.id,
        message,
        status: 'Pending'
      }
    });

    res.status(201).json(newQuote);
  } catch (error: any) {
    console.error('Error creating B2B quote:', error);
    res.status(500).json({ message: 'Error submitting quote', error: error.message });
  }
});

// Delete a B2B business
router.delete('/:id', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    
    const existing = await (prisma as any).b2BBusiness.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    
    if (req.user?.role !== 'admin' && existing.userId !== req.user?.id) {
      res.status(403).json({ message: 'Forbidden: You do not own this business' });
      return;
    }

    await (prisma as any).b2BBusiness.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting B2B business:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET chat messages for a specific business and user
router.get('/:id/chat', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const messages = await (prisma as any).message.findMany({
      where: {
        b2bBusinessId: id,
        userId: req.user?.id
      },
      orderBy: { createdAt: 'asc' }
    });
    res.json(messages);
  } catch (error: any) {
    console.error('Error fetching chat:', error);
    res.status(500).json({ message: 'Error fetching chat', error: error.message });
  }
});

// POST a new chat message to a business
router.post('/:id/chat', authenticateToken as RequestHandler, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { text } = req.body;
    
    if (!text) {
      res.status(400).json({ message: 'Text is required' });
      return;
    }

    const newMessage = await (prisma as any).message.create({
      data: {
        b2bBusinessId: id,
        userId: req.user?.id,
        text,
        isUser: true // Indicates it was sent by the customer app user
      }
    });
    res.status(201).json(newMessage);
  } catch (error: any) {
    console.error('Error sending chat message:', error);
    res.status(500).json({ message: 'Error sending message', error: error.message });
  }
});

export default router;
