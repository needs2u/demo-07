# Worker App — `workerapp/`

The gig-worker ("Partner") app: onboarding/KYC, job lifecycle, earnings, support. Expo SDK 54 (note: `workerapp/AGENTS.md` says SDK 56 — that's stale, `package.json` pins `~54.0.0`), React Native 0.81, Zustand. Bundle ID `com.needs2u.partner`. Root `package.json` name is still `"demoproject"`.

Run locally: `npx expo start` (see `workerapp/eas.json` for build profiles).

## 1. Architecture

- **Navigation**: unusually, this app does **not** use React Navigation. `App.tsx` (repo root, not under `src/`) is a monolithic component with a hand-rolled `useState` state machine (`activeScreen` union) and a big `switch` in `renderScreenContent()`; screens navigate via an `onNavigateTo(screen)` prop. Android back button is manually mapped per-screen.
- **Auth gating**: `Splash` checks `useWorkerStore.getState().worker` (a persisted AsyncStorage value) and jumps straight to Dashboard or Welcome — there's no session/token validation against the backend on resume, since worker endpoints don't issue tokens at all (see below).
- **State** (`src/store/workerStore.ts`, Zustand + AsyncStorage persistence): `worker`, `isOnline`, `bookings`, `isLoading`, notification/alarm preferences. `refreshWorker()` force-logs-out on 401/403/404.
- **Backend client** (`src/lib/api.ts`): hardcoded `BASE_URL` (same production Railway URL as the other apps), **no `Authorization` header is ever attached** — every write is authorized purely by a `workerId` supplied in the URL/body. This mirrors the backend-side finding that worker routes have no auth middleware at all — treat this as one connected problem, not two, when fixing it (see [KNOWN-ISSUES.md](KNOWN-ISSUES.md)).

## 2. Feature inventory

| Area | Screens | Notes |
|---|---|---|
| Onboarding/Auth | `AuthScreens.tsx` (Splash/Welcome/Login/OTP — 4 components in one file), `OnboardingScreen` | Email OTP login; a 9-step onboarding wizard (personal info → categories → services → address → bank → docs → **simulated** face verification → review → success) |
| KYC | `KycScreen` | Aadhaar/PAN capture, `/api/workers/:id/kyc` |
| Vehicle | `VehicleScreen` | `/api/workers/:id/vehicles` |
| Dashboard | `DashboardScreen` | Online/offline toggle (`/api/workers/:id/availability`), stats, QR code upload, active-job recovery banner |
| **Job lifecycle** | `JobScreens.tsx` (~2,665 lines, single-file step machine: list → details → accepted → navigation → start → wip → complete → success) | Accept calls the backend; **reject is client-only** (just removes locally, backend is never notified — the booking presumably stays assignable indefinitely). Start requires the customer-told OTP; the client-side verify handler is a no-op stub, actual check happens server-side. Before/after photos required only for "skilled" categories via string-matching heuristic. Navigation uses live `MapView` + public OSRM routing. |
| Job History | `JobHistoryScreen` | Client-side PDF invoice generation (`expo-print`) |
| Earnings/Payouts | `EarningsScreen`, `BankInfoScreen` | Withdrawal → `/api/payouts/disburse` — **see the bug below, this path is currently broken** |
| Support | `UtilityScreens.tsx`, `SupportChatScreen`, `SupportTicketModal` | Ticket creation + live chat |
| Calling | `InAppCallScreen` | Backend-hosted WebView call UI, falls back to `tel:` |
| Settings/Profile | `SettingsScreen` (local-only prefs), `ProfileScreen`, `EditProfileScreen`, `RegisteredServicesScreen` | |

## 3. Realtime

Three **independent** Socket.IO connections exist in this app (the shared singleton in `lib/socket.ts`, plus ad-hoc ones opened inside `JobScreens.tsx` and `SupportChatScreen.tsx`) rather than one shared client — worth consolidating. On connect, the app emits four differently-named room-join events for the same worker (`worker_register`, `join`, `join_worker`, `join_room`) — a sign the room-naming convention was never finalized with the backend.

- **Incoming jobs**: listens for `new_job_request` (only acted on while online) to show `IncomingJobModal` — **and** runs a redundant 8-second HTTP-polling fallback in `App.tsx` that does the same thing by diffing job IDs, because the socket path alone was apparently unreliable.
- **Location**: pushed every 10s while idle/online (global), and again every 10s with the real `bookingId` from a second socket opened inside `JobScreens.tsx` during active navigation.
- **Calls**: five aliased event names (`incoming_call`, `call_user`, `start_call`, `incoming_voice_call`, `call_signal`) all wired to the same handler.

## 4. App config

- Expo SDK `~54.0.0`, RN 0.81.5. Bundle ID `com.needs2u.partner` (iOS + Android). EAS project ID `565132fa-ed1e-4230-af9e-66e96dcb2e05`.
- Permissions requested include **background location** (`ACCESS_BACKGROUND_LOCATION`, `NSLocationAlwaysAndWhenInUseUsageDescription`) — but no actual background task (`expo-task-manager` or similar) exists in source. Location only updates while the app is in the foreground, on a 10s timer. If background tracking is a product requirement, it needs to actually be built.
- EAS build profiles: `development`, `preview` (APK), `production` (app bundle, auto-increment).

## 5. Environment variables

**None** — confirmed via grep, zero `process.env`/`EXPO_PUBLIC_*` usage anywhere in `src/`. Every backend/service endpoint is a hardcoded literal: the production backend URL, and a Supabase URL + publishable key in `lib/supabase.ts` that appears to be unused/vestigial (no other references found). This app has no `.env` mechanism at all today — introducing one (mirroring `customerapp`'s `EXPO_PUBLIC_*` pattern) should be a quick, low-risk first step.

## 6. Known rough edges specific to this app

See [KNOWN-ISSUES.md](KNOWN-ISSUES.md) for the full list; the standout is a **real money-flow bug**: `EarningsScreen`'s "Withdraw" button calls a function that's never imported, throws immediately, is silently caught, and then shows the user an alert saying the withdrawal succeeded — nothing actually happens and the wallet balance is unchanged. Also: `SupportChatScreen` is linked from two other screens but has no case in `App.tsx`'s navigation switch, so tapping through silently lands back on the Dashboard; onboarding's face-verification step is entirely simulated (`setTimeout` + hardcoded "99.4% Match"); a hardcoded Hyderabad fallback coordinate is used whenever GPS is unavailable, silently mis-locating the worker.
