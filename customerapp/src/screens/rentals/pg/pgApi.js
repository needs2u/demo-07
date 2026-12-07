// PG management API (backend routes/pgManagement.ts) and small helpers shared
// by the PG screens. Dates go back and forth as YYYY-MM-DD, months as YYYY-MM.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import apiClient from '../../../api/client';

const base = (pgId) => `/pg/${pgId}`;
const get = (url, params) => apiClient.get(url, { params }).then((r) => r.data);
const post = (url, body) => apiClient.post(url, body).then((r) => r.data);
const put = (url, body) => apiClient.put(url, body).then((r) => r.data);
const patch = (url, body) => apiClient.patch(url, body).then((r) => r.data);
const del = (url) => apiClient.delete(url).then((r) => r.data);

export const pgApi = {
  // The owner's PGs (each a PG record of its own, optionally linked to a listing).
  myPgs: () => get('/pg'),
  createPg: (body) => post('/pg', body),
  // The PG for one of the owner's PG/Hostel listings, made the first time.
  // PG Management is switched on from its Plan screen (free trial or a plan).
  openForListing: (listingId) => post('/pg', { propertyId: listingId }),
  pgInfo: (pgId) => get(base(pgId)),
  updatePg: (pgId, body) => patch(base(pgId), body),
  // Terms and conditions: who has signed them, and a tenant signing on the
  // owner's phone.
  termsSignatures: (pid) => get(`${base(pid)}/terms/signatures`),
  tenantSignTerms: (pid, tid, sign, photo) => post(`${base(pid)}/tenants/${tid}/terms-sign`, { sign, photo }),

  summary: (pid) => get(`${base(pid)}/summary`),
  // PG Management plan (backend routes/pgPlans.ts): status, plans, history.
  plan: (pid) => get(`/pg-plans/pg/${pid}`),
  // Switches PG Management on with the PG's free trial (once per PG).
  startTrial: (pid) => post(`/pg-plans/pg/${pid}/start-trial`, {}),
  // Local development only (backend LOCAL_DEV_TEST_PAYMENTS): a plan as if paid.
  testPay: (pid, planId) => post(`/pg-plans/pg/${pid}/test-pay`, { planId }),
  // After paying in the app: { pgId, planId, orderId, paymentId, signature }.
  confirmPlanPayment: (body) => post('/pg-plans/confirm', body),
  setup: (pid, floors) => post(`${base(pid)}/setup`, { floors }),

  floors: (pid) => get(`${base(pid)}/floors`),
  addFloor: (pid, name) => post(`${base(pid)}/floors`, { name }),
  renameFloor: (pid, floorId, name) => patch(`${base(pid)}/floors/${floorId}`, { name }),
  deleteFloor: (pid, floorId) => del(`${base(pid)}/floors/${floorId}`),
  addRoom: (pid, room) => post(`${base(pid)}/rooms`, room),
  updateRoom: (pid, roomId, room) => patch(`${base(pid)}/rooms/${roomId}`, room),
  deleteRoom: (pid, roomId) => del(`${base(pid)}/rooms/${roomId}`),
  vacantBeds: (pid) => get(`${base(pid)}/beds/vacant`),

  tenants: (pid, params) => get(`${base(pid)}/tenants`, params),
  tenant: (pid, tid) => get(`${base(pid)}/tenants/${tid}`),
  addTenant: (pid, body) => post(`${base(pid)}/tenants`, body),
  updateTenant: (pid, tid, body) => patch(`${base(pid)}/tenants/${tid}`, body),
  giveNotice: (pid, tid, lastDay) => post(`${base(pid)}/tenants/${tid}/notice`, { lastDay }),
  withdrawNotice: (pid, tid) => del(`${base(pid)}/tenants/${tid}/notice`),
  settlement: (pid, tid, exitDate) => get(`${base(pid)}/tenants/${tid}/settlement`, { exitDate }),
  checkout: (pid, tid, body) => post(`${base(pid)}/tenants/${tid}/checkout`, body),
  tenantAttendance: (pid, tid, month) => get(`${base(pid)}/tenants/${tid}/attendance`, { month }),

  attendance: (pid, date) => get(`${base(pid)}/attendance`, { date }),
  saveAttendance: (pid, date, marks) => put(`${base(pid)}/attendance`, { date, marks }),

  dues: (pid, month) => get(`${base(pid)}/dues`, { month }),
  unpaidDues: (pid) => get(`${base(pid)}/dues/unpaid`),
  updateDue: (pid, dueId, body) => patch(`${base(pid)}/dues/${dueId}`, body),
  payments: (pid, month) => get(`${base(pid)}/payments`, { month }),
  paymentMonths: (pid) => get(`${base(pid)}/payments/months`),
  recordPayment: (pid, body) => post(`${base(pid)}/payments`, body),
  deletePayment: (pid, paymentId) => del(`${base(pid)}/payments/${paymentId}`),

  expenses: (pid, month) => get(`${base(pid)}/expenses`, { month }),
  addExpense: (pid, body) => post(`${base(pid)}/expenses`, body),
  updateExpense: (pid, id, body) => put(`${base(pid)}/expenses/${id}`, body),
  deleteExpense: (pid, id) => del(`${base(pid)}/expenses/${id}`),

  complaints: (pid, status) => get(`${base(pid)}/complaints`, { status }),
  addComplaint: (pid, body) => post(`${base(pid)}/complaints`, body),
  updateComplaint: (pid, id, body) => patch(`${base(pid)}/complaints/${id}`, body),
  deleteComplaint: (pid, id) => del(`${base(pid)}/complaints/${id}`),

  visitors: (pid, date) => get(`${base(pid)}/visitors`, { date }),
  addVisitor: (pid, body) => post(`${base(pid)}/visitors`, body),
  visitorOut: (pid, id) => patch(`${base(pid)}/visitors/${id}/out`, {}),
  // Give a guest a bed, move them, or free it (bedId null).
  visitorBed: (pid, id, bedId) => patch(`${base(pid)}/visitors/${id}/bed`, { bedId }),
  deleteVisitor: (pid, id) => del(`${base(pid)}/visitors/${id}`),

  reports: (pid, month) => get(`${base(pid)}/reports`, { month }),

  addCharge: (pid, tid, body) => post(`${base(pid)}/tenants/${tid}/charges`, body),
  deleteCharge: (pid, dueId) => del(`${base(pid)}/charges/${dueId}`),
  tenantLedger: (pid, tid) => get(`${base(pid)}/tenants/${tid}/ledger`),
  cashBook: (pid, from, to) => get(`${base(pid)}/ledger`, { from, to }),

  agreements: (pid, tid) => get(`${base(pid)}/tenants/${tid}/agreements`),
  createAgreement: (pid, tid, body) => post(`${base(pid)}/tenants/${tid}/agreements`, body),
  updateAgreement: (pid, aid, body) => patch(`${base(pid)}/agreements/${aid}`, body),
  deleteAgreement: (pid, aid) => del(`${base(pid)}/agreements/${aid}`),
  // The tenant signs on the owner's phone: { name, sign, photo }.
  tenantSignAgreement: (pid, aid, body) => post(`${base(pid)}/agreements/${aid}/tenant-sign`, body),

  // Private photos (ID proofs, signed agreements): served only with sign-in.
  fileUrl: (pid, key) => `${apiClient.defaults.baseURL}${base(pid)}/files/${key}`,
};

