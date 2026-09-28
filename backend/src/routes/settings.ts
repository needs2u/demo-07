import express from 'express';
import { getSettings, updateSettings } from '../controllers/settingController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { ADMIN_PAGES as P, BOOKING_PAGES } from '../lib/adminPages';

const router = express.Router();

// GET stays public — customerapp's own DeliveryFlowScreen reads pricing
// settings with no login (a customer browsing delivery pricing has no
// admin token to send). PUT had NO auth at all before this — anyone,
// logged in or not, could overwrite platform settings (delivery pricing,
// reward rates, etc.); now gated behind 'settings.write', the permission
// the Roles & Access matrix already defined for this but never enforced.
router.get('/', getSettings);
router.put('/', authenticateToken, requirePermission(P.settings, P.catalog, P.rewards), updateSettings);

export default router;
