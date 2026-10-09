# Report K — B2B fixes made after the audit, and the re-check

Date: 9 October 2026. Reports A–J describe the code **before** these fixes (commit `c67a257`). This report says what was changed afterwards and what the re-check showed. Finding ids are those of Report H.

**Nothing here is live.** The fixes are in the repository only. They need the database script run, then the backend, admin and app deployed.

## Result

| | Count |
|---|---|
| Findings in Report H | 30 |
| Fixed | 16 |
| Partly fixed | 5 |
| Not fixed — needs a decision, access I do not have, or is not a code change | 9 |

## How the re-check was done

Same method as Report I: a throwaway local database, the backend from this branch, real HTTP requests. The server was started with a storage address set, so the new file checks were active.

| Run | Result |
|---|---|
| Type checks: backend, admin, customer app | All pass |
| B2B smoke test (main paths) | 70 of 70 pass. Two lines of test data were updated: sample files now use the storage address, and one check now counts request notifications only, because the owner also receives the new ones |
| The 32 audit probes, re-run | Every probe that supported a finding now shows the fixed behaviour, except P29's paging (see M9) |
| New checks for the fixes (`b2b_fix_checks.js`) | 40 of 40 pass |

**Still not run:** any screen on a phone or in a browser; push delivery; email; real file uploads. Two fixes have no automated check at all, because they need an admin-panel account in the test database: handing a listing to another account, and the owner's notification when admin approves. They are checked by type and by reading only.

## Finding by finding

### High

| ID | Finding | Status | What changed | Re-check |
|---|---|---|---|---|
| H1 | Marketplace not live | **Not fixed** | Not a code change. Run the script, then deploy | — |
| H2 | Chat messages notify nobody; chat screens do not refresh | **Fixed** | A buyer's message now sends the owner an in-app notification and a push; the owner's reply now sends a push as well as the in-app row. Both chat screens reload every 6 seconds while open. A tapped chat push opens that conversation | P06: 0 → 1 notification. New checks: owner notified, buyer notified |
| H3 | Owner can message any user | **Fixed** | An owner can write only to someone who has sent that listing a chat message or a request | P08: 201 → 403, no notification created |
| H4 | Deleting a listing destroys its history | **Fixed** | A listing with requests, chats or reviews is archived, not deleted: hidden everywhere, its products hidden, waiting requests closed, and all history kept. A listing nobody dealt with is deleted as before. Both delete prompts now say this | P30/P31: requests and messages remain; the buyer still sees a confirmed request with the business name. 9 new checks |
| H5 | 140 of 141 listings held by two accounts | **Partly fixed** | Admin's listing form has an "Owner account (email or phone)" field to hand a listing to a customer account, and admins can now answer or decline requests themselves. Who should own each listing is still your decision, and the transfers have to be done | Type-checked only |
| H6 | No rate limiting | **Fixed for B2B** | Limits per signed-in user on B2B writes: requests 10/minute, buyer chat 30/minute, owner chat 60/minute, reviews 10/minute, quote replies 60/minute, new listings 10/hour. A buyer may have at most 5 open requests with one business. The rest of the backend still has no limits | P16: 25 accepted → 5. Chat: 429 after the limit |
| H7 | Files uploaded straight to a public bucket | **Partly fixed** | The server now refuses any photo, logo, cover, brochure or attachment address that is not on your own storage, so a listing or request cannot carry a link to another site. Files a listing already has are always kept. Uploads still go from the app to a public bucket with the public key, and attachments are still public links: changing that needs your Supabase project | Other-site addresses refused (400); own addresses accepted |

### Medium

