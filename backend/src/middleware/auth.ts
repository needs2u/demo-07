import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../prismaClient';
import { toPagePermissions } from '../lib/adminPages';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    role: string;
    // Only ever set for admin tokens — the admin's assigned Role.permissions
    // and category scoping, baked in at login (adminLogin in auth.ts).
    // Previously never included at all, which is why the whole role/
    // permission editor in admin/src/routes/roles.tsx had no effect: every
    // admin token just said role: 'admin' with nothing else, so every admin
    // account could do anything any other admin could.
    permissions?: string[];
    categoryId?: string | null;
  };
}

export const authenticateToken = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    res.status(401).json({ message: 'Access denied. No token provided.' });
    return;
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret') as { id: string; role: string; permissions?: string[]; categoryId?: string | null };
    req.user = decoded;
    next();
  } catch (error) {
    res.status(403).json({ message: 'Invalid token.' });
  }
};

export const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction): void => {
  if (req.user?.role !== 'admin') {
    res.status(403).json({ message: 'Access denied. Admin only.' });
    return;
  }
  next();
};

// ── Page-based admin access ──
// Each admin1 page has one permission key (see lib/adminPages.ts); a role
// with a page's key has full access to that page's data and nothing else.
// The admin's CURRENT role is read from the database (cached briefly), so a
// change made in Roles & Access applies right away — previously the check
// used the permissions copied into the login token, which lasted 30 days,
// so a role change only took effect after that admin logged in again.
// An admin with no role assigned is the super-admin and can do everything.
const ADMIN_ACCESS_TTL_MS = 10_000;
const adminAccessCache = new Map<string, { at: number; pages: string[] | null | undefined }>();

// undefined = admin not found (deleted), null = super-admin, array = pages.
export const getAdminPages = async (adminId: string): Promise<string[] | null | undefined> => {
  const cached = adminAccessCache.get(adminId);
  if (cached && Date.now() - cached.at < ADMIN_ACCESS_TTL_MS) return cached.pages;
  const admin = await prisma.adminUser.findUnique({ where: { id: adminId }, include: { role: true } });
  const pages = !admin ? undefined : !admin.roleId ? null : toPagePermissions(admin.role?.permissions as string[] | undefined);
  adminAccessCache.set(adminId, { at: Date.now(), pages });
  return pages;
};

// Call after changing roles or admins so the change applies immediately.
export const invalidateAdminAccessCache = () => adminAccessCache.clear();

// For handlers that serve both apps and admin1 (e.g. an owner OR an admin
// may edit): true only for an admin whose role includes one of these pages.
export const adminHasPage = async (req: AuthRequest, pages: string[]): Promise<boolean> => {
  if (req.user?.role !== 'admin' || !req.user.id) return false;
  const allowed = await getAdminPages(req.user.id);
  if (allowed === undefined) return false;
  if (allowed === null) return true;
  const required = toPagePermissions(pages);
  return required.some((p) => allowed.includes(p));
};

// Gates a route behind one or more admin pages (any one is enough). Must run
// after authenticateToken. Legacy keys passed here are mapped to their pages.
export const requirePermission = (...pages: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ message: 'Access denied. Admin only.' });
      return;
    }
    adminHasPage(req, pages)
      .then((ok) => {
        if (ok) next();
        else res.status(403).json({ message: 'Access denied. Your role does not have access to this page.' });
      })
      .catch(() => res.status(500).json({ message: 'Could not verify access.' }));
  };
};

// A worker/user acting on their own resource needs no page permission (that's
// requireSelfOrAdmin's job) — this only checks the ADMIN side of routes a
// worker's own app and admin1 both call (e.g. PUT /workers/:id).
// Must run after authenticateToken.
export const requireSelfOrPermission = (...pages: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (req.user?.id === req.params.id) {
      next();
      return;
    }
    requirePermission(...pages)(req, res, next);
  };
};
