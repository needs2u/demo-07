import express, { Request, Response, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import prisma from '../prismaClient';
import { authenticateToken, requirePermission, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P } from '../lib/adminPages';
import { parseBookingTimeMinutes } from '../lib/timePricing';
import { jwtSecret } from '../lib/jwtSecret';
import { tooOften } from '../lib/rateLimit';

// App usage analytics for demand understanding (admin: App Analytics).
//
// POST /api/analytics/events  — batches of events from the customer app,
//   partner app and admin panel. Public (works before sign-in), size- and
//   rate-limited. Who sent it is read from the Authorization token when
//   there is one; anything the body claims about the user is ignored.
// GET  /api/analytics/summary — the dashboard's numbers (Analytics page
//   permission), combining these events with the real Booking table.

const router = express.Router();

const APPS = new Set(['customer', 'partner', 'admin']);
const TYPE_RE = /^[a-z][a-z0-9_]{1,39}$/;
const MAX_EVENTS = 100;
const MAX_PROPS_BYTES = 2000;
const clip = (v: unknown, n: number) => (v == null ? null : String(v).slice(0, n));

// Per-address limit on batches, shared by every server instance (see
// lib/rateLimit.ts).
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 60;

const actorFromToken = (req: Request): { id: string; role: string } | null => {
  const token = String(req.headers.authorization || '').split(' ')[1];
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, jwtSecret()) as { id?: string; role?: string };
    return decoded?.id ? { id: String(decoded.id), role: String(decoded.role || 'user') } : null;
  } catch {
    return null;
  }
};