| ID | Finding | Status | What changed | Re-check |
|---|---|---|---|---|
| M1 | Requests and chat accepted for unapproved or unknown listings | **Fixed** | Both now need a live listing; an unknown id is "not found" instead of a server error | P02, P03: 201 → 404. P10: 500 → 404 |
| M2 | "Rejected" not final | **Fixed** | Declined is final: no price can be sent on it and its status cannot change again. *I chose "final" because the app already treats it that way* | P19, P20: 200 → 400 |
| M3 | Approved listing can be rewritten with no review | **Partly fixed** | A change by an owner to the name, category, location, phone or email of an approved listing is now written to the audit log with before and after values. The listing stays approved: sending it back for approval is your decision | Read only |
| M4 | "Confirmed" creates no order | **Not fixed** | A product decision: what an order is, and whether payment is part of it | — |
| M5 | Request page is a snapshot; notifications cannot open the request | **Partly fixed** | New `GET /b2b/quotes/:id`. The request page loads the current state when opened and every time it comes back to the front. A tapped push opens the exact request. The in-app notification list still cannot open anything: that needs a new column on notifications | By-id access checked for buyer, owner, stranger, unknown id |
| M6 | Admin's Businesses tab fails silently | **Fixed** | Create, save, approve and remove now show the server's reason on failure. Create and Save stay disabled until name, category and location are filled, and while saving | Type-checked only |
| M7 | Admin listings stored with a 5.0 rating and no reviews | **Fixed** | Admin's default is 0. Sorting by rating and the "4+ stars" filter ignore a rating that has no reviews behind it | 2 new checks |
| M8 | Admin cannot set an owner or act on requests | **Fixed** | Owner account field (see H5). The Quote Requests dialog has "Send quote" / "Update quote" and "Decline request" | Type-checked only |
| M9 | Public list unpaged and includes the owner's account id | **Partly fixed** | The owner's account id and the internal rating figures are no longer sent to anyone but admins (list, profile, saved). Screens that need to know "is this mine" get `isOwner`. The list is still returned in one piece: paging needs the list screens reworked | P29: `userId` no longer present |
| M10 | Bad input causes a server error | **Fixed** | Create and update check lengths, coordinates, the photo list (12 at most) and file addresses, and answer with a clear message | P11: 500 → 400 |
| M11 | "Leads" is profile views; "View Leads" shows every listing's requests | **Fixed** | The counter is labelled "Profile Views". "View Leads" opens that listing's requests only | Type-checked only |
| M12 | No withdraw for the buyer; no chat from a request | **Fixed** | "Withdraw Request" while a request is waiting. "Message buyer" on the owner's request page | Type-checked only |
| M13 | Categories matched by name; 58 values live | **Not fixed** | A data clean-up in admin, not code | — |
| M14 | Account deletion blocked by owning a listing | **Not fixed** | Removing a listing no longer destroys buyers' history (H4), but an archived listing still belongs to the account, so the account still cannot be deleted. Needs a decision on what deletion should do with archived listings | — |

### Low

| ID | Finding | Status | What changed |
|---|---|---|---|
| L1 | Reviews and saved list ignore approval | **Fixed** — reviews of a hidden listing are "not found"; the saved list leaves out listings that are no longer live (P04: 404, P05: 0 rows) |
| L2 | Request to own listing; item of another business | **Fixed** — a request to your own listing is refused; an item id is kept only if it belongs to that business (P12: 403, P13: not stored) |
| L3 | No indexes | **Fixed** — five indexes added to the schema and the database script |
| L4 | Double-tap sends a chat message twice | **Fixed** — the send button is locked while a message is on its way |
| L5 | Loose data types (status as text, date as text) | **Not fixed** — needs a data migration of existing rows; low value for the risk |
| L6 | Fallback signing secret | **Not fixed, deliberately** — removing it would stop the server from starting if production relies on it, and I cannot see production's settings. Check that `JWT_SECRET` is set on Railway, then it can be removed safely |
| L7 | Two generations of owner screens | **Not fixed** — a rework with no change in behaviour |
| L8 | Dead N2U code and unused route | **Not fixed** — safe to remove once you confirm nothing else links to them |
| L9 | English only | **Not fixed** — translate once the wording is settled |

## Other improvements made along the way

- The owner gets an in-app notification and push when admin approves a listing or withdraws approval (before: one email on first approval only).
- The owner is notified of a new review.
- A tapped notification about a listing opens My listings; one about a review opens the reviews received.
- A product or service photo must also be on your own storage, 8 at most.
- The owner cannot open a buyer-style chat with their own listing.

## Changed behaviour you should know about

| Change | Effect |
|---|---|
| Declined requests are final | An owner who declines by mistake cannot reopen; the buyer must send a new request |
| 5 open requests per buyer per business | A sixth is refused until one is answered, declined or withdrawn |
| Removing a listing closes its waiting requests | Buyers see them as Declined |
| Removed listings are kept in the database, hidden | They do not appear in admin either; there is no "restore" yet |
| File addresses must be on your storage | If the backend's `SUPABASE_URL` points at a different project from the one the apps upload to, uploads would be refused. They are the same project today |
| Chat screens reload every 6 seconds while open | A little more traffic per open chat |

## To put the fixes live

1. **Run `backend/prisma/b2b_marketplace_migration.sql` again.** It now also adds the `archivedAt` column and five indexes. It is safe to re-run and deletes nothing. The backend will fail on B2B routes without it.
2. Deploy the backend, then the admin.
3. Build and release the customer app.
4. Hand listings to their real owners in admin, or decide that staff answer requests.

## Files changed

| Area | Files |
|---|---|
| Backend | `src/routes/b2b.ts`, `src/routes/b2bMarketplace.ts`, `src/lib/b2b.ts`, `src/lib/rateLimit.ts` (new), `prisma/schema.prisma`, `prisma/b2b_marketplace_migration.sql` |
| Admin | `src/routes/b2b.tsx`, `src/components/admin/B2BMarketplaceTabs.tsx`, `src/lib/api.ts` |
| Customer app | `src/screens/b2b/b2bApi.ts`, `B2BProfileScreen.tsx`, `B2BChatRoomScreen.tsx`, `B2BEnquiriesScreen.tsx`, `B2BEnquiryDetailScreen.tsx`, `B2BDashboardScreen.tsx`, `MyB2BBusinessesScreen.tsx`, `src/navigation/AppNavigator.tsx`, `src/navigation/types.ts` |
