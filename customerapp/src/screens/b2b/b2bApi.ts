import apiClient from '../../api/client';

// Every B2B marketplace request in one place, so screens share one
// description of what the backend offers (routes/b2b.ts and
// routes/b2bMarketplace.ts).

export interface B2BSubCategory {
  id: string;
  name: string;
  icon: string | null;
  // Icon uploaded in admin; shown instead of `icon` when set.
  image?: string | null;
  businessCount?: number;
}

export interface B2BCategory {
  id: string;
  name: string;
  icon: string;
  image: string | null;
  businessCount: number;
  subCategories: B2BSubCategory[];
  // True for a category an owner typed in while registering, as opposed to
  // one admin manages.
  custom?: boolean;
}

export interface B2BBusiness {
  id: string;
  userId: string | null;
  name: string;
  category: string;
  subCategory: string | null;
  mainCategory?: string | null;
  location: string;
  locationLink?: string | null;
  lat?: number | null;
  lng?: number | null;
  email?: string | null;
  phone?: string | null;
  altPhone?: string | null;
  whatsapp?: string | null;
  description?: string | null;
  images: string[];
  logo?: string | null;
  coverImage?: string | null;
  brochure?: string | null;
  businessType?: string | null;
  openingTime?: string | null;
  closingTime?: string | null;
  workingDays?: number[];
  tags?: string[];
  highlights?: string[];
  // What it offers (asked first when posting). On a listing from before
  // this was asked, the server works it out; the owner's own copy may be null.
  offers?: B2BOffers | null;
  // Worked out even for the owner (business page only).
  offersResolved?: B2BOffers;
  // Products: brands and how far they supply.
  brands?: string[];
  supplyRange?: string | null;
  // Services: where the work is done, areas served, years in the trade.
  serviceModes?: string[];
  serviceAreas?: string | null;
  experienceYears?: number | null;
  rating: number;
  reviews: number;
  views?: number;
  isSponsored: boolean;
  isVerified: boolean;
  // Added by the API for the caller
  isOpenNow?: boolean | null;
  isSaved?: boolean;
  isOwner?: boolean;
  distanceKm?: number | null;
  // Bought Premium Promotion; only set on the Home strip's list.
  isPromoted?: boolean;
  // For the owner, on the business page: false when buyers cannot see it.
  listedForBuyers?: boolean;
}

export interface B2BItem {
  id: string;
  b2bBusinessId: string;
  type: 'product' | 'service';
  name: string;
  description?: string | null;
  category?: string | null;
  price?: number | null;
  unit?: string | null;
  moq?: number | null;
  moqUnit?: string | null;
  images: string[];
  tag?: string | null;
  active: boolean;
  business?: Pick<B2BBusiness, 'id' | 'name' | 'location' | 'logo' | 'images' | 'isVerified' | 'rating' | 'reviews'>;
}

export interface B2BReview {
  id: string;
  b2bBusinessId: string;
  userId: string;
  rating: number;
  comment?: string | null;
  createdAt: string;
  updatedAt: string;
  user?: { name: string };
  business?: Partial<B2BBusiness>;
}

// Pending -> Quote Received -> Confirmed | Rejected. "Replied" is what the
// previous version of the app called an answered request.
export type B2BQuoteStatus = 'Pending' | 'Quote Received' | 'Replied' | 'Confirmed' | 'Rejected';

export interface B2BQuote {
  id: string;
  b2bBusinessId: string;
  customerId: string;
  message: string;
  status: B2BQuoteStatus;
  createdAt: string;
  updatedAt?: string;
  requestType?: string | null;
  itemId?: string | null;
  itemName?: string | null;
  quantity?: number | null;
  unit?: string | null;
  deliveryDate?: string | null;
  budgetRange?: string | null;
  attachment?: string | null;
  quotedPrice?: number | null;
  ownerReply?: string | null;
  repliedAt?: string | null;
  // The order that follows a confirmed quote: Processing, Dispatched,
  // Completed or Cancelled. Empty until the buyer confirms.
  orderStatus?: 'Processing' | 'Dispatched' | 'Completed' | 'Cancelled' | null;
  orderUpdatedAt?: string | null;
  business?: Partial<B2BBusiness>;
  customer?: { id?: string; name: string; phone?: string | null; email?: string | null };
}

