# Backend — `backend/`

Express 5 + TypeScript API, Prisma ORM over PostgreSQL, Socket.IO for realtime. Single deployable serving all three client apps.

> **Read [KNOWN-ISSUES.md](KNOWN-ISSUES.md) before touching auth, payments, or file uploads** — several routes described below are currently wide open with no authentication.

## 1. Directory structure

```
backend/
  src/
    server.ts            # Express app, Socket.IO server, static uploads, auto-expiry cron
    prismaClient.ts       # Prisma client singleton
    middleware/auth.ts    # authenticateToken (JWT), requireAdmin (defined, never used)
    routes/                # 23 route files, one per resource (see §3)
    controllers/           # couponController.ts, settingController.ts
    models/                 # Dead leftover Mongoose models — not imported anywhere, safe to delete
    utils/                  # email.ts, emailService.ts, geo.ts, pdfGenerator.ts
    lib/twilioVerify.ts     # OTP store — despite the name, does NOT use Twilio (see §5)
  prisma/
    schema.prisma           # Data model (§2)
    seed*.ts                 # Various seed scripts (categories, B2B, rentals mock data)
  *.js / *.ts (repo root)     # One-off debug/test scripts (check-db.js, test_*.js, etc.) — not part of the app, candidates for cleanup
```

Run locally: `npm run dev` (ts-node-dev, needs `DATABASE_URL`/`DIRECT_URL` + the env vars in §7). Build: `npm run build && npm start`.

## 2. Data model

25 Prisma models. Core relationships:

```mermaid
erDiagram
    User ||--o{ Booking : places
    User ||--o{ Property : owns
    User ||--o{ B2BBusiness : owns
    Worker ||--o{ Booking : fulfills
    Worker ||--o{ Vehicle : has
    Worker ||--|| WorkerKYC : has
    Worker ||--|| WorkerBankInfo : has
    Category ||--o{ Subcategory : contains
    Subcategory ||--o{ Booking : "booked as"
    Subcategory }o--o{ Worker : "qualified for"
    Booking ||--o{ BookingMessage : has
    Booking ||--o{ CallLog : has
    Property ||--o{ PropertyChat : has
    PropertyChat ||--o{ PropertyMessage : has
    B2BBusiness ||--o{ B2BQuote : receives
    Role ||--o{ AdminUser : "assigned to"
    Category ||--o{ AdminUser : "scopes (optional)"
    Milestone ||--o{ UserMilestone : "achieved by"
    User ||--o{ UserMilestone : achieves
```

Full model list (see `backend/prisma/schema.prisma` for fields): `User`, `Ticket`, `Message`, `Category`, `Subcategory`, `Worker`, `Vehicle`, `Booking`, `BookingMessage`, `Transaction`, `Notification`, `WorkerKYC`, `WorkerBankInfo`, `OtpRequest`, `Role`, `AdminUser`, `SubscriptionPlan`, `Company`, `Property`, `PropertyChat`, `PropertyMessage`, `B2BBusiness`, `B2BQuote`, `CallLog`, `Coupon`, `Setting`, `Milestone`, `UserMilestone`.

Notable schema choices worth knowing before extending it:
- **Booking `status` is a free-text `String`, not an enum** — and the codebase is already inconsistent about the literal values it writes (`'InProgress'` vs `'In Progress'`, see [KNOWN-ISSUES.md](KNOWN-ISSUES.md)). Introducing a Prisma enum (or at minimum a shared TS constant imported by every app) should be an early priority.
- `Subcategory` carries all pricing logic per-service: `price`, `discount`/`discountType`, `gstRate`, `convenienceRate`, `insuranceFee`/`insuranceType`, `chargesType`, `platformCommission`, `freeVisitsPerUser`.
- `Setting` is a generic key/value table driving runtime config (`REWARD_EARN_PERCENTAGE`, `SETTLEMENT_HOLD_HOURS`, `MIN_PAYOUT_AMOUNT`, `AUTO_DISBURSE`) — edited from the admin Settings page.
- `AdminUser.categoryId` (optional) implies category-scoped ops staff (e.g. one manager per service vertical) — only partially honored on the frontend today (see [ADMIN-APP.md](ADMIN-APP.md)).

