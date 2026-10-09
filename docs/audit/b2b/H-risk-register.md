# Report H — B2B bugs, missing features and risk register

Audit date: 9 October 2026 · Code audited: branch `feature/app-updates-crashlytics-catalog-rentals` at commit `c67a257` · Scope: the B2B marketplace only.

**How to read the "Evidence" column**

- **Runtime (local)** — observed by calling the API on a throwaway local database. The probe id (P00–P31) refers to Report I.
- **Live (read-only)** — observed with a read-only `GET` on the production API on the audit date.
- **Code** — read in the source; not executed.

Severity is about impact on real users and the business, not on how hard the fix is.

## Summary

| Severity | Count |
|---|---|
| Critical | 0 |
| High | 7 |
| Medium | 14 |
| Low | 9 |
| **Total** | **30** |

Of the 30: 20 are confirmed bugs or gaps in behaviour, 8 are missing or incomplete features (M4, M5, M8, M11, M12, L3, L5, L9), and 2 need a check that could not be done in this audit (H7 and L6, marked "Unverified").

## High

### H1 — The B2B marketplace is not live in production

- **Evidence — Live (read-only):** `GET /api/b2b/categories`, `/api/b2b/items`, `/api/b2b/my-summary` and `/api/b2b/subcategories` all return **404** on `backend-production-e4c3.up.railway.app`. `GET /api/b2b` returns 200 with 141 listings, none of which carry the new fields (`businessType` is absent from every row).
- **What it means:** production runs the older B2B backend. Products and services, reviews, saved businesses, the owner's quote reply, and the buyer's confirm/decline do not exist there. The app copes through fallbacks in `customerapp/src/screens/b2b/b2bApi.ts` (lines 196–290, 300–384): lists show, but item lists are empty and every write to a new endpoint fails.
- **Affected:** every buyer and owner; the whole quote flow after "request sent".
- **Fix:** run `backend/prisma/b2b_marketplace_migration.sql` on the database, then deploy the backend, then the admin, then new app builds.
- **Dependencies:** database backup; the migration must run before the backend deploy.
- **Test after:** the five `GET`s above return 200; a full request → reply → confirm on a real device.

### H2 — A buyer's chat message never reaches the owner unless the owner goes looking

- **Evidence — Runtime (local) P06:** after a buyer posts a chat message, 0 notifications exist for the owner. **Code:** `POST /:id/chat` in `backend/src/routes/b2b.ts:580-603` creates the message and nothing else. Neither chat screen polls or listens: `B2BProfileScreen.tsx:91-96` loads messages once when the chat opens; `B2BChatRoomScreen.tsx:39-41` loads once on mount.
- **What it means:** the owner sees a new message only by opening Dashboard → Chats. The buyer sees the owner's answer only by closing and reopening the chat. The owner's reply does create an in-app notification (`b2b.ts:672-683`) but sends no push.
- **Affected:** buyer ↔ owner chat.
- **Fix:** call `notifyUser` for the owner on a buyer message and for the buyer on an owner reply (it sends a push as well); refresh both chat screens on focus and on a short interval, or over Socket.IO.
- **Test after:** two devices; message each way arrives without leaving the screen.

### H3 — An owner can message any user, whether or not that user ever contacted them

- **Evidence — Runtime (local) P08:** an owner posted to `/b2b/:id/chat/:customerId` using the id of a user who had never contacted the business: HTTP 201, and a notification was created for that user. **Code:** `b2b.ts:636-690` checks that the caller owns the business but never checks that a thread with `customerId` exists.
- **What it means:** any listing owner can send unsolicited messages and notifications to any account whose id they know or guess.
- **Fix:** refuse unless a message from that customer (`isUser: true`) or a quote request from them already exists for this business.
- **Test after:** P08 returns 403; replying inside an existing thread still works.

### H4 — Deleting a listing silently destroys every request, confirmed order, chat and review attached to it

- **Evidence — Runtime (local) P30, P31:** a listing with 30 requests (1 confirmed) and 3 messages was deleted by its owner: HTTP 200, and afterwards 0 requests and 0 messages remained. The buyer's own request list went from 30 rows to 0. **Code:** `onDelete: Cascade` on `B2BQuote`, `Message`, `B2BItem`, `B2BReview`, `B2BSavedBusiness` in `backend/prisma/schema.prisma`; the owner's prompt in `MyB2BBusinessesScreen.tsx:71-91` and admin's `confirm()` in `admin1/src/routes/b2b.tsx:206` mention only the listing.
- **What it means:** a buyer's confirmed orders disappear without notice, and there is no record left of what was agreed.
- **Fix:** soft-delete (an `archived`/`deletedAt` flag that hides the listing but keeps its history), or refuse deletion while open or confirmed requests exist. Say what will be removed in the prompt.
- **Test after:** delete a listing with a confirmed request; the buyer still sees it.

### H5 — Almost all live listings belong to two accounts, so buyers' requests do not reach the businesses

