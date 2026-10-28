import express, { RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requireAdmin, requirePermission } from '../middleware/auth';
import { ADMIN_PAGES as P } from '../lib/adminPages';

const router = express.Router();


// "Mon", "Tue", ... as toLocaleDateString('en-US', { weekday: 'short' }) gives
// it. That made a new formatter for every call, twice per booking: about
// 0.4 s of the server's time per 3,000 bookings.
const WEEKDAY = new Intl.DateTimeFormat('en-US', { weekday: 'short' });

const getDashboardStats: RequestHandler = async (req, res): Promise<void> => {
  try {
    const range = req.query.range as string || '7D';
    const from = req.query.from as string;
    const to = req.query.to as string;
    
    let startDate = new Date(0);
    let endDate = new Date();
    const now = new Date();
    
    if (from && to) {
      startDate = new Date(from);
      endDate = new Date(to);
      // Ensure endDate is at the end of the day if from and to are the same day (or even generally)
      endDate.setHours(23, 59, 59, 999);
    } else if (range === '1D') {
      startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    } else if (range === '7D') {
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (range === '30D') {
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    } else if (range === 'MTD') {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (range === 'QTD') {
      const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
      startDate = new Date(now.getFullYear(), quarterStartMonth, 1);
    } else if (range === 'YTD') {
      startDate = new Date(now.getFullYear(), 0, 1);
    }

    const dateFilter = { gte: startDate, lte: endDate };

    // All at once: each query is a round trip to the database, which in
    // production is far from the server, and they ran one after another.
    // The service names come from one lookup rather than a join per booking.
    const [totalUsers, totalWorkers, totalBookings, allBookings, services] = await Promise.all([
      prisma.user.count({ where: { createdAt: dateFilter } }),
      prisma.worker.count({ where: { createdAt: dateFilter } }),
      prisma.booking.count({ where: { createdAt: dateFilter } }),
      prisma.booking.findMany({
        where: {
          status: { not: 'Pending' },
          createdAt: dateFilter
        },
        select: { totalAmount: true, createdAt: true, status: true, address: true, subcategoryId: true }
      }),
      prisma.subcategory.findMany({ select: { id: true, name: true } }),
    ]);
    const serviceNames = new Map(services.map((s) => [s.id, s.name]));

    let totalRevenue = 0;
    const revByDay: Record<string, { revenue: number, bookings: number }> = { 
      "Mon": { revenue: 0, bookings: 0 }, "Tue": { revenue: 0, bookings: 0 }, "Wed": { revenue: 0, bookings: 0 }, 
      "Thu": { revenue: 0, bookings: 0 }, "Fri": { revenue: 0, bookings: 0 }, "Sat": { revenue: 0, bookings: 0 }, "Sun": { revenue: 0, bookings: 0 } 
    };
    const cityCount: Record<string, { bookings: number, revenue: number }> = {};
    const heatmapMatrix: Record<string, number[]> = {
      "Mon": Array(24).fill(0), "Tue": Array(24).fill(0), "Wed": Array(24).fill(0),
      "Thu": Array(24).fill(0), "Fri": Array(24).fill(0), "Sat": Array(24).fill(0), "Sun": Array(24).fill(0)
    };
    const serviceCounts: Record<string, number> = {};

    allBookings.forEach(b => {
      const d = new Date(b.createdAt);
      const day = WEEKDAY.format(d);
      if (revByDay[day] !== undefined) {
        revByDay[day].bookings += 1;
        if (b.status === 'Resolved' || b.status === 'Completed') {
          const amt = b.totalAmount || 0;
          totalRevenue += amt;
          revByDay[day].revenue += amt;
        }
      }

      // Very basic city grouping based on address string
      const addressLower = (b.address || '').toLowerCase();
      let city = 'Other';
      if (addressLower.includes('bangalore') || addressLower.includes('blr')) city = 'Bangalore';
      else if (addressLower.includes('hyderabad') || addressLower.includes('hyd')) city = 'Hyderabad';
      else if (addressLower.includes('chennai')) city = 'Chennai';
      else if (addressLower.includes('mumbai')) city = 'Mumbai';
      else if (addressLower.includes('delhi')) city = 'Delhi';

      if (!cityCount[city]) cityCount[city] = { bookings: 0, revenue: 0 };
      cityCount[city].bookings += 1;
      if (b.status === 'Resolved' || b.status === 'Completed') {
        cityCount[city].revenue += (b.totalAmount || 0);
      }

      // Populate heatmap (all bookings, regardless of status)
      const hour = d.getHours();
      if (heatmapMatrix[day] !== undefined) {
        heatmapMatrix[day][hour] += 1;
      }

      // Populate service counts
      const serviceName = (b.subcategoryId && serviceNames.get(b.subcategoryId)) || 'Other';
      serviceCounts[serviceName] = (serviceCounts[serviceName] || 0) + 1;
    });

    const revenueSeries = Object.keys(revByDay).map(day => ({ date: day, revenue: revByDay[day].revenue, bookings: revByDay[day].bookings }));
    const cityStatsArr = Object.keys(cityCount).map(city => ({ name: city, bookings: cityCount[city].bookings, revenue: cityCount[city].revenue }));
    const serviceMixArr = Object.entries(serviceCounts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5); // top 5 services

    const stats = {
      kpis: [
        { label: "Total Revenue", value: `₹${totalRevenue}`, delta: "", trend: "up" },
        { label: "Total Bookings", value: totalBookings.toString(), delta: "", trend: "up" },
        { label: "Active Workers", value: totalWorkers.toString(), delta: "", trend: "up" },
        { label: "Total Users", value: totalUsers.toString(), delta: "New", trend: "up" },
      ],
      revenueSeries,
      cityStats: cityStatsArr,
      serviceMix: serviceMixArr,
      heatmapMatrix,
      activityFeed: []
    };

    res.json(stats);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

const getTopbarStats: RequestHandler = async (req, res): Promise<void> => {
  try {
    // Both at once (see getDashboardStats).
    const [liveBookings, sosTickets] = await Promise.all([
      prisma.booking.count({
        where: {
          status: {
            in: ['Accepted', 'On The Way', 'In Progress']
          }
        }
      }),
      prisma.ticket.count({
        where: {
          status: 'Open',
          OR: [
            { issueType: 'SOS' },
            { issueType: 'Emergency' },
            { priority: 'High' }
          ]
        }
      }),
    ]);

    res.json({
      operational: true,
      liveCount: liveBookings,
      sosCount: sosTickets
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// Top bar counts show on every admin page — any logged-in admin.
router.get('/topbar', authenticateToken as RequestHandler, requireAdmin as RequestHandler, getTopbarStats);
router.get('/', authenticateToken as RequestHandler, requirePermission(P.dashboard, P.analytics) as RequestHandler, getDashboardStats);

export default router;
