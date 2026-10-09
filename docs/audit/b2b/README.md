# Needs2U — B2B marketplace audit

A code-based functional audit of the B2B marketplace: every screen, control, API call and database operation, and how buyers, business owners and admins reach each other.

- **Audit date:** 9 October 2026
- **Code audited:** branch `feature/app-updates-crashlytics-catalog-rentals`, commit `c67a257`
- **Scope:** B2B only. The rest of Needs2U (bookings, payments, rentals, delivery, partners, wallet and so on) is not covered here.
- **No application code was changed, no migration was run, and nothing was written to production.**

## Reports

| Report | File | What it answers |
|---|---|---|
| A | [A-executive-summary.md](A-executive-summary.md) | What state is B2B in, and what should happen next? |
| B | [B-screen-by-screen.md](B-screen-by-screen.md) | What does each screen do, and what is behind it? |
| C | [C-action-register.md](C-action-register.md) | What does each button, field and switch do? |
| D | [D-communication-flows.md](D-communication-flows.md) | How does a change by one role reach the others? |
| E | [E-api-database-matrix.md](E-api-database-matrix.md) | Which endpoint reads or writes which table, for whom? |
| F | [F-data-model-status-flow.md](F-data-model-status-flow.md) | What are the tables, statuses and transitions, and who may change what? |
| G | [G-cross-app-parity.md](G-cross-app-parity.md) | Where do the apps, admin, backend and production disagree? |
| H | [H-risk-register.md](H-risk-register.md) | What is wrong, how bad is it, and what is the fix? |
| I | [I-test-verification.md](I-test-verification.md) | What was actually run, and what was not? |
| J | [J-remediation-plan.md](J-remediation-plan.md) | In what order should it be fixed? |
| K | [K-fix-status.md](K-fix-status.md) | What was fixed after the audit, and what did the re-check show? |

Start with A, then H. Reports A–J describe the code as audited; **K** lists the fixes made afterwards (16 fixed, 5 partly, 9 open).

## Numbers

| Measure | Count |
|---|---|
| Screens, tabs, dialogs and sheets audited | 39 (29 in the customer app, 10 in admin) |
| Actionable controls documented | 304 (241 in the customer app, 63 in admin) |
| API endpoints mapped | 42 (40 B2B routes and 2 related category routes) |
| Cross-role workflows traced | 11 |
| Findings | 30 — 7 high, 14 medium, 9 low |
| — confirmed bugs or gaps in behaviour | 20 |
| — missing or incomplete features | 8 |
| — needing a check that could not be done | 2 |
| Areas not runtime-verified | 14 (Report I, section 6) |
| Local API checks run | 102 (70 passed on the main paths; 32 probes) |

## The five highest-priority issues

1. **H1 — The marketplace is not live.** Production returns 404 for products and services, reviews, saved businesses, the summaries, and the quote reply and confirm.
2. **H5 — Requests do not reach the businesses.** 140 of 141 live listings are held by two accounts.
3. **H4 — Deleting a listing destroys its history.** Every request (confirmed ones too), chat and review goes with it, for both sides.
4. **H2 — Chat messages notify nobody**, and chat screens do not refresh.
5. **H3 and H6 — Open to abuse.** An owner can message any user; there is no rate limiting anywhere.

## What could not be verified

No screen was run on a phone or in a browser. Push delivery, the approval email, file uploads and who can read the uploaded files, anything on production behind sign-in, and the production database schema were not verified. Web customer and worker apps are not in this repository. See Report I, section 6, for what each needs.

## How to read the evidence

- **Runtime (local)** — observed on a throwaway local database (probe ids P00–P31 in Report I).
- **Live (read-only)** — observed with a read-only request to production on the audit date.
- **Code** — read in the source, not executed.

A single line number is exact; a range marks where a block starts.
