# Report I — B2B test and verification report

Audit date: 9 October 2026. Code: branch `feature/app-updates-crashlytics-catalog-rentals`, commit `c67a257`.

Nothing in this audit changed application code, ran a migration, or wrote to production. The only production contact was six read-only `GET` requests, listed in section 5.

## 1. What kind of evidence each check gives

| Kind | What it proves | What it does not prove |
|---|---|---|
| Static (reading the code) | What the code is written to do | That it runs that way |
| Type check | The code compiles with consistent types | Any behaviour |
| Local API test | How the server on this branch answers real HTTP requests, against an empty throwaway database | Anything about production, the app's screens, pushes or emails |
| Production read-only check | What production answered on the audit date | Anything that needs signing in or writing |
| Real device / browser | How a screen behaves | — **none was done** |

## 2. Static checks

| Check | Command | Result |
|---|---|---|
| Backend types | `npx tsc --noEmit -p .` in `backend` | Passed (exit 0) |
| Admin types | `npx tsc --noEmit -p .` in `admin1` | Passed (exit 0) |
| Customer app types | `npx tsc --noEmit -p .` in `customerapp` | Passed (exit 0) |
| Lint | — | Not run |

## 3. Automated tests in the repository

**There are none.** `backend/package.json` has `"test": "echo \"Error: no test specified\" && exit 1"`; `customerapp` and `admin1` have no test script and no test files. The scripts used below were written for this session and live outside the repository.

## 4. Local API tests

**Setup.** An in-memory PostgreSQL (PGlite) on port 55432; schema created with `prisma db push` from this branch; the backend started with `ts-node` on port 5055 with a test signing secret. The database starts empty and is thrown away afterwards. Stopped after the run.

### 4a. B2B smoke test — 70 checks, all passed

Script: `b2b_smoke.js` (written earlier in this project). It walks the main paths: listing creation and approval, category tree and counts, business filters and sorting, text search, items, saved businesses, reviews, the quote request → reply → confirm flow, owner and buyer summaries, admin lists and permissions.

Result: **70 passed, 0 failed.**

### 4b. Audit probes — 32 observations

Script: `b2b_audit_probe.js`. Each probe records what the server did; it does not assert a pass or fail. Findings refer to Report H.

| Probe | Action | Server's answer | Reading |
|---|---|---|---|
| P00 | Owner creates a listing sending `isVerified`, `isSponsored`, `rating` | 201; saved as not approved, not sponsored, rating 0 | Correct |
| P01 | Buyer opens an unapproved listing | 404 | Correct |
| P02 | Buyer sends a request to an unapproved listing | 201 | **M1** |
| P03 | Buyer sends a chat message to an unapproved listing | 201 | **M1** |
| P04 | Anyone reads reviews of an unapproved listing, no sign-in | 200 | **L1** |
| P05 | Saved list returns an unapproved listing in full | 200, 1 row | **L1** |
| P06 | Buyer sends a chat message; notifications created for the owner | 0 | **H2** |
| P07 | Buyer sends a request; notifications created for the owner | 1 | Correct |
| P08 | Owner writes to a user who never contacted the business | 201; 1 notification for that user | **H3** |
| P09 | Another owner reads this business's chat thread | 403 | Correct |
| P10 | Chat message to a business id that does not exist | 500 | **M1** |
| P11 | Owner saves latitude `"abc"` | 500 | **M10** |
| P12 | Owner sends a request to their own listing | 201 | **L2** |
| P13 | Request naming an item of a different business | 201; the item id is stored | **L2** |
| P14 | Owner edits another owner's item | 403 | Correct |
| P15 | Owner edits another owner's listing | 403 | Correct |
| P16 | 25 requests in a row, one user to one listing | 25 accepted | **H6** |
| P17 | Buyer confirms before any quote exists | 400 | Correct |
| P18 | Buyer declines a request still pending | 200; `Rejected` | Allowed by the API; no button in the app (**M12**) |
| P19 | Owner prices a request already rejected | 200; status becomes `Quote Received` | **M2** |
| P20 | Buyer then confirms it | 200; `Confirmed` | **M2** |
| P21 | Owner changes the price after confirmation | 400 | Correct |
| P22 | Unrelated user changes someone else's request | 403 | Correct |
| P23 | Another owner answers this listing's request | 403 | Correct |
| P24 | Ordinary user reads the admin list of all requests | 403 | Correct |
| P25 | Owner renames an approved listing, sending `isVerified`/`isSponsored` | 200; still approved; not sponsored | Flags ignored correctly; no re-review (**M3**) |
| P26 | Review by a user who never contacted the business | 403 | Correct |
| P27 | Owner reviews their own listing | 403 | Correct |
| P28 | Buyer who sent a request leaves a 4-star review | 201; listing shows rating 4, 1 review | Correct |
| P29 | Public business list, no sign-in | Rows include `userId` and `email`; everything in one response | **M9** |
| P30 | Owner deletes a listing with 30 requests (1 confirmed) and 3 messages | 200; afterwards 0 requests, 0 messages | **H4** |
| P31 | The buyer's request list after that deletion | 200; 0 rows | **H4** |