- **Evidence — Live (read-only):** the 141 listings returned by `GET /api/b2b` belong to **3** distinct `userId`s: 118, 22 and 1.
- **What it means:** a quote request notifies and is answerable only by the listing's `userId` (`b2b.ts:519-524`, `b2bMarketplace.ts:35-38`). For 140 of 141 listings that is one of two accounts (presumably staff or agents), not the business named on the listing. The business cannot see or answer the request in the app.
- **Fix (a decision for the business):** either staff answer on the businesses' behalf, or add a way in admin to hand a listing to its real owner's account (see M8).
- **Test after:** a request to a transferred listing notifies the new owner.

### H6 — No rate limiting on any endpoint

- **Evidence — Runtime (local) P16:** 25 quote requests in a row from one user to one business: 25 accepted. **Code:** `backend/src/server.ts:83` sets `cors()` and nothing else; there is no limiter middleware in the project.
- **What it means:** one account can flood an owner with requests, each of which sends a push and an in-app notification; listings, chat messages and reviews can be created without limit.
- **Fix:** add `express-rate-limit` (per user and per IP) on the write endpoints; cap open requests per buyer per business.
- **Test after:** the 26th request in a minute is refused with 429.

### H7 — Files are uploaded from the app straight to a public bucket, with no server-side checks (partly unverified)

- **Evidence — Code:** `customerapp/src/api/client.ts:95-135` uploads with the app's public Supabase key to the `images` bucket and returns `getPublicUrl(path)`. The 10 MB limit on a quote attachment exists only in the app (`B2BRequestQuoteScreen.tsx:21,82-85`); a brochure has no limit (`EditB2BBusinessScreen.tsx:205-218`). The server stores whatever URL string it is given (`b2b.ts:509`, `:336-337`).
- **What it means:** quote attachments and brochures are business documents, yet anyone with the link can open them; anyone holding the public key can upload files of any type and size; and a request can carry a link to any site as its "attachment".
- **Unverified:** the bucket's own policies in Supabase were not inspected.
- **Fix:** upload through the backend (or signed upload URLs), validate type and size there, keep attachments in a private bucket served by signed links, and accept only URLs in your own storage.
- **Test after:** an attachment link opened without signing in is refused.

## Medium

| ID | Finding | Evidence | Fix |
|---|---|---|---|
| M1 | Requests and chat are accepted for a listing that is not approved; chat to an id that does not exist returns a server error. | Runtime P02 (201), P03 (201), P10 (500). `b2b.ts:476-531` and `:580-603` never check `isVerified`; the chat route does not look the business up. | Require `isVerified` (or owner/admin); return 404 for an unknown business. |
| M2 | "Rejected" is not final. The owner can price a rejected request, which reopens it, and the buyer can then confirm it. | Runtime P19 (status becomes `Quote Received`), P20 (`Confirmed`). `b2bMarketplace.ts:474` blocks only `Confirmed`. The app hides the reply box when closed (`B2BEnquiryDetailScreen.tsx:40,153`) but the API allows it. | Decide the rule; if rejected is final, refuse replies and status changes on it. |
| M3 | An approved listing can be completely rewritten by its owner with no second review. | Runtime P25: renamed, still `isVerified=true`. `b2b.ts:388-411`. | Send material edits (name, category, contact) back to pending, or log them for admin. |
| M4 | "Confirmed" does not create an order. There is no order record, no locked price, no payment, no delivery status, no invoice. "My Orders" and "Manage Orders" are requests whose status is `Confirmed`. | Code: `b2bMarketplace.ts:504-553`; `MyB2BScreen.tsx`, `B2BDashboardScreen.tsx:50,60`. | Missing feature: define what an order is (see Report J, phase 4). |
| M5 | A request's detail page shows a snapshot and never refreshes; a notification cannot open the request it is about. | Code: `B2BEnquiryDetailScreen.tsx:26` uses `route.params.quote`; no `GET /b2b/quotes/:id` exists; the push handler opens the list (`AppNavigator.tsx:689-692`); `Notification` has no data column, and tapping a row only marks it read (`NotificationScreen.tsx:117-119`). | Add `GET /b2b/quotes/:id`; refetch on focus; store a target on the notification and open it. |
| M6 | Admin's Businesses tab fails silently. Create, edit, approve and delete have no error handling, and "Create Business" is enabled with only a name although the server also needs category and location. | Code: `admin1/src/routes/b2b.tsx:91-129` (no `onError`), `:467`; server rule `b2b.ts:314-317`. | Add `onError` toasts; disable the button until all three are filled. |
| M7 | A listing created in admin is stored with a 5.0 rating and 0 reviews. Cards hide it, but "sort by rating" and the "4+ stars" filter use it, so such listings outrank reviewed ones. | Code: `DEFAULT_BUSINESS` `rating: 5` (`b2b.tsx:28`); accepted for admins (`b2b.ts:343`); sort and filter (`b2b.ts:109-111,198-199`); cards hide it (`b2bUi.tsx:176-178`). | Default to 0; ignore rating when `reviews` is 0 in sort and filter. |
| M8 | Admin cannot set or change who owns a listing, and cannot answer or close a request. | Code: no `userId` field in the admin form (`b2b.tsx:218-460`), and `userId` is not in the editable list (`b2b.ts:388-394`); the Quote Requests tab is read-only (`B2BMarketplaceTabs.tsx:300-355`). | Add "Owner account" to the form; add reply/close for admins. |
| M9 | The public business list returns every approved listing in one response and includes the owner's account id, email and second phone. | Runtime P29; Live: 141 rows in one response. `b2b.ts:162,209`. | Page the list; return only the fields a card needs; drop `userId`. |
| M10 | Bad input causes a server error instead of a clear message. | Runtime P11: latitude `"abc"` → 500. `b2b.ts:330-331,396-398` pass values straight to the database. | Validate types and lengths on create and update. |
| M11 | "Leads" on the owner dashboard is the number of profile views, and "View Leads" on a listing opens the requests of all the owner's listings. | Code: `b2bMarketplace.ts:422` (`leads` = sum of `views`); `MyB2BBusinessesScreen.tsx:392` opens `MyB2BQuotes` with no business filter. | Rename to "Profile views"; pass the listing id and filter. |
| M12 | The buyer cannot withdraw a request that is still waiting, and the owner cannot start a chat from a request. | Runtime P18 shows the API allows a buyer to reject while `Pending`; the app shows only a waiting message (`B2BEnquiryDetailScreen.tsx:180-183`). No chat entry on the request page. | Add "Withdraw request" and "Message buyer". |
| M13 | Categories are matched by name, not id, and live data is fragmented. | Live: 58 distinct `category` values across 141 listings. Code: `lib/b2b.ts:104-123`. A rename is cascaded (`:125-136`); items filter by exact name (`b2bMarketplace.ts:186`). | Longer term, store category ids; meanwhile, merge the stray names in admin. |
| M14 | A user who owns a listing cannot delete their account until they delete the listing, which then wipes buyers' history (H4). | Code: `backend/src/utils/accountPurge.ts:31-37`. | Resolve together with H4. |