## 3. API surface

Base path `/api`. Grouped by concern; ⚠ marks routes with **no authentication middleware at all** (open to the internet as of this analysis).

### Auth (`/api/auth`)
`POST /register`, `/login`, `/send-otp`, `/verify-otp` · `GET/PUT /me` (JWT) · `POST /admin/login`, `GET /admin/me` (JWT)

### Categories & services (`/api/categories`) ⚠
Full CRUD on categories and `/​:categoryId/subcategories`, plus `GET /subcategories/trending`, `/subcategories/all`.

### Workers (`/api/workers`) ⚠ — entirely unauthenticated
`GET /`, `GET/PUT /:id` · `POST /send-otp`, `/verify-otp` · `POST /send-phone-otp`, `/verify-phone-otp` (partner sign-up: SMS code for the mobile number; `/register` requires the resulting `phoneToken` once SMS is set up) · `POST /register`, `/login` (issues **no JWT**) · `GET /:id/bookings` · `PATCH /:id/bookings/:bookingId/status` (start-with-OTP, before/after images, complete) · `PATCH /:id/availability` · `GET/POST /:id/vehicles`, `PATCH /:id/vehicles/:vehicleId/status` · `GET /:id/earnings` · `GET /:id/jobs/available`, `POST /:id/jobs/:bookingId/accept` · `POST /:id/push-token` · `GET/POST /:id/kyc`, `PATCH /:id/kyc/status` · `GET/POST /:id/bank`, `PATCH /:id/bank/status`

### Bookings (`/api/bookings`)
`GET /all` ⚠ (unauth, dumps every booking) · `GET /` (JWT — own/property-owner bookings) · `POST /` (JWT — create, generates start OTP, emits socket + Expo push to nearby workers) · `PATCH /:id/status`, `/:id/tip`, `/:id/review` (JWT)

### Wallet (`/api/wallet`, JWT required)
`GET /transactions`, `POST /add-funds`

### Payments & payouts ⚠
- `/api/payments` — `GET /` unified feed of completed bookings + transactions (admin table)
- `/api/pay` — Razorpay: `POST /session` (signed-in customer or partner; creates a Razorpay order for an amount, or for a booking's bill or a rental listing, and returns the checkout page URL), `GET /checkout/:orderId` (the Razorpay Checkout page the app opens in a WebView; the URL carries a signed token), `GET|POST /return` (Razorpay's callback; checks the signature and the payment with Razorpay, captures it if only authorized, and tells the app)
- `/api/payouts` — `GET/PUT /settings`, `POST /disburse` (real RazorpayX payout call), `POST /batch-disburse` (**stub — counts eligible workers, does not actually pay anyone**)

### Users (`/api/users`) ⚠
`GET /` — all users including wallet balances, for the admin table.

### Stats (`/api/stats`) ⚠
`GET /topbar`, `GET /` — dashboard KPIs, revenue series, city stats, heatmap data.

### Chat (`/api/chat`) ⚠
Support chat history/users, booking chat by ID, property chat (list/messages/start).

### Tickets (`/api/tickets`) ⚠
`POST /`, `GET /`, `/user/:userId`, `/worker/:workerId`, `PATCH /:id`

### Notifications (`/api/notifications`) ⚠
`POST /` (broadcast campaign to all users), `GET /campaigns`, `/user/:userId`, `/worker/:workerId`, `PATCH /:id/read`, `/user/:userId/read-all`

### Admin/RBAC (`/api/roles`, `/api/admins`) ⚠
Full CRUD on roles and admin accounts — **anyone can currently create a new admin account or role with arbitrary permissions**, see [KNOWN-ISSUES.md](KNOWN-ISSUES.md).

### Subscriptions & Companies (`/api/subscriptions`, `/api/companies`) ⚠
CRUD for B2B subscription plans and company records.

