# Admin Dashboard — `admin/`

Internal ops console. React 19 + TanStack Start (file-based routing via TanStack Router) + Radix UI primitives (shadcn-style) + Tailwind 4. Talks primarily to the `backend` REST API, with Supabase used only for image uploads.

Run locally: `npm run dev` (Vite dev server). Build: `npm run build`.

## 1. Pages

| Route | Purpose |
|---|---|
| `/` (`index.tsx`) | Main dashboard — KPI tiles, revenue/bookings chart, service-mix pie, city performance, live activity feed |
| `analytics.tsx` | Bookings-by-city, revenue trajectory, hourly demand heatmap |
| `b2b.tsx` | B2B business verify/CRUD (images, brochure, verification workflow) |
| `bookings.tsx` | Full booking ops console: live chat, flag-issue → ticket, status updates, printable customer invoice & partner earnings statement |
| `catalog.tsx` | Category/subcategory CRUD — pricing, GST/convenience/insurance rates, delivery pricing, content blocks |
| `category-bookings.tsx` | Category-scoped view of `bookings.tsx` for category-manager admins |
| `companies.tsx` | A **second** CRUD UI over the same B2B business resource as `b2b.tsx` (duplicate, see [KNOWN-ISSUES.md](KNOWN-ISSUES.md)) |
| `complaints.tsx` | Support ticket list + detail, status transitions |
| `coupons.tsx` | Discount coupon CRUD |
| `emergency.tsx` | P1/P2 incident dispatch board (built on the generic ticket API) |
| `live-ops.tsx` | Real-time map of active workers/bookings via Socket.IO |
| `n2u.tsx` | Category/product manager scoped to `b2b-*` categories — overlaps `catalog.tsx` |
| `notifications.tsx` | Push/SMS/email campaign creation |
| `payments.tsx` | GMV/commission KPIs, transaction ledger, worker bank payouts module |
| `properties.tsx` | Rental property verification/CRUD |
| `rewards.tsx` | Reward-coin settings + milestone CRUD |
| `roles.tsx` | RBAC role/permission matrix + admin-user creation |
| `settings.tsx` | Tabbed platform config (brand, delivery pricing, payments/payout, feature flags, security, webhooks, audit) |
| `subscriptions.tsx` | Subscription plan CRUD |
| `support.tsx` | Live agent chat with customers/workers |
| `users.tsx` | Customer directory + CSV export |
| `workers.tsx` | Partner directory, KYC/bank/vehicle document review queue |

## 2. Auth

`lib/auth.tsx` is a plain React Context — no external auth library. JWT is stored in `localStorage['admin_token']` and attached via an axios interceptor in `lib/api.ts`. On boot it calls `GET /auth/admin/me`; `__root.tsx`'s `AuthGuard` is the **only** gate — it blocks the whole app behind `<Login/>` if there's no session. There is **no per-route or per-permission guard** beyond that.

`roles.tsx` implements a full permission-matrix UI and lets you create admins with a role + optional `categoryId` (category-scoped managers) — **but nothing in the frontend actually reads `role.permissions`**. The sidebar shows every item to every authenticated admin regardless of role. The only real scoping in effect is `category-bookings.tsx` filtering by the logged-in admin's `categoryId`. Building real RBAC enforcement (both here and on the backend, which also doesn't check `Role.permissions`) should be an early priority — see [KNOWN-ISSUES.md](KNOWN-ISSUES.md).

## 3. Data flow

Almost everything goes through the shared backend REST client (`lib/api.ts`), whose base URL is a **hardcoded literal** (`https://backend-production-e4c3.up.railway.app`), not env-driven. Supabase (`lib/supabase.ts`, also hardcoded credentials) is used for exactly one thing: `api.uploadImage` tries Supabase Storage first and falls back to the Express `/upload` endpoint.

Two pages bypass `lib/api.ts` entirely with their own raw `fetch`/hardcoded URL: `complaints.tsx` and `support.tsx` — the backend URL is duplicated in three places total across the app.

## 4. Realtime

- `live-ops.tsx` connects to Socket.IO, joins `admin_ops`, listens for `admin_worker_update` events to drive the live map in `components/admin/OpsMap.tsx` (Leaflet, Hyderabad-centered, per-service marker icons, stale-worker pruning every 30s).
- `support.tsx` opens its **own separate** Socket.IO connection for live admin↔customer/worker chat.
- `bookings.tsx`/`category-bookings.tsx` do **not** use sockets — their "live" chat is 3s polling; the bookings list polls every 5s.
- `TopBar.tsx` polls `getTopbarStats` every 30s for the SOS counter/system-status badge.

## 5. Deployment

`wrangler.jsonc` targets Cloudflare with `main: "src/server.ts"` — **that file does not exist in the repo**, so `wrangler deploy` as currently configured will fail. Separately, `vite.config.ts` doesn't use the installed `@cloudflare/vite-plugin`, and `main.tsx` bootstraps a plain client-side SPA rather than using `@tanstack/react-start`'s SSR entrypoint. In practice this behaves as (and is likely deployed as) a static SPA, with the real backend living entirely off-platform on Railway. **This needs a deliberate decision** — either wire up the Cloudflare Worker entrypoint for real, or simplify the config to match how it's actually built and deployed.

## 6. Environment variables

No `.env`/`.env.example` exists under `admin/`. The only `import.meta.env` reads in the codebase are inside one orphaned test component:

| Variable | File | Purpose |
|---|---|---|
| `VITE_BACKEND_URL` | `components/RazorpayCheckout.tsx` | Backend base URL for Razorpay order create/verify (falls back to `localhost:5000`) — inconsistent with the hardcoded Railway URL used everywhere else in the app |
| `VITE_RAZORPAY_KEY_ID` | `components/RazorpayCheckout.tsx` | Razorpay publishable key for the client-side Checkout widget |

Every other piece of config (backend URL, Supabase credentials, socket URL) is a hardcoded literal rather than an env var — see [KNOWN-ISSUES.md](KNOWN-ISSUES.md).

## 7. Known rough edges specific to this app

See [KNOWN-ISSUES.md](KNOWN-ISSUES.md) for the full list; highlights: `bookings.tsx`/`category-bookings.tsx` are ~700-line near-duplicates; `b2b.tsx`/`companies.tsx` duplicate the same resource with inconsistent forms; worker payout status is tracked in `localStorage` instead of the backend (no audit trail, not shared across admins); several KPI tiles (`subscriptions.tsx`, `emergency.tsx`, `users.tsx`) are hardcoded strings, not real data; a test Razorpay component with dummy customer data is rendered directly on the production `payments.tsx` page.
