import { Request, Response, NextFunction, RequestHandler } from 'express';

// A small in-memory limiter for write routes: at most `max` calls per
// `windowMs` for one signed-in user (or one IP address when there is no
// user). Use it AFTER authenticateToken so the user is known.
//
// It lives in this process's memory, so it resets on a restart and is per
// server instance. That is enough to stop one account flooding a route; it
// is not a substitute for a shared limiter if the backend is ever scaled out.
const hits = new Map<string, number[]>();
let lastSweep = Date.now();

const sweep = (now: number) => {
  // Old entries are dropped every few minutes so the map cannot grow forever.
  if (now - lastSweep < 5 * 60 * 1000) return;
  lastSweep = now;
  for (const [key, times] of hits) {
    if (times.length === 0 || now - times[times.length - 1] > 60 * 60 * 1000) hits.delete(key);
  }
};

export const rateLimit = (name: string, max: number, windowMs: number, message?: string): RequestHandler =>
  (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    sweep(now);
    const who = (req as any).user?.id || req.ip || 'unknown';
    const key = `${name}:${who}`;
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      const retryInSeconds = Math.max(1, Math.ceil((windowMs - (now - recent[0])) / 1000));
      res.setHeader('Retry-After', String(retryInSeconds));
      res.status(429).json({ message: message || 'You are doing that too often. Please wait a moment and try again.' });
      return;
    }
    recent.push(now);
    hits.set(key, recent);
    next();
  };
