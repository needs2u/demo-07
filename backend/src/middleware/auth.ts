import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../prismaClient';
import { toPagePermissions } from '../lib/adminPages';
import { jwtSecret } from '../lib/jwtSecret';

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

  let decoded: { id: string; role: string; permissions?: string[]; categoryId?: string | null };
  try {
    decoded = jwt.verify(token, jwtSecret()) as typeof decoded;
  } catch (error) {
    res.status(403).json({ message: 'Invalid token.' });
    return;
  }
  req.user = decoded;
  // A deleted admin's token kept working for its full 30 days on every route
  // that only checks role === 'admin' (partner documents, customer data, …).
  if (decoded.role === 'admin') {
    getAdminPages(decoded.id)
      .then((pages) => {
        if (pages === undefined) res.status(403).json({ message: 'Invalid token.' });
        else next();
      })
      .catch(() => res.status(500).json({ message: 'Could not verify access.' }));
    return;
  }
  next();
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
//
// Every admin request needs this, so it is kept quick: one query (the admin
// and their role together), shared by the requests that arrive at the same
// time (a page load sends several), and read again in the background once
// half the time is up, so an admin who keeps using the panel never waits on
// it. What is used is never older than ADMIN_ACCESS_TTL_MS.
type AdminPages = string[] | null | undefined;
const ADMIN_ACCESS_TTL_MS = 10_000;
const adminAccessCache = new Map<string, { at: number; pages: AdminPages }>();
const adminAccessReads = new Map<string, Promise<AdminPages>>();
let adminAccessGeneration = 0;

const readAdminPages = (adminId: string): Promise<AdminPages> => {
  const reading = adminAccessReads.get(adminId);
  if (reading) return reading;
  const at = Date.now();
  const generation = adminAccessGeneration;
  const read = prisma.$queryRaw<{ roleId: string | null; permissions: string[] | null }[]>`
    SELECT a."roleId", r."permissions" FROM "AdminUser" a LEFT JOIN "Role" r ON r."id" = a."roleId" WHERE a."id" = ${adminId}`
    .then(([admin]) => {
      const pages = !admin ? undefined : !admin.roleId ? null : toPagePermissions(admin.permissions ?? undefined);
      // Not kept if roles or admins changed while it was being read.
      if (generation === adminAccessGeneration) adminAccessCache.set(adminId, { at, pages });
      return pages;
    })
    .finally(() => {
      if (adminAccessReads.get(adminId) === read) adminAccessReads.delete(adminId);
    });
  adminAccessReads.set(adminId, read);
  return read;
};

// undefined = admin not found (deleted), null = super-admin, array = pages.
export const getAdminPages = async (adminId: string): Promise<AdminPages> => {
  const cached = adminAccessCache.get(adminId);
  const age = cached ? Date.now() - cached.at : Infinity;
  if (cached && age < ADMIN_ACCESS_TTL_MS) {
    if (age >= ADMIN_ACCESS_TTL_MS / 2) readAdminPages(adminId).catch(() => undefined);
    return cached.pages;
  }
  return readAdminPages(adminId);
};

// Call after changing roles or admins so the change applies immediately.
export const invalidateAdminAccessCache = () => {
  adminAccessGeneration++;
  adminAccessCache.clear();
  adminAccessReads.clear();
};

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
