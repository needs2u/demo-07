# Report J — B2B prioritised remediation plan

Tasks are grouped in the seven phases requested. Finding ids refer to Report H. Nothing here has been started: the audit changed no code.

**Priority:** P0 = before B2B is promoted to users · P1 = next · P2 = planned · P3 = when convenient.

## Phase 0 — Get the marketplace live (prerequisite for everything else)

| # | Task | Priority | Finding | Modules | Depends on | Done when | Test |
|---|---|---|---|---|---|---|---|
| 0.1 | Back up the database, then run `backend/prisma/b2b_marketplace_migration.sql` | P0 | H1 | Database | A backup | The script completes; existing listings unchanged | Row counts before and after match; a listing row now has the new columns |
| 0.2 | Deploy the backend from this branch | P0 | H1 | `backend` | 0.1 | The five routes in Report I §5 answer 200 or 401 instead of 404 | Repeat the read-only checks |
| 0.3 | Deploy the admin panel | P0 | H1 | `admin1` | 0.2 | The five B2B tabs load data | Open each tab |
| 0.4 | Build and release the customer app | P0 | H1 | `customerapp` | 0.2 | Items, reviews, saved and the quote reply work on a device | Run workflow W4 on two devices |

## Phase 1 — Critical security and data integrity

| # | Task | Priority | Finding | Modules | Depends on | Done when | Test |
|---|---|---|---|---|---|---|---|
| 1.1 | Stop a listing's history being destroyed on delete: add an archived flag (hide, keep requests, chats, reviews), or refuse deletion while open or confirmed requests exist; say what will happen in both delete prompts | P0 | H4, M14 | `schema.prisma`, `routes/b2b.ts` DELETE, `MyB2BBusinessesScreen.tsx`, `admin1/routes/b2b.tsx` | A migration | A buyer still sees a confirmed request after the listing is removed | Probe P30/P31: requests remain |
| 1.2 | Only allow an owner to message a customer who has an existing thread or request with that listing | P0 | H3 | `routes/b2b.ts:636-690` | — | Messaging a stranger returns 403 | Probe P08 returns 403; replying in a real thread still 201 |
| 1.3 | Add rate limits on write routes (requests, chat, listings, reviews), per user and per IP; cap open requests per buyer per listing | P0 | H6 | `server.ts`, new middleware | — | Excess calls get 429 | Probe P16: the 26th in a minute is refused |
| 1.4 | Move uploads behind the server: signed upload URLs or a backend upload route; check type and size; keep request attachments in a private bucket with signed links; accept only your own storage URLs | P1 | H7 | `customerapp/src/api/client.ts`, new backend route, Supabase policies | Access to Supabase | An attachment link does not open without signing in; an oversized or wrong-type file is refused by the server | Upload tests; open a link signed out |
| 1.5 | Require the listing to exist and be approved for requests and chat; return 404 for an unknown listing | P1 | M1 | `routes/b2b.ts:476-603` | — | P02, P03 return 404/403; P10 returns 404 | Re-run probes |
| 1.6 | Validate input on listing create and update (types, lengths, coordinates, URL lists) | P1 | M10 | `routes/b2b.ts:298-444` | — | Bad input gets 400 with a message | Probe P11 returns 400 |
| 1.7 | Refuse to start without `JWT_SECRET`; remove the fallback value | P1 | L6 | `middleware/auth.ts:31`, `routes/b2b.ts:148`, `lib/b2b.ts:17` | Confirm production has the variable | The server exits with a clear error if it is missing | Start without the variable locally |
| 1.8 | Trim the public business list: page it, return only card fields, drop `userId`, `email`, `altPhone`, seed fields | P1 | M9 | `routes/b2b.ts:96-214`, `b2bApi.ts`, list screens | App change to load more | No `userId` in the public response; lists page | Probe P29; scroll a long list |
| 1.9 | Apply the unapproved-listing rule to reviews and the saved list | P2 | L1 | `b2bMarketplace.ts:287-298,621-631` | — | P04 returns 404; P05 omits the listing | Re-run probes |
| 1.10 | Refuse a request to one's own listing; check `itemId` belongs to the listing | P2 | L2 | `routes/b2b.ts:476-511` | — | P12 returns 403; P13 stores no foreign item | Re-run probes |

## Phase 2 — Broken primary journeys