// The tenant's own side (backend routes/pgTenant.ts): stays found by the
// signed-in account's mobile number.
export const myPgApi = {
  stays: () => get('/my-pg'),
  confirm: (tid) => post(`/my-pg/${tid}/confirm`, {}),
  decline: (tid) => post(`/my-pg/${tid}/decline`, {}),
  stay: (tid) => get(`/my-pg/${tid}`),
  attendance: (tid, month) => get(`/my-pg/${tid}/attendance`, { month }),
  complaints: (tid) => get(`/my-pg/${tid}/complaints`),
  addComplaint: (tid, body) => post(`/my-pg/${tid}/complaints`, body),
  giveNotice: (tid, lastDay) => post(`/my-pg/${tid}/notice`, { lastDay }),
  pg: (tid) => get(`/my-pg/${tid}/pg`),
  signTerms: (tid, sign, photo) => post(`/my-pg/${tid}/terms/sign`, { sign, photo }),
  ledger: (tid) => get(`/my-pg/${tid}/ledger`),
  history: (tid) => get(`/my-pg/${tid}/history`),
  markAttendance: (tid, date, status) => put(`/my-pg/${tid}/attendance`, { date, status }),
  agreements: (tid) => get(`/my-pg/${tid}/agreements`),
  // { name, sign, photo }
  acceptAgreement: (tid, aid, body) => post(`/my-pg/${tid}/agreements/${aid}/accept`, body),
  fileUrl: (tid, key) => `${apiClient.defaults.baseURL}/my-pg/${tid}/files/${key}`,
};

