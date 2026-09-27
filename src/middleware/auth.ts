import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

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

// Gates a route behind one of the granular permission keys defined in
// admin/src/routes/roles.tsx's PERMISSION_GROUPS (e.g. 'workers.kyc',
// 'finance.refunds', 'roles.manage'). Must run after authenticateToken.
// An admin with no `permissions` on their token at all (e.g. one who hasn't
// re-logged-in since this was added) is treated as a legacy super-admin and
// let through — this only meaningfully restricts tokens issued after roles
// actually started being enforced.
export const requirePermission = (permission: string) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ message: 'Access denied. Admin only.' });
      return;
    }
    if (req.user.permissions === undefined) {
      next();
      return;
    }
    if (!req.user.permissions.includes(permission)) {
      res.status(403).json({ message: `Access denied. Missing permission: ${permission}.` });
      return;
    }
    next();
  };
};

// A worker/user acting on their own resource needs no specific permission
// (that's just requireSelfOrAdmin's existing job) — this only adds a
// permission check to the ADMIN side of that same either/or, for routes a
// worker's own app and admin1 both call through the same handler (e.g.
// PUT /workers/:id). Must run after authenticateToken.
export const requireSelfOrPermission = (permission: string) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (req.user?.id === req.params.id) {
      next();
      return;
    }
    requirePermission(permission)(req, res, next);
  };
};