| # | Task | Priority | Finding | Modules | Depends on | Done when | Test |
|---|---|---|---|---|---|---|---|
| 2.1 | Decide who answers requests for the 140 listings held by two accounts; if the real businesses should, add "Owner account" to the admin form and allow admins to change it | P0 | H5, M8 | `admin1/routes/b2b.tsx`, `routes/b2b.ts` (allow `userId` for admins) | A business decision | A transferred listing's requests notify the new owner | Transfer, send a request, check the notification |
| 2.2 | Add error handling to admin's create, edit, approve and delete; enable Create/Save only when name, category and location are filled | P0 | M6 | `admin1/routes/b2b.tsx:91-129,467,511` | — | A refused save shows the reason | Submit with a blank category |
| 2.3 | Decide whether "Rejected" is final and enforce it on the reply and status routes | P1 | M2 | `b2bMarketplace.ts:463-553` | Decision | Probes P19/P20 match the decision | Re-run probes |
| 2.4 | Let admins reply to, decline or close a request | P1 | M8 | `B2BMarketplaceTabs.tsx` Quote Requests tab | — | An admin can act on a request for an unowned listing | Act on one from the panel |
| 2.5 | Let a buyer withdraw a pending request | P1 | M12 | `B2BEnquiryDetailScreen.tsx` | — | "Withdraw request" appears while pending | Withdraw; the owner is notified |
| 2.6 | Default new admin listings to rating 0; ignore rating in sorting and filtering when there are no reviews | P1 | M7 | `admin1/routes/b2b.tsx:28`, `routes/b2b.ts:109-111,198-199` | — | An unreviewed listing no longer ranks above reviewed ones | Sort by rating with mixed data |

## Phase 3 — Owner / customer / admin synchronisation

| # | Task | Priority | Finding | Modules | Depends on | Done when | Test |
|---|---|---|---|---|---|---|---|
| 3.1 | Notify the owner (row + push) of a buyer's chat message, and send a push with the owner's reply | P0 | H2 | `routes/b2b.ts:580-603,661-683` using `notifyUser` | — | Probe P06 shows 1 notification | Two devices |
| 3.2 | Add `GET /b2b/quotes/:id`; refetch the request page on focus | P1 | M5 | `b2bMarketplace.ts`, `B2BEnquiryDetailScreen.tsx` | — | An open request shows a change after returning to it | Change status on the other device |
| 3.3 | Give notifications a target (type + id), open the request from a push and from the in-app list | P1 | M5 | `schema.prisma` Notification, `lib/b2b.ts:139-149`, `AppNavigator.tsx:689-692`, `NotificationScreen.tsx:117` | A migration | Tapping opens the exact request | Tap both kinds |
| 3.4 | Tell admins when a listing is waiting for approval, and tell the owner in the app when it is approved, un-approved, edited or removed by an admin | P1 | — | `routes/b2b.ts` POST/PUT/DELETE | 3.3 | Both get a notification | Approve from the panel |
| 3.5 | Send material edits to an approved listing back for review, or log them for admin | P2 | M3 | `routes/b2b.ts:365-444`, admin tab | Decision | A renamed listing is flagged | Rename one |
| 3.6 | Tell the owner about a new review | P2 | — | `b2bMarketplace.ts:634-675` | 3.3 | A notification arrives | Post a review |

## Phase 4 — Missing functionality and parity

| # | Task | Priority | Finding | Modules | Depends on | Done when | Test |
|---|---|---|---|---|---|---|---|
| 4.1 | Define what happens after "Confirmed": at least an order record with the agreed price and quantity and a status the owner can move (accepted, dispatched, completed, cancelled). Payment only if wanted | P1 | M4 | New model and routes; both request screens; admin tab | A product decision | A confirmed quote shows as an order with its own status | Walk an order to completion |
| 4.2 | Rename "Leads" to "Profile views"; make "View Leads" open that listing's requests | P2 | M11 | `B2BDashboardScreen.tsx:53`, `MyB2BBusinessesScreen.tsx:392`, `B2BEnquiriesScreen.tsx` | — | The label and filter are right | Open from a listing with two listings owned |
| 4.3 | Add coordinates, map link and working days to the forms that lack them | P2 | Report G | `admin1/routes/b2b.tsx`, `B2BProfileFields.tsx` | — | Admin-created listings can be sorted by distance | Create one with coordinates |
| 4.4 | Bring admin's field checks in line with the app's (email, phone, WhatsApp, hours, photo limit) | P2 | Report G | `admin1/routes/b2b.tsx` | — | The same input is accepted or refused in both | Try the same bad values in both |
| 4.5 | Let the owner start a chat from a request, and reply to a review | P3 | M12 | Request screen, review routes | — | Buttons present and working | Use them |
| 4.6 | A reason when admin declines a listing | P3 | — | `schema.prisma`, admin tab, My listings | A migration | The owner sees why | Decline with a reason |
| 4.7 | Merge the 58 category values into the managed list; longer term store category ids | P2 | M13 | Admin tooling, `lib/b2b.ts` | — | No stray near-duplicate categories | Count distinct values |

