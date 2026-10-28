import { Request, Response, NextFunction, RequestHandler } from 'express';
import prisma from '../prismaClient';

// Rate limits: at most `max` calls per `windowMs` for one key (a signed-in
// user, an address, a phone number, ...).
//
// They are kept in the database (the RateLimit table), so every server
// instance counts against the same limit and a restart does not reset them.
// They used to live in each process's memory: with two instances a caller
// got twice the tries, and a redeploy gave everyone fresh ones.
//
// Each key is one row holding when its next call is due (the "generic cell
// rate algorithm"): up to `max` calls at once, then one more every
// windowMs / max. Checking and counting a call is a single atomic statement,
// so calls sent all at once cannot get past the limit, and a refused call
// does not count.

// When the next call is allowed for this key, kept as epoch milliseconds.
const check = async (key: string, max: number, windowMs: number): Promise<number | null> => {
  const now = BigInt(Date.now());
  const interval = BigInt(Math.max(1, Math.ceil(windowMs / max)));
  const burst = BigInt(windowMs) - interval;
  const rows = await prisma.$queryRaw<{ allowed: boolean; tat: bigint }[]>`
    INSERT INTO "RateLimit" ("key", "tat", "allowed") VALUES (${key}, ${now + interval}, true)
    ON CONFLICT ("key") DO UPDATE SET
      "allowed" = GREATEST("RateLimit"."tat", ${now}) - ${now} <= ${burst},
      "tat" = CASE WHEN GREATEST("RateLimit"."tat", ${now}) - ${now} <= ${burst}
                   THEN GREATEST("RateLimit"."tat", ${now}) + ${interval}
                   ELSE "RateLimit"."tat" END
    RETURNING "allowed", "tat"`;
  const row = rows[0];
  if (!row || row.allowed) return null;
  return Math.max(1, Math.ceil(Number(BigInt(row.tat) - now - burst) / 1000));
};

// If the limit cannot be checked (the database is unreachable), the call goes
// ahead rather than locking everyone out; the failure is logged once a minute.
let lastFailureLog = 0;

// The same limit for any key, e.g. a phone number an OTP is sent to, so a
// limit cannot be avoided by changing devices or addresses. Counts this
// call; answers how many seconds to wait, or null when it may go ahead.
export const tooOften = async (key: string, max: number, windowMs: number): Promise<number | null> => {
  try {
    return await check(key, max, windowMs);
  } catch (error) {
    if (Date.now() - lastFailureLog > 60_000) {
      lastFailureLog = Date.now();
      console.error('[RateLimit] Could not check a rate limit; letting the request through:', error);
    }
    return null;
  }
};

// Forgets a key, e.g. once the right code was entered.
export const clearLimit = (key: string): Promise<unknown> =>
  prisma.$executeRaw`DELETE FROM "RateLimit" WHERE "key" = ${key}`.catch(() => undefined);

// For a route: per signed-in user (or per address when there is none). Use
// it AFTER authenticateToken so the user is known.
export const rateLimit = (name: string, max: number, windowMs: number, message?: string): RequestHandler =>
  (req: Request, res: Response, next: NextFunction): void => {
    const who = (req as any).user?.id || req.ip || 'unknown';
    tooOften(`${name}:${who}`, max, windowMs).then((wait) => {
      if (wait === null) {
        next();
        return;
      }
      res.setHeader('Retry-After', String(wait));
      res.status(429).json({ message: message || 'You are doing that too often. Please wait a moment and try again.' });
    });
  };

// A row whose next call is already due says nothing a missing row would not.
setInterval(() => {
  prisma.$executeRaw`DELETE FROM "RateLimit" WHERE "tat" < ${BigInt(Date.now())}`.catch(() => undefined);
}, 10 * 60 * 1000).unref();