### Properties / rentals (`/api/properties`) ⚠
`GET /`, `GET /:id`, `POST /`, `PUT /:id` (**includes the `verified` flag — self-verification is possible**), `DELETE /:id`

### B2B (`/api/b2b`) — the best-protected route file
Dashboard stats, business CRUD (ownership-checked via `userId`/admin role), quotes, chat.

### Voice (`/api/voice`) — real Twilio integration
`POST /token` (Voice Access Token), `/twiml`, `/recording` (webhook), `/log-call`, `GET /logs/:bookingId`

### Coupons (`/api/coupons`) ⚠
CRUD + `POST /validate` (percentage/flat, min order, category/subcategory scoping). `usageLimitPerUser` exists in the schema but **is never enforced** — no redemption-history table.

### Settings (`/api/settings`) ⚠
`GET /`, `PUT /` — key/value config used across payments/rewards/payouts.

### Milestones (`/api/milestones`) ⚠
CRUD + `GET /user/:userId` — gamified reward-coin achievements (booking count / spend / category / subcategory conditions).

### Misc (mounted directly in `server.ts`)
`POST /api/upload` ⚠, `POST /api/upload-base64` ⚠ — both unauthenticated, no file-type/size validation beyond the global 50MB JSON body limit.

## 4. Booking lifecycle

```mermaid
stateDiagram-v2
    [*] --> Pending: POST /bookings\n(start OTP generated, nearby workers pushed via Expo)
    Pending --> Expired: 10 min with no worker accept\n(server-side cron every 15s)
    Pending --> Accepted: worker POST /:id/jobs/:bookingId/accept
    Accepted --> InProgress: worker enters start OTP\nPATCH .../status
    InProgress --> Completed: before/after photos,\nrating, reward coins + milestone check
    Pending --> Cancelled: PATCH .../status
    Accepted --> Cancelled: PATCH .../status
```

- **Matching is not automated** — `GET /:id/jobs/available` lists Pending bookings filtered by the worker's registered subcategories and (if location is known) a naive 5km haversine filter (`utils/geo.ts`) purely to decide who gets an Expo push notification. The worker self-assigns.
- **Start OTP**: a 4-digit `startOtp` is generated at creation and checked before flipping to `InProgress` — but only if one was actually set; a null `startOtp` passes unconditionally.
- **Cancellation** has no visible refund/wallet-reversal logic for wallet-paid bookings.
- **Auto-expiry**: `server.ts` runs a `setInterval` every 15s marking `Pending` bookings older than 10 minutes as `Expired` — notifies the customer (socket + push, with reason) and broadcasts `job_cancelled` so workers still showing it drop it from their list.

## 5. Payments & fees