export interface B2BBusinessDetail extends B2BBusiness {
  items: B2BItem[];
  reviewList: B2BReview[];
  myReview: B2BReview | null;
}

export type B2BOffers = 'products' | 'services' | 'both';

// The choices for what a business offers and the details asked for each.
// (Same lists as backend/src/lib/b2b.ts.)
export const OFFER_OPTIONS: { value: B2BOffers; label: string; icon: string; hint: string }[] = [
  { value: 'products', label: 'Products', icon: 'Package', hint: 'You make, supply or sell goods' },
  { value: 'services', label: 'Services', icon: 'Wrench', hint: 'You do work for customers' },
  { value: 'both', label: 'Both', icon: 'Layers', hint: 'Goods and services' },
];
export const SUPPLY_RANGES = ['Local city', 'Across the state', 'Across India', 'India & abroad'];
export const SERVICE_MODES = ["At customer's place", 'At our office', 'Online'];
// Seller types for a business that sells products; one offering only
// services is a "Service Provider".
export const PRODUCT_BUSINESS_TYPES = ['Manufacturer', 'Supplier', 'Wholesaler', 'Retailer'];

export const offersLabel = (offers?: B2BOffers | null) =>
  offers === 'both' ? 'Products & Services' : offers === 'services' ? 'Services' : offers === 'products' ? 'Products' : '';
export const offersProducts = (offers?: B2BOffers | null) => offers === 'products' || offers === 'both';
export const offersServices = (offers?: B2BOffers | null) => offers === 'services' || offers === 'both';

export interface BusinessQuery {
  q?: string;
  // 'products' or 'services': businesses offering it (or both).
  offers?: 'products' | 'services';
  category?: string;
  subCategory?: string;
  businessType?: string;
  minRating?: number;
  location?: string;
  openNow?: boolean;
  sort?: 'relevance' | 'rating' | 'newest' | 'distance';
  lat?: number;
  lng?: number;
  // One page at a time. An older server ignores these and sends everything.
  limit?: number;
  offset?: number;
  // Results the buyer is shown (not a live count): each business listed
  // learns it was found, for its owner's insights.
  track?: 1;
  // Only businesses that bought Premium Promotion, for the Home strip.
  promoted?: 1;
}

