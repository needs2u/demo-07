# Needs2u — System Architecture

Needs2u is an Urban-Company-style, India-focused super-app platform: on-demand home services, logistics/delivery, a property rentals marketplace, and a B2B ("N2U") vendor marketplace, sold to two audiences (customers and gig workers) plus an internal ops team.

This document is the map of the monorepo. For depth on any one piece, see the companion docs linked at the bottom.

## 1. The five projects in this repo

| Folder | What it is | Stack | Status |
|---|---|---|---|
| `backend/` | The one API all clients talk to | Express 5 + Prisma/PostgreSQL + Socket.IO, TypeScript | Live, deployed to Railway |
| `admin/` | Internal ops dashboard | React 19 + TanStack Start/Router + Radix UI + Tailwind 4 | Live, built for Cloudflare (deploy config currently broken — see [KNOWN-ISSUES](KNOWN-ISSUES.md)) |
| `customerapp/` | Customer-facing mobile app (the "super app": home services + N2U marketplace + B2B + rentals) | Expo SDK 54, React Native 0.81, React Navigation, Zustand, NativeWind | Live, shipped via EAS |
| `workerapp/` | Gig-worker mobile app (branded "Partner" app) | Expo SDK 54, React Native 0.81, hand-rolled navigation, Zustand | Live, shipped via EAS |
| `rentals/` | Standalone rentals UI prototype (app name "PropertyServices") | Expo SDK 56, Expo Router, NativeWind | **Prototype only — not wired to the backend.** See [RENTALS-PROTOTYPE.md](RENTALS-PROTOTYPE.md) |

