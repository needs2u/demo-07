# Report A — B2B audit: executive summary

Audit date: 9 October 2026 · Code: branch `feature/app-updates-crashlytics-catalog-rentals`, commit `c67a257` · Scope: the B2B marketplace across every application that touches it.

## The short version

The B2B marketplace is written and its server rules hold up well under test on this branch, but **it is not live**: production still runs the older B2B backend, so buyers can browse listings, chat and send a request, and the owner can see it, but the owner cannot price it and the buyer cannot confirm it. Products and services, reviews and saved businesses are also missing there. Separately, even once it is live, a buyer's request will not reach the business in most cases, because 140 of the 141 live listings belong to two accounts. Beyond those two blockers the audit found 30 issues, 7 of them high: the most serious are that deleting a listing wipes buyers' confirmed requests, that chat messages do not notify anyone, and that there is no rate limiting.

Nothing was run on a phone or in a browser. Every statement about a screen comes from reading the code; statements about the server come from running it locally.

## Architecture

| Part | What it is | Role in B2B |
|---|---|---|
| `customerapp` | Expo / React Native app | The buyer side **and** the owner side. There is no separate seller app: an owner is a customer account that has listed a business |
| `admin1` | Vite / React admin panel | One "B2B Businesses" page with five tabs; B2B categories are managed in the Catalog page |
| `backend` | Node.js / Express / Prisma | Two routers mounted at `/api/b2b`: listings and chat (`routes/b2b.ts`, 14 routes) and the marketplace (`routes/b2bMarketplace.ts`, 26 routes) |
| Database | PostgreSQL on Supabase, through Prisma | Six B2B tables, plus the shared `Message` and `Notification` tables |
| Files | Supabase Storage, public `images` bucket | Photos, logos, brochures and request attachments, uploaded directly from the app and admin |
| Notifications | `Notification` table + Expo push | Used for quote events only |
| Real time | Socket.IO exists in the project | **Not used by B2B.** Screens reload when opened or pulled |
| `workerapp` | Partner app | No B2B |
| Web customer / worker apps | — | Not in this repository |

## Roles

| Role | Where | Can do |
|---|---|---|
| Buyer | Customer app | Browse and search listings, products and services; save; call, WhatsApp, chat; request a quote; confirm or decline a quote; review |
| Owner | Customer app (same account) | List and edit a business; add products and services; answer or decline requests; chat with buyers; see counters and reviews |
| Admin | Admin panel | Create, edit, approve, sponsor and delete listings; manage categories, sub-categories and items; read all requests; delete reviews |

## What works (verified on the local server)

- An owner cannot approve, sponsor or rate their own listing; an unapproved listing is hidden from buyers.
- One owner cannot touch another's listing, items, chats or requests; ordinary users cannot read admin lists.
- The request flow: send → owner prices → buyer confirms or declines, with each step notifying the other side.
- A buyer cannot confirm before a quote exists; the price cannot change after confirmation.
- Reviews only from someone who contacted the business, never its owner; the rating follows the reviews.
- Filters, sorting and word-by-word search on the business list; category rename and switch-off.

102 local API checks were run: 70 on the main paths (all passed) and 32 probes aimed at weak spots.

## Blockers

| # | Blocker | Evidence |
|---|---|---|
| H1 | The marketplace is not deployed. On production, categories-with-counts, products and services, reviews, saved businesses, the summaries and the quote reply/confirm all return 404 | Read-only check of production |
| H5 | 140 of 141 live listings are held by two accounts, so requests reach those accounts, not the businesses | Read-only check of production |

## Highest-risk issues

| # | Issue | Why it matters |
|---|---|---|
| H4 | Deleting a listing silently deletes every request (confirmed ones included), chat and review attached to it | Buyers lose their records with no notice |
| H2 | A buyer's chat message notifies nobody, and chat screens do not refresh | Messages go unanswered |
| H3 | An owner can message, and trigger a notification for, any user who never contacted them | Spam and harassment |
| H6 | No rate limiting on any route | One account can flood an owner with requests and pushes |
| H7 | Files go straight from the app to a public bucket; attachments and brochures are public links; the server checks nothing | Business documents exposed; open upload |

Full list: Report H (7 high, 14 medium, 9 low).

## Missing or incomplete

- **No order after "Confirmed".** "My Orders" and "Manage Orders" are requests with the status Confirmed. There is no order record, payment, delivery status or invoice.
- **Admin cannot** set a listing's owner, answer or close a request, see chats, or give a reason when declining a listing.
- **No notice** to admins of a listing awaiting approval, or to owners of approval (other than one email), un-approval, admin edits, deletion, or new reviews.
- **A request page never refreshes**, and a notification cannot open the request it is about.
- A buyer cannot withdraw a pending request; an owner cannot start a chat from a request or reply to a review.
- Admin's listing form shows nothing when a save is refused, and lets an incomplete listing be submitted.
- B2B screens are English only.
- No automated tests exist in the repository.

## Recommended next steps

1. Run the migration, then deploy backend, admin and app (Report J, phase 0).
2. Decide who answers requests for the listings held by staff accounts.
3. Fix the six items that lose data, allow abuse or stop messages arriving: listing deletion, owner-to-stranger messages, rate limits, admin error handling, chat notifications, and the owner field.
4. Do a recorded device pass of every screen in Report B.
5. Decide what an order is, then work through the rest of Report J.

## What could not be verified

- Any screen on a device or in a browser.
- Push delivery, the approval email, file upload and who can read uploaded files.
- Anything on production that needs signing in, and the production database schema.
- Whether production sets its signing secret.
- Web customer and worker apps, which are not in this repository.

Details and what each needs: Report I, section 6.

## Modules audited

| Module | Coverage |
|---|---|
| Backend B2B routes, helpers and schema | Fully read; exercised locally |
| Customer app B2B screens (29) | Fully read; not run on a device |
| Admin B2B page (10 tabs and dialogs) | Fully read; not run in a browser |
| Admin Catalog page | Only its B2B-specific effects |
| Older N2U section (app and admin) | Identified as unreachable; not audited in depth |
| Worker app | Confirmed to have no B2B |
| The rest of Needs2U (bookings, payments, rentals, delivery, workers, wallet, …) | **Not part of this audit** |