## Low

| ID | Finding | Evidence | Fix |
|---|---|---|---|
| L1 | Reviews of an unapproved listing are readable without signing in; the saved list returns a listing in full even if it is no longer approved. | Runtime P04, P05. `b2bMarketplace.ts:621-631,287-298`. | Apply the same visibility rule as `GET /:id`. |
| L2 | An owner can send a request to their own listing; a request can name an item that belongs to another business. | Runtime P12, P13. `b2b.ts:476-511`. | Refuse self-requests; check the item belongs to the business. |
| L3 | No database indexes for the common lookups. | Code: `B2BQuote` has none on `b2bBusinessId` or `customerId`; `Message` none on `(b2bBusinessId, userId)`; `B2BBusiness` none on `userId` or `isVerified`. | Add them in a migration. |
| L4 | The chat send button on a business profile can be double-tapped, sending the message twice. | Code: `B2BProfileScreen.tsx:168-178` has no in-flight guard (the owner's side does: `B2BChatRoomScreen.tsx:44`). | Add a `sending` flag. |
| L5 | Loose data types: request status is free text (with a legacy `Replied`), the delivery date is stored as formatted text. | Code: `schema.prisma` `B2BQuote.status String`, `deliveryDate String?`; `b2bMarketplace.ts:379,531`. | Use an enum and a date column. |
| L6 | A hard-coded fallback signing secret is used if `JWT_SECRET` is missing. **Unverified** whether production sets it. | Code: `b2b.ts:148`, `lib/b2b.ts:17`, `middleware/auth.ts:31` (`'fallback_secret'`). | Fail to start without the variable. |
| L7 | Two generations of owner screens coexist. Listings, Chats and the business form call the API directly and skip the older-server fallbacks the newer screens use. | Code: `MyB2BBusinessesScreen.tsx:36,82`, `MyB2BChatsScreen.tsx:24`, `B2BChatRoomScreen.tsx:27,47`, `EditB2BBusinessScreen.tsx:77,265,284`. | Move them onto `b2bApi`. |
| L8 | Dead code: the older "N2U" B2B section is still in the app but cannot be reached; `GET /b2b/dashboard-stats` has no caller. | Code: tab commented out (`AppNavigator.tsx:549-555`); `N2UCategories`/`N2UProduct` still registered (`:735-736`); no reference to `dashboard-stats` in either client. | Remove after confirming nothing links to them. |
| L9 | All B2B screens are English only. | Code: no `t(...)` calls under `customerapp/src/screens/b2b/`. | Add to translations when wording settles. |

## What is in good order

These were probed and behaved correctly:

- An owner cannot approve, sponsor or rate their own listing (P00, P25).
- An unapproved listing is hidden from buyers (P01).
- One owner cannot edit another's listing or items, read another's chat, or answer another's request (P09, P14, P15, P23).
- An unrelated user cannot change someone else's request (P22); an ordinary user cannot read the admin lists (P24).
- A buyer cannot confirm before a quote exists (P17); the price cannot be changed after confirmation (P21).
- Only someone who has contacted a business can review it, and not its owner (P26, P27); the business rating follows the reviews (P28).