Plus repo-root clutter worth knowing about: `map_pins/` (category marker icon assets used by the admin ops map and worker markers), and `temp_apk/` + `target_module.js` (decompiled APK debugging artifacts, ~1,300 files, committed to git — see [KNOWN-ISSUES](KNOWN-ISSUES.md#repo-hygiene)).

## 2. High-level system diagram

```mermaid
flowchart TB
    subgraph Clients
        CA["customerapp (Expo)"]
        WA["workerapp (Expo)"]
        AD["admin (React/TanStack)"]
    end

    subgraph Backend["backend (Express + Socket.IO), Railway"]
        API["REST API /api/*"]
        WS["Socket.IO realtime"]
        UP["/uploads static + /api/upload"]
    end

    DB[(PostgreSQL via Prisma)]

    subgraph ThirdParty["Third-party services"]
        RZP["HDFC SmartGateway (online payments)"]
        TWL["Twilio Voice (in-app calling)"]
        RSD["Resend (transactional email + OTP)"]
        SB["Supabase Storage (image uploads, admin/worker apps)"]
        EXP["Expo Push API"]
        OSM["OSRM / Nominatim (routing, geocoding)"]
    end

    CA -- "REST + JWT (user)" --> API
    CA <-- "socket.io" --> WS
    WA -- "REST, no auth token" --> API
    WA <-- "socket.io" --> WS
    AD -- "REST + JWT (admin)" --> API
    AD <-- "socket.io (ops room)" --> WS

    API --> DB
    API --> RZP
    API --> TWL
    API --> RSD
    API --> EXP
    API --> OSM
    CA --> SB
    AD --> SB
    WA --> SB
```

## 3. Identity model — three separate, inconsistent auth systems

The backend has **no unified user table**. `User`, `Worker`, and `AdminUser` are three distinct Prisma models with three distinct auth flows:

| Identity | Password storage | Issues a JWT? | Middleware enforcement |
|---|---|---|---|
| `User` (customer / property owner / B2B) | bcrypt | Yes, on register/login/OTP-verify | Applied on *some* routes (`/me`, bookings, wallet, most of B2B) |
| `Worker` | **Plaintext** | **No — worker endpoints issue no token at all** | **None — every worker route is fully open** |
| `AdminUser` | bcrypt | Yes (`role: 'admin'`, not the real RBAC role) | Applied to `/auth/admin/me`; `Role.permissions[]` is stored but never checked anywhere |

This asymmetry is the single biggest architectural risk in the platform — see [KNOWN-ISSUES.md](KNOWN-ISSUES.md) for the full breakdown and what it means in practice (anyone can call worker or admin-management endpoints with no credentials at all).

## 4. Realtime (Socket.IO) — shared conventions

One Socket.IO server (mounted in `backend/src/server.ts`) is shared by all four rooms/features:

- `tracking_{bookingId}` — live GPS during an active job (worker → customer, customer → worker)
- `admin_ops` — broadcasts every worker location update to the admin Live Ops map
- `support_{userId}` / `support_worker_{workerId}` — support chat
- `booking_chat_{bookingId}` — in-booking chat between customer and worker
- `property_chat_{chatId}` — rentals enquiry chat between tenant and owner

Each client app re-implements its own connection/room-join logic rather than sharing a client wrapper, and (per the app-specific docs) several apps emit multiple aliased event names "just in case" — the event contract was never fully pinned down between frontend and backend. Treat this as a cleanup target before adding new realtime features.

## 5. Payments

- **HDFC SmartGateway** — online payments in `customerapp` (bookings, advances, bills, wallet top-ups) and `workerapp` (wallet top-ups): HDFC's payment page in a WebView, confirmed server-side with HDFC (see [BACKEND.md §5](BACKEND.md)). Razorpay is still accepted from app versions from before it.
- **RazorpayX Payouts** — used by `backend`/`workerapp` to disburse worker earnings to bank/UPI.
- **Wallet + reward coins** — an in-house ledger (`Transaction` model) layered on top, redeemable at checkout.
- Fee composition (GST, convenience fee, insurance fee, platform commission) is configured per-`Subcategory` in the database and, for most booking types, **trusted from the client rather than recomputed server-side** — a real payment-integrity gap, see [KNOWN-ISSUES.md](KNOWN-ISSUES.md).

## 6. Deployment topology (as configured today)

- **backend** → Railway (Node process; `server.ts` also opens fallback listeners on ports 3000/5000/8080 to catch misrouted Railway traffic — an unusual app-layer workaround for what's normally a platform routing problem).
- **admin** → intended for Cloudflare (via `wrangler.jsonc`), but the configured entrypoint (`src/server.ts`) doesn't exist and the app is actually built as a plain client-side SPA (`main.tsx` + `ReactDOM.createRoot`), not using TanStack Start's SSR path despite the dependency being installed. Needs a deploy-config decision before the next release — see [KNOWN-ISSUES.md](KNOWN-ISSUES.md).
- **customerapp / workerapp** → Expo/EAS (`eas.json` has `development`/`preview`/`production` profiles in both).
- All three client apps talk to the **same hardcoded** production backend URL (`https://backend-production-e4c3.up.railway.app`) baked into source rather than driven by environment config — there is currently no way to point any client at a local/staging backend without editing code. See [ENVIRONMENT-SETUP notes in KNOWN-ISSUES.md](KNOWN-ISSUES.md).

## 7. Where the rentals feature actually lives

There are **two rentals codebases**:

1. `rentals/` (repo root) — a standalone Expo Router prototype, mock data only, no API calls. This looks like the original design/UI reference.
2. `customerapp/src/screens/rentals/*.jsx` — the real, shipped rentals feature inside the customer app, wired to the live `/api/properties` and `/api/chat/property/*` endpoints (with an AsyncStorage offline cache). Component names and structure closely mirror the prototype, suggesting the UI was ported over and then re-wired to real data.

Treat `rentals/` as reference material, not a thing to keep building on directly — see [RENTALS-PROTOTYPE.md](RENTALS-PROTOTYPE.md) for a recommendation.

## 8. Document index

- [BACKEND.md](BACKEND.md) — API surface, data model/ERD, booking lifecycle, payments, integrations, env vars
- [ADMIN-APP.md](ADMIN-APP.md) — ops dashboard pages, auth, data flow, deployment
- [CUSTOMER-APP.md](CUSTOMER-APP.md) — navigation, feature inventory, realtime, payments
- [WORKER-APP.md](WORKER-APP.md) — navigation, job lifecycle, realtime, gaps
- [RENTALS-PROTOTYPE.md](RENTALS-PROTOTYPE.md) — the standalone prototype and its relationship to customerapp
- [KNOWN-ISSUES.md](KNOWN-ISSUES.md) — **security findings, functional bugs, and tech debt, prioritized** — read this before writing new code
- [ROADMAP.md](ROADMAP.md) — suggested phased plan for picking this project back up
