import express, { Request, Response, RequestHandler } from 'express';
import { createCoupon, getCoupons, updateCoupon, deleteCoupon, validateCoupon } from '../controllers/couponController';
import { authenticateToken, requireAdmin, AuthRequest } from '../middleware/auth';

const router = express.Router();

function requireAdminAuth(req: Request, res: Response, next: () => void) {
  authenticateToken(req as AuthRequest, res, () => requireAdmin(req as AuthRequest, res, next));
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
