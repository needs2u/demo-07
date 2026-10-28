# Customer App — `customerapp/`

The customer-facing "super app": home services booking, delivery/logistics, the N2U product marketplace, the B2B marketplace, and property rentals, all in one Expo app. Expo SDK 54, React Native 0.81, React Navigation (native-stack + bottom-tabs), Zustand, NativeWind. Bundle ID `com.needs2u.customer`.

Run locally: `npx expo start` (see `customerapp/eas.json` for build profiles: `development`, `preview`, `production`).

## 1. Architecture

- **Navigation** (`src/navigation/AppNavigator.tsx`): one `NativeStackNavigator` wrapping a `BottomTabNavigator` (`Main` route, ~50 screens total). The custom-built tab bar only surfaces 4 of the 8 registered tab routes (Home/Services/N2U/Profile) — Rentals, B2B and its dashboard/search variants are tab-navigator children reached only via deep stack navigation from Home's category grid, not from tab icons. A fully-built `B2BTabNavigator` exists but is never mounted (dead code).
- **Auth gating**: no navigator-level guard. `SplashScreen` checks auth on mount and redirects if authenticated; every other screen is otherwise reachable via deep navigation regardless of session state.
- **State** (`src/store/useStore.ts`, Zustand): auth/token (persisted to AsyncStorage), language, location/GPS, categories/subcategories, cart, bookings, wallet/coins/transactions, coupons, and rental `properties` (with an offline AsyncStorage cache used when the backend call fails). Nearly every loader follows a **try-backend / catch-fallback-to-mock** pattern — see §6.
- **Backend client** (`src/api/client.ts`): base URL is a hardcoded literal (`https://backend-production-e4c3.up.railway.app`), not env-driven. Auth token lives in `apiClient.defaults.headers.common['Authorization']`, persisted to AsyncStorage, validated against `/auth/me` on boot.

## 2. Feature inventory

| Area | Screens | Notes |
|---|---|---|
| Auth/Onboarding | Splash, Onboarding, Register, Login, Address | OTP via `/auth/send-otp` + `/auth/verify-otp`, or password login |
| **Home services booking** | Home → Categories/Subcategory → ServiceForm or HouseWorkerDetails → WorkerList → WorkerDetails → Booking → LiveTracking → BookingCompleted | The core flow. `ServiceForm` carries a large hardcoded sub-service catalog (`SUB_SERVICES_MAP`) |
| **Delivery/Logistics** | DeliveryFlow | 6-step wizard (vehicle → address → date/time → details → review → payment) with its own multi-provider address autocomplete (Google Places / LocationIQ / Nominatim) and a live map pin picker |
| **N2U marketplace** | N2UHome, N2UCategories, N2UProduct | Product browsing over `/categories`; distinct from B2B despite shared branding |
| **B2B marketplace** | B2BHome, B2BSearch, B2BDashboard, B2BProfile, MyB2BBusinesses, EditB2BBusiness, MyB2BQuotes | Full listing/chat/quote flow over `/api/b2b/*` |
| **Rentals** | RentalsHome/Search/Listing/PropertyDetail/Post/EditProperty/MyProperties/Saved/Schedule/Amenities/Apply/Chats/ChatRoom | The only screens still written as `.jsx`; wired to `/api/properties` and `/api/chat/property/*` — see [RENTALS-PROTOTYPE.md](RENTALS-PROTOTYPE.md) for how this relates to the standalone prototype |
| Wallet/Rewards | Wallet, Rewards, Subscriptions | `/wallet/transactions`, `/milestones/*`, `/subscriptions` |
| Support | Help, SupportFAQ, LiveChat, CallSupport, ProfileScreen ticket flow | `CallSupport` is a plain `tel:` link to a hardcoded number |
| Live tracking/calls | LiveTracking, InAppCall | InAppCall hosts a backend WebView page for the call UI |
| Profile/Settings | Profile, EditProfile, PrivacySafety, TermsOfService, Notification, Bookings, Cart | |

## 3. Realtime

- **LiveTrackingScreen** — joins `tracking_{bookingId}` and `booking_chat_{bookingId}`; listens for worker location, booking chat messages, and status updates.
- **InAppCallScreen** — WebView loads the backend's `/public/call.html`; a parallel native socket signals call start/incoming to the worker side.
- **LiveChatScreen** (support) — `join_support_room` / `send_support_message` / `receive_support_message`.
- **RentalsChatRoomScreen** — emits/listens on several aliased event names defensively (e.g. both `send_property_message` and `send_message`; four different "message received" event names) — a sign the frontend/backend event contract here was never fully pinned down.

## 4. Payments

`PaymentCheckoutScreen` takes online payments through HDFC SmartGateway. It asks the backend for a payment page (`POST /api/pay/session`), opens it in a WebView, and listens for the `postMessage` result from the backend's return page, which is re-broadcast locally via `DeviceEventEmitter` so `BookingScreen`/`CartScreen`/`DeliveryFlowScreen`/`WalletScreen` can finalize the booking or top-up after payment (the backend confirms the payment with HDFC again). UPI app links (`upi://`, `intent://`, `tez://`, `gpay://`, `phonepe://`, `paytmmp://`, …) are intercepted and opened natively.

## 5. App config

- Expo SDK `^54.0.0`, React Native 0.81.5, bundle ID `com.needs2u.customer` (iOS + Android).
- iOS/Android permissions: microphone + speech recognition (voice search), location (foreground + background), camera, photo library, notifications.
- EAS build profiles: `development` (dev client), `preview` (internal APK), `production` (app bundle); `eas.projectId = a4c6a9f1-3ae1-441e-92a5-93d0f9fcc597`.

## 6. Environment variables

`customerapp/.env` exists (no `.env.example` committed) with:

| Variable | Purpose |
|---|---|
| `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` / `EXPO_PUBLIC_GOOGLE_PLACES_API_KEY` | Delivery-flow address autocomplete |
| `EXPO_PUBLIC_LOCATIONIQ_API_KEY` | Secondary/fallback address autocomplete (hardcoded fallback key also present in source) |

`app.json` also ships a placeholder Android Google Maps key (`AIzaSyDummyKeyToPreventAndroidCrashOnMapsInit`) — maps tiles won't render in a production build until this is overridden.

## 7. Known rough edges specific to this app

See [KNOWN-ISSUES.md](KNOWN-ISSUES.md) for the full, prioritized list; highlights: a hardcoded **live** Razorpay key fallback in source; a silent OTP-send-failure bug that shows a false "OTP sent" success state; every data loader in the Zustand store silently falls back to mock data on any network failure (so backend outages are invisible to users); a dead duplicate `N2UCategoriesScreen`; an unused Supabase client with hardcoded credentials; wallet debits are applied optimistically client-side with no server confirmation.