// Packages an owner can ask for from the Subscriptions page (backend
// routes/b2bPlans.ts). Admin takes the payment outside the app and assigns them.
// They are set from the packages Excel, so nothing here names a plan or a price.
// The fields marked optional are missing on a server from before Top positions.
export interface B2BPlanFeatureInfo {
  key: string;
  label: string;
  limitLabel: string | null;
  limitHint: string | null;
}
export type B2BPlanFeatures = Record<string, { enabled: boolean; limit: number | null }>;
export interface B2BPlan {
  id: string;
  kind?: 'plan' | 'top';
  rank?: number | null;
  name: string;
  description?: string | null;
  targetCustomer?: string | null;
  // The listing price; `charges.total` is what the owner pays.
  price: number;
  platformFee?: number;
  gstPercent?: number;
  charges?: { listingPrice: number; platformFee: number; taxable: number; gstAmount: number; total: number };
  durationDays: number;
  bonusDays?: number;
  validityDays?: number;
  color: string;
  sortOrder: number;
  isFree: boolean;
  active: boolean;
  features: B2BPlanFeatures;
}
// A place at the top of a category's results, one business per position.
export interface B2BTopPackage extends B2BPlan {
  status: 'available' | 'taken' | 'yours';
  until: string | null;
}
export interface B2BTopPackages {
  category: string | null;
  durations: { days: number; packages: B2BTopPackage[] }[];
}
export interface B2BPlanRequest {
  id: string;
  b2bBusinessId: string;
  // Empty if the package was deleted since; planName stays.
  planId: string | null;
  planName: string;
  planTotal: number;
  status: 'New' | 'Contacted' | 'Assigned' | 'Declined';
  createdAt: string;
  business?: { name: string };
}
export interface B2BSubscription {
  id: string;
  planId: string;
  startsAt: string;
  endsAt: string;
  status: 'Active' | 'Scheduled' | 'Expired' | 'Cancelled';
  amountPaid: number;
  source: 'online' | 'admin';
  plan?: { name: string; color: string };
}
export interface B2BBusinessPlan {
  business: { id: string; name: string; isVerified?: boolean };
  plan: B2BPlan | null;
  subscription: B2BSubscription | null;
  top?: { planId: string; rank: number; categoryName: string; endsAt: string; name: string } | null;
  features: B2BPlanFeatures;
  // Whether buyers can see the business.
  listed?: boolean;
  // Visible without a package, for example a listing from before packages.
  freeListing?: boolean;
  history: B2BSubscription[];
}
export interface B2BInsightPerson {
  name: string;
  phone: string | null;
  lastAt: string;
  count: number;
  query?: string | null;
}
export interface B2BInsights {
  business: { id: string; name: string };
  plan: { id: string; name: string; color: string; isFree: boolean } | null;
  subscription: { id: string; startsAt: string; endsAt: string } | null;
  features: B2BPlanFeatures;
  days: number;
  maxDays: number;
  totals: { views: number; viewers: number; searches: number; searchers: number; enquiries: number };
  viewers: { enabled: boolean; items: B2BInsightPerson[]; hidden: number };
  searchers: { enabled: boolean; items: B2BInsightPerson[]; hidden: number };
  keywords: { enabled: boolean; items: { query: string; count: number }[]; hidden: number };
  series: { day: string; views: number; searches: number; enquiries: number }[] | null;
}

export interface ItemQuery {
  q?: string;
  type?: 'product' | 'service';
  category?: string;
  businessId?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: 'newest' | 'price_asc' | 'price_desc';
}

// Drops empty values so "no filter" never reaches the server as "".
const clean = (params: Record<string, any>) => {
  const out: Record<string, any> = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '' || value === false) return;
    out[key] = value;
  });
  return out;
};

const get = <T,>(url: string, params?: Record<string, any>) =>
  apiClient.get(url, { params: params ? clean(params) : undefined }).then((res) => res.data as T);

// ---------------------------------------------------------------------------
// Older backend
//
// A backend from before the marketplace has the listings, the B2B categories
// and the free-text quote requests, but none of the routes added with it
// (they answer 404). So that the screens still show the data that exists
// instead of coming up empty, each read below falls back to what that
// backend does offer. Saving, reviews, products and structured quotes have
// no older equivalent and simply stay unavailable until it is updated.
// ---------------------------------------------------------------------------

const isMissingRoute = (error: any) => error?.response?.status === 404;
const lower = (value: string | null | undefined) => (value || '').trim().toLowerCase();

// The marketplace backend adds these fields to every listing; without them
// the list came from the older backend, which ignores search and filters.
const fromOlderBackend = (rows: B2BBusiness[]) => rows.length > 0 && !('isOpenNow' in rows[0]);

