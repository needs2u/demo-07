import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';

const router = express.Router();


const getUsers: RequestHandler = async (req, res): Promise<void> => {
  try {
    const users = await prisma.user.findMany({
      include: {
        _count: {
          select: { bookings: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    // For admin portal we map properties so it expects what the DataTable uses
    const mappedUsers = users.map(u => ({
      _id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone || "N/A",
      wallet: `₹${u.walletBalance}`,
      role: u.role,
      bookings: u._count.bookings,
      createdAt: u.createdAt,
      status: "Active",
      kyc: "Verified",
      risk: "Low",
      city: "Hyderabad"
    }));
    res.json(mappedUsers);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

router.get('/', getUsers);

export default router;