## Phase 5 — Notifications, real-time and refresh

| # | Task | Priority | Finding | Modules | Depends on | Done when | Test |
|---|---|---|---|---|---|---|---|
| 5.1 | Refresh both chat screens on focus and on a short timer while open, or move chat to Socket.IO | P1 | H2 | `B2BProfileScreen.tsx:91-96`, `B2BChatRoomScreen.tsx:39-41` | 3.1 | A reply appears without leaving the screen | Two devices |
| 5.2 | Unread counts on Chats and on the dashboard's request counters | P2 | — | `Message` (read marker), summary routes | A migration | Badges clear when read | Send and read |
| 5.3 | Add pull-to-refresh where missing (Categories, Category, Profile, Chats) | P3 | Report G | Those screens | — | Pulling reloads | Pull |
| 5.4 | Guard the buyer's chat send against a double tap | P2 | L4 | `B2BProfileScreen.tsx:168-178` | — | One message per tap | Double-tap |

## Phase 6 — UI, UX and accessibility

| # | Task | Priority | Finding | Modules | Depends on | Done when | Test |
|---|---|---|---|---|---|---|---|
| 6.1 | Move My listings, the business form, Chats and Chat room onto the shared B2B components and `b2bApi` | P2 | L7 | Those four screens | — | One look and one data layer | Visual pass |
| 6.2 | Translate the B2B screens | P2 | L9 | `customerapp/src/screens/b2b/*`, `translations.ts` | Final wording | Screens follow the app language | Switch language |
| 6.3 | Show a message when a list fails to load (Home's categories fail silently) | P3 | Report B | `B2BHomeScreen.tsx` | — | An error state with Retry | Turn the network off |
| 6.4 | Remove the unreachable N2U screens and the unused `dashboard-stats` route | P3 | L8 | `N2U*Screen.tsx`, `admin1/routes/n2u.tsx`, `routes/b2b.ts:36-92` | Confirm nothing links to them | Code gone, app builds | Build |

## Phase 7 — Performance, observability and regression testing

| # | Task | Priority | Finding | Modules | Depends on | Done when | Test |
|---|---|---|---|---|---|---|---|
| 7.1 | Add indexes: `B2BQuote(b2bBusinessId)`, `B2BQuote(customerId)`, `Message(b2bBusinessId, userId)`, `B2BBusiness(userId)`, `B2BBusiness(isVerified)` | P2 | L3 | `schema.prisma` | A migration | Present in the database | Query plans |
| 7.2 | Page the request, chat-thread and saved lists; add "load more" to items and the admin lists | P2 | Report E | Routes and screens | — | No list returns unbounded rows | Seed 1,000 rows |
| 7.3 | Turn the two session scripts into a real test suite that runs on every change | P1 | Report I §3 | `backend` test setup | — | `npm test` runs the 102 checks | CI run |
| 7.4 | Use an enum for request status and a date column for the delivery date; migrate `Replied` | P3 | L5 | `schema.prisma`, routes | A migration | Types enforced by the database | Insert a bad value |
| 7.5 | Log B2B writes (who approved, edited, deleted what) to the existing audit log | P2 | — | `utils/auditLog.ts`, B2B routes | — | Admin's audit page shows B2B actions | Approve and check |
| 7.6 | A device test pass of every screen in Report B, recorded | P0 | Report I §6 | — | Phase 0 | Each screen marked verified or failed | Checklist |

## Suggested order

1. **Phase 0** in full.
2. **1.1, 1.2, 1.3, 2.1, 2.2, 3.1** — the items that lose data, allow abuse, or stop a request reaching anyone.
3. **7.6** — the device pass, so the remaining work is planned against what is seen to happen.
4. The rest of phases 1–3, then 4.1 (orders), then 5–7.

## Decisions needed from the business before work can start

| Decision | Blocks |
|---|---|
| Who answers requests for listings held by staff accounts | 2.1 |
| Is "Rejected" final? | 2.3 |
| What is an order after "Confirmed", and is payment part of it? | 4.1 |
| Should edits to an approved listing need re-approval? | 3.5 |
| Should a listing be removable while it has confirmed requests? | 1.1 |