// Listings created before "business type" existed have none saved, which
// would leave every type filter empty. Until an owner or admin picks one,
// the type is read off the listing's category: clear makers, wholesalers,
// suppliers and shops are recognised by name, and anything else — clinics,
// schools, banks, salons, repair — is a service provider. A type that was
// actually chosen always wins.
// (Keep this list identical in backend/src/lib/b2b.ts and the customer app's
// b2bApi.ts.)
const BUSINESS_TYPE_RULES: [string, RegExp][] = [
  ['Manufacturer', /manufactur|factory|machinery|packaging|processing|fabricat|industr|solar/],
  ['Wholesaler', /wholesale|distribut|trader|trading/],
  ['Supplier', /supplier|supplies|medical equipment|agricultur|pharmaceutical|milk|dairy/],
  ['Retailer', /store|shop|boutique|jewel|textile|garment|electronic|toys?\b|bags?\b|luggage|optical|kirana|decor|furniture|cafe|chai|\btea\b|food court|restaurant|bakery|mobile|footwear|saree|fashion|mart\b/],
];

export const resolveBusinessType = (business: { businessType?: string | null; category?: string | null; subCategory?: string | null }): string => {
  if (business.businessType) return business.businessType;
  const text = `${business.category || ''} ${business.subCategory || ''}`.toLowerCase();
  const match = BUSINESS_TYPE_RULES.find(([, pattern]) => pattern.test(text));
  return match ? match[0] : 'Service Provider';
};

const legacyBusinesses = () => get<B2BBusiness[]>('/b2b');

// Apply on the device the filters and sort the older backend ignores.
const filterLocally = (rows: B2BBusiness[], query: BusinessQuery) => {
  // Same rule as the server's search: every word must be found somewhere.
  const words = lower(query.q).split(/\s+/).filter(Boolean);
  const category = lower(query.category);
  const subCategory = lower(query.subCategory);
  const location = lower(query.location);
  const types = (query.businessType || '').split(',').map(lower).filter(Boolean);
  const out = rows
    .map((row) => ({ ...row, businessType: resolveBusinessType(row), mainCategory: row.mainCategory ?? row.category, isOpenNow: row.isOpenNow ?? null, isSaved: !!row.isSaved, distanceKm: row.distanceKm ?? null }))
    .filter((row) => {
      const haystack = [row.name, row.category, row.subCategory, row.description, row.location].map(lower).join(' ');
      if (!words.every((word) => haystack.includes(word))) return false;
      if (category && lower(row.category) !== category) return false;
      if (subCategory && lower(row.category) !== subCategory && lower(row.subCategory) !== subCategory) return false;
      if (location && !lower(row.location).includes(location)) return false;
      if (query.minRating && (row.rating || 0) < query.minRating) return false;
      if (types.length > 0 && !types.includes(lower(row.businessType))) return false;
      // Opening hours do not exist on an older listing.
      if (query.openNow) return false;
      return true;
    });
  if (query.sort === 'rating') out.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  else if (query.sort === 'relevance') out.sort((a, b) => Number(b.isSponsored) - Number(a.isSponsored) || (b.rating || 0) - (a.rating || 0));
  return out;
};

