import type { QueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { getBookingsSynced } from "./bookingsSync";

// What each page asks for first, so hovering its sidebar link can fetch that
// ahead of the click and the page opens with its data. The keys and functions
// must stay the same as the page's own useQuery, or the page fetches again.
type PageQuery = { queryKey: unknown[]; queryFn: () => Promise<unknown> };

const dashboardStats: PageQuery[] = [
  { queryKey: ["dashboardStats", { range: "7D" }], queryFn: () => api.getDashboardStats({ range: "7D" }) },
];
const bookings: PageQuery[] = [
  { queryKey: ["bookings"], queryFn: getBookingsSynced },
  { queryKey: ["categories"], queryFn: api.getCategories },
];
const tickets: PageQuery[] = [{ queryKey: ["tickets"], queryFn: api.getTickets }];
const businesses: PageQuery[] = [{ queryKey: ["b2b"], queryFn: api.getB2BBusinesses }];

const PAGE_QUERIES: Record<string, PageQuery[]> = {
  "/": dashboardStats,
  "/analytics": dashboardStats,
  "/live-ops": tickets,
  "/emergency": tickets,
  "/bookings": bookings,
  "/category-bookings": bookings,
  "/our-team-bookings": bookings,
  "/properties": [{ queryKey: ["properties"], queryFn: api.getProperties }],
  "/b2b": businesses,
  "/companies": businesses,
  "/n2u": [{ queryKey: ["categories"], queryFn: api.getCategories }],
  "/users": [{ queryKey: ["users"], queryFn: api.getUsers }],
  "/workers": [{ queryKey: ["workers"], queryFn: api.getWorkers }],
  "/account-deletions": [{ queryKey: ["accountDeletionRequests"], queryFn: () => api.getAccountDeletionRequests() }],
  "/payments": [{ queryKey: ["payments"], queryFn: api.getPayments }],
  "/withdraw-requests": [{
    queryKey: ["payout", "withdraw-requests"],
    queryFn: () => api.getPayouts({ requestedBy: "partner" }).then((d: any) => d.payouts as any[]),
  }],
  "/subscriptions": [{ queryKey: ["subscriptions"], queryFn: api.getSubscriptions }],
  "/loan-insurance": [
    { queryKey: ["loan-applications"], queryFn: api.getLoanApplications },
    { queryKey: ["insurance-applications"], queryFn: api.getInsuranceApplications },
  ],
  "/notifications": [
    { queryKey: ["campaigns"], queryFn: api.getCampaigns },
    { queryKey: ["notification-stats"], queryFn: api.getNotificationStats },
  ],
  "/roles": [
    { queryKey: ["roles"], queryFn: api.getRoles },
    { queryKey: ["admins"], queryFn: api.getAdmins },
  ],
};

// Skips whatever is already fresh (the client's 30 second staleTime applies).
export const prefetchPage = (client: QueryClient, url: string) => {
  for (const query of PAGE_QUERIES[url] ?? []) client.prefetchQuery(query);
};
