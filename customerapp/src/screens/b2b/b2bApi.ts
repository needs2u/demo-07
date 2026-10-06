import apiClient from '../../api/client';

// Every B2B marketplace request in one place, so screens share one
// description of what the backend offers (routes/b2b.ts and
// routes/b2bMarketplace.ts).

export interface B2BSubCategory {
  id: string;
  name: string;
  icon: string | null;
  businessCount?: number;
}

export interface B2BCategory {
  id: string;
  name: string;
  icon: string;
  image: string | null;
  businessCount: number;
  subCategories: B2BSubCategory[];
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
  business?: Partial<B2BBusiness>;
  customer?: { id?: string; name: string; phone?: string | null; email?: string | null };
}

export interface B2BBusinessDetail extends B2BBusiness {
  items: B2BItem[];
  reviewList: B2BReview[];
  myReview: B2BReview | null;
}

export interface BusinessQuery {
  q?: string;
  category?: string;
  subCategory?: string;
  businessType?: string;
  minRating?: number;
  location?: string;
  openNow?: boolean;
  sort?: 'relevance' | 'rating' | 'newest' | 'distance';
  lat?: number;
  lng?: number;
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

export const b2bApi = {
  categories: () => get<B2BCategory[]>('/b2b/categories'),
  businesses: (query: BusinessQuery = {}) => get<B2BBusiness[]>('/b2b', query),
  business: (id: string) => get<B2BBusinessDetail>(`/b2b/${id}`),
  recordView: (id: string) => apiClient.post(`/b2b/${id}/view`).catch(() => undefined),
  items: (query: ItemQuery = {}) => get<B2BItem[]>('/b2b/items', query),

  // Buyer
  toggleSave: (id: string, saved: boolean) => apiClient.post(`/b2b/${id}/save`, { saved }).then((res) => res.data as { saved: boolean }),
  saved: () => get<B2BBusiness[]>('/b2b/saved'),
  myReviews: () => get<B2BReview[]>('/b2b/my-reviews'),
  saveReview: (id: string, rating: number, comment: string) => apiClient.post(`/b2b/${id}/reviews`, { rating, comment }).then((res) => res.data as B2BReview),
  deleteReview: (reviewId: string) => apiClient.delete(`/b2b/reviews/${reviewId}`).then((res) => res.data),
  requestQuote: (id: string, body: Record<string, any>) => apiClient.post(`/b2b/${id}/quote`, body).then((res) => res.data as B2BQuote),
  myEnquiries: () => get<B2BQuote[]>('/b2b/my-enquiries'),
  mySummary: () => get<{ enquiries: number; quotes: number; orders: number; saved: number; reviews: number; recentEnquiries: B2BQuote[] }>('/b2b/my-summary'),
  setQuoteStatus: (quoteId: string, status: 'Confirmed' | 'Rejected') => apiClient.put(`/b2b/quotes/${quoteId}/status`, { status }).then((res) => res.data as B2BQuote),

  // Owner
  myBusinesses: () => get<B2BBusiness[]>('/b2b/my-businesses'),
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
  }>('/b2b/owner-summary', { days }),
  incomingQuotes: () => get<B2BQuote[]>('/b2b/my-quotes'),
  replyToQuote: (quoteId: string, quotedPrice: string, ownerReply: string) => apiClient.put(`/b2b/quotes/${quoteId}/reply`, { quotedPrice, ownerReply }).then((res) => res.data as B2BQuote),
  myItems: (businessId?: string) => get<B2BItem[]>('/b2b/my-items', { businessId }),
  createItem: (businessId: string, body: Record<string, any>) => apiClient.post(`/b2b/${businessId}/items`, body).then((res) => res.data as B2BItem),
  updateItem: (itemId: string, body: Record<string, any>) => apiClient.put(`/b2b/items/${itemId}`, body).then((res) => res.data as B2BItem),
  deleteItem: (itemId: string) => apiClient.delete(`/b2b/items/${itemId}`).then((res) => res.data),
  receivedReviews: () => get<B2BReview[]>('/b2b/received-reviews'),
};

// The server's own explanation when there is one ("You cannot review your
// own business"), otherwise a plain fallback.
export const b2bErrorMessage = (error: any, fallback = 'Something went wrong. Please try again.') =>
  error?.response?.data?.message || fallback;