const legacyCategories = async (): Promise<B2BCategory[]> => {
  const [rows, businesses] = await Promise.all([
    get<any[]>('/categories/b2b/subcategories'),
    legacyBusinesses().catch(() => [] as B2BBusiness[]),
  ]);
  const managed: B2BCategory[] = rows
    .filter((row) => row.active !== false)
    .map((row) => ({
      id: row.id || row._id,
      name: row.name,
      icon: row.icon,
      image: typeof row.imageKey === 'string' && row.imageKey.startsWith('http') ? row.imageKey : null,
      businessCount: businesses.filter((b) => lower(b.category) === lower(row.name)).length,
      subCategories: [],
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  // Categories owners typed in themselves ("Other" on the registration
  // form), listed after admin's — same as the marketplace backend does.
  // Includes the ones admin switched off: those must not come back as an
  // owner-typed category just because businesses still carry the name.
  const known = new Set(rows.map((row) => lower(row.name)));
  const custom = new Map<string, B2BCategory>();
  businesses.forEach((b) => {
    const name = (b.category || '').trim();
    const key = lower(name);
    if (!name || known.has(key)) return;
    const entry = custom.get(key);
    if (entry) entry.businessCount += 1;
    else custom.set(key, { id: `custom-${key.replace(/[^a-z0-9]+/g, '-')}`, name, icon: 'Briefcase', image: null, businessCount: 1, subCategories: [], custom: true });
  });
  return [...managed, ...[...custom.values()].sort((a, b) => a.name.localeCompare(b.name))];
};

const legacyBusiness = async (id: string): Promise<B2BBusinessDetail | null> => {
  const [listed, mine] = await Promise.all([
    legacyBusinesses().catch(() => [] as B2BBusiness[]),
    // The owner's own not-yet-verified listing is only in this list.
    get<B2BBusiness[]>('/b2b/my-businesses').catch(() => [] as B2BBusiness[]),
  ]);
  const own = mine.find((b) => b.id === id);
  const found = own || listed.find((b) => b.id === id);
  if (!found) return null;
  return {
    ...found,
    subCategory: found.subCategory ?? null,
    businessType: resolveBusinessType(found),
    mainCategory: found.category,
    isOpenNow: null,
    isSaved: false,
    isOwner: !!own,
    items: [],
    reviewList: [],
    myReview: null,
  };
};

// A to Z, ignoring case. The server lists admin's categories first and the
// owner-typed ones after; screens that show the whole list as one use this
// so, for example, Hospital sits next to Healthcare.
export const sortByName = <T extends { name: string }>(rows: T[]): T[] =>
  [...rows].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));

// Reads that have no older equivalent return this instead of failing.
const emptyIfMissing = <T,>(fallback: T) => (error: any): T => {
  if (isMissingRoute(error)) return fallback;
  throw error;
};

// For browsing: only categories (and sub-categories) with listings buyers
// can see, so no tile opens on an empty page. The add/edit business form
// uses the full list, so an empty category can still be chosen there.
const withListings = (rows: B2BCategory[]) =>
  rows
    .filter((c) => (c.businessCount ?? 1) > 0)
    .map((c) => ({ ...c, subCategories: (c.subCategories || []).filter((s: any) => (s.businessCount ?? 1) > 0) }));

export const b2bApi = {
  categories: () => get<B2BCategory[]>('/b2b/categories').catch((error) => {
    if (isMissingRoute(error)) return legacyCategories();
    throw error;
  }),
  browseCategories: () => b2bApi.categories().then(withListings),
  businesses: async (query: BusinessQuery = {}) => {
    const rows = await get<B2BBusiness[]>('/b2b', query);
    if (!fromOlderBackend(rows)) return rows;
    return filterLocally(rows, query);
  },
  business: (id: string) => get<B2BBusinessDetail>(`/b2b/${id}`).catch(async (error) => {
    if (!isMissingRoute(error)) throw error;
    const found = await legacyBusiness(id);
    if (!found) throw error;
    return found;
  }),
  recordView: (id: string) => apiClient.post(`/b2b/${id}/view`).catch(() => undefined),
  items: (query: ItemQuery = {}) => get<B2BItem[]>('/b2b/items', query).catch(emptyIfMissing<B2BItem[]>([])),

  // Buyer
  toggleSave: (id: string, saved: boolean) => apiClient.post(`/b2b/${id}/save`, { saved }).then((res) => res.data as { saved: boolean }),
  saved: () => get<B2BBusiness[]>('/b2b/saved').catch(emptyIfMissing<B2BBusiness[]>([])),
  myReviews: () => get<B2BReview[]>('/b2b/my-reviews').catch(emptyIfMissing<B2BReview[]>([])),
  saveReview: (id: string, rating: number, comment: string) => apiClient.post(`/b2b/${id}/reviews`, { rating, comment }).then((res) => res.data as B2BReview),
  deleteReview: (reviewId: string) => apiClient.delete(`/b2b/reviews/${reviewId}`).then((res) => res.data),
  requestQuote: (id: string, body: Record<string, any>) =>
    apiClient.post(`/b2b/${id}/quote`, body).then((res) => res.data as B2BQuote).catch((error) => {
      // The older backend stores only a free-text message and rejects a
      // request without one, so the form's fields are sent as that message.
      if (error?.response?.status !== 400 || body.message) throw error;
      const summary = [
        body.requestType && body.itemName ? `${body.requestType}: ${body.itemName}` : body.itemName,
        body.quantity ? `Quantity: ${body.quantity}${body.unit ? ` ${body.unit}` : ''}` : null,
        body.deliveryDate ? `Needed by: ${body.deliveryDate}` : null,
        body.budgetRange ? `Budget: ${body.budgetRange}` : null,
      ].filter(Boolean).join('\n');
      return apiClient.post(`/b2b/${id}/quote`, { ...body, message: summary }).then((res) => res.data as B2BQuote);
    }),
  myEnquiries: () => get<B2BQuote[]>('/b2b/my-enquiries').catch(emptyIfMissing<B2BQuote[]>([])),
  mySummary: () =>
    get<{ enquiries: number; quotes: number; orders: number; saved: number; reviews: number; recentEnquiries: B2BQuote[] }>('/b2b/my-summary')
      .catch(emptyIfMissing({ enquiries: 0, quotes: 0, orders: 0, saved: 0, reviews: 0, recentEnquiries: [] as B2BQuote[] })),
  // One request, fresh from the server. Null when the server is an older
  // one without this route, so the caller keeps what it already shows.
  quote: (quoteId: string) => get<B2BQuote>(`/b2b/quotes/${quoteId}`).catch(emptyIfMissing<B2BQuote | null>(null)),
  setOrderStatus: (quoteId: string, orderStatus: 'Dispatched' | 'Completed' | 'Cancelled') => apiClient.put(`/b2b/quotes/${quoteId}/order`, { orderStatus }).then((res) => res.data as B2BQuote),
  setQuoteStatus: (quoteId: string, status: 'Confirmed' | 'Rejected') => apiClient.put(`/b2b/quotes/${quoteId}/status`, { status }).then((res) => res.data as B2BQuote),

  // Owner
  myBusinesses: () => get<B2BBusiness[]>('/b2b/my-businesses'),
  createBusiness: (body: Record<string, any>) => apiClient.post('/b2b', body).then((res) => res.data as B2BBusiness),
  updateBusiness: (id: string, body: Record<string, any>) => apiClient.put(`/b2b/${id}`, body).then((res) => res.data as B2BBusiness & { sentBackForApproval?: boolean }),
  // `archived` is true when the listing had requests, chats or reviews and
  // was therefore hidden rather than deleted outright.
  removeBusiness: (id: string) => apiClient.delete(`/b2b/${id}`).then((res) => res.data as { success: boolean; archived?: boolean }),
  // Chat. A buyer talks to a business; an owner has one thread per buyer.
  chatWithBusiness: (businessId: string) => get<any[]>(`/b2b/${businessId}/chat`),
  sendToBusiness: (businessId: string, text: string) => apiClient.post(`/b2b/${businessId}/chat`, { text }).then((res) => res.data),
  myChatThreads: () => get<any[]>('/b2b/my-chats'),
  chatWithBuyer: (businessId: string, customerId: string) => get<any[]>(`/b2b/${businessId}/chat/${customerId}`),
  sendToBuyer: (businessId: string, customerId: string, text: string) => apiClient.post(`/b2b/${businessId}/chat/${customerId}`, { text }).then((res) => res.data),
  ownerSummary: (days: number) => get<{
    days: number;
    businesses: Partial<B2BBusiness>[];
    enquiries: number;
    newQuotes: number;
    orders: number;
    products: number;
    rating: number;
    leads: number;
    recentEnquiries: B2BQuote[];
  }>('/b2b/owner-summary', { days }).catch(async (error) => {
    if (!isMissingRoute(error)) throw error;
    // Built from the two lists the older backend does have: the owner's
    // listings and the requests they received.
    const [businesses, quotes] = await Promise.all([
      get<B2BBusiness[]>('/b2b/my-businesses'),
      get<B2BQuote[]>('/b2b/my-quotes').catch(() => [] as B2BQuote[]),
    ]);
    const since = Date.now() - days * 24 * 60 * 60 * 1000;
    const inPeriod = quotes.filter((quote) => new Date(quote.createdAt).getTime() >= since);
    const reviewTotal = businesses.reduce((n, b) => n + (b.reviews || 0), 0);
    return {
      days,
      businesses,
      enquiries: inPeriod.length,
      newQuotes: inPeriod.filter((quote) => quote.status === 'Pending').length,
      orders: inPeriod.filter((quote) => quote.status === 'Confirmed').length,
      products: 0,
      rating: reviewTotal > 0 ? Math.round((businesses.reduce((n, b) => n + (b.rating || 0) * (b.reviews || 0), 0) / reviewTotal) * 10) / 10 : 0,
      leads: businesses.reduce((n, b) => n + (b.views || 0), 0),
      recentEnquiries: quotes.slice(0, 5),
    };
  }),
  incomingQuotes: () => get<B2BQuote[]>('/b2b/my-quotes'),
  replyToQuote: (quoteId: string, quotedPrice: string, ownerReply: string) => apiClient.put(`/b2b/quotes/${quoteId}/reply`, { quotedPrice, ownerReply }).then((res) => res.data as B2BQuote),
  myItems: (businessId?: string) => get<B2BItem[]>('/b2b/my-items', { businessId }).catch(emptyIfMissing<B2BItem[]>([])),
  createItem: (businessId: string, body: Record<string, any>) => apiClient.post(`/b2b/${businessId}/items`, body).then((res) => res.data as B2BItem),
  updateItem: (itemId: string, body: Record<string, any>) => apiClient.put(`/b2b/items/${itemId}`, body).then((res) => res.data as B2BItem),
  deleteItem: (itemId: string) => apiClient.delete(`/b2b/items/${itemId}`).then((res) => res.data),
  receivedReviews: () => get<B2BReview[]>('/b2b/received-reviews').catch(emptyIfMissing<B2BReview[]>([])),

  // Packages. A server without them answers with no plans.
  plans: () => get<{ features: B2BPlanFeatureInfo[]; plans: B2BPlan[] }>('/b2b-plans')
    .catch(emptyIfMissing({ features: [] as B2BPlanFeatureInfo[], plans: [] as B2BPlan[] })),
  businessPlan: (businessId: string) => get<B2BBusinessPlan>(`/b2b-plans/business/${businessId}`)
    .catch(emptyIfMissing<B2BBusinessPlan | null>(null)),
  // With a business, which positions are free in its category.
  topPackages: (businessId?: string) => get<B2BTopPackages>(businessId ? `/b2b-plans/top/${businessId}` : '/b2b-plans/top')
    .catch(emptyIfMissing<B2BTopPackages | null>(null)),
  requestPlan: (body: { businessId: string; planId: string; contactName: string; contactPhone: string; contactEmail: string; message: string }) =>
    apiClient.post('/b2b-plans/requests', body).then((res) => res.data as { id: string; status: string }),
  myPlanRequests: () => get<B2BPlanRequest[]>('/b2b-plans/requests/mine').catch(emptyIfMissing<B2BPlanRequest[]>([])),
  insights: (businessId: string, days: number) => get<B2BInsights>(`/b2b-plans/insights/${businessId}`, { days })
    .catch(emptyIfMissing<B2BInsights | null>(null)),
};

// The server's own explanation when there is one ("You cannot review your
// own business"), otherwise a plain fallback.
export const b2bErrorMessage = (error: any, fallback = 'Something went wrong. Please try again.') =>
  error?.response?.data?.message || fallback;
