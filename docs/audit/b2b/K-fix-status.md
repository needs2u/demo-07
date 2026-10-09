# Report K — B2B fixes made after the audit, and the re-check

Date: 9 October 2026. Reports A–J describe the code **before** any fix (commit `c67a257`). This report says what was changed afterwards, in two rounds, and what the re-checks showed. Finding ids are those of Report H.

**Nothing here is live.** The fixes are in the repository only. They need the database script run, then the backend, admin and app deployed.

## Result

| | Count | Which |
|---|---|---|
| Findings in Report H | 30 | |
| Fixed | 21 | H2, H3, H4, H6, M1–M12, M14, L1–L4 |
| Partly fixed | 7 | H5, H7, M13, L5, L7, L8, L9 |
| Not fixed | 2 | H1 (a deployment), L6 (blocked: see below) |

## How it was re-checked

A throwaway local database, the backend from this branch, real HTTP requests. The server ran with a storage address set, so the file checks were active.

| Run | Result |
|---|---|
| Type checks: backend, admin, customer app | All pass |
| Admin production build | Passes |
| Customer app Android bundle | Builds |
| The database script, run on the local test database | Runs without error |
| B2B smoke test (main paths) | 70 of 70 pass |
| Checks for round 1 of the fixes | 40 of 40 pass |
| Checks for round 2 of the fixes | 39 of 39 pass |
| The audit's 32 probes, re-run | Every probe that supported a finding now shows the fixed behaviour |

**149 automated checks in all, every one passing.**

Three small changes were made to the older smoke test's data, not to what it tests: sample files now use the storage address, one check counts request notifications only (the owner now receives more kinds), and nothing else.

**Still not run:** any screen on a phone or in a browser; push delivery; email; a real file upload. The admin-panel screens and the app screens for the new work are checked by type and build only.

### Two things the re-check caught

- **Merging a category missed names with stray spaces.** The first version matched the name exactly, so "hospitals " (with a space) was left behind. Fixed: a merge or rename now moves every spelling that is the same name once trimmed, whatever its capitals. This also improves the rename that already existed.
- **I had removed an older dashboard route** (`GET /b2b/dashboard-stats`) as unused. Nothing in this repository calls it, but app versions already installed on phones do, and the smoke test checks it. It is restored.

## Finding by finding

### High

| ID | Finding | Status | What changed |
|---|---|---|---|
| H1 | Marketplace not live | **Not fixed** | Not a code change. Run the script, then deploy |
| H2 | Chat messages notify nobody; chat screens do not refresh | **Fixed** | A buyer's message sends the owner an in-app notification and a push; the owner's reply sends a push as well. Both chat screens reload every 6 seconds while open. A tapped chat notification opens that conversation |
| H3 | Owner can message any user | **Fixed** | An owner can write only to someone who has sent that listing a chat message or a request |
| H4 | Deleting a listing destroys its history | **Fixed** | A listing with requests, chats or reviews is archived, not deleted: hidden everywhere, its products hidden, waiting requests closed, history kept. A listing nobody dealt with is deleted as before. Both delete prompts say so |
| H5 | 140 of 141 listings held by two accounts | **Partly fixed** | Admin can hand a listing to a customer account by email or phone, and can answer or decline requests. Both are now tested. Doing the transfers on live data is still to do |
| H6 | No rate limiting | **Fixed for B2B** | Per signed-in user: requests 10/minute, buyer chat 30/minute, owner chat 60/minute, reviews 10/minute, replies and order updates 60/minute, new listings 10/hour. At most 5 open requests per buyer per business. The rest of the backend still has no limits |
| H7 | Files uploaded straight to a public bucket | **Partly fixed** | The server refuses any photo, logo, cover, brochure, item photo or attachment address that is not on your own storage. Files a listing already has are kept. Uploads still go from the app to a public bucket, and attachments are still public links: that needs changes in your Supabase project |

### Medium

| ID | Finding | Status | What changed |
|---|---|---|---|
| M1 | Requests and chat accepted for unapproved or unknown listings | **Fixed** | Both need a live listing; an unknown id is "not found" |
| M2 | "Rejected" not final | **Fixed** | Declined is final |
| M3 | Approved listing can be rewritten with no review | **Fixed** | Every owner change to the name, category, location, phone or email of an approved listing is written to the audit log. A new switch on admin's B2B page, "Re-approve after owner renames", sends a listing back for approval when its name or category changes. It is off by default; the owner is told when it applies |
| M4 | "Confirmed" creates no order | **Fixed** | A confirmed quote becomes an order: Processing → Dispatched → Completed, or Cancelled. The owner moves it forward; the buyer can cancel while it is still Processing; either change notifies the other side. Shown on the request page with a progress line, and in admin. *There is no payment: I kept that out, as it is a decision for you.* Requests confirmed earlier start as Processing |
| M5 | Request page is a snapshot; notifications cannot open the request | **Fixed** | The request page loads the current state when opened and each time it returns to the front. Notifications now record what they are about, so tapping one in the app's notification list, or as a push, opens that request, chat, listing or review |
| M6 | Admin's Businesses tab fails silently | **Fixed** | Errors are shown; Create and Save wait for name, category and location |
| M7 | Admin listings stored with a 5.0 rating and no reviews | **Fixed** | Default is 0; sorting and the "4+ stars" filter ignore a rating with no reviews |
| M8 | Admin cannot set an owner or act on requests | **Fixed** | Owner account field; "Send quote" and "Decline request" in the Quote Requests dialog. Tested |
| M9 | Public list unpaged and includes the owner's account id | **Fixed** | The owner's account id is no longer sent to anyone but admins. The business list loads 30 at a time and fetches more as you scroll. Older app versions still receive the whole list. The other, smaller lists (my requests, saved, chats) are still unpaged |
| M10 | Bad input causes a server error | **Fixed** | Lengths, coordinates, the photo list and file addresses are checked, with a clear message |
| M11 | "Leads" is profile views; "View Leads" shows every listing's requests | **Fixed** | Labelled "Profile Views"; "View Leads" shows that listing's requests |
| M12 | No withdraw for the buyer; no chat from a request | **Fixed** | "Withdraw Request" and "Message buyer" |
| M13 | 58 scattered category names | **Partly fixed** | New in admin (B2B → Sub-categories): a list of categories typed by owners, each with "Move into…" one of your own. It matches names regardless of capitals and stray spaces. The clean-up of live data is still to do |
| M14 | Account deletion blocked by owning a listing | **Fixed** | A removed (archived) listing no longer blocks deletion. It is detached from the account and its contact details are cleared, while buyers keep their records. A live listing still has to be removed first |