// An ID proof or agreement photo: sharp enough to read, sent to the PG's
// private files (not the public photo storage). Returns its file name.
export const uploadPrivatePhoto = async (pgId, uri) => {
  const image = await ImageManipulator.manipulate(uri).resize({ width: 1400 }).renderAsync();
  const { base64 } = await image.saveAsync({ compress: 0.75, format: SaveFormat.JPEG, base64: true });
  const { data } = await apiClient.post(`${base(pgId)}/files`, { image: `data:image/jpeg;base64,${base64}` }, { timeout: 60000 });
  return data.key;
};

// The tenant's live photo when signing their agreement, from their own phone.
export const uploadMyPgPhoto = async (tenantId, uri) => {
  const image = await ImageManipulator.manipulate(uri).resize({ width: 800 }).renderAsync();
  const { base64 } = await image.saveAsync({ compress: 0.75, format: SaveFormat.JPEG, base64: true });
  const { data } = await apiClient.post(`/my-pg/${tenantId}/files`, { image: `data:image/jpeg;base64,${base64}` }, { timeout: 60000 });
  return data.key;
};

// The sign-in header for loading a private photo.
export const authHeaders = () => {
  const auth = apiClient.defaults.headers.common?.Authorization;
  return auth ? { Authorization: auth } : {};
};

// A tenant photo goes to this app's own server (not the public listing
// photo storage), as base64 so no multipart handling is needed.
export const uploadPgPhoto = async (uri) => {
  if (!uri || /^https?:\/\//.test(uri)) return uri || null;
  // A small square-ish JPEG is plenty for a profile photo.
  const image = await ImageManipulator.manipulate(uri).resize({ width: 600 }).renderAsync();
  const { base64 } = await image.saveAsync({ compress: 0.7, format: SaveFormat.JPEG, base64: true });
  const { data } = await apiClient.post('/upload-base64', { image: `data:image/jpeg;base64,${base64}` }, { timeout: 60000 });
  return data.url;
};

export const errorText = (error, fallback = 'Please try again.') =>
  error?.response?.data?.message || (error?.response ? fallback : 'Could not reach the server. Check your connection.');

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

export const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const pad = (n) => String(n).padStart(2, '0');
export const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const thisMonth = () => todayStr().slice(0, 7);
export const shiftMonth = (month, by) => {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + by, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
export const shiftDay = (day, by) => {
  const [y, m, d] = day.split('-').map(Number);
  const next = new Date(y, m - 1, d + by);
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`;
};
// "05 Jan 2026"
export const dayLabel = (day) => {
  if (!day) return '';
  // A full timestamp is shown on the phone's own day.
  if (String(day).length > 10) {
    const t = new Date(day);
    if (!Number.isNaN(t.getTime())) return `${pad(t.getDate())} ${MONTHS[t.getMonth()]} ${t.getFullYear()}`;
  }
  const [y, m, d] = String(day).slice(0, 10).split('-').map(Number);
  return `${pad(d)} ${MONTHS[m - 1]} ${y}`;
};
// "Tue, 23 Dec 2025"
export const dayLabelLong = (day) => {
  const [y, m, d] = day.split('-').map(Number);
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(y, m - 1, d).getDay()];
  return `${weekday}, ${dayLabel(day)}`;
};
// "January 2026"
export const monthLabel = (month) => {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS_LONG[m - 1]} ${y}`;
};
export const monthShort = (month) => {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};
// "2:00 PM" from an ISO time.
export const timeLabel = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const h = d.getHours();
  return `${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
};

// "December 2026" for a month's rent, or a charge's own name.
export const dueShort = (d) => (d.kind === 'charge' ? d.title : monthLabel(d.month));

export const METHOD_LABEL = { cash: 'Cash', upi: 'UPI', online: 'Online', bank: 'Bank transfer', deposit: 'From deposit' };
export const EXPENSE_CATEGORIES = [
  { key: 'electricity', label: 'Electricity', icon: 'flash-outline', color: '#16A34A' },
  { key: 'water', label: 'Water', icon: 'water-outline', color: '#0284C7' },
  { key: 'food', label: 'Food', icon: 'restaurant-outline', color: '#D97706' },
  { key: 'maintenance', label: 'Maintenance', icon: 'construct-outline', color: '#EA580C' },
  { key: 'salary', label: 'Salary', icon: 'people-outline', color: '#7C3AED' },
  { key: 'internet', label: 'Internet', icon: 'wifi-outline', color: '#0891B2' },
  { key: 'other', label: 'Other', icon: 'ellipsis-horizontal-circle-outline', color: '#64748B' },
];
export const expenseCategory = (key) => EXPENSE_CATEGORIES.find((c) => c.key === key) || EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