- **Razorpay** takes online payments (UPI, cards, netbanking, wallets) — see `lib/onlinePayments.ts`. The app gets a checkout page from `POST /api/pay/session` and opens it in a WebView; Razorpay posts the payment to `/api/pay/return`; the booking or wallet top-up the app then makes is confirmed with Razorpay's signature and its payments API (captured, by this customer — the order's `notes.payerId` — for how much, less refunds).
- **RazorpayX Payouts** moves worker earnings to bank/UPI, logged to `Transaction`. Batch disbursement is unimplemented.
- **Fee computation** (`gstRate`, `convenienceRate`, `insuranceFee`, `platformCommission` from `Subcategory`) is only authoritatively recomputed server-side for the wallet + property-visit booking path. For standard bookings, **the client sends the final amounts and the server trusts them** — a payment-integrity gap worth fixing before scaling transaction volume.
- **Wallet & reward coins**: `Transaction` ledger for wallet top-ups/debits; reward coins earned on booking completion per the `REWARD_EARN_PERCENTAGE` setting, spendable as `coinsUsed` at checkout (coin *spends* don't get their own transaction record, unlike wallet debits — an inconsistency in the ledger).
- **Coupons**: flat/percentage, `maxDiscount` cap, `minOrderValue`, category/subcategory scoping — `usageLimitPerUser` unenforced (see §3).

## 6. Third-party integrations

| Service | Used for | Where |
|---|---|---|
| Twilio Voice | In-app calling (Access Tokens, TwiML routing, call recording) | `routes/voice.ts` |
| Razorpay | Online payments | `lib/onlinePayments.ts`, `routes/pay.ts` |
| Resend | Transactional email: OTP codes, KYC approve/reject notices, invoices, earning statements, B2B/rental verification | `lib/twilioVerify.ts`, `utils/email.ts`, `utils/emailService.ts` — **three files hardcode inconsistent API keys instead of reading one shared env var**, see [KNOWN-ISSUES.md](KNOWN-ISSUES.md) |
| Puppeteer (`@sparticuz/chromium` in prod) | Invoice / earning-statement PDF generation | `utils/pdfGenerator.ts` |
| Expo Push API | Notifying nearby eligible workers of new jobs | `routes/bookings.ts` (raw `fetch` to `exp.host`) |
| Nominatim (OpenStreetMap) | Reverse-geocoding a worker's start address on job accept | `routes/workers.ts` |
| Socket.IO | Live tracking, support/booking/property chat, admin ops feed, new-job broadcast | `server.ts` (see [ARCHITECTURE.md §4](ARCHITECTURE.md)) |

## 7. Environment variables

No `.env`/`.env.example` currently exists in `backend/` — this list is reconstructed from `process.env` usage in source and should become the basis for one:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string (Prisma) |
| `DIRECT_URL` | Prisma direct connection (migrations, pooler bypass) |
| `PORT` | HTTP port (defaults to 5000) |
| `NODE_ENV` | Toggles prod behavior (Prisma logging, serverless Chromium path) |
| `JWT_SECRET` | JWT signing secret — **falls back to a hardcoded `'fallback_secret'` if unset; must be set in every environment** |
| `RESEND_API_KEY` | Resend email API key — only actually read in `lib/twilioVerify.ts`; the other two email utils hardcode separate keys (fix before rotating any key) |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY` | Razorpay key ID (`rzp_test_…` or `rzp_live_…`, Dashboard > Account & Settings > API Keys; both names accepted) |
| `RAZORPAY_KEY_SECRET` / `RAZORPAY_SECRET` | Razorpay key secret; without it online payment is switched off |
| `PUBLIC_BASE_URL` | This server's public address, for the checkout page and Razorpay's callback URL (else `https://$RAILWAY_PUBLIC_DOMAIN`, else the request's host) |
| `RAZORPAY_X_ACCOUNT_NUMBER` | RazorpayX virtual account used as the payout source |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Uploaded files (photos, PG ID proofs and agreements) go to Supabase Storage, so they survive redeploys (`lib/fileStore.ts`). Use the project's service_role or secret key; it stays on the server only. The buckets `uploads` and `pg-private` (both private) are made on first use, and on start every file still only on the server disk is copied up. Without these, files are saved on the server disk, which Railway wipes on redeploy. Links stay `/uploads/<name>` either way. `SUPABASE_SECRET_KEY` is accepted instead of the service role key |
| `SUPABASE_UPLOADS_BUCKET` / `SUPABASE_PRIVATE_BUCKET` | Optional bucket names (default `uploads`, `pg-private`) |
| `UPLOADS_DIR` / `PRIVATE_UPLOADS_DIR` | Disk folders for uploads when Supabase Storage is off (default `backend/uploads`; private files default to `private_uploads` next to it) |
| `TWILIO_ACCOUNT_SID` | Twilio account SID |
| `TWILIO_AUTH_TOKEN` | Twilio auth token (currently read but unused after assignment) |
| `TWILIO_TWIML_APP_SID` | TwiML App SID for outgoing voice calls |
| `TWILIO_API_KEY` / `TWILIO_API_SECRET` | Twilio API Key/Secret pair for Voice Access Tokens |
| `CHROME_EXECUTABLE_PATH` | Local Chrome binary override for PDF generation in dev (Windows) |

See [KNOWN-ISSUES.md](KNOWN-ISSUES.md) for the security implications of the current state of several of these (hardcoded fallbacks, secrets committed in source).