const collectEvents: RequestHandler = async (req, res): Promise<void> => {
  try {
    // req.ip, from the proxy hops server.ts trusts: the first X-Forwarded-For
    // entry is whatever the caller sent, so the limit could be dodged.
    const ip = req.ip || 'unknown';
    if ((await tooOften(`analytics:${ip}`, RATE_MAX, RATE_WINDOW_MS)) !== null) { res.status(429).json({ message: 'Too many requests' }); return; }

    const { app, deviceId, sessionId, platform, appVersion, events } = req.body || {};
    if (!APPS.has(app) || !deviceId || !sessionId || !Array.isArray(events)) {
      res.status(400).json({ message: 'Invalid analytics batch' });
      return;
    }
    const actor = actorFromToken(req);
    const now = Date.now();

    const rows = events.slice(0, MAX_EVENTS).flatMap((e: any) => {
      if (!e || !TYPE_RE.test(String(e.type)) || !e.name) return [];
      let props: any = undefined;
      if (e.props && typeof e.props === 'object') {
        const json = JSON.stringify(e.props);
        if (json.length <= MAX_PROPS_BYTES) props = e.props;
      }
      // Client clock, kept only if within the last 24 hours (queued offline);
      // otherwise the time it arrived.
      const ts = Number(e.ts);
      const createdAt = Number.isFinite(ts) && ts <= now + 60_000 && ts >= now - 86_400_000 ? new Date(ts) : new Date(now);
      const duration = Number(e.durationMs);
      return [{
        app,
        type: String(e.type),
        name: clip(e.name, 120) as string,
        screen: clip(e.screen, 80),
        durationMs: Number.isFinite(duration) && duration >= 0 ? Math.min(Math.round(duration), 6 * 3600_000) : null,
        actorId: actor?.id || null,
        actorRole: actor?.role || null,
        deviceId: clip(deviceId, 64) as string,
        sessionId: clip(sessionId, 64) as string,
        platform: clip(platform, 20),
        appVersion: clip(appVersion, 20),
        props,
        createdAt,
      }];
    });
    // One statement: createMany wraps its insert in a transaction (BEGIN,
    // INSERT, COMMIT), three round trips to the database for every batch the
    // apps send. Times are stored in UTC, as Prisma stores them.
    if (rows.length > 0) {
      await prisma.$executeRaw`
        INSERT INTO "AnalyticsEvent" ("id", "app", "type", "name", "screen", "durationMs", "actorId", "actorRole", "deviceId", "sessionId", "platform", "appVersion", "props", "createdAt")
        VALUES ${Prisma.join(rows.map((r) => Prisma.sql`(
          ${crypto.randomUUID()}, ${r.app}, ${r.type}, ${r.name}, ${r.screen}, ${r.durationMs}::integer, ${r.actorId}, ${r.actorRole},
          ${r.deviceId}, ${r.sessionId}, ${r.platform}, ${r.appVersion},
          ${r.props === undefined ? null : JSON.stringify(r.props)}::jsonb, (${r.createdAt.toISOString()}::timestamptz AT TIME ZONE 'UTC')
        )`))}`;
    }
    res.status(202).json({ accepted: rows.length });
  } catch (err) {
    console.error('Failed to store analytics events:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

const requireAnalytics = (req: Request, res: Response, next: () => void) => {
  authenticateToken(req as AuthRequest, res, () => requirePermission(P.analytics)(req as AuthRequest, res, next));
};

const n = (v: unknown) => Number(v) || 0;

// GET /api/analytics/summary?from=YYYY-MM-DD&to=YYYY-MM-DD&app=customer|partner|admin
const getSummary: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { from, to } = req.query as Record<string, string | undefined>;
    const app = APPS.has(String(req.query.app)) ? String(req.query.app) : null;
    const end = to && !Number.isNaN(Date.parse(to)) ? new Date(`${to}T23:59:59.999+05:30`) : new Date();
    const start = from && !Number.isNaN(Date.parse(from)) ? new Date(`${from}T00:00:00+05:30`) : new Date(end.getTime() - 7 * 86_400_000);
    const appFilter = app ? Prisma.sql`AND "app" = ${app}` : Prisma.empty;
    const range = Prisma.sql`"createdAt" >= ${start} AND "createdAt" <= ${end}`;

    const [overview, daily, screens, clicks, searches, serviceInterest, eventTypes] = await Promise.all([
      // Per app: people (devices), sessions, screen views, time in app
      prisma.$queryRaw<any[]>`
        SELECT "app",
               COUNT(DISTINCT "deviceId")::int AS devices,
               COUNT(DISTINCT "actorId")::int AS "signedInUsers",
               COUNT(DISTINCT "sessionId")::int AS sessions,
               COUNT(*) FILTER (WHERE "type" = 'screen_view')::int AS "screenViews",
               COALESCE(SUM("durationMs") FILTER (WHERE "type" = 'screen_view'), 0)::bigint AS "totalMs"
        FROM "AnalyticsEvent" WHERE ${range} ${appFilter}
        GROUP BY "app"`,
      // Daily active devices per app (India time)
      prisma.$queryRaw<any[]>`
        SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS day, "app",
               COUNT(DISTINCT "deviceId")::int AS devices
        FROM "AnalyticsEvent" WHERE ${range} ${appFilter}
        GROUP BY 1, 2 ORDER BY 1`,
      // Screens: views, people, time spent
      prisma.$queryRaw<any[]>`
        SELECT "app", "name" AS screen, COUNT(*)::int AS views, COUNT(DISTINCT "deviceId")::int AS devices,
               COALESCE(AVG("durationMs"), 0)::float AS "avgMs", COALESCE(SUM("durationMs"), 0)::bigint AS "totalMs"
        FROM "AnalyticsEvent" WHERE "type" = 'screen_view' AND ${range} ${appFilter}
        GROUP BY 1, 2 ORDER BY views DESC LIMIT 50`,
      // Button taps by screen
      prisma.$queryRaw<any[]>`
        SELECT "app", COALESCE("screen", '—') AS screen, "name", COUNT(*)::int AS taps, COUNT(DISTINCT "deviceId")::int AS devices
        FROM "AnalyticsEvent" WHERE "type" = 'click' AND ${range} ${appFilter}
        GROUP BY 1, 2, 3 ORDER BY taps DESC LIMIT 50`,
      // What people search for, and searches that found nothing
      prisma.$queryRaw<any[]>`
        SELECT lower(trim("name")) AS query, COUNT(*)::int AS searches,
               COUNT(*) FILTER (WHERE ("props"->>'results')::int = 0)::int AS "noResults"
        FROM "AnalyticsEvent" WHERE "type" = 'search' AND ${range} ${appFilter}
        GROUP BY 1 ORDER BY searches DESC LIMIT 50`,
      // Interest per service: viewed → added to cart → started booking → placed
      prisma.$queryRaw<any[]>`
        SELECT COALESCE("props"->>'subcategoryId', "name") AS key, MAX("name") AS name,
               COUNT(*) FILTER (WHERE "type" = 'service_view')::int AS views,
               COUNT(*) FILTER (WHERE "type" = 'add_to_cart')::int AS "addedToCart",
               COUNT(*) FILTER (WHERE "type" = 'booking_started')::int AS "bookingStarted",
               COUNT(*) FILTER (WHERE "type" = 'booking_placed')::int AS "bookingPlaced"
        FROM "AnalyticsEvent"
        WHERE "type" IN ('service_view', 'add_to_cart', 'booking_started', 'booking_placed') AND "app" = 'customer' AND ${range}
        GROUP BY 1 ORDER BY views DESC LIMIT 50`,
      prisma.$queryRaw<any[]>`
        SELECT "app", "type", COUNT(*)::int AS count FROM "AnalyticsEvent" WHERE ${range} ${appFilter}
        GROUP BY 1, 2 ORDER BY count DESC`,
    ]);

    // Real bookings in the same period (the truth for demand)
    const [byService, byHour, byWeekday, bySlot, byStatus] = await Promise.all([
      prisma.$queryRaw<any[]>`
        SELECT s."id" AS "subcategoryId", s."name" AS service, c."title" AS category,
               COUNT(*)::int AS bookings,
               COUNT(*) FILTER (WHERE b."status" = 'Completed')::int AS completed,
               COUNT(*) FILTER (WHERE b."status" = 'Cancelled')::int AS cancelled,
               COUNT(*) FILTER (WHERE b."status" = 'Expired')::int AS "noPartnerFound",
               COALESCE(SUM(b."totalAmount") FILTER (WHERE b."status" = 'Completed'), 0)::float AS revenue
        FROM "Booking" b
        LEFT JOIN "Subcategory" s ON s."id" = b."subcategoryId"
        LEFT JOIN "Category" c ON c."id" = s."categoryId"
        WHERE b."createdAt" >= ${start} AND b."createdAt" <= ${end}
        GROUP BY 1, 2, 3 ORDER BY bookings DESC LIMIT 50`,
      prisma.$queryRaw<any[]>`
        SELECT EXTRACT(HOUR FROM (b."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata')::int AS hour, COUNT(*)::int AS bookings
        FROM "Booking" b WHERE b."createdAt" >= ${start} AND b."createdAt" <= ${end} GROUP BY 1 ORDER BY 1`,
      prisma.$queryRaw<any[]>`
        SELECT EXTRACT(ISODOW FROM (b."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata')::int AS weekday, COUNT(*)::int AS bookings
        FROM "Booking" b WHERE b."createdAt" >= ${start} AND b."createdAt" <= ${end} GROUP BY 1 ORDER BY 1`,
      prisma.$queryRaw<any[]>`
        SELECT b."time" AS time, COUNT(*)::int AS bookings
        FROM "Booking" b WHERE b."createdAt" >= ${start} AND b."createdAt" <= ${end} GROUP BY 1`,
      prisma.$queryRaw<any[]>`
        SELECT b."status" AS status, COUNT(*)::int AS bookings
        FROM "Booking" b WHERE b."createdAt" >= ${start} AND b."createdAt" <= ${end} GROUP BY 1 ORDER BY 2 DESC`,
    ]);

    // Requested slot → hour of day the service is wanted
    const slotHours = Array.from({ length: 24 }, (_, hour) => ({ hour, bookings: 0 }));
    for (const row of bySlot) {
      const minutes = parseBookingTimeMinutes(row.time);
      if (minutes != null) slotHours[Math.floor(minutes / 60) % 24].bookings += n(row.bookings);
    }

    res.json({
      range: { from: start, to: end, app },
      overview: overview.map((o) => ({
        app: o.app,
        devices: n(o.devices),
        signedInUsers: n(o.signedInUsers),
        sessions: n(o.sessions),
        screenViews: n(o.screenViews),
        totalMinutes: Math.round(n(o.totalMs) / 60000),
        avgSessionMinutes: n(o.sessions) ? Math.round((n(o.totalMs) / n(o.sessions) / 60000) * 10) / 10 : 0,
      })),
      daily: daily.map((d) => ({ day: d.day, app: d.app, devices: n(d.devices) })),
      screens: screens.map((s) => ({
        app: s.app, screen: s.screen, views: n(s.views), devices: n(s.devices),
        avgSeconds: Math.round(n(s.avgMs) / 1000), totalMinutes: Math.round(n(s.totalMs) / 60000),
      })),
      clicks: clicks.map((c) => ({ app: c.app, screen: c.screen, name: c.name, taps: n(c.taps), devices: n(c.devices) })),
      searches: searches.map((s) => ({ query: s.query, searches: n(s.searches), noResults: n(s.noResults) })),
      serviceInterest: serviceInterest.map((s) => ({
        key: s.key, name: s.name, views: n(s.views), addedToCart: n(s.addedToCart),
        bookingStarted: n(s.bookingStarted), bookingPlaced: n(s.bookingPlaced),
      })),
      eventTypes: eventTypes.map((e) => ({ app: e.app, type: e.type, count: n(e.count) })),
      bookings: {
        byService: byService.map((b) => ({
          subcategoryId: b.subcategoryId, service: b.service || 'Other / property visits', category: b.category || '—',
          bookings: n(b.bookings), completed: n(b.completed), cancelled: n(b.cancelled),
          noPartnerFound: n(b.noPartnerFound), revenue: Math.round(n(b.revenue)),
        })),
        byHour: Array.from({ length: 24 }, (_, hour) => ({ hour, bookings: n(byHour.find((h) => n(h.hour) === hour)?.bookings) })),
        byWeekday: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, i) => ({ day, bookings: n(byWeekday.find((w) => n(w.weekday) === i + 1)?.bookings) })),
        bySlotHour: slotHours,
        byStatus: byStatus.map((s) => ({ status: s.status, bookings: n(s.bookings) })),
      },
    });
  } catch (err: any) {
    console.error('Failed to build analytics summary:', err);
    res.status(500).json({ message: err.message });
  }
};

router.post('/events', collectEvents);
router.get('/summary', requireAnalytics as RequestHandler, getSummary);

export default router;
