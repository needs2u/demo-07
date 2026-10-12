// Page-based admin access (admin1's Roles & Access matrix).
//
// Every admin1 page has exactly one permission key. A role that has a page's
// key gets full access to that page — view, create, edit, delete — and
// nothing else. Keep this list in sync with admin1/src/lib/adminPages.ts.
export const ADMIN_PAGES = {
  dashboard: 'page.dashboard',
  liveOps: 'page.live-ops',
  analytics: 'page.analytics',
  bookings: 'page.bookings',
  categoryBookings: 'page.category-bookings',
  ourTeamBookings: 'page.our-team-bookings',
  properties: 'page.properties',
  b2b: 'page.b2b',
  n2u: 'page.n2u',
  emergency: 'page.emergency',
  support: 'page.support',
  complaints: 'page.complaints',
  notifications: 'page.notifications',
  users: 'page.users',
  partners: 'page.partners',
  companies: 'page.companies',
  accountDeletions: 'page.account-deletions',
  payments: 'page.payments',
  withdrawRequests: 'page.withdraw-requests',
  loans: 'page.loan-insurance',
  rewards: 'page.rewards',
  coupons: 'page.coupons',
  subscriptions: 'page.subscriptions',
  catalog: 'page.catalog',
  roles: 'page.roles',
  settings: 'page.settings',
} as const;

export type AdminPageKey = typeof ADMIN_PAGES[keyof typeof ADMIN_PAGES];

export const ALL_PAGE_KEYS: string[] = Object.values(ADMIN_PAGES);

// Groups of pages that share the same backend data.
export const BOOKING_PAGES = [ADMIN_PAGES.bookings, ADMIN_PAGES.categoryBookings, ADMIN_PAGES.ourTeamBookings];

// The previous fine-grained keys, converted once to the pages they unlocked
// (see migrateLegacyRolePermissions). Only the matching pages — nothing extra.
export const LEGACY_PERMISSION_TO_PAGES: Record<string, string[]> = {
  'bookings.read': BOOKING_PAGES,
  'bookings.write': BOOKING_PAGES,
  'bookings.delete': BOOKING_PAGES,
  'bookings.assign': BOOKING_PAGES,
  'users.read': [ADMIN_PAGES.users],
  'users.write': [ADMIN_PAGES.users],
  'users.delete': [ADMIN_PAGES.users],
  'workers.read': [ADMIN_PAGES.partners],
  'workers.write': [ADMIN_PAGES.partners],
  'workers.kyc': [ADMIN_PAGES.partners],
  'workers.delete': [ADMIN_PAGES.partners],
  'finance.read': [ADMIN_PAGES.payments],
  'finance.refunds': [ADMIN_PAGES.payments],
  'settings.read': [ADMIN_PAGES.settings],
  'settings.write': [ADMIN_PAGES.settings],
  'roles.manage': [ADMIN_PAGES.roles],
};

// Converts a role's stored permissions to page keys: page keys are kept,
// legacy keys become their pages, anything unknown is dropped.
export const toPagePermissions = (permissions: string[] | null | undefined): string[] => {
  const out = new Set<string>();
  (permissions || []).forEach((p) => {
    if (ALL_PAGE_KEYS.includes(p)) out.add(p);
    else (LEGACY_PERMISSION_TO_PAGES[p] || []).forEach((page) => out.add(page));
  });
  return Array.from(out);
};
