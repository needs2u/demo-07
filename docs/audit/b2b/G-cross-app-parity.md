# Report G — B2B cross-application parity

## Which applications exist

Verified by listing the repository root, which contains only `admin1`, `backend`, `customerapp`, `workerapp` and `docs`.

| Application | In the repository | Has B2B |
|---|---|---|
| Customer mobile app (`customerapp`) | Yes | Yes — buyer and owner sides, in one app and one account |
| Admin panel (`admin1`) | Yes | Yes — one page, five tabs; categories in the Catalog page |
| Backend (`backend`) | Yes | Yes — two routers under `/api/b2b` |
| Worker / partner app (`workerapp`) | Yes | **No.** It only excludes B2B categories from what a partner can register (`workerapp/src/screens/OnboardingScreen.tsx:369`, `RegisteredServicesScreen.tsx:110`, `EditProfileScreen.tsx:168`) |
| Web customer app (`CA-copy` or similar) | **No** | Cannot be compared |
| Web worker app (`WA-copy` or similar) | **No** | Cannot be compared |
| A second admin (`admin`) | **No** — only `admin1` | — |

The requested mobile-versus-web comparison cannot be made: there is no web customer or web worker project here. If they live in another repository, it needs to be audited separately.

There is no separate "owner" or "seller" app. A business owner is an ordinary customer account that has created a listing; the owner screens are in the customer app.

## Customer app (owner side) versus admin panel — the same data, two editors

| Capability | Owner in the app | Admin in the panel | Difference |
|---|---|---|---|
| Create a listing | Yes; always saved as pending | Yes; saved as approved by default | Admin's default is approved, rating 5 (M7) |
| Required fields | Name, category, location — checked in the form with a named message | Name only in the form; the server needs all three | Admin's form lets an incomplete listing be submitted and shows nothing when refused (M6) |
| Email check | Must look like an email | None | Different validation |
| Phone check | Exactly 10 digits | None; placeholder suggests "+91 …" | Different validation and format |
| WhatsApp check | At least 10 digits | None | Different validation |
| Opening hours | Both or neither | No check | Different validation |
| Location | Address text, plus "Use current location" which saves coordinates | Address text only | **Admin cannot set coordinates**, so admin-created listings have none and sort last by distance |
| Map link (`locationLink`) | Not on the form | Not on the form | Stored in the database and used for directions, but no screen can set it |
| Photos | 5 at most | No limit | Different limits |
| Logo, cover, type, sub-category, tags, highlights | Yes | Yes | Same |
| Working days | Not on the form | Not on the form | The column exists (`workingDays`) and "open now" honours it, but nothing sets it |
| Products and services | Yes | Yes, for any listing | Same fields |
| Approve / un-approve | No | Yes | By design |
| Sponsored | No | Yes | By design |
| Rating | No | At creation only | After creation nobody can type a rating |
| Set or change the owner account | — | No | Missing on both (M8) |
| See requests | Own listings' | All (latest 500) | Admin sees more |
| Answer or decline a request | Yes | **No** — read-only | Missing in admin (M8) |
| Chat with buyers | Yes | **No screen at all** | Admins cannot see or moderate chat |
| Reviews | Read those received | Read all, delete | Owner cannot reply or report |
| Delete a listing | Yes | Yes | Both cascade (H4) |
| Error messages | Alerts with the server's reason | None on the Businesses tab (M6); toasts on the other tabs | Inconsistent inside admin itself |

## Buyer versus owner, inside the customer app

| Topic | Buyer | Owner | Difference |
|---|---|---|---|
| Request list source | `GET /b2b/my-enquiries` (new route) | `GET /b2b/my-quotes` (older route) | Different payload shapes: the owner's rows carry less about the business. Works, but two routes do one job |
| Request detail | Confirm or decline after a quote | Price, revise, decline | Buyer cannot withdraw while waiting (M12) |
| Chat | A window inside the business profile | Separate Chats and Chat room screens | Two implementations: the buyer's send button has no double-tap guard, the owner's has (L4) |
| Notified of a chat message | In-app row only, no push | Not at all | H2 |
| Notified of quote events | Row + push | Row + push | Same |
| Look and feel | Newer shared components (`b2bUi.tsx`) | My listings, the business form, Chats and Chat room use the older styles and call the API directly | Two generations of screens (L7) |
| Language | English only | English only | L9 |

## App versus backend — fields and rules

| Topic | App | Backend | Difference |
|---|---|---|---|
| Attachment size | 10 MB, checked in the app | No check | Server accepts any URL (H7) |
| Quantity | Must be greater than 0 | Anything not positive is stored as empty | The server is more lenient |
| Request to an unapproved listing | Not reachable from the UI (profile is hidden) | Accepted | M1 |
| Revising a declined request | Hidden | Accepted | M2 |
| Withdrawing a pending request | No button | Accepted | M12 |
| Status names | Handles `Replied` and `Quote Received` | Writes `Quote Received`; older server wrote `Replied` | Consistent, with the legacy name tolerated |
| Business type when none is chosen | Worked out from the category by the same rules | Worked out from the category | The rule list is duplicated in `backend/src/lib/b2b.ts:32-37` and the app's `b2bApi.ts`; a comment asks to keep them identical by hand |
| Business list size | Shows everything returned | Returns everything | No paging on either side (M9) |

## Local code versus production

| Topic | This branch | Production (read-only check) |
|---|---|---|
| Listings (`GET /api/b2b`) | Yes | Yes — 141 listings |
| Categories with counts, items, reviews, saved, summaries, quote reply and confirm | Yes | **404** (H1) |
| New listing fields (`businessType`, `subCategory`, hours, tags, …) | Yes | Absent from every row |
| App behaviour against production | — | Falls back: categories and the owner dashboard are rebuilt from older routes; item lists and counters are empty; replying to or confirming a request fails |

## Refresh and notification parity

| Screen | Reloads on focus | Pull to refresh | Live updates |
|---|---|---|---|
| B2B Home, Categories, Category, Profile, My B2B, Requests list, Collection, Dashboard, Manage products, My listings, Chats | Yes | Most (not Categories, Category, Profile, Chats) | No |
| Business list, Items, Search | On filter change | Business list only | No |
| Request detail | **No** — snapshot | No | No (M5) |
| Buyer's chat window | Loads when opened | No | No (H2) |
| Owner's chat room | Loads once | Retry only after a failure | No (H2) |
| Admin tabs | On opening the tab, and after each change there | — | No |
