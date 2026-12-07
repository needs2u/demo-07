import axios from 'axios';

// Vite auto-loads .env.development for `npm run dev` and .env.production for
// `npm run build` (Vercel); .env.testing is available via `--mode testing`.
export const SOCKET_URL = import.meta.env.VITE_API_URL || 'https://backend-production-e4c3.up.railway.app';

// For io(SOCKET_URL, { auth: socketAuth }): the server lets only admins
// whose role has Live Ops or Support see partners' live locations and the
// support chats. Read again on every reconnect.
export const socketAuth = (cb: (data: object) => void) =>
  cb({ token: typeof window !== 'undefined' ? localStorage.getItem('admin_token') : null });
export const API_URL = `${SOCKET_URL}/api`;

export const resolveImageUrl = (url: string | null | undefined) => {
  if (!url) return '';
  let resolved = url;
  if (url.startsWith('file://')) {
    return url;
  }
  if (url.startsWith('http://') || url.startsWith('https://')) {
    const isLocalAddress = url.includes('localhost') || url.includes('127.0.0.1') || url.includes('192.168.');
    if (isLocalAddress && url.includes('/uploads/')) {
      const filename = url.substring(url.lastIndexOf('/uploads/'));
      resolved = `${SOCKET_URL}${filename}`;
    }
  } else if (url.includes('/uploads/')) {
    const filename = url.substring(url.lastIndexOf('/uploads/'));
    resolved = `${SOCKET_URL}${filename}`;
  }
  
  if (SOCKET_URL.startsWith('https://') && resolved.startsWith('http://')) {
    resolved = resolved.replace('http://', 'https://');
  }
  return resolved;
};

// A plain `<a download href={url}>` doesn't force a download for
// cross-origin URLs (the backend/Supabase storage origin, not admin1's own) —
// browsers just navigate to it instead. Fetching as a blob and downloading
// that works regardless of origin.
export const downloadImage = async (url: string, filename?: string) => {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename || url.split('/').pop()?.split('?')[0] || 'image';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(blobUrl);
  } catch {
    // CORS or network failure — fall back to opening it in a new tab so the
    // admin can still save it manually instead of the click silently doing nothing.
    window.open(url, '_blank');
  }
};

export const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('admin_token') : null;
  if (token) {
    if (config.headers && typeof (config.headers as any).set === 'function') {
      (config.headers as any).set('Authorization', `Bearer ${token}`);
    } else {
      config.headers = config.headers || {};
      config.headers['Authorization'] = `Bearer ${token}`;
    }
  }
  return config;
});

