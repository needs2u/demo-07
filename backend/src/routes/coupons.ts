import express, { Request, Response, RequestHandler } from 'express';
import { createCoupon, getCoupons, updateCoupon, deleteCoupon, validateCoupon } from '../controllers/couponController';
import { authenticateToken, requireAdmin, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P, BOOKING_PAGES } from '../lib/adminPages';

const router = express.Router();

// Coupons page.
function requireAdminAuth(req: Request, res: Response, next: () => void) {
  authenticateToken(req as AuthRequest, res, () => requirePermission(P.coupons)(req as AuthRequest, res, next));
}

// GET (browse) and /validate (checkout) stay public — the customer app
// reads these with no admin token. Create/update/delete previously had no
// auth at all: anyone could mint a 100%-off coupon or delete every coupon.
router.post('/', requireAdminAuth, createCoupon);
router.get('/', getCoupons);
router.put('/:id', requireAdminAuth, updateCoupon);
router.delete('/:id', requireAdminAuth, deleteCoupon);
router.post('/validate', validateCoupon);

export default router;
