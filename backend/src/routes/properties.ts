import { Router } from 'express';
import prisma from '../prismaClient';
import { sendRentalVerificationEmail } from '../utils/emailService';

const router = Router();


// Get all verified properties (for customer app)
router.get('/', async (req, res) => {
  try {
    const { includeUnverified, userId } = req.query;
    let whereClause: any = {};
    
    // By default only fetch verified properties, unless includeUnverified is true (e.g. for Admin)
    if (includeUnverified !== 'true') {
      whereClause.verified = true;
    }

    if (userId) {
      whereClause.ownerId = userId as String;
    }

    const properties = await prisma.property.findMany({
      where: whereClause,
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(properties);
  } catch (error) {
    console.error('Error fetching properties:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Get a single property by ID
router.get('/:id', async (req, res) => {
  try {
    const property = await prisma.property.findUnique({
      where: { id: req.params.id },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
          }
        }
      }
    });

    if (!property) {
      return res.status(404).json({ error: 'Property not found' });
    }

    res.json(property);
  } catch (error) {
    console.error('Error fetching property:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Create a new property
router.post('/', async (req, res) => {
  try {
    const propertyData = req.body;
    const property = await prisma.property.create({
      data: propertyData
    });
    res.status(201).json(property);
  } catch (error) {
    console.error('Error creating property:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Update a property (e.g. for admin verification)
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    
    // Remove relational and read-only fields before updating
    delete updateData.owner;
    delete updateData.id;
    delete updateData.createdAt;
    delete updateData.updatedAt;

    const existing = await prisma.property.findUnique({
      where: { id },
      include: { owner: true }
    });
    
    const property = await prisma.property.update({
      where: { id },
      data: updateData
    });

    if (existing && !existing.verified && updateData.verified === true && existing.owner?.email) {
      await sendRentalVerificationEmail(existing.owner.email, existing.owner.name || 'Property Owner', property.title || 'Your Property');
    }
    
    res.json(property);
  } catch (error) {
    console.error('Error updating property:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

export default router;

// Delete a property
router.delete('/:id', async (req, res) => {
  try {
    await prisma.property.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