**Totals:** 102 local API checks (70 + 32). Of the 32 probes, 14 showed correct behaviour, 16 support a finding, and 2 (P18, P25) showed a correct rule alongside a gap.

## 5. Production, read-only

Host: `backend-production-e4c3.up.railway.app`. No token was sent. Nothing was written.

| Request | Answer | Reading |
|---|---|---|
| `GET /api/b2b` | 200, 141 listings | The older listing route is live |
| `GET /api/b2b/categories` | 404 | Marketplace not deployed (H1) |
| `GET /api/b2b/items` | 404 | Same |
| `GET /api/b2b/my-summary` | 404 | Same (a deployed route would answer 401 without a token) |
| `GET /api/b2b/subcategories` | 404 | Same |
| `GET /api/b2b` (again, to count) | See below | Data shape |

Counts taken from that public response:

| Measure | Value |
|---|---|
| Listings returned | 141 |
| Distinct owner accounts | 3 (118, 22, 1) |
| Listings carrying the new `businessType` field | 0 |
| With coordinates | 123 |
| With a phone number | 78 |
| With an email | 17 |
| With a description | 50 |
| With at least one photo | 140 |
| Distinct category values | 58 |

## 6. Not runtime-verified, and what each needs

| Area | Why not | What is needed |
|---|---|---|
| Every screen in the customer app | No phone or emulator was connected | A device or emulator running this branch against a backend that has the marketplace |
| Every page in the admin panel | Not opened in a browser | The admin running locally or deployed, with an admin sign-in |
| Push notifications (delivery and tapping) | Needs real push tokens and Expo's service | Two real devices signed in as buyer and owner |
| The approval email | Needs the mail service's credentials | A test mailbox and the mail settings |
| File uploads and who can read the files | Needs the storage project; its policies were not inspected | Access to the Supabase dashboard, and an upload from a device |
| "Use current location" | Needs a device with GPS | A device |
| Call, WhatsApp, maps and share links | Open other apps | A device |
| Voice search | Needs a microphone | A device |
| The app's fallbacks against production | Read in the code only | The current app build pointed at production |
| Production behaviour of anything behind sign-in | No production credentials were used, by design | A test account on production, with permission |
| Production database schema | Not inspected | Read access to the database |
| Whether production sets `JWT_SECRET` (L6) | Environment not visible | A look at the Railway variables |
| Load, and behaviour with thousands of listings | Not tested | A load test on a staging copy |
| Web customer and worker apps | Not in this repository | The other repository, if one exists |

## 7. Untested scenarios worth adding as automated tests

1. The full request flow with every status transition, including the ones that should be refused.
2. Ownership on every write route (listing, item, request, chat, review).
3. Visibility of unapproved listings on every read route.
4. Rating recalculation: first review with a seeded rating, edit, delete, last review removed.
5. Category rename and switch-off, and their effect on counts and owner-typed categories.
6. Deleting a listing that has history.
7. Two users acting on the same request at the same moment.
