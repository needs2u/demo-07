import type { Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import prisma from '../prismaClient';
import { jwtSecret } from './jwtSecret';
import { adminHasPage, getAdminPages, AuthRequest } from '../middleware/auth';
import { ADMIN_PAGES as P, BOOKING_PAGES } from './adminPages';
import { allowOldAppBuilds } from './appCompat';

// Socket.IO used to trust whatever ids a client put in its messages: anyone
// could join any booking's live-tracking room (the partner's and the
// customer's live location), read and write any booking or support chat as
// anyone, and join the admin room that streams every partner's location.
// The apps now send their sign-in token when they connect, and each event in
// server.ts is checked against who that token belongs to.
//
// Builds of the apps from before this change connect without a token; see
// lib/appCompat.ts.
export const allowTokenlessSockets = allowOldAppBuilds;

export type SocketUser = { id: string; role: string };

export const socketUser = async (token: unknown): Promise<SocketUser | null> => {
  if (typeof token !== 'string' || !token) return null;
  try {
    const decoded = jwt.verify(token, jwtSecret()) as { id?: string; role?: string };
    if (!decoded.id || !decoded.role) return null;
    // A deleted admin's token stops working here as well.
    if (decoded.role === 'admin' && (await getAdminPages(decoded.id)) === undefined) return null;
    return { id: decoded.id, role: decoded.role };
  } catch {
    return null;
  }
};

export const socketAdminHasPage = (user: SocketUser, pages: string[]): Promise<boolean> =>
  adminHasPage({ user } as AuthRequest, pages);

export type BookingRole = 'customer' | 'partner' | 'owner' | 'admin';

// The sender's part in a booking, or null when they have none. Only a
// positive answer is remembered (for the socket's lifetime, a minute at a
// time): location updates arrive every few seconds, and a partner who
// accepts a job after asking must not stay locked out.
export const bookingRole = async (socket: Socket, bookingId: unknown): Promise<BookingRole | null> => {
  const user: SocketUser | null = socket.data.user || null;
  if (!user || typeof bookingId !== 'string' || !bookingId) return null;
  const known: Map<string, { role: BookingRole; at: number }> = socket.data.bookingRoles || (socket.data.bookingRoles = new Map());
  const hit = known.get(bookingId);
  if (hit && Date.now() - hit.at < 60_000) return hit.role;

  let role: BookingRole | null = null;
  if (user.role === 'admin') {
    if (await socketAdminHasPage(user, [...BOOKING_PAGES, P.liveOps, P.support])) role = 'admin';
  } else {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      select: { userId: true, workerId: true, propertyOwnerId: true },
    });
    if (booking) {
      if (user.role === 'worker') role = booking.workerId === user.id ? 'partner' : null;
      else if (booking.userId === user.id) role = 'customer';
      else if (booking.propertyOwnerId === user.id) role = 'owner';
    }
  }
  if (role) known.set(bookingId, { role, at: Date.now() });
  return role;
};
