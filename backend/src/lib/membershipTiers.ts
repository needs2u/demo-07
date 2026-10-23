import prisma from '../prismaClient';

// Customer membership tiers (admin: Rewards > Membership Tiers). Each tier
// is a milestone on the number of COMPLETED bookings: e.g. Standard from 0,
// Silver from 10, Gold from 25, Platinum from 50. Stored as JSON in the
// key/value Setting table, the same way delivery plans are.
export const MEMBERSHIP_TIERS_KEY = 'MEMBERSHIP_TIERS';

export interface MembershipTier {
  id: string;
  name: string;
  // Completed bookings needed to reach this tier
  minBookings: number;
  // Hex colour the apps use for the tier's badge
  color: string;
  // Short line shown to the customer, e.g. "Priority support"
  benefits: string;
}

// Used until admin saves their own list.
export const DEFAULT_MEMBERSHIP_TIERS: MembershipTier[] = [
  { id: 'standard', name: 'Standard', minBookings: 0, color: '#64748B', benefits: 'Welcome to Needs2U' },
  { id: 'silver', name: 'Silver', minBookings: 10, color: '#94A3B8', benefits: 'Bonus reward coins on bookings' },
  { id: 'gold', name: 'Gold', minBookings: 25, color: '#D97706', benefits: 'Exclusive offers & faster support' },
  { id: 'platinum', name: 'Platinum', minBookings: 50, color: '#7C3AED', benefits: 'Top-priority support & best offers' },
];

const HEX = /^#[0-9a-fA-F]{6}$/;

// Read defensively: the settings endpoint stores any text it is given.
// Always returns at least one tier, sorted by minBookings, and the lowest
// tier always starts at 0 so every customer has one.
export const parseMembershipTiers = (raw: string | null | undefined): MembershipTier[] => {
  let list: unknown = null;
  if (raw) {
    try { list = JSON.parse(raw); } catch { list = null; }
  }
  if (!Array.isArray(list)) return DEFAULT_MEMBERSHIP_TIERS;

  const seen = new Set<number>();
  const tiers: MembershipTier[] = [];
  for (const row of list as any[]) {
    if (!row || typeof row !== 'object') continue;
    const name = String(row.name || '').trim().slice(0, 40);
    const minBookings = Math.floor(Number(row.minBookings));
    if (!name || !Number.isFinite(minBookings) || minBookings < 0 || minBookings > 100000) continue;
    if (seen.has(minBookings)) continue;
    seen.add(minBookings);
    tiers.push({
      id: String(row.id || name.toLowerCase()),
      name,
      minBookings,
      color: HEX.test(String(row.color)) ? String(row.color) : '#64748B',
      benefits: String(row.benefits || '').trim().slice(0, 140),
    });
  }
  if (tiers.length === 0) return DEFAULT_MEMBERSHIP_TIERS;
  tiers.sort((a, b) => a.minBookings - b.minBookings);
  tiers[0] = { ...tiers[0], minBookings: 0 };
  return tiers;
};

export const loadMembershipTiers = async (): Promise<MembershipTier[]> => {
  const setting = await prisma.setting.findUnique({ where: { key: MEMBERSHIP_TIERS_KEY } });
  return parseMembershipTiers(setting?.value);
};

export interface MembershipStatus {
  completedBookings: number;
  tier: MembershipTier;
  nextTier: MembershipTier | null;
  // Completed bookings still needed for nextTier (0 at the top tier)
  bookingsToNext: number;
  // 0..1 progress from the current tier's milestone to the next one
  progress: number;
  tiers: MembershipTier[];
}

export const membershipStatusFor = (completedBookings: number, tiers: MembershipTier[]): MembershipStatus => {
  let index = 0;
  tiers.forEach((t, i) => { if (completedBookings >= t.minBookings) index = i; });
  const tier = tiers[index];
  const nextTier = tiers[index + 1] || null;
  const span = nextTier ? nextTier.minBookings - tier.minBookings : 0;
  return {
    completedBookings,
    tier,
    nextTier,
    bookingsToNext: nextTier ? Math.max(0, nextTier.minBookings - completedBookings) : 0,
    progress: nextTier && span > 0 ? Math.min(1, Math.max(0, (completedBookings - tier.minBookings) / span)) : 1,
    tiers,
  };
};

export const getUserMembership = async (userId: string): Promise<MembershipStatus> => {
  const [tiers, completedBookings] = await Promise.all([
    loadMembershipTiers(),
    prisma.booking.count({ where: { userId, status: 'Completed' } }),
  ]);
  return membershipStatusFor(completedBookings, tiers);
};