export const api = {
  // Auth
  adminLogin: (data: any) => apiClient.post('/auth/admin/login', data).then(res => res.data),
  getAdminMe: () => apiClient.get('/auth/admin/me').then(res => res.data),

  // Upload
  uploadImage: async (file: File) => {
    // Local development only (admin1/.env.local): straight to the local
    // backend's uploads folder, never the live storage bucket.
    if (import.meta.env.VITE_LOCAL_UPLOADS === 'true') {
      const formData = new FormData();
      formData.append('image', file);
      const res = await apiClient.post('/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      return { url: res.data.fileUrl || res.data.url };
    }
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${fileExt}`;
      const filePath = `${fileName}`;

      // Fetched on the first upload: the Supabase library was about a quarter
      // of the download every page waited for, and only this uses it.
      const { supabase } = await import('./supabase');
      const { error } = await supabase.storage.from('images').upload(filePath, file);
      if (!error) {
        const { data } = supabase.storage.from('images').getPublicUrl(filePath);
        if (data?.publicUrl) return { url: data.publicUrl };
      }
    } catch (err) {
      console.warn('Supabase upload failed, using backend fallback:', err);
    }

    const formData = new FormData();
    formData.append('image', file);
    const res = await apiClient.post('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return { url: res.data.fileUrl || res.data.url };
  },

  // Categories
  getCategories: () => apiClient.get('/categories').then(res => res.data),
  createCategory: (data: any) => apiClient.post('/categories', data).then(res => res.data),
  updateCategory: (id: string, data: any) => apiClient.put(`/categories/${id}`, data).then(res => res.data),
  deleteCategory: (id: string) => apiClient.delete(`/categories/${id}`).then(res => res.data),

  // Subcategories
  getSubcategories: (categoryId: string) => apiClient.get(`/categories/${categoryId}/subcategories`).then(res => res.data),
  getAllSubcategories: () => apiClient.get('/categories/subcategories/all').then(res => res.data),
  createSubcategory: (categoryId: string, data: any) => apiClient.post(`/categories/${categoryId}/subcategories`, data).then(res => res.data),
  updateSubcategory: (categoryId: string, subId: string, data: any) => apiClient.put(`/categories/${categoryId}/subcategories/${subId}`, data).then(res => res.data),
  deleteSubcategory: (categoryId: string, subId: string) => apiClient.delete(`/categories/${categoryId}/subcategories/${subId}`).then(res => res.data),

  // Sub-services (leaf-level items within a subcategory, e.g. "Gas Refilling" under "AC & Cooling Services")
  getSubServices: (categoryId: string, subId: string) => apiClient.get(`/categories/${categoryId}/subcategories/${subId}/services`).then(res => res.data),
  createSubService: (categoryId: string, subId: string, data: any) => apiClient.post(`/categories/${categoryId}/subcategories/${subId}/services`, data).then(res => res.data),
  updateSubService: (categoryId: string, subId: string, serviceId: string, data: any) => apiClient.put(`/categories/${categoryId}/subcategories/${subId}/services/${serviceId}`, data).then(res => res.data),
  deleteSubService: (categoryId: string, subId: string, serviceId: string) => apiClient.delete(`/categories/${categoryId}/subcategories/${subId}/services/${serviceId}`).then(res => res.data),

  // Service Options (the layer under a sub-service, for Skilled Professionals). They come with getSubServices.
  createServiceOption: (categoryId: string, subId: string, serviceId: string, data: any) => apiClient.post(`/categories/${categoryId}/subcategories/${subId}/services/${serviceId}/options`, data).then(res => res.data),
  updateServiceOption: (categoryId: string, subId: string, serviceId: string, optionId: string, data: any) => apiClient.put(`/categories/${categoryId}/subcategories/${subId}/services/${serviceId}/options/${optionId}`, data).then(res => res.data),
  deleteServiceOption: (categoryId: string, subId: string, serviceId: string, optionId: string) => apiClient.delete(`/categories/${categoryId}/subcategories/${subId}/services/${serviceId}/options/${optionId}`).then(res => res.data),

  // Workers
  // /workers/admin/all (not the public /workers list) — returns full KYC/
  // bank/vehicle document data via requireAdminAuth, needed for the
  // Verification Queue and worker detail dialog.
  getWorkers: () => apiClient.get('/workers/admin/all').then(res => res.data),
  getLoanApplications: () => apiClient.get('/workers/admin/loan-applications').then(res => res.data),
  getInsuranceApplications: () => apiClient.get('/workers/admin/insurance-applications').then(res => res.data),
  updateWorkerKycStatus: (id: string, status: string, reason?: string) => apiClient.patch(`/workers/${id}/kyc/status`, { status, reason }).then(res => res.data),
  updateWorkerBankStatus: (id: string, status: string, reason?: string) => apiClient.patch(`/workers/${id}/bank/status`, { status, reason }).then(res => res.data),
  updateWorkerVehicleStatus: (workerId: string, vehicleId: string, status: string, reason?: string) => apiClient.patch(`/workers/${workerId}/vehicles/${vehicleId}/status`, { status, reason }).then(res => res.data),
  // Same routes the worker's own app calls to submit/edit their KYC/bank/
  // vehicle info — requireSelfOrAdmin on the backend already lets an admin
  // token through, so admin can now directly correct these instead of only
  // being able to approve/reject whatever the worker submitted.
  updateWorkerKyc: (id: string, data: any) => apiClient.post(`/workers/${id}/kyc`, data).then(res => res.data),
  updateWorkerBank: (id: string, data: any) => apiClient.post(`/workers/${id}/bank`, data).then(res => res.data),
  updateWorkerVehicle: (id: string, data: any) => apiClient.post(`/workers/${id}/vehicles`, data).then(res => res.data),
  // The worker's own application details (name/email/phone/address/about/
  // experience/dob/gender/prefArea/languages) and registered services had
  // no admin edit path at all — same PUT /workers/:id route the worker's
  // own Edit Profile / Registered Services screens call.
  updateWorker: (id: string, data: any) => apiClient.put(`/workers/${id}`, data).then(res => res.data),
  deleteWorkerPermanently: (id: string) => apiClient.delete(`/workers/${id}`).then(res => res.data),

  // Bookings
  getBookings: () => apiClient.get('/bookings/all').then(res => res.data),
  // Only the bookings changed (or with new call logs) since `since` — see lib/bookingsSync.ts.
  getBookingsChangedSince: (since: string) => apiClient.get('/bookings/all', { params: { updatedSince: since } }).then(res => res.data),
  getBooking: (id: string) => apiClient.get(`/bookings/${id}`).then(res => res.data),
  updateBookingStatus: (id: string, status: string) => apiClient.patch(`/bookings/${id}/status`, { status }).then(res => res.data),
  assignWorkerToBooking: (id: string, workerId: string) => apiClient.patch(`/bookings/${id}/assign-worker`, { workerId }).then(res => res.data),
  getBookingChat: (id: string) => apiClient.get(`/chat/booking/${id}`).then(res => res.data),
  
  // Payments
  getPayments: () => apiClient.get('/payments').then(res => res.data),
  
  // Users
  getUsers: () => apiClient.get('/users').then(res => res.data),
  updateUserRole: (id: string, role: string) => apiClient.patch(`/users/${id}/role`, { role }).then(res => res.data),
  deleteUserPermanently: (id: string) => apiClient.delete(`/users/${id}`).then(res => res.data),
  
  // Tickets
  getTickets: () => apiClient.get('/tickets').then(res => res.data),
  createTicket: (data: any) => apiClient.post('/tickets', data).then(res => res.data),
  updateTicket: (id: string, data: any) => apiClient.patch(`/tickets/${id}`, data).then(res => res.data),
  
  // Stats/Analytics
  getDashboardStats: (params?: { range?: string, from?: string, to?: string }) => apiClient.get('/stats', { params }).then(res => res.data),
  getTopbarStats: () => apiClient.get('/stats/topbar').then(res => res.data),

  // Notifications & Push Campaigns
  getCampaigns: () => apiClient.get('/notifications/campaigns').then(res => res.data),
  createCampaign: (data: any) => apiClient.post('/notifications', data).then(res => res.data),
  getNotificationStats: () => apiClient.get('/notifications/stats').then(res => res.data),
  getNotificationTemplates: () => apiClient.get('/notifications/templates').then(res => res.data),
  createNotificationTemplate: (data: any) => apiClient.post('/notifications/templates', data).then(res => res.data),
  updateNotificationTemplate: (id: string, data: any) => apiClient.put(`/notifications/templates/${id}`, data).then(res => res.data),
  deleteNotificationTemplate: (id: string) => apiClient.delete(`/notifications/templates/${id}`).then(res => res.data),
  sendNotificationTemplate: (id: string) => apiClient.post(`/notifications/templates/${id}/send`).then(res => res.data),

  // Roles & Admins
  getRoles: () => apiClient.get('/roles').then(res => res.data),
  createRole: (data: any) => apiClient.post('/roles', data).then(res => res.data),
  updateRole: (id: string, data: any) => apiClient.put(`/roles/${id}`, data).then(res => res.data),
  deleteRole: (id: string) => apiClient.delete(`/roles/${id}`).then(res => res.data),
  getAdmins: () => apiClient.get('/admins').then(res => res.data),
  createAdmin: (data: any) => apiClient.post('/admins', data).then(res => res.data),
  deleteAdmin: (id: string) => apiClient.delete(`/admins/${id}`).then(res => res.data),
  // Latest 200 entries as a plain list (Roles & Access page)
  getAuditLog: () => apiClient.get('/audit-log', { params: { limit: 200 } }).then(res => (Array.isArray(res.data) ? res.data : res.data?.entries || [])),
  // Audit Log page: paged + filtered → { entries, total, page, limit }
  getAuditLogPage: (params: Record<string, string | number | undefined>) => apiClient.get('/audit-log', { params }).then(res => res.data),
  getAuditFilters: () => apiClient.get('/audit-log/filters').then(res => res.data),
  // App Analytics page (customer app, partner app and admin usage + booking demand)
  getAppAnalytics: (params: { from?: string; to?: string; app?: string }) => apiClient.get('/analytics/summary', { params }).then(res => res.data),

  // Subscriptions
  getSubscriptions: () => apiClient.get('/subscriptions').then(res => res.data),
  createSubscription: (data: any) => apiClient.post('/subscriptions', data).then(res => res.data),
  updateSubscription: (id: string, data: any) => apiClient.put(`/subscriptions/${id}`, data).then(res => res.data),
  deleteSubscription: (id: string) => apiClient.delete(`/subscriptions/${id}`).then(res => res.data),

  // Companies
  getCompanies: () => apiClient.get('/companies').then(res => res.data),
  createCompany: (data: any) => apiClient.post('/companies', data).then(res => res.data),
  updateCompany: (id: string, data: any) => apiClient.put(`/companies/${id}`, data).then(res => res.data),
  deleteCompany: (id: string) => apiClient.delete(`/companies/${id}`).then(res => res.data),

  // Properties
  getProperties: () => apiClient.get('/properties?includeUnverified=true').then(res => res.data),
  createProperty: (data: any) => apiClient.post('/properties', data).then(res => res.data),
  updateProperty: (id: string, data: any) => apiClient.put(`/properties/${id}`, data).then(res => res.data),
  deleteProperty: (id: string) => apiClient.delete(`/properties/${id}`).then(res => res.data),

  // Account Deletion Requests
  getAccountDeletionRequests: (status?: string) => apiClient.get(`/account-deletion/requests${status ? `?status=${status}` : ''}`).then(res => res.data),
  approveAccountDeletion: (id: string) => apiClient.post(`/account-deletion/requests/${id}/approve`).then(res => res.data),
  rejectAccountDeletion: (id: string) => apiClient.post(`/account-deletion/requests/${id}/reject`).then(res => res.data),

  // B2B Businesses
  getB2BBusinesses: () => apiClient.get('/b2b?includeUnverified=true').then(res => res.data),
  verifyB2BBusiness: (id: string, verified: boolean) => apiClient.put(`/b2b/${id}`, { isVerified: verified }).then(res => res.data),
  createB2BBusiness: (data: any) => apiClient.post('/b2b', data).then(res => res.data),
  updateB2BBusiness: (id: string, data: any) => apiClient.put(`/b2b/${id}`, data).then(res => res.data),
  deleteB2BBusiness: (id: string) => apiClient.delete(`/b2b/${id}`).then(res => res.data),

  // B2B marketplace: sub-categories, products/services, quote requests, reviews
  getB2BSubCategories: () => apiClient.get('/b2b/subcategories').then(res => res.data),
  setB2BCategoryIcon: (categoryId: string, image: string | null) => apiClient.put(`/b2b/categories/${categoryId}/icon`, { image }).then(res => res.data),
  // A category an owner typed in has no row of its own; its icon is kept by name.
  setB2BCustomCategoryIcon: (name: string, image: string | null) => apiClient.put('/b2b/custom-categories/icon', { name, image }).then(res => res.data),
  // Every B2B category as the apps see them, owner-typed ones included (custom: true).
  getB2BCategories: () => apiClient.get('/b2b/categories').then(res => res.data),
  mergeB2BCategory: (from: string, to: string) => apiClient.post('/b2b/categories/merge', { from, to }).then(res => res.data),
  createB2BSubCategory: (data: any) => apiClient.post('/b2b/subcategories', data).then(res => res.data),
  updateB2BSubCategory: (id: string, data: any) => apiClient.put(`/b2b/subcategories/${id}`, data).then(res => res.data),
  deleteB2BSubCategory: (id: string) => apiClient.delete(`/b2b/subcategories/${id}`).then(res => res.data),
  getB2BItems: () => apiClient.get('/b2b/admin/items').then(res => res.data),
  createB2BItem: (businessId: string, data: any) => apiClient.post(`/b2b/${businessId}/items`, data).then(res => res.data),
  updateB2BItem: (id: string, data: any) => apiClient.put(`/b2b/items/${id}`, data).then(res => res.data),
  deleteB2BItem: (id: string) => apiClient.delete(`/b2b/items/${id}`).then(res => res.data),
  getB2BQuotes: () => apiClient.get('/b2b/admin/quotes').then(res => res.data),
  replyToB2BQuote: (id: string, data: { quotedPrice?: string; ownerReply?: string }) => apiClient.put(`/b2b/quotes/${id}/reply`, data).then(res => res.data),
  setB2BQuoteStatus: (id: string, status: 'Rejected') => apiClient.put(`/b2b/quotes/${id}/status`, { status }).then(res => res.data),
  getB2BReviews: () => apiClient.get('/b2b/admin/reviews').then(res => res.data),
  deleteB2BReview: (id: string) => apiClient.delete(`/b2b/reviews/${id}`).then(res => res.data),

  // B2B premium plans: the plans and their features, the businesses on them, analytics
  getB2BPlans: () => apiClient.get('/b2b-plans/admin/plans').then(res => res.data),
  createB2BPlan: (data: any) => apiClient.post('/b2b-plans/admin/plans', data).then(res => res.data),
  updateB2BPlan: (id: string, data: any) => apiClient.put(`/b2b-plans/admin/plans/${id}`, data).then(res => res.data),
  deleteB2BPlan: (id: string) => apiClient.delete(`/b2b-plans/admin/plans/${id}`).then(res => res.data),
  getB2BSubscriptions: () => apiClient.get('/b2b-plans/admin/subscriptions').then(res => res.data),
  giveB2BPlan: (data: { businessId: string; planId: string; requestId?: string; days?: number; amountDue?: number; amountPaid?: number; paymentMethod?: string; paymentReference?: string; paidAt?: string; note?: string }) =>
    apiClient.post('/b2b-plans/admin/subscriptions', data).then(res => res.data),
  updateB2BSubscription: (id: string, data: { endsAt?: string; cancel?: boolean; note?: string; amountDue?: number; amountPaid?: number; paymentMethod?: string; paymentReference?: string; paidAt?: string | null }) =>
    apiClient.put(`/b2b-plans/admin/subscriptions/${id}`, data).then(res => res.data),
  getB2BPlansOverview: (days: number) => apiClient.get('/b2b-plans/admin/overview', { params: { days } }).then(res => res.data),
  getRentalCosts: () => apiClient.get('/rental-costs/admin').then(res => res.data),
  saveRentalCosts: (data: { gstPercent?: number; costs?: { propertyType: string; band: string; price: number; minimum: number }[] }) => apiClient.put('/rental-costs/admin/costs', data).then(res => res.data),
  createRentalPlan: (data: any) => apiClient.post('/rental-costs/admin/plans', data).then(res => res.data),
  updateRentalPlan: (id: string, data: any) => apiClient.put(`/rental-costs/admin/plans/${id}`, data).then(res => res.data),
  deleteRentalPlan: (id: string) => apiClient.delete(`/rental-costs/admin/plans/${id}`).then(res => res.data),
  getRentalPlanRequests: () => apiClient.get('/rental-costs/admin/requests').then(res => res.data),
  updateRentalPlanRequest: (id: string, data: { status?: string; adminNote?: string }) => apiClient.put(`/rental-costs/admin/requests/${id}`, data).then(res => res.data),
  getRentalSubscriptions: () => apiClient.get('/rental-costs/admin/subscriptions').then(res => res.data),
  assignRentalPlan: (data: any) => apiClient.post('/rental-costs/admin/subscriptions', data).then(res => res.data),
  updateRentalSubscription: (id: string, data: any) => apiClient.put(`/rental-costs/admin/subscriptions/${id}`, data).then(res => res.data),
  getB2BPlanRequests: () => apiClient.get('/b2b-plans/admin/requests').then(res => res.data),
  updateB2BPlanRequest: (id: string, data: { status?: string; adminNote?: string }) => apiClient.put(`/b2b-plans/admin/requests/${id}`, data).then(res => res.data),
  // The packages Excel. Without `apply` it only says what the file would do.
  importB2BPackages: (file: File, apply: boolean) => {
    const form = new FormData();
    form.append('file', file);
    return apiClient.post('/b2b-plans/admin/import', form, {
      params: apply ? { apply: 1 } : undefined,
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(res => res.data);
  },
  addB2BFeature: (label: string) => apiClient.post('/b2b-plans/admin/features', { label }).then(res => res.data),
  renameB2BFeature: (key: string, label: string) => apiClient.put(`/b2b-plans/admin/features/${key}`, { label }).then(res => res.data),
  deleteB2BFeature: (key: string) => apiClient.delete(`/b2b-plans/admin/features/${key}`).then(res => res.data),

  // Coupons
  getCoupons: () => apiClient.get('/coupons').then(res => res.data),
  createCoupon: (data: any) => apiClient.post('/coupons', data).then(res => res.data),
  updateCoupon: (id: string, data: any) => apiClient.put(`/coupons/${id}`, data).then(res => res.data),
  deleteCoupon: (id: string) => apiClient.delete(`/coupons/${id}`).then(res => res.data),

  // Settings
  getSettings: () => apiClient.get('/settings').then(res => res.data),
  updateSettings: (data: any) => apiClient.put('/settings', data).then(res => res.data),

  // Milestones
  getMilestones: () => apiClient.get('/milestones/all').then(res => res.data),
  createMilestone: (data: any) => apiClient.post('/milestones', data).then(res => res.data),
  updateMilestone: (id: string, data: any) => apiClient.put(`/milestones/${id}`, data).then(res => res.data),
  deleteMilestone: (id: string) => apiClient.delete(`/milestones/${id}`).then(res => res.data),

  // Partner payouts
  // These used to swallow any backend failure and fabricate a fake success
  // object (a made-up UTR, "processedCount: 3", etc.) — a failed or never-
  // attempted payout was indistinguishable from a real one in the UI. Real
  // errors now propagate so the caller's own error handling (toast.error)
  // actually fires instead of being masked.
  getPayoutSettings: () => apiClient.get('/payouts/settings').then(res => res.data),
  updatePayoutSettings: (data: any) => apiClient.put('/payouts/settings', data).then(res => res.data),
  getWorkerPayoutSummary: () => apiClient.get('/payouts/worker-summary').then(res => res.data),
  disburseWorkerPayout: (arg1: any, arg2?: number) => {
    const payload = typeof arg1 === 'object' ? arg1 : { workerId: String(arg1), amount: Number(arg2 || 0) };
    return apiClient.post('/payouts/disburse', payload).then(res => res.data);
  },
  batchDisbursePayouts: () => apiClient.post('/payouts/batch-disburse').then(res => res.data),
  // Payouts and refunds for a period (days as YYYY-MM-DD), and marking them
  // once the bank has been dealt with.
  getPayouts: (params: { from?: string; to?: string; status?: string; requestedBy?: string }) => apiClient.get('/payouts/list', { params }).then(res => res.data),
  markPayouts: (data: { ids: string[]; status: string; reference?: string; note?: string; settledAt?: string }) => apiClient.post('/payouts/mark', data).then(res => res.data),
  getRefunds: (params: { from?: string; to?: string; status?: string }) => apiClient.get('/refunds', { params }).then(res => res.data),
  markRefunds: (data: { ids: string[]; action: string; reference?: string; note?: string; settledAt?: string }) => apiClient.post('/refunds/mark', data).then(res => res.data),
};
