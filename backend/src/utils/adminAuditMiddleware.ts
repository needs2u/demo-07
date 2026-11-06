import { Request, Response, NextFunction } from 'express';
import prisma from '../prismaClient';
import { AuthRequest } from '../middleware/auth';

// Records every change an admin makes — which admin, when, what, from where
// and whether it worked — in the AuditLog table (admin: Audit Log page).
//
// Runs once the response has gone out, for every POST/PUT/PATCH/DELETE made
// with an admin token, so no route has to remember to log. Routes that
// already write a richer entry with logAudit() are skipped (see
// markAuditLogged). Admin sign-ins, including failed ones, are logged too.
// A logging failure never affects the request itself.

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// Never written to the log, at any depth.
const SECRET_KEY = /(password|passwd|otp|token|secret|api[_-]?key|authkey|signature|cvv|card ?number)/i;
// A key/value row (Settings) whose key names a secret, e.g. RAZORPAY_SECRET,
// MSG91_AUTH_KEY: its value is hidden too.
const SECRET_SETTING = /(password|secret|token|private|api[_-]?key|auth[_-]?key|_key$|credential|webhook)/i;

// First path segment after /api → section name shown in the log.
const SECTIONS: Record<string, string> = {
  auth: 'Auth', categories: 'Catalog', workers: 'Partners', bookings: 'Bookings', wallet: 'Wallet',
  users: 'Customers', payments: 'Payments', stats: 'Dashboard', chat: 'Chat', tickets: 'Support',
  notifications: 'Notifications', roles: 'Roles & Access', admins: 'Admin Users', 'audit-log': 'Audit Log',
  subscriptions: 'Subscriptions', companies: 'Companies', properties: 'Rentals', favorites: 'Favorites',
  b2b: 'B2B', 'b2b-plans': 'B2B', razorpay: 'Payments', coupons: 'Coupons', settings: 'Settings', milestones: 'Rewards',
  membership: 'Rewards', payouts: 'Payouts', refunds: 'Refunds', cart: 'Cart', translate: 'Translate',
  'account-deletion': 'Account Deletions', 'loan-insurance': 'Loans & Insurance',
};

const VERBS: Record<string, string> = { POST: 'Created', PUT: 'Updated', PATCH: 'Updated', DELETE: 'Deleted' };

// Looks like a record id (uuid, Mongo-style id, or a long numeric id).
const ID_SEGMENT = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{24}|\d{6,})$/i;

const actorNameCache = new Map<string, { name: string; at: number }>();
const actorName = async (id: string): Promise<string> => {
  const hit = actorNameCache.get(id);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.name;
  const admin = await prisma.adminUser.findUnique({ where: { id }, select: { username: true } }).catch(() => null);
  const name = admin?.username || 'unknown admin';
  actorNameCache.set(id, { name, at: Date.now() });
  return name;
};

// A copy of the request body that is safe and small enough to keep:
// secrets hidden, long text and uploaded files summarised, depth capped.
export const summariseBody = (value: unknown, depth = 0): unknown => {
  if (value == null || typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    if (value.startsWith('data:')) return `[file, ${Math.round(value.length / 1024)} KB]`;
    return value.length > 300 ? `${value.slice(0, 300)}… (${value.length} chars)` : value;
  }
  if (depth >= 3) return Array.isArray(value) ? `[${value.length} items]` : '[…]';
  if (Array.isArray(value)) {
    const items = value.slice(0, 20).map((v) => summariseBody(v, depth + 1));
    return value.length > 20 ? [...items, `… ${value.length - 20} more`] : items;
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const secretRow = typeof obj.key === 'string' && SECRET_SETTING.test(obj.key);
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj).slice(0, 40)) {
      out[k] = SECRET_KEY.test(k) || (secretRow && k === 'value') ? '[hidden]' : summariseBody(v, depth + 1);
    }
    return out;
  }
  return String(value);
};

// A short human label for what was changed: a name/title in the body, or
// the setting keys of a settings save.
const labelFor = (body: any): string | null => {
  if (Array.isArray(body)) {
    const keys = body.map((r) => r?.key).filter(Boolean);
    return keys.length ? keys.slice(0, 5).join(', ') + (keys.length > 5 ? ` +${keys.length - 5}` : '') : null;
  }
  if (body && typeof body === 'object') {
    const v = body.name || body.title || body.username || body.subject || body.code || body.key || body.status;
    return v ? String(v).slice(0, 120) : null;
  }
  return null;
};

// Called by logAudit(): that route already wrote its own entry.
export const markAuditLogged = (req: Request) => { (req as any).__auditLogged = true; };

export const adminAuditMiddleware = (req: Request, res: Response, next: NextFunction) => {
  if (!MUTATING.has(req.method) || !req.originalUrl.startsWith('/api/') || req.originalUrl.startsWith('/api/analytics/')) {
    next();
    return;
  }
  const started = Date.now();
  // Read now: once the response is sent the client may have hung up, and
  // the socket's address is gone by the time 'finish' fires.
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = forwarded || req.ip || req.socket?.remoteAddress || null;
  res.on('finish', () => {
    const authed = req as AuthRequest;
    const path = req.originalUrl.split('?')[0];
    const isAdminLogin = path === '/api/auth/admin/login';
    if (!isAdminLogin && (authed.user?.role !== 'admin' || (req as any).__auditLogged)) return;

    (async () => {
      const segments = path.replace(/^\/api\//, '').split('/').filter(Boolean);
      const section = SECTIONS[segments[0]] || segments[0] || 'API';
      const targetId = segments.find((s) => ID_SEGMENT.test(s)) || null;
      const ok = res.statusCode < 400;

      let actorId: string | null = authed.user?.id || null;
      let name: string;
      let action: string;
      if (isAdminLogin) {
        const username = String(req.body?.username || '').slice(0, 60);
        const admin = username ? await prisma.adminUser.findUnique({ where: { username }, select: { id: true } }).catch(() => null) : null;
        actorId = admin?.id || null;
        name = username || 'unknown';
        action = ok ? 'Signed in' : 'Failed sign-in';
      } else {
        name = await actorName(actorId as string);
        // The rest of the path after the section, ids left out, says what
        // was done ("Updated B2B › verify").
        const sub = segments.slice(1).filter((s) => !ID_SEGMENT.test(s)).join(' › ');
        action = `${VERBS[req.method] || req.method} ${section}${sub ? ` › ${sub}` : ''}`;
      }

      await prisma.auditLog.create({
        data: {
          actorId,
          actorName: name,
          action: action.slice(0, 200),
          targetType: section,
          targetId,
          targetLabel: isAdminLogin ? null : labelFor(req.body),
          details: {
            method: req.method,
            path,
            status: res.statusCode,
            ok,
            durationMs: Date.now() - started,
            ip,
            userAgent: String(req.headers['user-agent'] || '').slice(0, 200),
            ...(isAdminLogin ? {} : { body: summariseBody(req.body) as any }),
          },
        },
      });
    })().catch((err) => console.error('Failed to write admin audit entry:', err));
  });
  next();
};