### Low

| ID | Finding | Status | What changed |
|---|---|---|---|
| L1 | Reviews and saved list ignore approval | **Fixed** | |
| L2 | Request to own listing; item of another business | **Fixed** | |
| L3 | No indexes | **Fixed** | Five indexes, in the schema and the script |
| L4 | Double-tap sends a chat message twice | **Fixed** | |
| L5 | Loose data types | **Partly fixed** | The delivery date is now also stored as a real date. The request status stays text, and older "Replied" rows are left as they are, because older installed apps read that word |
| L6 | Fallback signing secret | **Not fixed** | Removing it would stop the server starting if production relies on it. I tried to check production and the check was blocked, so I cannot tell. Confirm `JWT_SECRET` is set in Railway's variables, then it can be removed safely |
| L7 | Two generations of owner screens | **Partly fixed** | My listings, the business form, Chats and Chat room now use the same data layer as the newer screens. They have not been restyled |
| L8 | Dead N2U code and unused route | **Partly fixed** | The three unreachable N2U screens are removed from the app. The older dashboard route is kept on purpose (installed apps use it). Admin's N2U page is left in place |
| L9 | English only | **Partly fixed** | Headers, buttons, chips, section titles, empty states, field labels, dropdowns and the B2B bottom bar now follow the app's language through the app's existing automatic translation. Text written directly on individual screens, and alert pop-ups, are still English. Automatic translation needs a native speaker's review |

## Other improvements made along the way

- The owner is notified in the app when admin approves a listing or withdraws approval, and of each new review.
- A product or service photo must be on your own storage, 8 at most.
- The owner cannot open a buyer-style chat with their own listing.

## Changed behaviour you should know about

| Change | Effect |
|---|---|
| Declined requests are final | An owner who declines by mistake cannot reopen; the buyer must send a new request |
| 5 open requests per buyer per business | A sixth is refused until one is answered, declined or withdrawn |
| Removing a listing closes its waiting requests | Buyers see them as Declined |
| Removed listings are kept in the database, hidden | They do not appear in admin; there is no "restore" yet |
| Orders have no payment | The page says payment and delivery are arranged directly between buyer and business |
| An order can skip "Dispatched" | The owner may mark it Completed straight from Processing |
| File addresses must be on your storage | If the backend's `SUPABASE_URL` pointed at a different project from the one the apps upload to, uploads would be refused. They are the same project today |
| The re-approval switch needs the Settings permission | An admin who has the B2B page but not Settings sees an error when changing it |
| Chat screens reload every 6 seconds while open | A little more traffic per open chat |

## To put the fixes live

1. **Run `backend/prisma/b2b_marketplace_migration.sql` again.** Since the audit it also adds: `archivedAt` on listings, five indexes, `data` on notifications, and `orderStatus`, `orderUpdatedAt`, `deliveryOn` on requests. It marks already-confirmed requests as orders in progress. It is safe to re-run and deletes nothing. The backend will fail on B2B routes without it.
2. Deploy the backend, then the admin.
3. Build and release the customer app.
4. In admin: hand listings to their real owners (or decide staff answer requests), and tidy the owner-typed categories.
5. Check `JWT_SECRET` is set on Railway.

## Files changed

| Area | Files |
|---|---|
| Backend | `src/routes/b2b.ts`, `src/routes/b2bMarketplace.ts`, `src/lib/b2b.ts`, `src/lib/rateLimit.ts` (new), `src/utils/accountPurge.ts`, `prisma/schema.prisma`, `prisma/b2b_marketplace_migration.sql` |
| Admin | `src/routes/b2b.tsx`, `src/components/admin/B2BMarketplaceTabs.tsx`, `src/lib/api.ts` |
| Customer app | `src/screens/b2b/`: `b2bApi.ts`, `b2bUi.tsx`, `B2BSelect.tsx`, `B2BTabBar.tsx`, `B2BProfileScreen.tsx`, `B2BChatRoomScreen.tsx`, `MyB2BChatsScreen.tsx`, `B2BEnquiriesScreen.tsx`, `B2BEnquiryDetailScreen.tsx`, `B2BDashboardScreen.tsx`, `B2BBusinessListScreen.tsx`, `B2BRequestQuoteScreen.tsx`, `MyB2BBusinessesScreen.tsx`, `EditB2BBusinessScreen.tsx`; `src/screens/NotificationScreen.tsx`; `src/navigation/AppNavigator.tsx`, `types.ts`; removed `N2UHomeScreen.tsx`, `N2UCategoriesScreen.tsx`, `N2UProductScreen.tsx` |
