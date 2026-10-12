// Page-based admin access — one permission key per admin page. A role that
// has a page's key gets full access to that page (view, create, edit,
// delete); every other page shows "Access restricted". Keep the keys in sync
// with backend/src/lib/adminPages.ts.
export type AdminPage = { key: string; title: string; url: string; group: string };

// Grouped by what each page is for, in the same order as the side menu
// (components/admin/AppSidebar.tsx). The Dashboard must stay first.
export const ADMIN_PAGES: AdminPage[] = [
  { key: "page.dashboard", title: "Dashboard", url: "/", group: "Overview" },
  { key: "page.live-ops", title: "Live Operations", url: "/live-ops", group: "Overview" },
  { key: "page.analytics", title: "Analytics", url: "/analytics", group: "Overview" },
  { key: "page.bookings", title: "All Bookings", url: "/bookings", group: "Bookings" },
  { key: "page.category-bookings", title: "Category Bookings", url: "/category-bookings", group: "Bookings" },
  { key: "page.our-team-bookings", title: "Our Team Bookings", url: "/our-team-bookings", group: "Bookings" },
  { key: "page.catalog", title: "Catalog", url: "/catalog", group: "Services & Listings" },
  { key: "page.properties", title: "Properties", url: "/properties", group: "Services & Listings" },
  { key: "page.b2b", title: "B2B Businesses", url: "/b2b", group: "Services & Listings" },
  { key: "page.n2u", title: "N2U", url: "/n2u", group: "Services & Listings" },
  { key: "page.users", title: "Users", url: "/users", group: "People" },
  { key: "page.partners", title: "Partners", url: "/workers", group: "People" },
  { key: "page.companies", title: "Companies", url: "/companies", group: "People" },
  { key: "page.account-deletions", title: "Account Deletions", url: "/account-deletions", group: "People" },
  { key: "page.payments", title: "Payments", url: "/payments", group: "Payments & Offers" },
  { key: "page.withdraw-requests", title: "Withdraw Requests", url: "/withdraw-requests", group: "Payments & Offers" },
  { key: "page.subscriptions", title: "Subscriptions", url: "/subscriptions", group: "Payments & Offers" },
  { key: "page.coupons", title: "Coupons", url: "/coupons", group: "Payments & Offers" },
  { key: "page.rewards", title: "Rewards", url: "/rewards", group: "Payments & Offers" },
  { key: "page.loan-insurance", title: "Loan & Insurance", url: "/loan-insurance", group: "Payments & Offers" },
  { key: "page.emergency", title: "Emergency", url: "/emergency", group: "Support" },
  { key: "page.support", title: "Support Chat", url: "/support", group: "Support" },
  { key: "page.complaints", title: "Complaints", url: "/complaints", group: "Support" },
  { key: "page.notifications", title: "Notifications", url: "/notifications", group: "Support" },
  { key: "page.roles", title: "Roles & Access", url: "/roles", group: "Administration" },
  { key: "page.settings", title: "Settings", url: "/settings", group: "Administration" },
];

export const PAGE_GROUPS = ["Overview", "Bookings", "Services & Listings", "People", "Payments & Offers", "Support", "Administration"];

export const ALL_PAGE_KEYS = ADMIN_PAGES.map((p) => p.key);

const BOOKING_PAGES = ["page.bookings", "page.category-bookings", "page.our-team-bookings"];

// Old fine-grained keys → the pages they unlocked (the backend also converts
// stored roles once on start-up; this keeps the UI correct in the meantime).
const LEGACY_PERMISSION_TO_PAGES: Record<string, string[]> = {
  "bookings.read": BOOKING_PAGES,
  "bookings.write": BOOKING_PAGES,
  "bookings.delete": BOOKING_PAGES,
  "bookings.assign": BOOKING_PAGES,
  "users.read": ["page.users"],
  "users.write": ["page.users"],
  "users.delete": ["page.users"],
  "workers.read": ["page.partners"],
  "workers.write": ["page.partners"],
  "workers.kyc": ["page.partners"],
  "workers.delete": ["page.partners"],
  "finance.read": ["page.payments"],
  "finance.refunds": ["page.payments"],
  "settings.read": ["page.settings"],
  "settings.write": ["page.settings"],
  "roles.manage": ["page.roles"],
};

export const toPagePermissions = (permissions: string[] | null | undefined): string[] => {
  const out = new Set<string>();
  (permissions || []).forEach((p) => {
    if (ALL_PAGE_KEYS.includes(p)) out.add(p);
    else (LEGACY_PERMISSION_TO_PAGES[p] || []).forEach((page) => out.add(page));
  });
  return Array.from(out);
};

// The admin page a URL belongs to (longest matching prefix; "/" only exact).
export const pageForPath = (pathname: string): AdminPage | undefined => {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/") return ADMIN_PAGES[0];
  return ADMIN_PAGES
    .filter((p) => p.url !== "/" && (clean === p.url || clean.startsWith(p.url + "/")))
    .sort((a, b) => b.url.length - a.url.length)[0];
};
