# Cleanup Audit: Tracking Sheet

Audited 2-3 October 2026 on branch `feat/email-invoice-templates-voice-mic`, covering all 1,075 files tracked in git plus the ignored files in the working folder. **No code has been changed.**

Every item has an ID, the evidence that settles it, one action, and a checkbox. Tick the box and add the commit hash when an item is done.

## Actions

| Action | Meaning | Items |
| --- | --- | --- |
| DELETE | Remove it. The evidence shows nothing uses it | 608 |
| FIX | Change it as described (security, config, or a real problem) | 22 |
| CONVERT | Change `console.log` to `console.warn` on an error path | 68 |
| KEEP | Checked and needed; listed so nobody removes it by mistake | 48 |
| CHECK | One lookup outside the code is required first; the exact check is given | 2 |

## Sections

| # | Section | IDs | Result |
| --- | --- | --- | --- |
| 1 | Files to delete | FILE-001 to FILE-060 | 60 files |
| 2 | Editor files in git | IDE-* | 8 files + .gitignore fix |
| 3 | `rentals/` prototype app | RNT-* | 56 files, 1.0 MB |
| 4 | Committed uploads | UPL-* | 48 files; one SQL query first |
| 5 | Unused source files | SRC-* | 36 files |
| 6 | Images and videos | AST-* | 295 files, 185.0 MB |
| 7 | Duplicate files | DUP-* | 87 groups resolved by section 6; 26 kept by design |
| 8 | Commented-out code | FEAT-1, FEAT-2, CMT-*, TODO-* | In-app calling, COD/QR collection, 6 small blocks, 4 TODOs |
| 9 | Unused imports and variables | DECL-* | 118 files |
| 10 | Debug logging | LOG-* | 118 calls, including 1 security fix |
| 11 | npm dependencies | DEP-* | 29 to delete |
| 12 | Secrets and config | SEC-* | 10 to fix |
| 13 | Local files not in git | LOC-* | 7 crash dumps, keystore copies |
| 14 | Branches | BR-* | 16 to delete |
| 15 | Docs to update | DOC-* | 2 docs |

## Order of work

1. **Security first:** SEC (Resend keys, JWT fallback, GitHub token) and LOG-001 (OTP in logs).
2. **No-risk removals:** sections 1, 2, 9, 13.
3. **Size:** section 6, one project at a time, building each app afterwards. This removes 185.0 MB.
4. **Code:** sections 5, 8, 10, 11, then rebuild all apps.
5. **Needs a lookup first:** UPL (run Q1), BR-CHECK (Railway branch), then the rest of sections 3, 4 and 14.
6. **Docs:** section 15.

Size today: customer app 144.0 MB, admin 84.9 MB, partner app 79.4 MB, backend 24.9 MB.

## Out of scope

Not audited: unused exports inside used files, unused API endpoints and database columns, unused translation keys, near-duplicate code (`admin1/src/routes/bookings.tsx`, `category-bookings.tsx` and `our-team-bookings.tsx` are three near-copies), and the three existing type errors in `admin1/src/routes/catalog.tsx` (lines 545-551).

## 1. Files to delete

Evidence for every row: the file is not imported by any app, not run by any `package.json` script, CI workflow or Prisma config (`prisma.config.ts` has no seed command), and not loaded by path.

### 1a. Loose files in project roots

| ID | File | Size | What it is | Action | Done |
| --- | --- | --- | --- | --- | --- |
| FILE-001 | `admin1/bunfig.toml` | 1 KB | Bun config; installs and Vercel builds use npm (`package-lock.json`) | DELETE | [ ] |
| FILE-002 | `admin1/fix_syntax.cjs` | 1 KB | One-off code-rewrite script | DELETE | [ ] |
| FILE-003 | `admin1/rename.js` | 1 KB | One-off code-rewrite script | DELETE | [ ] |
| FILE-004 | `admin1/wrangler.jsonc` | 1 KB | Cloudflare config whose entry `src/server.ts` does not exist; Vercel deploys the admin | DELETE | [ ] |
| FILE-005 | `backend/accept_logs.txt` | 28 KB | Captured debug log of job accepts (Aug 2026) | DELETE | [ ] |
| FILE-006 | `backend/app.json` | 1 KB | Empty `{"expo":{}}`; the backend is a Node server, not an Expo app | DELETE | [ ] |
| FILE-007 | `backend/check-db.js` | 1 KB | One-off DB count check (UTF-16) | DELETE | [ ] |
| FILE-008 | `backend/checkUsers.ts` | 1 KB | One-off DB/debug script | DELETE | [ ] |
| FILE-009 | `backend/check_bookings.js` | 1 KB | One-off DB/debug script | DELETE | [ ] |
| FILE-010 | `backend/check_bookings.ts` | 1 KB | One-off DB/debug script | DELETE | [ ] |
| FILE-011 | `backend/check_pass.js` | 1 KB | One-off DB/debug script | DELETE | [ ] |
| FILE-012 | `backend/check_workers.ts` | 1 KB | One-off DB/debug script | DELETE | [ ] |
| FILE-013 | `backend/cleanRentals.js` | 1 KB | One-off DB/debug script | DELETE | [ ] |
| FILE-014 | `backend/copyMock.js` | 1 KB | One-off DB/debug script | DELETE | [ ] |
| FILE-015 | `backend/delete_invalid_worker.ts` | 1 KB | One-off DB/debug script | DELETE | [ ] |
| FILE-016 | `backend/eas.json` | 1 KB | EAS build profile; the backend is never built with EAS | DELETE | [ ] |
| FILE-017 | `backend/emit_job.js` | 1 KB | One-off DB/debug script | DELETE | [ ] |
| FILE-018 | `backend/list-bookings.js` | 1 KB | One-off DB/debug script | DELETE | [ ] |
| FILE-019 | `backend/query.js` | 1 KB | One-off DB/debug script | DELETE | [ ] |
| FILE-020 | `backend/response.json` | 103 KB | Saved API response dump (UTF-16) | DELETE | [ ] |
| FILE-021 | `backend/seed_notifications.js` | 1 KB | One-off DB/debug script | DELETE | [ ] |
| FILE-022 | `backend/temp.js` | 1 KB | One-off DB/debug script | DELETE | [ ] |
| FILE-023 | `backend/test-cancel.js` | 1 KB | One-off test script | DELETE | [ ] |
| FILE-024 | `backend/test-puppeteer.js` | 1 KB | One-off test script | DELETE | [ ] |
| FILE-025 | `backend/test_api.js` | 1 KB | One-off test script | DELETE | [ ] |
| FILE-026 | `backend/test_available_jobs.js` | 1 KB | One-off test script | DELETE | [ ] |
| FILE-027 | `backend/test_booking.js` | 1 KB | One-off test script | DELETE | [ ] |
| FILE-028 | `backend/test_bookings.js` | 1 KB | One-off test script | DELETE | [ ] |
| FILE-029 | `backend/test_socket_client.js` | 1 KB | One-off test script | DELETE | [ ] |
| FILE-030 | `backend/updateImages.ts` | 4 KB | One-off DB/debug script | DELETE | [ ] |
| FILE-031 | `customerapp/checkColorIcons.js` | 1 KB | One-off DB/debug script | DELETE | [ ] |
| FILE-032 | `customerapp/checkIcons.js` | 1 KB | One-off DB/debug script | DELETE | [ ] |
| FILE-033 | `customerapp/check_delivery1.js` | 1 KB | One-off DB/debug script | DELETE | [ ] |
| FILE-034 | `customerapp/copy_icons.js` | 2 KB | One-off code-rewrite script | DELETE | [ ] |
| FILE-035 | `customerapp/copy_media.js` | 1 KB | One-off code-rewrite script | DELETE | [ ] |
| FILE-036 | `customerapp/diff.txt` | 99 KB | Saved git diff output | DELETE | [ ] |
| FILE-037 | `customerapp/find_text_errors.js` | 2 KB | One-off code-rewrite script | DELETE | [ ] |
| FILE-038 | `customerapp/find_text_errors_ast.js` | 2 KB | One-off code-rewrite script | DELETE | [ ] |
| FILE-039 | `customerapp/fix_errors.js` | 1 KB | One-off code-rewrite script | DELETE | [ ] |
| FILE-040 | `customerapp/fix_manual.js` | 2 KB | One-off code-rewrite script | DELETE | [ ] |
| FILE-041 | `customerapp/fix_syntax.cjs` | 1 KB | One-off code-rewrite script | DELETE | [ ] |
| FILE-042 | `customerapp/original_ServicesScreen.txt` | 91 KB | Old copy of ServicesScreen.tsx | DELETE | [ ] |
| FILE-043 | `customerapp/replace_colors.js` | 3 KB | One-off code-rewrite script | DELETE | [ ] |
| FILE-044 | `rentals/LICENSE` | 1 KB | Expo template licence (goes with section 3) | DELETE | [ ] |
| FILE-045 | `rentals/rentals.iml` | 1 KB | IntelliJ module file (goes with section 3) | DELETE | [ ] |
| FILE-046 | `workerapp/LICENSE` | 1 KB | Expo template licence | DELETE | [ ] |
| FILE-047 | `workerapp/gradlew.bat` | 1 KB | Empty file (0 bytes) | DELETE | [ ] |
| FILE-048 | `workerapp/gradlew.ps1` | 1 KB | Empty file (0 bytes) | DELETE | [ ] |

### 1b. Seed, migration and one-off scripts

| ID | File | Evidence | Action | Done |
| --- | --- | --- | --- | --- |
| FILE-049 | `backend/prisma/seed.ts` | Wipes every table (`deleteMany` on bookings, transactions, users...) then inserts mock data. Running it against production would erase it | DELETE | [ ] |
| FILE-050 | `backend/prisma/seedB2b.ts` | Deletes all B2B businesses, inserts samples | DELETE | [ ] |
| FILE-051 | `backend/prisma/seedRentalsB2B.ts` | Deletes all properties and B2B businesses, inserts samples | DELETE | [ ] |
| FILE-052 | `backend/prisma/seedCategoriesOnly.ts` | Inserts mock categories; live catalog is admin-managed | DELETE | [ ] |
| FILE-053 | `backend/prisma/seedProperties.ts` | Creates a dummy owner user and sample properties | DELETE | [ ] |
| FILE-054 | `backend/prisma/mockDataCopy.ts` | Mock data imported only by `seed.ts` and `seedCategoriesOnly.ts` | DELETE | [ ] |
| FILE-055 | `backend/prisma/rentalsMockData.ts` | Mock data imported only by `seedRentalsB2B.ts` | DELETE | [ ] |
| FILE-056 | `backend/prisma/fixRentals.ts` | One-off rentals category fix (Aug 2026) | DELETE | [ ] |
| FILE-057 | `backend/prisma/seedMissingSubcategories.ts` | One-time migration, already applied: Pest Control and Lift Maintenance rows exist in live data | DELETE | [ ] |
| FILE-058 | `backend/prisma/seedSubServices.ts` | One-time migration, already applied: 500 SubService rows exist in live data | DELETE | [ ] |
| FILE-059 | `backend/prisma/seedHouseWorkersContent.ts` | One-time migration, already applied: 31 live subcategories have `whatsIncluded` filled | DELETE | [ ] |
| FILE-060 | `backend/scripts/removeServiceStartEndImages.ts` | One-off destructive cleanup of booking proof photos (Sep 2026) | DELETE | [ ] |

Kept on purpose: `backend/src/scripts/copyCatalog.ts`. It is the documented way to copy the production catalog into the dev or testing database (`TARGET_DATABASE_URL`), and nothing else does that job.

## 2. Editor files in git

| ID | Target | Evidence | Action | Done |
| --- | --- | --- | --- | --- |
| IDE-001 | `.idea/.gitignore` | Personal IDE state, not used by any build | DELETE | [ ] |
| IDE-002 | `.idea/Needs2u.iml` | Personal IDE state, not used by any build | DELETE | [ ] |
| IDE-003 | `.idea/caches/deviceStreaming.xml` | Personal IDE state, not used by any build | DELETE | [ ] |
| IDE-004 | `.idea/deviceManager.xml` | Personal IDE state, not used by any build | DELETE | [ ] |
| IDE-005 | `.idea/misc.xml` | Personal IDE state, not used by any build | DELETE | [ ] |
| IDE-006 | `.idea/modules.xml` | Personal IDE state, not used by any build | DELETE | [ ] |
| IDE-007 | `.idea/vcs.xml` | Personal IDE state, not used by any build | DELETE | [ ] |
| IDE-008 | `.vscode/settings.json` | Personal IDE state, not used by any build | DELETE | [ ] |
| IDE-009 | `.gitignore` | Root `.gitignore` does not exclude `.idea/`, `.vscode/` or `*.iml` | FIX: add `.idea/`, `.vscode/`, `*.iml` | [ ] |

## 3. `rentals/` prototype app

| ID | Target | Evidence | Action | Done |
| --- | --- | --- | --- | --- |
| RNT-001 | `rentals/` (56 files, 1.0 MB) | Not imported by any app; not built by `.github/workflows` (only the customer and partner iOS apps are); not deployed anywhere; last changed 31 Aug 2026. The live rentals feature is `customerapp/src/screens/rentals/` | DELETE folder | [ ] |
| RNT-002 | `docs/RENTALS-PROTOTYPE.md` | Documents only the prototype in RNT-001 | DELETE | [ ] |

## 4. Committed uploads: `backend/uploads/`

48 files, 24.1 MB.

Evidence gathered:

- Every file was created on a single day, 9 Jun 2026 (from the timestamps in the file names), and committed on 19 Aug 2026.
- The production backend serves them (`/uploads/<file>` returns 200), because the folder ships with the code.
- All 899 image references in the live public data (categories, subcategories, 500 sub-services, B2B listings, properties, settings, coupons, subscriptions) point to Supabase storage. **Zero** point to `/uploads/`.
- The only tables not covered by the public API are user, worker, KYC, vehicle and booking photos. Query Q1 settles those.

| ID | Target | Action | Done |
| --- | --- | --- | --- |
| UPL-001 | Run query Q1 against the production database | CHECK: record the result here | [ ] |
| UPL-002 | `backend/uploads/` (all files) | DELETE when Q1 returns 0 in every row | [ ] |
| UPL-003 | `backend/.gitignore` | FIX: add `uploads/` so runtime uploads never get committed again | [ ] |

Query Q1 (read-only):

```sql
SELECT 'User.avatar' AS column_name, count(*) AS rows FROM "User" WHERE CAST("avatar" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'Worker.avatar' AS column_name, count(*) AS rows FROM "Worker" WHERE CAST("avatar" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'DeletedAccount.avatar' AS column_name, count(*) AS rows FROM "DeletedAccount" WHERE CAST("avatar" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'Category.icon' AS column_name, count(*) AS rows FROM "Category" WHERE CAST("icon" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'Category.image' AS column_name, count(*) AS rows FROM "Category" WHERE CAST("image" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'Subcategory.icon' AS column_name, count(*) AS rows FROM "Subcategory" WHERE CAST("icon" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'Subcategory.imageKey' AS column_name, count(*) AS rows FROM "Subcategory" WHERE CAST("imageKey" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'Subcategory.images' AS column_name, count(*) AS rows FROM "Subcategory" WHERE CAST("images" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'SubService.imageUrl' AS column_name, count(*) AS rows FROM "SubService" WHERE CAST("imageUrl" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'Vehicle.rcImage' AS column_name, count(*) AS rows FROM "Vehicle" WHERE CAST("rcImage" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'Vehicle.rcBackImage' AS column_name, count(*) AS rows FROM "Vehicle" WHERE CAST("rcBackImage" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'Vehicle.vehicleImage' AS column_name, count(*) AS rows FROM "Vehicle" WHERE CAST("vehicleImage" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'Booking.beforeImage' AS column_name, count(*) AS rows FROM "Booking" WHERE CAST("beforeImage" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'Booking.afterImage' AS column_name, count(*) AS rows FROM "Booking" WHERE CAST("afterImage" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'WorkerKYC.aadhaarImage' AS column_name, count(*) AS rows FROM "WorkerKYC" WHERE CAST("aadhaarImage" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'WorkerKYC.aadhaarBackImage' AS column_name, count(*) AS rows FROM "WorkerKYC" WHERE CAST("aadhaarBackImage" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'WorkerKYC.panImage' AS column_name, count(*) AS rows FROM "WorkerKYC" WHERE CAST("panImage" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'WorkerKYC.panBackImage' AS column_name, count(*) AS rows FROM "WorkerKYC" WHERE CAST("panBackImage" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'WorkerKYC.drivingLicense' AS column_name, count(*) AS rows FROM "WorkerKYC" WHERE CAST("drivingLicense" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'WorkerKYC.drivingLicenseBackImage' AS column_name, count(*) AS rows FROM "WorkerKYC" WHERE CAST("drivingLicenseBackImage" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'Property.images' AS column_name, count(*) AS rows FROM "Property" WHERE CAST("images" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'B2BBusiness.images' AS column_name, count(*) AS rows FROM "B2BBusiness" WHERE CAST("images" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'CartItem.icon' AS column_name, count(*) AS rows FROM "CartItem" WHERE CAST("icon" AS text) LIKE '%/uploads/%'
UNION ALL
SELECT 'CartItem.imageKey' AS column_name, count(*) AS rows FROM "CartItem" WHERE CAST("imageKey" AS text) LIKE '%/uploads/%';
```

If any row is above 0, move those files to Supabase storage and update the URLs before UPL-002.

## 5. Unused source files

Evidence for every row: every import was followed from each app's entry points (`index.ts`/`App.tsx`, the admin's route files, `backend/src/server.ts`); these files are never reached. Imports inside comments were ignored.

| ID | File | Lines | Evidence | Action | Done |
| --- | --- | --- | --- | --- | --- |
| SRC-001 | `backend/src/models/Booking.ts` | 47 | Mongoose model; the backend uses Prisma and `mongoose` is not in `package.json`, so these cannot even compile into a working import | DELETE | [ ] |
| SRC-002 | `backend/src/models/Category.ts` | 21 | Mongoose model; the backend uses Prisma and `mongoose` is not in `package.json`, so these cannot even compile into a working import | DELETE | [ ] |
| SRC-003 | `backend/src/models/Subcategory.ts` | 25 | Mongoose model; the backend uses Prisma and `mongoose` is not in `package.json`, so these cannot even compile into a working import | DELETE | [ ] |
| SRC-004 | `backend/src/models/Transaction.ts` | 24 | Mongoose model; the backend uses Prisma and `mongoose` is not in `package.json`, so these cannot even compile into a working import | DELETE | [ ] |
| SRC-005 | `backend/src/models/User.ts` | 39 | Mongoose model; the backend uses Prisma and `mongoose` is not in `package.json`, so these cannot even compile into a working import | DELETE | [ ] |
| SRC-006 | `backend/src/models/Worker.ts` | 37 | Mongoose model; the backend uses Prisma and `mongoose` is not in `package.json`, so these cannot even compile into a working import | DELETE | [ ] |
| SRC-007 | `admin1/src/components/admin/ImageCropDialog.tsx` | 270 | Never imported (searched the whole repo for `ImageCropDialog`) | DELETE | [ ] |
| SRC-008 | `admin1/src/components/ui/accordion.tsx` | 52 | Generated UI component, never imported | DELETE | [ ] |
| SRC-009 | `admin1/src/components/ui/alert-dialog.tsx` | 116 | Generated UI component, never imported | DELETE | [ ] |
| SRC-010 | `admin1/src/components/ui/alert.tsx` | 50 | Generated UI component, never imported | DELETE | [ ] |
| SRC-011 | `admin1/src/components/ui/aspect-ratio.tsx` | 6 | Generated UI component, never imported | DELETE | [ ] |
| SRC-012 | `admin1/src/components/ui/avatar.tsx` | 48 | Generated UI component, never imported | DELETE | [ ] |
| SRC-013 | `admin1/src/components/ui/breadcrumb.tsx` | 102 | Generated UI component, never imported | DELETE | [ ] |
| SRC-014 | `admin1/src/components/ui/carousel.tsx` | 241 | Generated UI component, never imported | DELETE | [ ] |
| SRC-015 | `admin1/src/components/ui/chart.tsx` | 332 | Generated UI component, never imported | DELETE | [ ] |
| SRC-016 | `admin1/src/components/ui/checkbox.tsx` | 27 | Generated UI component, never imported | DELETE | [ ] |
| SRC-017 | `admin1/src/components/ui/collapsible.tsx` | 12 | Generated UI component, never imported | DELETE | [ ] |
| SRC-018 | `admin1/src/components/ui/command.tsx` | 144 | Generated UI component, never imported | DELETE | [ ] |
| SRC-019 | `admin1/src/components/ui/context-menu.tsx` | 188 | Generated UI component, never imported | DELETE | [ ] |
| SRC-020 | `admin1/src/components/ui/drawer.tsx` | 99 | Generated UI component, never imported | DELETE | [ ] |
| SRC-021 | `admin1/src/components/ui/form.tsx` | 172 | Generated UI component, never imported | DELETE | [ ] |
| SRC-022 | `admin1/src/components/ui/hover-card.tsx` | 28 | Generated UI component, never imported | DELETE | [ ] |
| SRC-023 | `admin1/src/components/ui/input-otp.tsx` | 70 | Generated UI component, never imported | DELETE | [ ] |
| SRC-024 | `admin1/src/components/ui/menubar.tsx` | 230 | Generated UI component, never imported | DELETE | [ ] |
| SRC-025 | `admin1/src/components/ui/navigation-menu.tsx` | 121 | Generated UI component, never imported | DELETE | [ ] |
| SRC-026 | `admin1/src/components/ui/pagination.tsx` | 99 | Generated UI component, never imported | DELETE | [ ] |
| SRC-027 | `admin1/src/components/ui/progress.tsx` | 26 | Generated UI component, never imported | DELETE | [ ] |
| SRC-028 | `admin1/src/components/ui/radio-group.tsx` | 37 | Generated UI component, never imported | DELETE | [ ] |
| SRC-029 | `admin1/src/components/ui/resizable.tsx` | 38 | Generated UI component, never imported | DELETE | [ ] |
| SRC-030 | `admin1/src/components/ui/scroll-area.tsx` | 45 | Generated UI component, never imported | DELETE | [ ] |
| SRC-031 | `admin1/src/components/ui/sonner.tsx` | 24 | Generated UI component, never imported | DELETE | [ ] |
| SRC-032 | `admin1/src/components/ui/table.tsx` | 95 | Generated UI component, never imported | DELETE | [ ] |
| SRC-033 | `admin1/src/components/ui/toggle-group.tsx` | 58 | Generated UI component, never imported | DELETE | [ ] |
| SRC-034 | `admin1/src/components/ui/toggle.tsx` | 43 | Generated UI component, never imported | DELETE | [ ] |
| SRC-035 | `admin1/src/lib/error-capture.ts` | 28 | Never imported (searched the whole repo for the file name) | DELETE | [ ] |
| SRC-036 | `admin1/src/lib/error-page.ts` | 31 | Never imported (searched the whole repo for the file name) | DELETE | [ ] |

The two `InAppCallScreen.tsx` files are covered in section 8 (FEAT-1).

## 6. Images and videos to delete

295 files, 185.0 MB.

Evidence for every file:

- Every asset path written in live code and config (`require('...')`, `app.json`, admin `/public` URLs, `@/` imports) was resolved to the exact file it loads. No path resolves to any file below. Comments and unreachable files were excluded.
- React Native bundles images only through static `require()` paths. The only image path built from a variable in any project is `admin1/src/components/admin/OpsMap.tsx` (`/assets/icons/${iconName}.png`); that folder is excluded and kept.
- None of the 899 image references in the live public data points to these files (all are Supabase URLs).
- Where a flagged file shares its name with a used file (40 cases, e.g. `icons/b2b.png` vs `b2b.png`), the code was checked by hand: every such reference loads the other folder's copy.

| Project | Files | Size |
| --- | --- | --- |
| customerapp | 165 | 66.5 MB |
| workerapp | 81 | 70.8 MB |
| admin1 | 49 | 47.7 MB |

<details>
<summary>customerapp: 165 files (66.5 MB) — AST-001 to AST-165</summary>

**customerapp/assets/services/**

| ID | File | Size | Action | Done |
| --- | --- | --- | --- | --- |
| AST-001 | `wardrobe_cleaning.png` | 1.5 MB | DELETE | [ ] |
| AST-002 | `pre_party_clean.png` | 1.3 MB | DELETE | [ ] |
| AST-003 | `balcony_cleaning.png` | 1.3 MB | DELETE | [ ] |
| AST-004 | `fridge_cleaning.png` | 1.3 MB | DELETE | [ ] |
| AST-005 | `packing_unpacking.png` | 1.2 MB | DELETE | [ ] |
| AST-006 | `kitchen_prep.png` | 1.2 MB | DELETE | [ ] |
| AST-007 | `after_party_clean.png` | 1.2 MB | DELETE | [ ] |
| AST-008 | `kitchen_cleaning.png` | 1.2 MB | DELETE | [ ] |
| AST-009 | `ironing_folding.png` | 1.1 MB | DELETE | [ ] |
| AST-010 | `window_cleaning.png` | 1.1 MB | DELETE | [ ] |
| AST-011 | `utensils.png` | 1.0 MB | DELETE | [ ] |
| AST-012 | `laundry.png` | 1.0 MB | DELETE | [ ] |
| AST-013 | `fan_cleaning.png` | 1017 KB | DELETE | [ ] |
| AST-014 | `sweeping_mopping.png` | 1002 KB | DELETE | [ ] |
| AST-015 | `hourly_bookings.png` | 965 KB | DELETE | [ ] |
| AST-016 | `dusting_wiping.png` | 944 KB | DELETE | [ ] |
| AST-017 | `vehicle_bike.png` | 882 KB | DELETE | [ ] |
| AST-018 | `vehicle_three_wheeler.png` | 882 KB | DELETE | [ ] |
| AST-019 | `vehicle_container_20ft.png` | 801 KB | DELETE | [ ] |
| AST-020 | `bathroom_cleaning.png` | 778 KB | DELETE | [ ] |
| AST-021 | `vehicle_eicher_14ft.png` | 772 KB | DELETE | [ ] |
| AST-022 | `vehicle_bolero_pickup.png` | 722 KB | DELETE | [ ] |
| AST-023 | `vehicle_tata_ace.png` | 722 KB | DELETE | [ ] |

**customerapp/assets/videos/**

| ID | File | Size | Action | Done |
| --- | --- | --- | --- | --- |
| AST-024 | `sweeping & mopping.mp4` | 17.8 MB | DELETE | [ ] |

**customerapp/assets/withnobg/**

| ID | File | Size | Action | Done |
| --- | --- | --- | --- | --- |
| AST-025 | `kitchim.png` | 2.4 MB | DELETE | [ ] |
| AST-026 | `kitchimnbg.png` | 670 KB | DELETE | [ ] |
| AST-027 | `friback.png` | 667 KB | DELETE | [ ] |
| AST-028 | `dishwasherbg.png` | 610 KB | DELETE | [ ] |
| AST-029 | `upsfull.png` | 417 KB | DELETE | [ ] |
| AST-030 | `fan.png` | 411 KB | DELETE | [ ] |
| AST-031 | `vaccumfull.png` | 326 KB | DELETE | [ ] |
| AST-032 | `glasswork.png` | 79 KB | DELETE | [ ] |
| AST-033 | `loadunload.png` | 76 KB | DELETE | [ ] |
| AST-034 | `delivery1_small.png` | 76 KB | DELETE | [ ] |
| AST-035 | `washingmachinerepair.png` | 70 KB | DELETE | [ ] |
| AST-036 | `farmhelper.png` | 70 KB | DELETE | [ ] |
| AST-037 | `bathclean1.png` | 70 KB | DELETE | [ ] |
| AST-038 | `dailymain.png` | 59 KB | DELETE | [ ] |
| AST-039 | `constructionhelper.png` | 58 KB | DELETE | [ ] |
| AST-040 | `homecleaning.png` | 57 KB | DELETE | [ ] |
| AST-041 | `flasecealing.png` | 56 KB | DELETE | [ ] |
| AST-042 | `mech1.png` | 46 KB | DELETE | [ ] |

**customerapp/assets/n2pics/**

| ID | File | Size | Action | Done |
| --- | --- | --- | --- | --- |
| AST-043 | `logo-white.png` | 567 KB | DELETE | [ ] |
| AST-044 | `icon-android-adaptive.png` | 509 KB | DELETE | [ ] |
| AST-045 | `balconyclean.png` | 143 KB | DELETE | [ ] |
| AST-046 | `dailymain_small.png` | 127 KB | DELETE | [ ] |
| AST-047 | `carwash.png` | 119 KB | DELETE | [ ] |
| AST-048 | `plantcare.png` | 117 KB | DELETE | [ ] |
| AST-049 | `bathcleaning.png` | 115 KB | DELETE | [ ] |
| AST-050 | `kitclean.png` | 113 KB | DELETE | [ ] |
| AST-051 | `afterpartyclean.png` | 111 KB | DELETE | [ ] |
| AST-052 | `kitcabnitclean.png` | 111 KB | DELETE | [ ] |
| AST-053 | `homecleaning.png` | 108 KB | DELETE | [ ] |
| AST-054 | `cook.png` | 108 KB | DELETE | [ ] |
| AST-055 | `utensilscleaning.png` | 107 KB | DELETE | [ ] |
| AST-056 | `bathclean1.png` | 106 KB | DELETE | [ ] |
| AST-057 | `windowclean.png` | 105 KB | DELETE | [ ] |
| AST-058 | `dustingwipping.png` | 103 KB | DELETE | [ ] |
| AST-059 | `laundary.png` | 103 KB | DELETE | [ ] |
| AST-060 | `pre-partyclean.png` | 102 KB | DELETE | [ ] |
| AST-061 | `homeappliances.png` | 102 KB | DELETE | [ ] |
| AST-062 | `ele1.png` | 101 KB | DELETE | [ ] |
| AST-063 | `carpenter.png` | 99 KB | DELETE | [ ] |
| AST-064 | `welcomeg.png` | 98 KB | DELETE | [ ] |
| AST-065 | `cc.png` | 98 KB | DELETE | [ ] |
| AST-066 | `construction.png` | 96 KB | DELETE | [ ] |
| AST-067 | `fridgeclean.png` | 96 KB | DELETE | [ ] |
| AST-068 | `plumber.png` | 94 KB | DELETE | [ ] |
| AST-069 | `mopping.png` | 94 KB | DELETE | [ ] |
| AST-070 | `mech1.png` | 92 KB | DELETE | [ ] |
| AST-071 | `fanclean.png` | 92 KB | DELETE | [ ] |
| AST-072 | `wardore.png` | 91 KB | DELETE | [ ] |
| AST-073 | `washingmachinerepair.png` | 88 KB | DELETE | [ ] |
| AST-074 | `welding.png` | 87 KB | DELETE | [ ] |
| AST-075 | `ironing.png` | 86 KB | DELETE | [ ] |
| AST-076 | `loctracking.png` | 78 KB | DELETE | [ ] |
| AST-077 | `logocirN2U.png` | 76 KB | DELETE | [ ] |
| AST-078 | `delivery1_small.png` | 76 KB | DELETE | [ ] |
| AST-079 | `delivery1.png` | 74 KB | DELETE | [ ] |
| AST-080 | `hands.png` | 74 KB | DELETE | [ ] |
| AST-081 | `inverter.png` | 73 KB | DELETE | [ ] |
| AST-082 | `welcome2.png` | 73 KB | DELETE | [ ] |
| AST-083 | `mech.png` | 72 KB | DELETE | [ ] |
| AST-084 | `welcome2_small.png` | 71 KB | DELETE | [ ] |
| AST-085 | `imagemf.png` | 67 KB | DELETE | [ ] |
| AST-086 | `welcome22.png` | 67 KB | DELETE | [ ] |
| AST-087 | `logowithlagel.png` | 66 KB | DELETE | [ ] |
| AST-088 | `workers.png` | 65 KB | DELETE | [ ] |
| AST-089 | `logo.png` | 65 KB | DELETE | [ ] |
| AST-090 | `mainpages2.png` | 59 KB | DELETE | [ ] |
| AST-091 | `ups.png` | 59 KB | DELETE | [ ] |
| AST-092 | `hel.png` | 59 KB | DELETE | [ ] |
| AST-093 | `main3.png` | 54 KB | DELETE | [ ] |
| AST-094 | `mainpagesl.png` | 49 KB | DELETE | [ ] |
| AST-095 | `main3_small.png` | 47 KB | DELETE | [ ] |
| AST-096 | `10closed.png` | 44 KB | DELETE | [ ] |
| AST-097 | `skilledmain.png` | 44 KB | DELETE | [ ] |
| AST-098 | `proff.png` | 38 KB | DELETE | [ ] |
| AST-099 | `10ftclosed.png` | 38 KB | DELETE | [ ] |

**customerapp/assets/n2pics/icons/**

| ID | File | Size | Action | Done |
| --- | --- | --- | --- | --- |
| AST-100 | `delivery_logistics.png` | 696 KB | DELETE | [ ] |
| AST-101 | `apartment_community.png` | 676 KB | DELETE | [ ] |
| AST-102 | `house_workers.png` | 624 KB | DELETE | [ ] |
| AST-103 | `skilled_professionals.png` | 597 KB | DELETE | [ ] |
| AST-104 | `daily_workers.png` | 533 KB | DELETE | [ ] |
| AST-105 | `b2b.png` | 513 KB | DELETE | [ ] |
| AST-106 | `rentals.png` | 368 KB | DELETE | [ ] |

**customerapp/assets/icons/**

| ID | File | Size | Action | Done |
| --- | --- | --- | --- | --- |
| AST-107 | `apartment_community.png` | 676 KB | DELETE | [ ] |
| AST-108 | `house_workers.png` | 624 KB | DELETE | [ ] |
| AST-109 | `skilled_professionals.png` | 597 KB | DELETE | [ ] |
| AST-110 | `daily_workers.png` | 533 KB | DELETE | [ ] |
| AST-111 | `b2b.png` | 513 KB | DELETE | [ ] |
| AST-112 | `rentals.png` | 368 KB | DELETE | [ ] |

**customerapp/assets/picsn/**

| ID | File | Size | Action | Done |
| --- | --- | --- | --- | --- |
| AST-113 | `apt_care.png` | 198 KB | DELETE | [ ] |
| AST-114 | `apt_lift.png` | 172 KB | DELETE | [ ] |
| AST-115 | `apt_security.png` | 157 KB | DELETE | [ ] |
| AST-116 | `b2b_electronics.png` | 131 KB | DELETE | [ ] |
| AST-117 | `34.jpeg` | 124 KB | DELETE | [ ] |
| AST-118 | `b2b_pharmaceuticals.png` | 106 KB | DELETE | [ ] |
| AST-119 | `17.jpeg` | 105 KB | DELETE | [ ] |
| AST-120 | `23.jpeg` | 95 KB | DELETE | [ ] |
| AST-121 | `b2b_textiles.png` | 94 KB | DELETE | [ ] |
| AST-122 | `16.jpeg` | 94 KB | DELETE | [ ] |
| AST-123 | `plum.png` | 93 KB | DELETE | [ ] |
| AST-124 | `18.jpeg` | 93 KB | DELETE | [ ] |
| AST-125 | `12.jpeg` | 92 KB | DELETE | [ ] |
| AST-126 | `15.jpeg` | 92 KB | DELETE | [ ] |
| AST-127 | `1.jpeg` | 88 KB | DELETE | [ ] |
| AST-128 | `apt_pest_control.png` | 87 KB | DELETE | [ ] |
| AST-129 | `19.jpeg` | 83 KB | DELETE | [ ] |
| AST-130 | `13.jpeg` | 81 KB | DELETE | [ ] |
| AST-131 | `2.jpeg` | 80 KB | DELETE | [ ] |
| AST-132 | `31.jpeg` | 72 KB | DELETE | [ ] |
| AST-133 | `27.jpeg` | 70 KB | DELETE | [ ] |
| AST-134 | `32.jpeg` | 69 KB | DELETE | [ ] |
| AST-135 | `25.jpeg` | 68 KB | DELETE | [ ] |
| AST-136 | `26.jpeg` | 68 KB | DELETE | [ ] |
| AST-137 | `14.jpeg` | 66 KB | DELETE | [ ] |
| AST-138 | `35.jpeg` | 65 KB | DELETE | [ ] |
| AST-139 | `36.jpeg` | 61 KB | DELETE | [ ] |
| AST-140 | `21.jpeg` | 58 KB | DELETE | [ ] |
| AST-141 | `24.jpeg` | 57 KB | DELETE | [ ] |
| AST-142 | `22.jpeg` | 56 KB | DELETE | [ ] |
| AST-143 | `28.jpeg` | 51 KB | DELETE | [ ] |
| AST-144 | `30.jpeg` | 50 KB | DELETE | [ ] |
| AST-145 | `20.jpeg` | 50 KB | DELETE | [ ] |
| AST-146 | `33.jpeg` | 48 KB | DELETE | [ ] |
| AST-147 | `29.jpeg` | 47 KB | DELETE | [ ] |
| AST-148 | `10.jpeg` | 40 KB | DELETE | [ ] |
| AST-149 | `11.jpeg` | 33 KB | DELETE | [ ] |
| AST-150 | `7.jpeg` | 33 KB | DELETE | [ ] |
| AST-151 | `6.jpeg` | 33 KB | DELETE | [ ] |
| AST-152 | `3.jpeg` | 31 KB | DELETE | [ ] |
| AST-153 | `4.jpeg` | 31 KB | DELETE | [ ] |
| AST-154 | `5.jpeg` | 30 KB | DELETE | [ ] |
| AST-155 | `8.jpeg` | 29 KB | DELETE | [ ] |
| AST-156 | `9.jpeg` | 26 KB | DELETE | [ ] |

**customerapp/assets/Logo images/**

| ID | File | Size | Action | Done |
| --- | --- | --- | --- | --- |
| AST-157 | `3.png` | 902 KB | DELETE | [ ] |
| AST-158 | `2.png` | 892 KB | DELETE | [ ] |
| AST-159 | `1.png` | 567 KB | DELETE | [ ] |

**customerapp/assets/**

| ID | File | Size | Action | Done |
| --- | --- | --- | --- | --- |
| AST-160 | `mess.png` | 265 KB | DELETE | [ ] |
| AST-161 | `home_people.png` | 169 KB | DELETE | [ ] |
| AST-162 | `icon.png` | 22 KB | DELETE | [ ] |
| AST-163 | `adaptive-icon.png` | 17 KB | DELETE | [ ] |
| AST-164 | `splash-icon.png` | 17 KB | DELETE | [ ] |
| AST-165 | `favicon.png` | 1 KB | DELETE | [ ] |

</details>

<details>
<summary>workerapp: 81 files (70.8 MB) — AST-166 to AST-246</summary>

**workerapp/assets/n2pics/**

| ID | File | Size | Action | Done |
| --- | --- | --- | --- | --- |
| AST-166 | `warehousehelper.png` | 3.1 MB | DELETE | [ ] |
| AST-167 | `farmhelper.png` | 3.0 MB | DELETE | [ ] |
| AST-168 | `eventhelper.png` | 2.7 MB | DELETE | [ ] |
| AST-169 | `loadunload.png` | 2.6 MB | DELETE | [ ] |
| AST-170 | `electrian.png` | 2.5 MB | DELETE | [ ] |
| AST-171 | `dailymain.png` | 2.4 MB | DELETE | [ ] |
| AST-172 | `constructionhelper.png` | 2.4 MB | DELETE | [ ] |
| AST-173 | `homecleaning.png` | 2.2 MB | DELETE | [ ] |
| AST-174 | `mech1.png` | 2.2 MB | DELETE | [ ] |
| AST-175 | `welcomeg.png` | 2.1 MB | DELETE | [ ] |
| AST-176 | `welcome1.png` | 2.1 MB | DELETE | [ ] |
| AST-177 | `mainpages2.png` | 2.1 MB | DELETE | [ ] |
| AST-178 | `proffesinals.png` | 2.0 MB | DELETE | [ ] |
| AST-179 | `welcome2.png` | 1.9 MB | DELETE | [ ] |
| AST-180 | `bathcleaning.png` | 1.9 MB | DELETE | [ ] |
| AST-181 | `mech.png` | 1.8 MB | DELETE | [ ] |
| AST-182 | `loctracking.png` | 1.8 MB | DELETE | [ ] |
| AST-183 | `largeimage.png` | 1.8 MB | DELETE | [ ] |
| AST-184 | `workers.png` | 1.8 MB | DELETE | [ ] |
| AST-185 | `delivery.png` | 1.7 MB | DELETE | [ ] |
| AST-186 | `delivery1.png` | 1.7 MB | DELETE | [ ] |
| AST-187 | `welcome22.png` | 1.7 MB | DELETE | [ ] |
| AST-188 | `proff.png` | 1.6 MB | DELETE | [ ] |
| AST-189 | `main3.png` | 1.6 MB | DELETE | [ ] |
| AST-190 | `householdhelper.png` | 1.5 MB | DELETE | [ ] |
| AST-191 | `skilledmain.png` | 1.5 MB | DELETE | [ ] |
| AST-192 | `help.png` | 1.5 MB | DELETE | [ ] |
| AST-193 | `imagemf.png` | 1.3 MB | DELETE | [ ] |
| AST-194 | `logocirN2U.png` | 1.3 MB | DELETE | [ ] |
| AST-195 | `mainpagesl.png` | 1.3 MB | DELETE | [ ] |
| AST-196 | `logowithlagel.png` | 1.2 MB | DELETE | [ ] |
| AST-197 | `logo.png` | 1.2 MB | DELETE | [ ] |
| AST-198 | `fridgeclean.png` | 1.0 MB | DELETE | [ ] |
| AST-199 | `bathclean1.png` | 967 KB | DELETE | [ ] |
| AST-200 | `utensilscleaning.png` | 329 KB | DELETE | [ ] |
| AST-201 | `balconyclean.png` | 305 KB | DELETE | [ ] |
| AST-202 | `cook.png` | 294 KB | DELETE | [ ] |
| AST-203 | `windowclean.png` | 286 KB | DELETE | [ ] |
| AST-204 | `packunpack.png` | 277 KB | DELETE | [ ] |
| AST-205 | `plantcare.png` | 271 KB | DELETE | [ ] |
| AST-206 | `pre-partyclean.png` | 270 KB | DELETE | [ ] |
| AST-207 | `carwash.png` | 266 KB | DELETE | [ ] |
| AST-208 | `wardore.png` | 263 KB | DELETE | [ ] |
| AST-209 | `laundary.png` | 261 KB | DELETE | [ ] |
| AST-210 | `afterpartyclean.png` | 256 KB | DELETE | [ ] |
| AST-211 | `kitcabnitclean.png` | 256 KB | DELETE | [ ] |
| AST-212 | `kitclean.png` | 255 KB | DELETE | [ ] |
| AST-213 | `dustingwipping.png` | 253 KB | DELETE | [ ] |
| AST-214 | `mopping.png` | 244 KB | DELETE | [ ] |
| AST-215 | `dailymain_small.png` | 239 KB | DELETE | [ ] |
| AST-216 | `welcome2_small.png` | 233 KB | DELETE | [ ] |
| AST-217 | `ironing.png` | 225 KB | DELETE | [ ] |
| AST-218 | `fanclean.png` | 206 KB | DELETE | [ ] |
| AST-219 | `washingmachinerepair.png` | 127 KB | DELETE | [ ] |
| AST-220 | `glasswork.png` | 126 KB | DELETE | [ ] |
| AST-221 | `plumber.png` | 120 KB | DELETE | [ ] |
| AST-222 | `mobilerepair.png` | 118 KB | DELETE | [ ] |
| AST-223 | `welding.png` | 116 KB | DELETE | [ ] |
| AST-224 | `ele1.png` | 113 KB | DELETE | [ ] |
| AST-225 | `main3_small.png` | 112 KB | DELETE | [ ] |
| AST-226 | `construction.png` | 112 KB | DELETE | [ ] |
| AST-227 | `carpenter.png` | 111 KB | DELETE | [ ] |
| AST-228 | `ac.png` | 109 KB | DELETE | [ ] |
| AST-229 | `flasecealing.png` | 108 KB | DELETE | [ ] |
| AST-230 | `homeappliances.png` | 102 KB | DELETE | [ ] |
| AST-231 | `internetrepair.png` | 99 KB | DELETE | [ ] |
| AST-232 | `cc.png` | 98 KB | DELETE | [ ] |
| AST-233 | `painter.png` | 88 KB | DELETE | [ ] |
| AST-234 | `14ftopen.png` | 55 KB | DELETE | [ ] |
| AST-235 | `10open.png` | 49 KB | DELETE | [ ] |
| AST-236 | `14ftclosed.png` | 44 KB | DELETE | [ ] |
| AST-237 | `10closed.png` | 44 KB | DELETE | [ ] |
| AST-238 | `10ftclosed.png` | 38 KB | DELETE | [ ] |
| AST-239 | `scooty.png` | 34 KB | DELETE | [ ] |
| AST-240 | `autocargo.png` | 28 KB | DELETE | [ ] |
| AST-241 | `8ft.png` | 24 KB | DELETE | [ ] |

**workerapp/assets/**

| ID | File | Size | Action | Done |
| --- | --- | --- | --- | --- |
| AST-242 | `icon.png` | 384 KB | DELETE | [ ] |
| AST-243 | `android-icon-foreground.png` | 77 KB | DELETE | [ ] |
| AST-244 | `android-icon-background.png` | 17 KB | DELETE | [ ] |
| AST-245 | `adaptive-icon.png` | 17 KB | DELETE | [ ] |
| AST-246 | `favicon.png` | 1 KB | DELETE | [ ] |

</details>

<details>
<summary>admin1: 49 files (47.7 MB) — AST-247 to AST-295</summary>

**admin1/public/n2pics/**

| ID | File | Size | Action | Done |
| --- | --- | --- | --- | --- |
| AST-247 | `dailymain.png` | 2.4 MB | DELETE | [ ] |
| AST-248 | `homecleaning.png` | 2.2 MB | DELETE | [ ] |
| AST-249 | `mech1.png` | 2.2 MB | DELETE | [ ] |
| AST-250 | `welcome1.png` | 2.1 MB | DELETE | [ ] |
| AST-251 | `mainpages2.png` | 2.1 MB | DELETE | [ ] |
| AST-252 | `proffesinals.png` | 2.0 MB | DELETE | [ ] |
| AST-253 | `welcome2.png` | 1.9 MB | DELETE | [ ] |
| AST-254 | `mech.png` | 1.8 MB | DELETE | [ ] |
| AST-255 | `loctracking.png` | 1.8 MB | DELETE | [ ] |
| AST-256 | `largeimage.png` | 1.8 MB | DELETE | [ ] |
| AST-257 | `delivery.png` | 1.7 MB | DELETE | [ ] |
| AST-258 | `delivery1.png` | 1.7 MB | DELETE | [ ] |
| AST-259 | `welcome22.png` | 1.7 MB | DELETE | [ ] |
| AST-260 | `proff.png` | 1.6 MB | DELETE | [ ] |
| AST-261 | `main3.png` | 1.6 MB | DELETE | [ ] |
| AST-262 | `householdhelper.png` | 1.5 MB | DELETE | [ ] |
| AST-263 | `skilledmain.png` | 1.5 MB | DELETE | [ ] |
| AST-264 | `help.png` | 1.5 MB | DELETE | [ ] |
| AST-265 | `imagemf.png` | 1.3 MB | DELETE | [ ] |
| AST-266 | `logocirN2U.png` | 1.3 MB | DELETE | [ ] |
| AST-267 | `mainpagesl.png` | 1.3 MB | DELETE | [ ] |
| AST-268 | `logowithlagel.png` | 1.2 MB | DELETE | [ ] |
| AST-269 | `logo.png` | 1.2 MB | DELETE | [ ] |
| AST-270 | `bathclean1.png` | 967 KB | DELETE | [ ] |
| AST-271 | `hel.png` | 686 KB | DELETE | [ ] |
| AST-272 | `dailymain_small.png` | 239 KB | DELETE | [ ] |
| AST-273 | `welcome2_small.png` | 233 KB | DELETE | [ ] |
| AST-274 | `delivery1_small.png` | 130 KB | DELETE | [ ] |
| AST-275 | `washingmachinerepair.png` | 127 KB | DELETE | [ ] |
| AST-276 | `ele1.png` | 113 KB | DELETE | [ ] |
| AST-277 | `main3_small.png` | 112 KB | DELETE | [ ] |
| AST-278 | `14ftopen.png` | 55 KB | DELETE | [ ] |
| AST-279 | `10open.png` | 49 KB | DELETE | [ ] |
| AST-280 | `14ftclosed.png` | 44 KB | DELETE | [ ] |
| AST-281 | `10closed.png` | 44 KB | DELETE | [ ] |
| AST-282 | `10ftclosed.png` | 38 KB | DELETE | [ ] |
| AST-283 | `autocargo.png` | 28 KB | DELETE | [ ] |

**admin1/public/icons/**

| ID | File | Size | Action | Done |
| --- | --- | --- | --- | --- |
| AST-284 | `bike_delivery.png` | 620 KB | DELETE | [ ] |
| AST-285 | `auto_delivery.png` | 610 KB | DELETE | [ ] |
| AST-286 | `delivery_logistics.png` | 522 KB | DELETE | [ ] |
| AST-287 | `mini_trolley_delivery.png` | 479 KB | DELETE | [ ] |
| AST-288 | `cleaning.png` | 457 KB | DELETE | [ ] |
| AST-289 | `electrical.png` | 451 KB | DELETE | [ ] |
| AST-290 | `house_worker.png` | 445 KB | DELETE | [ ] |
| AST-291 | `gardening.png` | 419 KB | DELETE | [ ] |
| AST-292 | `carpentry.png` | 418 KB | DELETE | [ ] |
| AST-293 | `plumbing.png` | 405 KB | DELETE | [ ] |
| AST-294 | `daily_worker.png` | 391 KB | DELETE | [ ] |
| AST-295 | `ac_repair.png` | 342 KB | DELETE | [ ] |

</details>

## 7. Duplicate files

115 groups of byte-identical files. After section 6, this is what remains:

- **87 groups are fully resolved by section 6** (every extra copy is an unused file).
- **26 groups are copies in different projects that each use their own copy.** KEEP: each app bundles its own images and the admin serves its own `public/` folder, so they cannot share one file.
- **2 groups are duplicates inside one project where both copies are referenced.**

| ID | Copy (loaded from) | Size each | Action | Done |
| --- | --- | --- | --- | --- |
| DUP-001 | `customerapp/assets/n2pics/electrian.png` (ServicesScreen.tsx)<br>`customerapp/assets/withnobg/electrian.png` (mockData.ts, CategoriesScreen.tsx) | 116 KB | FIX: change the other references to `customerapp/assets/n2pics/electrian.png`, then delete the other copies | [ ] |
| DUP-002 | `customerapp/assets/picsn/b2b_healthcare.png` (mockData.ts, CategoriesScreen.tsx, B2BHomeScreen.tsx)<br>`customerapp/assets/picsn/b2b_medical_equipment.png` (mockData.ts, CategoriesScreen.tsx, B2BHomeScreen.tsx) | 69 KB | FIX: change the other references to `customerapp/assets/picsn/b2b_healthcare.png`, then delete the other copies | [ ] |

Kept on purpose: `printDocument.ts` (customer app, partner app, admin) and `useVoiceRecognition.ts` (customer app, partner app) are identical by design and must stay in sync.

## 8. Commented-out code

Every block below is dead code: it is inside a comment and never runs. Deleting it does not change app behaviour. The full code stays recoverable from commit `b3b1fb7` (branch `feat/email-invoice-templates-voice-mic`).

### FEAT-1. In-app calling (replaced by the phone dialer)

| ID | Target | Evidence | Action | Done |
| --- | --- | --- | --- | --- |
| FEAT-1.1 | `customerapp/src/screens/InAppCallScreen.tsx` | Whole file (445 lines) is commented out | DELETE | [ ] |
| FEAT-1.2 | `workerapp/src/screens/InAppCallScreen.tsx` | Whole file (436 lines) is commented out | DELETE | [ ] |
| FEAT-1.3 | `customerapp/src/navigation/AppNavigator.tsx:72-73, 571-661, 760-773, 833-834, 870-878` | Commented import, incoming-call listener and overlay, call state, `InAppCall` screen registration | DELETE | [ ] |
| FEAT-1.4 | `customerapp/src/navigation/types.ts:52` | Commented `InAppCall` route type | DELETE | [ ] |
| FEAT-1.5 | `workerapp/App.tsx:124-125, 311-313, 350-353, 382-407, 509-514, 1278, 1285-1348` | Commented import, call state, notification handler branch, socket handlers and incoming-call overlay | DELETE | [ ] |
| FEAT-1.6 | `workerapp/src/screens/JobScreens.tsx:713-727` | Commented in-app call button | DELETE | [ ] |
| FEAT-1.7 | `backend/src/routes/voice.ts, its import (server.ts:33) and 'app.use('/api/voice', ...)' (server.ts:124)` | Twilio voice token/TwiML routes; only `public/call.html` calls them | DELETE | [ ] |
| FEAT-1.8 | `backend/public/call.html` | Twilio web-call page; only the commented `InAppCallScreen` loads it | DELETE | [ ] |
| FEAT-1.9 | `backend/src/server.ts:255-265, 272-278` | `incoming_call` relay and its comment; only the commented listener in AppNavigator receives it. Keep `join_room` (266-270): the partner app uses it | DELETE | [ ] |
| FEAT-1.10 | `Railway env: 'TWILIO_API_KEY', 'TWILIO_API_SECRET', 'TWILIO_TWIML_APP_SID'` | Used only by `voice.ts`. Keep `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SID` if OTP still uses Twilio | DELETE | [ ] |

### FEAT-2. Cash on Delivery / Razorpay QR collection in the partner app

| ID | Target | Evidence | Action | Done |
| --- | --- | --- | --- | --- |
| FEAT-2.1 | `workerapp/src/screens/JobScreens.tsx:210-216` | Commented QR/cash state | DELETE | [ ] |
| FEAT-2.2 | `workerapp/src/screens/JobScreens.tsx:622-672` | Commented cash-collection handler | DELETE | [ ] |
| FEAT-2.3 | `workerapp/src/screens/JobScreens.tsx:1654-1667` | Commented cash-collection buttons | DELETE | [ ] |
| FEAT-2.4 | `workerapp/src/screens/JobScreens.tsx:1845-1922` | Commented Razorpay QR modal | DELETE | [ ] |

### Other commented-out blocks

| ID | Location | What it is | Action | Done |
| --- | --- | --- | --- | --- |
| CMT-001 | `customerapp/src/screens/DeliveryFlowScreen.tsx:1729-1753` | "Helpers Card" UI block | DELETE | [ ] |
| CMT-002 | `customerapp/src/screens/ProfileScreen.tsx:354-369` | Statistics row with hardcoded fake values ("1,250" points) | DELETE | [ ] |
| CMT-003 | `customerapp/src/screens/ServiceFormScreen.tsx:1800-1802` | "Step 1" label | DELETE | [ ] |
| CMT-004 | `customerapp/src/screens/ServiceFormScreen.tsx:1841-1843` | "Step 2" label | DELETE | [ ] |
| CMT-005 | `customerapp/src/screens/ServiceFormScreen.tsx:1897-1899` | "Step 3" label | DELETE | [ ] |
| CMT-006 | `workerapp/src/screens/DashboardScreen.tsx:300-302` | Online/offline status label | DELETE | [ ] |

### TODO notes

| ID | Location | Note | Action | Done |
| --- | --- | --- | --- | --- |
| TODO-001 | `customerapp/src/screens/ServiceFormScreen.tsx:1805` | Ceiling fan uses the placeholder `fanclean.png` | FIX: add the real image, then remove the TODO | [ ] |
| TODO-002 | `customerapp/src/screens/ServiceFormScreen.tsx:1807` | Exhaust fan uses the placeholder `fanclean.png` | FIX: add the real image, then remove the TODO | [ ] |
| TODO-003 | `customerapp/src/screens/ServiceFormScreen.tsx:1809` | Pedestal fan uses the placeholder `fanclean.png` | FIX: add the real image, then remove the TODO | [ ] |
| TODO-004 | `customerapp/src/screens/ServiceFormScreen.tsx:1811` | Tower fan uses the placeholder `fanclean.png` | FIX: add the real image, then remove the TODO | [ ] |

## 9. Unused imports and variables

Evidence: the TypeScript compiler (`tsc --noUnusedLocals --noUnusedParameters`) reports each one as declared and never read. Removing them cannot change behaviour.

| Project | Files | Declarations |
| --- | --- | --- |
| backend | 28 | 73 |
| customerapp | 50 | 194 |
| workerapp | 21 | 71 |
| admin1 | 19 | 32 |

<details>
<summary>backend: 28 files</summary>

| ID | File | Count | Unused names | Action | Done |
| --- | --- | --- | --- | --- | --- |
| DECL-001 | `backend/src/routes/categories.ts` | 9 | Request (line 1), Response (line 1), requireAdmin (line 3), BOOKING_PAGES (line 4), req (line 9), req (line 31), req (line 180), req (line 191), req (line 202) | DELETE | [ ] |
| DECL-002 | `backend/src/server.ts` | 7 | Request (line 1), Response (line 1), res (line 93), req (line 100), req (line 153), file (line 153), req (line 156) | DELETE | [ ] |
| DECL-003 | `backend/src/routes/notifications.ts` | 5 | requireAdmin (line 3), BOOKING_PAGES (line 4), req (line 418), req (line 521), req (line 562) | DELETE | [ ] |
| DECL-004 | `backend/src/routes/payouts.ts` | 5 | requireAdmin (line 4), BOOKING_PAGES (line 5), req (line 60), req (line 388), req (line 441) | DELETE | [ ] |
| DECL-005 | `backend/src/routes/stats.ts` | 5 | Request (line 1), Response (line 1), totalCategories (line 44), totalSubcategories (line 45), req (line 133) | DELETE | [ ] |
| DECL-006 | `backend/src/routes/chat.ts` | 3 | requireAdmin (line 3), BOOKING_PAGES (line 4), req (line 40) | DELETE | [ ] |
| DECL-007 | `backend/src/routes/coupons.ts` | 3 | RequestHandler (line 1), requireAdmin (line 3), BOOKING_PAGES (line 4) | DELETE | [ ] |
| DECL-008 | `backend/src/routes/milestones.ts` | 3 | BOOKING_PAGES (line 4), req (line 32), req (line 46) | DELETE | [ ] |
| DECL-009 | `backend/src/routes/tickets.ts` | 3 | requireAdmin (line 3), BOOKING_PAGES (line 4), req (line 60) | DELETE | [ ] |
| DECL-010 | `backend/src/routes/workers.ts` | 3 | requireAdmin (line 12), req (line 275), req (line 287) | DELETE | [ ] |
| DECL-011 | `backend/src/routes/accountDeletion.ts` | 2 | requireAdmin (line 3), BOOKING_PAGES (line 4) | DELETE | [ ] |
| DECL-012 | `backend/src/routes/adminUsers.ts` | 2 | BOOKING_PAGES (line 5), req (line 19) | DELETE | [ ] |
| DECL-013 | `backend/src/routes/auditLog.ts` | 2 | BOOKING_PAGES (line 4), req (line 12) | DELETE | [ ] |
| DECL-014 | `backend/src/routes/b2b.ts` | 2 | BOOKING_PAGES (line 5), isAgent (line 211) | DELETE | [ ] |
| DECL-015 | `backend/src/routes/bookings.ts` | 2 | Request (line 1), P (line 6) | DELETE | [ ] |
| DECL-016 | `backend/src/routes/companies.ts` | 2 | BOOKING_PAGES (line 4), req (line 16) | DELETE | [ ] |
| DECL-017 | `backend/src/routes/payments.ts` | 2 | BOOKING_PAGES (line 4), req (line 15) | DELETE | [ ] |
| DECL-018 | `backend/src/routes/subscriptions.ts` | 2 | BOOKING_PAGES (line 4), req (line 16) | DELETE | [ ] |
| DECL-019 | `backend/src/routes/users.ts` | 2 | BOOKING_PAGES (line 4), req (line 43) | DELETE | [ ] |
| DECL-020 | `backend/src/controllers/couponController.ts` | 1 | req (line 26) | DELETE | [ ] |
| DECL-021 | `backend/src/controllers/settingController.ts` | 1 | req (line 4) | DELETE | [ ] |
| DECL-022 | `backend/src/routes/auth.ts` | 1 | Request (line 1) | DELETE | [ ] |
| DECL-023 | `backend/src/routes/properties.ts` | 1 | BOOKING_PAGES (line 6) | DELETE | [ ] |
| DECL-024 | `backend/src/routes/razorpay.ts` | 1 | req (line 188) | DELETE | [ ] |
| DECL-025 | `backend/src/routes/roles.ts` | 1 | req (line 17) | DELETE | [ ] |
| DECL-026 | `backend/src/routes/settings.ts` | 1 | BOOKING_PAGES (line 4) | DELETE | [ ] |
| DECL-027 | `backend/src/routes/voice.ts` | 1 | authToken (line 8) | DELETE | [ ] |
| DECL-028 | `backend/src/routes/wallet.ts` | 1 | Request (line 1) | DELETE | [ ] |

</details>

<details>
<summary>customerapp: 50 files</summary>

| ID | File | Count | Unused names | Action | Done |
| --- | --- | --- | --- | --- | --- |
| DECL-029 | `customerapp/src/screens/LiveTrackingScreen.tsx` | 15 | MapViewDirections (line 10), (whole import line) (line 12), screenHeight (line 30), spacing (line 30), typography (line 30), pulseScale (line 64), unreadMessages (line 92), paymentSheetVisible (line 101), cashWaiting (line 102), setCashWaiting (line 102), issueModalVisible (line 106), getWorkerIconInfo (line 404), getIssueCategories (line 415), handleRaiseIssue (line 424), subscription (line 635) | DELETE | [ ] |
| DECL-030 | `customerapp/src/screens/CartScreen.tsx` | 14 | useRef (line 1), Animated (line 8), Platform (line 11), UIManager (line 12), LinearGradient (line 29), screenWidth (line 221), typography (line 221), categories (line 229), setSelectedCategory (line 231), setSelectedSubcategory (line 232), user (line 238), setIsProcessingPayment (line 280), setPaymentStep (line 281), gradient (line 1184) | DELETE | [ ] |
| DECL-031 | `customerapp/src/screens/HomeScreen.tsx` | 11 | SafeAreaView (line 4), apiClient (line 15), getServiceIcon (line 21), deduplicateAddresses (line 26), getImageUrl (line 30), getCategoryColorSettings (line 35), NEARBY_WORKERS (line 187), addToCart (line 289), isLargeTablet (line 322), setAddressType (line 578), item (line 1503) | DELETE | [ ] |
| DECL-032 | `customerapp/src/screens/ServiceFormScreen.tsx` | 11 | typography (line 928), removeFromCart (line 930), updateCartQuantity (line 930), setSelectedSubcategory (line 930), isSkilled (line 966), subServicePreferences (line 978), selectedAction (line 990), selectedIssue (line 991), handleOptionPress (line 995), isApartment (line 1021), handleBookOption (line 1447) | DELETE | [ ] |
| DECL-033 | `customerapp/src/screens/SubcategoryScreen.tsx` | 11 | Alert (line 2), getIconColorSettings (line 18), setSelectedCategory (line 71), addToCart (line 71), removeFromCart (line 71), updateCartQuantity (line 71), layout (line 86), gridColumns (line 86), isInCart (line 281), badgeConfig (line 288), subcatIcon (line 320) | DELETE | [ ] |
| DECL-034 | `customerapp/src/screens/ServicesScreen.tsx` | 10 | FlatList (line 13), LinearGradient (line 28), TRENDING_SERVICES (line 295), RECENT_BOOKING (line 315), gridColumns (line 366), addToCart (line 400), isDirectToDetails (line 639), index (line 907), gradient (line 1000), expiry (line 1003) | DELETE | [ ] |
| DECL-035 | `customerapp/src/screens/BookingScreen.tsx` | 8 | RefreshControl (line 2), FlatList (line 2), Platform (line 2), LinearGradient (line 5), duration (line 212), setDuration (line 212), setPaymentStep (line 296), originalBaseAmount (line 477) | DELETE | [ ] |
| DECL-036 | `customerapp/src/screens/DeliveryFlowScreen.tsx` | 8 | saveOrUpdateAddress (line 33), screenWidth (line 175), spacing (line 175), typography (line 175), showWorkersModal (line 213), setShowWorkersModal (line 213), err (line 523), getVehicleTime (line 1062) | DELETE | [ ] |
| DECL-037 | `customerapp/src/screens/HelpScreen.tsx` | 8 | TextInput (line 2), ActivityIndicator (line 2), setIssueType (line 42), isSubmitting (line 43), ISSUE_TYPES (line 45), tickets (line 55), handleRaiseTicket (line 82), styles (line 214) | DELETE | [ ] |
| DECL-038 | `customerapp/src/screens/RegisterScreen.tsx` | 8 | ScrollView (line 2), StyleSheet (line 2), Platform (line 2), spacing (line 19), typography (line 19), otpTimer (line 31), confirmation (line 32), setConfirmation (line 32) | DELETE | [ ] |
| DECL-039 | `customerapp/src/screens/AddressScreen.tsx` | 7 | Platform (line 2), Marker (line 13), screenWidth (line 37), layout (line 37), typography (line 37), t (line 46), styles (line 1146) | DELETE | [ ] |
| DECL-040 | `customerapp/src/screens/CategoriesScreen.tsx` | 7 | Alert (line 8), getCategoryImage (line 169), spacing (line 231), layout (line 231), isTablet (line 231), itemWidth (line 457), index (line 550) | DELETE | [ ] |
| DECL-041 | `customerapp/src/screens/LoginScreen.tsx` | 7 | ScrollView (line 2), StyleSheet (line 2), Platform (line 2), spacing (line 20), typography (line 20), confirmation (line 29), setConfirmation (line 29) | DELETE | [ ] |
| DECL-042 | `customerapp/src/screens/TicketsScreen.tsx` | 6 | React (line 1), ISSUE_TYPES (line 78), t (line 99), issueType (line 117), setIssueType (line 117), wasUpdated (line 705) | DELETE | [ ] |
| DECL-043 | `customerapp/src/navigation/AppNavigator.tsx` | 5 | React (line 1), io (line 7), SOCKET_URL (line 28), N2UHomeScreen (line 39), index (line 378) | DELETE | [ ] |
| DECL-044 | `customerapp/src/screens/b2b/B2BProfileScreen.tsx` | 4 | React (line 1), resolveThumbnailUrl (line 7), loadingChat (line 23), setLoadingChat (line 23) | DELETE | [ ] |
| DECL-045 | `customerapp/src/screens/OnboardingScreen.tsx` | 4 | LucideIcon (line 13), Slide (line 18), spacing (line 51), typography (line 51) | DELETE | [ ] |
| DECL-046 | `customerapp/src/screens/b2b/B2BHomeScreen.tsx` | 3 | React (line 1), B2BBusinessCard (line 24), isAgent (line 126) | DELETE | [ ] |
| DECL-047 | `customerapp/src/screens/ProfileScreen.tsx` | 3 | ScrollView (line 2), apiClient (line 13), bookings (line 24) | DELETE | [ ] |
| DECL-048 | `customerapp/src/screens/RazorpayCheckoutScreen.tsx` | 3 | React (line 1), isProcessing (line 16), setIsProcessing (line 16) | DELETE | [ ] |
| DECL-049 | `customerapp/src/api/client.ts` | 2 | Platform (line 2), Constants (line 4) | DELETE | [ ] |
| DECL-050 | `customerapp/src/components/ErrorBoundary.tsx` | 2 | React (line 1), ScrollView (line 2) | DELETE | [ ] |
| DECL-051 | `customerapp/src/components/MapWorkerMarker.tsx` | 2 | Text (line 2), workerName (line 137) | DELETE | [ ] |
| DECL-052 | `customerapp/src/screens/BookingCompletedScreen.tsx` | 2 | ScrollView (line 2), Platform (line 2) | DELETE | [ ] |
| DECL-053 | `customerapp/src/screens/CouponsScreen.tsx` | 2 | React (line 1), Animated (line 12) | DELETE | [ ] |
| DECL-054 | `customerapp/src/screens/EditProfileScreen.tsx` | 2 | ScrollView (line 2), t (line 28) | DELETE | [ ] |
| DECL-055 | `customerapp/src/screens/N2UCategoriesScreen.tsx` | 2 | React (line 1), categoryName (line 15) | DELETE | [ ] |
| DECL-056 | `customerapp/src/screens/N2UHomeScreen.tsx` | 2 | React (line 1), loadingCats (line 26) | DELETE | [ ] |
| DECL-057 | `customerapp/src/screens/SplashScreen.tsx` | 2 | spacing (line 13), typography (line 13) | DELETE | [ ] |
| DECL-058 | `customerapp/src/screens/SubscriptionsScreen.tsx` | 2 | StyleSheet (line 2), t (line 13) | DELETE | [ ] |
| DECL-059 | `customerapp/src/screens/SupportFAQScreen.tsx` | 2 | UIManager (line 2), Platform (line 2) | DELETE | [ ] |
| DECL-060 | `customerapp/src/components/b2b/B2BBusinessCard.tsx` | 1 | React (line 1) | DELETE | [ ] |
| DECL-061 | `customerapp/src/components/CancelBookingModal.tsx` | 1 | React (line 1) | DELETE | [ ] |
| DECL-062 | `customerapp/src/components/MapCustomerMarker.tsx` | 1 | Ellipse (line 3) | DELETE | [ ] |
| DECL-063 | `customerapp/src/lib/responsive.ts` | 1 | Platform (line 1) | DELETE | [ ] |
| DECL-064 | `customerapp/src/screens/b2b/B2BChatRoomScreen.tsx` | 1 | React (line 1) | DELETE | [ ] |
| DECL-065 | `customerapp/src/screens/b2b/B2BDashboardScreen.tsx` | 1 | React (line 1) | DELETE | [ ] |
| DECL-066 | `customerapp/src/screens/b2b/B2BSearchScreen.tsx` | 1 | React (line 13) | DELETE | [ ] |
| DECL-067 | `customerapp/src/screens/b2b/EditB2BBusinessScreen.tsx` | 1 | isAgent (line 51) | DELETE | [ ] |
| DECL-068 | `customerapp/src/screens/b2b/MyB2BBusinessesScreen.tsx` | 1 | React (line 1) | DELETE | [ ] |
| DECL-069 | `customerapp/src/screens/b2b/MyB2BChatsScreen.tsx` | 1 | React (line 1) | DELETE | [ ] |
| DECL-070 | `customerapp/src/screens/b2b/MyB2BQuotesScreen.tsx` | 1 | React (line 1) | DELETE | [ ] |
| DECL-071 | `customerapp/src/screens/BookingsScreen.tsx` | 1 | FlatList (line 2) | DELETE | [ ] |
| DECL-072 | `customerapp/src/screens/ChangePasswordScreen.tsx` | 1 | React (line 1) | DELETE | [ ] |
| DECL-073 | `customerapp/src/screens/HouseWorkerDetailsScreen.tsx` | 1 | setSelectedOption (line 26) | DELETE | [ ] |
| DECL-074 | `customerapp/src/screens/N2UProductScreen.tsx` | 1 | React (line 1) | DELETE | [ ] |
| DECL-075 | `customerapp/src/screens/NotificationScreen.tsx` | 1 | Alert (line 2) | DELETE | [ ] |
| DECL-076 | `customerapp/src/screens/RewardsScreen.tsx` | 1 | React (line 1) | DELETE | [ ] |
| DECL-077 | `customerapp/src/screens/WalletScreen.tsx` | 1 | Platform (line 2) | DELETE | [ ] |
| DECL-078 | `customerapp/src/screens/WorkerDetailsScreen.tsx` | 1 | workerId (line 17) | DELETE | [ ] |

</details>

<details>
<summary>workerapp: 21 files</summary>

| ID | File | Count | Unused names | Action | Done |
| --- | --- | --- | --- | --- | --- |
| DECL-079 | `workerapp/src/screens/JobScreens.tsx` | 17 | MapViewDirections (line 25), Input (line 27), api (line 28), CheckIcon (line 39), TruckIcon (line 44), HomeIcon (line 45), PackageIcon (line 49), UserIcon (line 50), WrenchIcon (line 51), MicIcon (line 52), Booking (line 57), resolveImageUrl (line 60), width (line 89), socketConnected (line 147), setSocketConnected (line 147), getMarkerIcon (line 535), toggleChecklist (line 707) | DELETE | [ ] |
| DECL-080 | `workerapp/src/screens/AuthScreens.tsx` | 11 | Image (line 6), Platform (line 11), PhoneIcon (line 27), EyeIcon (line 28), EyeOffIcon (line 29), WrenchIcon (line 30), TruckIcon (line 32), ZapIcon (line 33), LockIcon (line 34), confirmation (line 313), isSimulation (line 314) | DELETE | [ ] |
| DECL-081 | `workerapp/App.tsx` | 7 | useRef (line 1), TextInput (line 5), ScrollView (line 12), CheckCircleIcon (line 97), PhoneIcon (line 101), t (line 255), notification (line 344) | DELETE | [ ] |
| DECL-082 | `workerapp/src/screens/OnboardingScreen.tsx` | 6 | TextInput (line 8), Badge (line 169), ChevronRightIcon (line 240), BriefcaseIcon (line 242), WalletIcon (line 243), LockIcon (line 247) | DELETE | [ ] |
| DECL-083 | `workerapp/src/screens/DashboardScreen.tsx` | 3 | Linking (line 10), SafeAreaView (line 15), WrenchIcon (line 38) | DELETE | [ ] |
| DECL-084 | `workerapp/src/screens/EditProfileScreen.tsx` | 3 | PhoneIcon (line 30), MapPinIcon (line 31), stylePhone (line 112) | DELETE | [ ] |
| DECL-085 | `workerapp/src/screens/UtilityScreens.tsx` | 3 | ActivityIndicator (line 14), ArrowLeftIcon (line 16), SendIcon (line 16) | DELETE | [ ] |
| DECL-086 | `workerapp/src/components/CustomIcons.tsx` | 2 | G (line 8), Ellipse (line 9) | DELETE | [ ] |
| DECL-087 | `workerapp/src/components/MapWorkerMarker.tsx` | 2 | Text (line 2), workerName (line 137) | DELETE | [ ] |
| DECL-088 | `workerapp/src/screens/BankInfoScreen.tsx` | 2 | Badge (line 11), CheckCircleIcon (line 14) | DELETE | [ ] |
| DECL-089 | `workerapp/src/screens/ProfileScreen.tsx` | 2 | Card (line 20), Button (line 20) | DELETE | [ ] |
| DECL-090 | `workerapp/src/screens/RegisteredServicesScreen.tsx` | 2 | Platform (line 2), MicIcon (line 6) | DELETE | [ ] |
| DECL-091 | `workerapp/src/screens/SettingsScreen.tsx` | 2 | onNavigateTo (line 25), logout (line 28) | DELETE | [ ] |
| DECL-092 | `workerapp/src/screens/VehicleScreen.tsx` | 2 | TextInput (line 8), loading (line 63) | DELETE | [ ] |
| DECL-093 | `workerapp/src/components/IncomingJobModal.tsx` | 1 | Modal (line 2) | DELETE | [ ] |
| DECL-094 | `workerapp/src/components/MapCustomerMarker.tsx` | 1 | Ellipse (line 3) | DELETE | [ ] |
| DECL-095 | `workerapp/src/lib/api.ts` | 1 | Constants (line 3) | DELETE | [ ] |
| DECL-096 | `workerapp/src/screens/ActiveJobsScreen.tsx` | 1 | TouchableOpacity (line 2) | DELETE | [ ] |
| DECL-097 | `workerapp/src/screens/EarningsScreen.tsx` | 1 | Platform (line 11) | DELETE | [ ] |
| DECL-098 | `workerapp/src/screens/JobHistoryScreen.tsx` | 1 | Image (line 8) | DELETE | [ ] |
| DECL-099 | `workerapp/src/screens/LoanInsuranceScreen.tsx` | 1 | CheckCircleIcon (line 19) | DELETE | [ ] |

</details>

<details>
<summary>admin1: 19 files</summary>

| ID | File | Count | Unused names | Action | Done |
| --- | --- | --- | --- | --- | --- |
| DECL-100 | `admin1/src/routes/__root.tsx` | 3 | QueryClientProvider (line 1), appCss (line 15), queryClient (line 83) | DELETE | [ ] |
| DECL-101 | `admin1/src/routes/analytics.tsx` | 3 | isLoading (line 21), heatmapMax (line 34), di (line 91) | DELETE | [ ] |
| DECL-102 | `admin1/src/routes/index.tsx` | 3 | AreaChart (line 9), Line (line 10), isLoading (line 35) | DELETE | [ ] |
| DECL-103 | `admin1/src/components/admin/TopBar.tsx` | 2 | Badge (line 4), liveCount (line 24) | DELETE | [ ] |
| DECL-104 | `admin1/src/lib/api.ts` | 2 | hostname (line 3), isProd (line 4) | DELETE | [ ] |
| DECL-105 | `admin1/src/routes/bookings.tsx` | 2 | Receipt (line 13), isLoading (line 80) | DELETE | [ ] |
| DECL-106 | `admin1/src/routes/category-bookings.tsx` | 2 | Receipt (line 12), isLoading (line 80) | DELETE | [ ] |
| DECL-107 | `admin1/src/routes/payments.tsx` | 2 | CartesianGrid (line 8), isLoading (line 31) | DELETE | [ ] |
| DECL-108 | `admin1/src/routes/settings.tsx` | 2 | Coins (line 19), Banknote (line 19) | DELETE | [ ] |
| DECL-109 | `admin1/src/routes/subscriptions.tsx` | 2 | MoreVertical (line 14), (whole import line) (line 15) | DELETE | [ ] |
| DECL-110 | `admin1/src/lib/auth.tsx` | 1 | React (line 1) | DELETE | [ ] |
| DECL-111 | `admin1/src/routes/catalog.tsx` | 1 | MapPin (line 16) | DELETE | [ ] |
| DECL-112 | `admin1/src/routes/complaints.tsx` | 1 | Button (line 16) | DELETE | [ ] |
| DECL-113 | `admin1/src/routes/live-ops.tsx` | 1 | activityFeed (line 80) | DELETE | [ ] |
| DECL-114 | `admin1/src/routes/n2u.tsx` | 1 | loadingProds (line 57) | DELETE | [ ] |
| DECL-115 | `admin1/src/routes/notifications.tsx` | 1 | ImageIcon (line 41) | DELETE | [ ] |
| DECL-116 | `admin1/src/routes/our-team-bookings.tsx` | 1 | isLoading (line 87) | DELETE | [ ] |
| DECL-117 | `admin1/src/routes/users.tsx` | 1 | isLoading (line 23) | DELETE | [ ] |
| DECL-118 | `admin1/src/routes/workers.tsx` | 1 | isLoading (line 121) | DELETE | [ ] |

</details>

## 10. Debug logging

118 `console.log` / `console.info` / `console.debug` calls in application source, each with a verdict:

| Action | Calls |
| --- | --- |
| FIX | 1 |
| DELETE | 18 |
| CONVERT | 68 |
| KEEP | 31 |

**LOG-001 is a security fix:** the server log currently contains every OTP code sent.

<details>
<summary>FIX: 1 calls</summary>

| ID | Location | Code | Reason | Action | Done |
| --- | --- | --- | --- | --- | --- |
| LOG-001 | `backend/src/lib/twilioVerify.ts:75` | `console.log('[OTP] Sent OTP ${otpCode} to email: ${targetEmail}');` | Prints the OTP code in plain text to the server log. Log the email only | FIX | [ ] |

</details>

<details>
<summary>DELETE: 18 calls</summary>

| ID | Location | Code | Reason | Action | Done |
| --- | --- | --- | --- | --- | --- |
| LOG-013 | `backend/src/routes/voice.ts:73` | `console.log('Recording available at: ${RecordingUrl} for call ${Parent` | Goes with FEAT-1 | DELETE | [ ] |
| LOG-014 | `backend/src/server.ts:81` | `console.log('Worker/Client connected to socket:', socket.id);` | Logs every socket connect/join; high-volume noise | DELETE | [ ] |
| LOG-015 | `backend/src/server.ts:83` | `console.log('Worker/Client disconnected:', socket.id);` | Logs every socket connect/join; high-volume noise | DELETE | [ ] |
| LOG-016 | `backend/src/server.ts:95` | `console.log('[API REQUEST] ${req.method} ${req.url}');` | Logs every HTTP request; Railway already records requests | DELETE | [ ] |
| LOG-017 | `backend/src/server.ts:209` | `console.log('Socket connected: ${socket.id}');` | Logs every socket connect/join; high-volume noise | DELETE | [ ] |
| LOG-018 | `backend/src/server.ts:216` | `console.log('Socket ${socket.id} joined tracking room: tracking_${book` | Logs every socket connect/join; high-volume noise | DELETE | [ ] |
| LOG-019 | `backend/src/server.ts:221` | `console.log('Socket ${socket.id} joined admin room');` | Logs every socket connect/join; high-volume noise | DELETE | [ ] |
| LOG-020 | `backend/src/server.ts:286` | `console.log('Socket ${socket.id} joined support room: ${roomId}');` | Logs every socket connect/join; high-volume noise | DELETE | [ ] |
| LOG-021 | `backend/src/server.ts:312` | `console.log('Socket ${socket.id} joined booking chat: booking_chat_${b` | Logs every socket connect/join; high-volume noise | DELETE | [ ] |
| LOG-022 | `backend/src/server.ts:337` | `console.log('Socket ${socket.id} joined property chat: property_chat_$` | Logs every socket connect/join; high-volume noise | DELETE | [ ] |
| LOG-023 | `backend/src/server.ts:384` | `console.log('Socket disconnected: ${socket.id}');` | Logs every socket connect/join; high-volume noise | DELETE | [ ] |
| LOG-049 | `customerapp/src/screens/CartScreen.tsx:624` | `console.log("Placing booking payload:", JSON.stringify(bookingData, nu` | Prints the full booking payload (address, phone) to the device log | DELETE | [ ] |
| LOG-053 | `customerapp/src/screens/DeliveryFlowScreen.tsx:524` | `console.log("Loaded default delivery pricing rules");` | Debug message | DELETE | [ ] |
| LOG-068 | `customerapp/src/screens/LoginScreen.tsx:93` | `console.log('[Twilio Auth] Sending OTP to ${emailToSend}...');` | Prints the user's email/phone to the device log | DELETE | [ ] |
| LOG-073 | `customerapp/src/screens/RegisterScreen.tsx:53` | `console.log('[Twilio Auth] Sending OTP to +91${mobileNumber} and email` | Prints the user's email/phone to the device log | DELETE | [ ] |
| LOG-078 | `workerapp/App.tsx:361` | `console.log('[Socket] Connected. ID:', socket.id);` | Debug message | DELETE | [ ] |
| LOG-079 | `workerapp/App.tsx:410` | `console.log('[Socket] Received new_job_request socket event:', data);` | Prints the full job payload (customer details) to the device log | DELETE | [ ] |
| LOG-097 | `workerapp/src/screens/JobScreens.tsx:431` | `console.log('Customer requested location ping. Updating immediately...` | Debug message | DELETE | [ ] |

</details>

<details>
<summary>CONVERT: 68 calls</summary>

| ID | Location | Code | Reason | Action | Done |
| --- | --- | --- | --- | --- | --- |
| LOG-044 | `customerapp/src/screens/AddressScreen.tsx:225` | `console.log('GPS locator error: ', e);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-045 | `customerapp/src/screens/AddressScreen.tsx:361` | `console.log('Fallback geocode on manual save failed:', e);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-046 | `customerapp/src/screens/AddressScreen.tsx:450` | `console.log('Forward geocode error:', e);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-047 | `customerapp/src/screens/BookingScreen.tsx:321` | `console.log('Error geocoding selected address in BookingScreen: ', e);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-048 | `customerapp/src/screens/BookingScreen.tsx:444` | `console.log('Error loading full address in BookingScreen: ', e);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-050 | `customerapp/src/screens/DeliveryFlowScreen.tsx:304` | `console.log('Error fetching live GPS location on mount:', e);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-051 | `customerapp/src/screens/DeliveryFlowScreen.tsx:321` | `console.log('Error loading saved addresses fallback:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-052 | `customerapp/src/screens/DeliveryFlowScreen.tsx:415` | `console.log('Error getting current location:', e);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-054 | `customerapp/src/screens/DeliveryFlowScreen.tsx:596` | `console.log('Reverse geocoding error:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-055 | `customerapp/src/screens/DeliveryFlowScreen.tsx:654` | `console.log('Error fetching Google Place Details:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-056 | `customerapp/src/screens/DeliveryFlowScreen.tsx:688` | `console.log('Device geocoder fallback failed:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-057 | `customerapp/src/screens/DeliveryFlowScreen.tsx:797` | `console.log('Nominatim fallback fetch error:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-058 | `customerapp/src/screens/DeliveryFlowScreen.tsx:1006` | `console.log('Error geocoding typed dropoff address:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-059 | `customerapp/src/screens/DeliveryFlowScreen.tsx:1277` | `console.log('Error creating logistics booking:', e);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-060 | `customerapp/src/screens/EditProfileScreen.tsx:52` | `console.log('Error picking avatar:', error);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-061 | `customerapp/src/screens/EditProfileScreen.tsx:82` | `console.log('Error capturing avatar:', error);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-062 | `customerapp/src/screens/EditProfileScreen.tsx:105` | `console.log('Avatar upload failed:', error);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-063 | `customerapp/src/screens/HelpScreen.tsx:70` | `console.log('Failed to fetch tickets', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-064 | `customerapp/src/screens/HomeScreen.tsx:453` | `console.log('Failed to load selected full address in HomeScreen: ', e)` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-065 | `customerapp/src/screens/HomeScreen.tsx:501` | `console.log('Error auto-fetching GPS address in HomeScreen:', locErr);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-066 | `customerapp/src/screens/HomeScreen.tsx:554` | `console.log('Failed to load saved addresses in HomeScreen: ', e);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-067 | `customerapp/src/screens/HomeScreen.tsx:800` | `.catch(e => console.log('Geocoding manual address failed', e));` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-069 | `customerapp/src/screens/NotificationScreen.tsx:26` | `console.log('Error fetching notifications:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-070 | `customerapp/src/screens/NotificationScreen.tsx:46` | `console.log('Error marking as read:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-071 | `customerapp/src/screens/NotificationScreen.tsx:56` | `console.log('Error marking all as read:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-072 | `customerapp/src/screens/RazorpayCheckoutScreen.tsx:106` | `console.log('WebView Message Error:', e);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-074 | `customerapp/src/screens/b2b/B2BHomeScreen.tsx:230` | `console.log('B2B GPS locate error:', e);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-075 | `customerapp/src/screens/b2b/EditB2BBusinessScreen.tsx:126` | `console.log('B2B edit GPS locate error:', e);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-076 | `customerapp/src/screens/rentals/RentalsPostScreen.jsx:93` | `console.log('Failed to load saved full address:', e);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-077 | `customerapp/src/screens/rentals/RentalsPostScreen.jsx:153` | `console.log('GPS locate error:', e);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-080 | `workerapp/App.tsx:868` | `console.log('${label} upload failed:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-081 | `workerapp/App.tsx:878` | `(err) => { console.log('Avatar upload failed:', err); avatarUploadFail` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-082 | `workerapp/App.tsx:919` | `console.log('Failed to match dynamic subcategories, falling back:', er` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-083 | `workerapp/App.tsx:1028` | `console.log('Profile update failed:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-084 | `workerapp/App.tsx:1048` | `console.log('KYC update failed:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-085 | `workerapp/App.tsx:1063` | `console.log('Bank info update failed:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-086 | `workerapp/App.tsx:1087` | `console.log('Vehicle info update failed:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-087 | `workerapp/src/screens/BankInfoScreen.tsx:71` | `.catch(err => console.log('Error fetching Bank Info:', err))` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-088 | `workerapp/src/screens/BankInfoScreen.tsx:93` | `console.log('Error refreshing Bank Info:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-089 | `workerapp/src/screens/DashboardScreen.tsx:96` | `console.log('Error getting initial location on dashboard:', e);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-090 | `workerapp/src/screens/DashboardScreen.tsx:136` | `console.log('Could not get cached location while going online:', locEr` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-091 | `workerapp/src/screens/DashboardScreen.tsx:145` | `.catch((err) => console.log('Could not get fresh location after going ` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-092 | `workerapp/src/screens/EarningsScreen.tsx:105` | `}).catch(err => console.log('Error fetching earnings:', err));` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-093 | `workerapp/src/screens/EarningsScreen.tsx:111` | `}).catch(err => console.log('Error fetching bank info:', err));` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-094 | `workerapp/src/screens/EarningsScreen.tsx:130` | `console.log('Error refreshing earnings:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-095 | `workerapp/src/screens/EditProfileScreen.tsx:347` | `console.log("Error picking image:", error);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-096 | `workerapp/src/screens/EditProfileScreen.tsx:368` | `console.log("Error capturing photo:", error);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-098 | `workerapp/src/screens/KycScreen.tsx:113` | `.catch(err => console.log('Error fetching KYC:', err))` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-099 | `workerapp/src/screens/KycScreen.tsx:144` | `console.log('Error refreshing KYC:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-100 | `workerapp/src/screens/KycScreen.tsx:194` | `console.log('Error scanning document:', error);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-101 | `workerapp/src/screens/KycScreen.tsx:212` | `console.log('Error picking image:', error);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-102 | `workerapp/src/screens/KycScreen.tsx:234` | `console.log('Error picking PDF:', error);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-103 | `workerapp/src/screens/KycScreen.tsx:354` | `console.log('Failed to update KYC:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-104 | `workerapp/src/screens/OnboardingScreen.tsx:67` | `console.log("Error picking image:", error);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-105 | `workerapp/src/screens/OnboardingScreen.tsx:94` | `console.log("Error capturing photo:", error);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-106 | `workerapp/src/screens/OnboardingScreen.tsx:124` | `console.log("Error scanning document:", error);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-107 | `workerapp/src/screens/OnboardingScreen.tsx:143` | `console.log("Error picking PDF:", error);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-108 | `workerapp/src/screens/OnboardingScreen.tsx:584` | `console.log('Error checking existing worker:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-109 | `workerapp/src/screens/OnboardingScreen.tsx:779` | `console.log('Error fetching location:', error);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-110 | `workerapp/src/screens/ProfileScreen.tsx:93` | `console.log('Failed to fetch tickets', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-111 | `workerapp/src/screens/ProfileScreen.tsx:162` | `console.log('Error submitting ticket', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-112 | `workerapp/src/screens/UtilityScreens.tsx:43` | `getWorkerNotifications(worker._id).then(setNotifications).catch(err =>` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-113 | `workerapp/src/screens/UtilityScreens.tsx:106` | `getWorkerTickets(worker._id).then(setMyTickets).catch(err => console.l` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-114 | `workerapp/src/screens/UtilityScreens.tsx:119` | `console.log('Error marking notifications as read:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-115 | `workerapp/src/screens/VehicleScreen.tsx:105` | `console.log('Error scanning document:', error);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-116 | `workerapp/src/screens/VehicleScreen.tsx:123` | `console.log('Error picking image:', error);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-117 | `workerapp/src/screens/VehicleScreen.tsx:185` | `console.log('Error fetching vehicles:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |
| LOG-118 | `workerapp/src/screens/VehicleScreen.tsx:239` | `console.log('Error adding vehicle:', err);` | Error-path log: change to `console.warn` to match the rest of the code | CONVERT | [ ] |

</details>

<details>
<summary>KEEP: 31 calls</summary>

| ID | Location | Code | Reason | Action | Done |
| --- | --- | --- | --- | --- | --- |
| LOG-002 | `backend/src/routes/bookings.ts:729` | `console.log('New-job push: ${tickets.length - errors.length}/${message` | Booking and push audit trail | KEEP | [ ] |
| LOG-003 | `backend/src/routes/bookings.ts:885` | `console.log('Booking cancellation: id=${booking.id} by=${cancelledBy} ` | Booking and push audit trail | KEEP | [ ] |
| LOG-004 | `backend/src/routes/notifications.ts:205` | `console.log('[Push] Cleared ${tokens.length} unregistered push token(s` | Push token cleanup record | KEEP | [ ] |
| LOG-005 | `backend/src/routes/payouts.ts:291` | `console.log('Razorpay API Response Notice:', razorpayResponse);` | Payout API record | KEEP | [ ] |
| LOG-006 | `backend/src/routes/payouts.ts:295` | `console.log('Network notice calling Razorpay Payouts API:', err.messag` | Payout API record | KEEP | [ ] |
| LOG-007 | `backend/src/routes/razorpay.ts:33` | `console.log('[Razorpay Order Creation] Initiating order creation: amou` | Payment audit trail | KEEP | [ ] |
| LOG-008 | `backend/src/routes/razorpay.ts:36` | `console.log('[Razorpay Order Created Successfully] Order ID: ${order.i` | Payment audit trail | KEEP | [ ] |
| LOG-009 | `backend/src/routes/razorpay.ts:53` | `console.log('[Razorpay Payment Verification] Request received: razorpa` | Payment audit trail | KEEP | [ ] |
| LOG-010 | `backend/src/routes/razorpay.ts:76` | `console.log('[Razorpay Payment Verified Successfully] Signature match ` | Payment audit trail | KEEP | [ ] |
| LOG-011 | `backend/src/routes/razorpay.ts:92` | `console.log('[Database Updated] Booking ${bookingId} paymentStatus upd` | Payment audit trail | KEEP | [ ] |
| LOG-012 | `backend/src/routes/users.ts:123` | `console.log('[Push Token] Saved push token for user ${id}:', token ? '` | Push token registration record | KEEP | [ ] |
| LOG-024 | `backend/src/server.ts:430` | `console.log('Auto-expired booking ${booking.id} (no worker accepted wi` | Startup and scheduled-job record | KEEP | [ ] |
| LOG-025 | `backend/src/server.ts:510` | `console.log('Permanently deleted user account ${u.id} (30-day soft-del` | Startup and scheduled-job record | KEEP | [ ] |
| LOG-026 | `backend/src/server.ts:527` | `console.log('Permanently deleted worker account ${w.id} (30-day soft-d` | Startup and scheduled-job record | KEEP | [ ] |
| LOG-027 | `backend/src/server.ts:549` | `console.log('[Roles] Converted "${role.name}" to page access: ${conver` | Startup and scheduled-job record | KEEP | [ ] |
| LOG-028 | `backend/src/server.ts:676` | `console.log('[DB Sync] Verified and ensured all required database colu` | Startup and scheduled-job record | KEEP | [ ] |
| LOG-029 | `backend/src/server.ts:685` | `console.log('Server running on port ${PORT}');` | Startup and scheduled-job record | KEEP | [ ] |
| LOG-030 | `backend/src/server.ts:702` | `console.log('Fallback server running on port ${port}');` | Startup and scheduled-job record | KEEP | [ ] |
| LOG-031 | `backend/src/utils/email.ts:115` | `console.log('Resend email sent successfully:', data);` | Email delivery record | KEEP | [ ] |
| LOG-032 | `backend/src/utils/emailService.ts:26` | `console.log('No user email found for booking', booking.id);` | Email delivery record | KEEP | [ ] |
| LOG-033 | `backend/src/utils/emailService.ts:91` | `console.log('Invoice sent to ${user.email} for booking ${booking.id}')` | Email delivery record | KEEP | [ ] |
| LOG-034 | `backend/src/utils/emailService.ts:100` | `console.log('No worker email found for booking', booking.id);` | Email delivery record | KEEP | [ ] |
| LOG-035 | `backend/src/utils/emailService.ts:168` | `console.log('Earning statement sent to ${worker.email} for booking ${b` | Email delivery record | KEEP | [ ] |
| LOG-036 | `backend/src/utils/emailService.ts:177` | `console.log('No email found to send B2B verification email');` | Email delivery record | KEEP | [ ] |
| LOG-037 | `backend/src/utils/emailService.ts:230` | `console.log('B2B verification email sent to ${to} for business ${busin` | Email delivery record | KEEP | [ ] |
| LOG-038 | `backend/src/utils/emailService.ts:239` | `console.log('No email found to send rental verification email');` | Email delivery record | KEEP | [ ] |
| LOG-039 | `backend/src/utils/emailService.ts:291` | `console.log('Rental verification email sent to ${to} for property ${pr` | Email delivery record | KEEP | [ ] |
| LOG-040 | `backend/src/utils/push.ts:63` | `console.log('[Expo Push] To ${to.slice(0, 25)}... HTTP ${res.status}:'` | Push delivery diagnostics | KEEP | [ ] |
| LOG-041 | `backend/src/utils/push.ts:122` | `console.log('[Expo Batch Chunk] HTTP ${response.status}:', JSON.string` | Push delivery diagnostics | KEEP | [ ] |
| LOG-042 | `backend/src/utils/push.ts:135` | `console.log('[Push] Falling back to individual delivery for ${chunk.le` | Push delivery diagnostics | KEEP | [ ] |
| LOG-043 | `backend/src/utils/push.ts:144` | `console.log('[Expo Single Push] To ${msg.to.slice(0, 25)}... HTTP ${si` | Push delivery diagnostics | KEEP | [ ] |

</details>

## 11. npm dependencies

| ID | Project | Package | Evidence | Action | Done |
| --- | --- | --- | --- | --- | --- |
| DEP-001 | backend | `form-data` | Not imported. `axios` (via `razorpay`) installs its own copy as its own dependency | DELETE | [ ] |
| DEP-002 | customerapp | `@expo-google-fonts/montserrat` | Not imported; the app switched to Inter (comment in `App.tsx:52`) | DELETE | [ ] |
| DEP-003 | workerapp | `@expo-google-fonts/montserrat` | Not imported; the app switched fonts (comment in `App.tsx:55`) | DELETE | [ ] |
| DEP-004 | customerapp | `@expo/ngrok` | Not imported; no script, doc or CI uses `--tunnel`. Expo CLI installs it on demand if `--tunnel` is ever used | DELETE | [ ] |
| DEP-005 | workerapp | `@expo/ngrok` | Same as above | DELETE | [ ] |
| DEP-006 | customerapp | `react-native-screens` | Required peer dependency of `@react-navigation/native-stack` | KEEP | [ ] |
| DEP-007 | admin1 | `@cloudflare/vite-plugin` | Not in `vite.config.ts`; belongs to the deleted `wrangler.jsonc` | DELETE | [ ] |
| DEP-008 | admin1 | `@hookform/resolvers` | Not imported anywhere | DELETE | [ ] |
| DEP-009 | admin1 | `zod` | Not imported anywhere | DELETE | [ ] |
| DEP-010 | admin1 | `react-hook-form` | Imported only by `ui/form.tsx`, which section 5 deletes | DELETE | [ ] |
| DEP-011 | admin1 | `@radix-ui/react-accordion` | Imported only by accordion.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-012 | admin1 | `@radix-ui/react-alert-dialog` | Imported only by alert-dialog.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-013 | admin1 | `@radix-ui/react-aspect-ratio` | Imported only by aspect-ratio.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-014 | admin1 | `@radix-ui/react-avatar` | Imported only by avatar.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-015 | admin1 | `@radix-ui/react-checkbox` | Imported only by checkbox.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-016 | admin1 | `@radix-ui/react-collapsible` | Imported only by collapsible.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-017 | admin1 | `@radix-ui/react-context-menu` | Imported only by context-menu.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-018 | admin1 | `@radix-ui/react-hover-card` | Imported only by hover-card.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-019 | admin1 | `@radix-ui/react-menubar` | Imported only by menubar.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-020 | admin1 | `@radix-ui/react-navigation-menu` | Imported only by navigation-menu.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-021 | admin1 | `@radix-ui/react-progress` | Imported only by progress.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-022 | admin1 | `@radix-ui/react-radio-group` | Imported only by radio-group.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-023 | admin1 | `@radix-ui/react-scroll-area` | Imported only by scroll-area.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-024 | admin1 | `@radix-ui/react-toggle` | Imported only by toggle.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-025 | admin1 | `@radix-ui/react-toggle-group` | Imported only by toggle-group.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-026 | admin1 | `cmdk` | Imported only by command.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-027 | admin1 | `embla-carousel-react` | Imported only by carousel.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-028 | admin1 | `input-otp` | Imported only by input-otp.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-029 | admin1 | `react-resizable-panels` | Imported only by resizable.tsx, which section 5 deletes | DELETE | [ ] |
| DEP-030 | admin1 | `vaul` | Imported only by drawer.tsx, which section 5 deletes | DELETE | [ ] |

The 8 unused dependencies of `rentals/` go with RNT-001. After deleting packages, run `npm install` and build each project once.

## 12. Secrets and config

Values are masked.

| ID | Type | Location | Value | Evidence | Action | Done |
| --- | --- | --- | --- | --- | --- | --- |
| SEC-001 | Supabase key | `admin1/src/lib/supabase.ts:7` | `sb_pub…zL9` | Supabase publishable key, public by design; access is enforced by Supabase row-level security | KEEP | [ ] |
| SEC-002 | Supabase key | `backend/scripts/removeServiceStartEndImages.ts:25` | `sb_pub…zL9` | Supabase publishable key, public by design; access is enforced by Supabase row-level security | KEEP | [ ] |
| SEC-003 | Resend API key | `backend/src/lib/twilioVerify.ts:5` | `re_LYG…2jh` | Live API key in source and in GitHub history. Read it from `RESEND_API_KEY`, then rotate the key in Resend | FIX | [ ] |
| SEC-004 | Supabase key | `backend/src/lib/verifySupabaseUser.ts:8` | `sb_pub…zL9` | Supabase publishable key, public by design; access is enforced by Supabase row-level security | KEEP | [ ] |
| SEC-005 | JWT secret fallback | `backend/src/middleware/auth.ts:31` | `fallba…ret` | If `JWT_SECRET` is unset, tokens are signed with the public string `fallback_secret`. Remove the fallback; refuse to start without the env var | FIX | [ ] |
| SEC-006 | JWT secret fallback | `backend/src/routes/auth.ts:55,103,214,260,518` | `fallba…ret` | If `JWT_SECRET` is unset, tokens are signed with the public string `fallback_secret`. Remove the fallback; refuse to start without the env var | FIX | [ ] |
| SEC-007 | JWT secret fallback | `backend/src/routes/b2b.ts:94` | `fallba…ret` | If `JWT_SECRET` is unset, tokens are signed with the public string `fallback_secret`. Remove the fallback; refuse to start without the env var | FIX | [ ] |
| SEC-008 | JWT secret fallback | `backend/src/routes/properties.ts:18` | `fallba…ret` | If `JWT_SECRET` is unset, tokens are signed with the public string `fallback_secret`. Remove the fallback; refuse to start without the env var | FIX | [ ] |
| SEC-009 | JWT secret fallback | `backend/src/routes/workers.ts:21,38` | `fallba…ret` | If `JWT_SECRET` is unset, tokens are signed with the public string `fallback_secret`. Remove the fallback; refuse to start without the env var | FIX | [ ] |
| SEC-010 | Supabase key | `backend/src/scripts/copyCatalog.ts:17` | `sb_pub…zL9` | Supabase publishable key, public by design; access is enforced by Supabase row-level security | KEEP | [ ] |
| SEC-011 | JWT secret fallback | `backend/src/server.ts:68` | `fallba…ret` | If `JWT_SECRET` is unset, tokens are signed with the public string `fallback_secret`. Remove the fallback; refuse to start without the env var | FIX | [ ] |
| SEC-012 | Resend API key | `backend/src/utils/email.ts:15` | `re_f5i…ndi` | Live API key in source and in GitHub history. Read it from `RESEND_API_KEY`, then rotate the key in Resend | FIX | [ ] |
| SEC-013 | Resend API key | `backend/src/utils/emailService.ts:17` | `re_f5i…ndi` | Live API key in source and in GitHub history. Read it from `RESEND_API_KEY`, then rotate the key in Resend | FIX | [ ] |
| SEC-014 | Razorpay key | `backend/test-puppeteer.js:8` | `rzp_te…MqU` | Test key inside `backend/test-puppeteer.js`, which section 1 deletes | DELETE | [ ] |
| SEC-015 | Google API key | `customerapp/app.json:35` | `AIzaSy…nit` | Placeholder text `AIzaSyDummyKey...`, not a real key; it stops the Maps SDK crashing at start-up | KEEP | [ ] |
| SEC-016 | Supabase key | `customerapp/eas.json:18,29,40` | `sb_pub…zL9` | Supabase publishable key, public by design; access is enforced by Supabase row-level security | KEEP | [ ] |
| SEC-017 | Supabase key | `customerapp/src/lib/supabase.ts:10` | `sb_pub…zL9` | Supabase publishable key, public by design; access is enforced by Supabase row-level security | KEEP | [ ] |
| SEC-018 | Google API key | `workerapp/app.json:51` | `AIzaSy…nit` | Placeholder text `AIzaSyDummyKey...`, not a real key; it stops the Maps SDK crashing at start-up | KEEP | [ ] |
| SEC-019 | Supabase key | `workerapp/eas.json:18,29,39` | `sb_pub…zL9` | Supabase publishable key, public by design; access is enforced by Supabase row-level security | KEEP | [ ] |
| SEC-020 | Supabase key | `workerapp/src/lib/supabase.ts:11` | `sb_pub…zL9` | Supabase publishable key, public by design; access is enforced by Supabase row-level security | KEEP | [ ] |
| SEC-021 | GitHub token | Local git remotes `origin`, `backend-deploy`, `admin-deploy` | `ghp_…` | Personal access token stored in plain text in `.git/config` on this machine. Switch to Git Credential Manager and revoke the token | FIX | [ ] |

## 13. Local files not in git

Ignored by git, sitting in the working folder.

| ID | Target | Evidence | Action | Done |
| --- | --- | --- | --- | --- |
| LOC-001 | `hs_err_pid22048.log, hs_err_pid27952.log, hs_err_pid33836.log, hs_err_pid34540.log (repo root)` | Java crash dumps from Gradle builds | DELETE | [ ] |
| LOC-002 | `replay_pid22048.log, replay_pid27952.log, replay_pid34540.log (repo root)` | Java crash replay files | DELETE | [ ] |
| LOC-003 | `workerapp/@lnrss-team__needs2u_OLD_1.jks, _OLD_2.jks` | Byte-identical copies of `@lnrss-team__needs2u.jks` | DELETE | [ ] |
| LOC-004 | `workerapp/@lnrss-team__needs2u.jks, _OLD_3.jks, customerapp/@lnrss-team__customerapp.jks` | Keystore downloads; the builds use `android/app/release.keystore` | FIX: move to a backup location outside the project | [ ] |
| LOC-005 | `admin1/.tanstack/` | Generated router cache | DELETE | [ ] |
| LOC-006 | `customerapp/google-services.json, workerapp/google-services.json` | Required by the Android builds (FCM) | KEEP | [ ] |
| LOC-007 | `backend/.env` | Required by the local backend | KEEP | [ ] |
| LOC-008 | `customerapp/android/app/release.keystore + keystore.properties, workerapp/android/app/release.keystore + keystore.properties` | Required to sign the Play Store bundles | KEEP | [ ] |

## 14. Branches

| ID | Repo | Branch | Evidence | Action | Done |
| --- | --- | --- | --- | --- | --- |
| BR-001 | Needs2u | `fix/platform-qa-and-security` | Merged into `main` | DELETE | [ ] |
| BR-002 | Needs2u | `sync/workspace-state-2026-08-31` | Merged into `main` | DELETE | [ ] |
| BR-003 | Needs2u | `feat/visitation-charges-and-updates` | Every commit is contained in `feat/email-invoice-templates-voice-mic` | DELETE | [ ] |
| BR-004 | Needs2u | `feat/push-notifications-voice-search` | Every commit is contained in `feat/email-invoice-templates-voice-mic` | DELETE | [ ] |
| BR-005 | Needs2u | `feat/email-invoice-templates-voice-mic` | Current work, not yet merged into `main` (`main` was last updated 29 Sep) | KEEP until merged, then DELETE | [ ] |
| BR-006 | Backend | `claude-backend-sync` | Merged into `main` | DELETE | [ ] |
| BR-007 | Backend | `claude-backend-sync-2` | Merged into `main` | DELETE | [ ] |
| BR-008 | Backend | `feat/backend-updates-and-subservice-fix` | Merged into `main` (PR #11) | DELETE | [ ] |
| BR-009 | Backend | `update-backend-location-fix` | Not merged, but its features are all in `main` (Property/B2B lat-lng, `locationLink`, notification fixes); `main` is ahead | DELETE | [ ] |
| BR-010 | Backend | `fix/platform-qa-and-security` | Old history (19 Aug) from before the repo was restructured; its Razorpay changes are in `main` | DELETE after BR-CHECK | [ ] |
| BR-011 | Backend | `master` | Old history (19 Aug); superseded by `main` | DELETE after BR-CHECK | [ ] |
| BR-012 | Backend | `production` | Old history (19 Aug); its two commits (Razorpay logging, public key endpoint) are in `main` | DELETE after BR-CHECK | [ ] |
| BR-013 | Backend | `feat/email-templates-push-reporting` | Open work, not yet merged | KEEP until merged, then DELETE | [ ] |
| BR-014 | needs2u_admin | `claude-admin-sync` | Merged into `main` | DELETE | [ ] |
| BR-015 | needs2u_admin | `feat/print-templates-push-feedback` | Merged into `main` (PR #7) | DELETE | [ ] |
| BR-016 | needs2u_admin | `fix/admin-cost-and-session-update` | Merged into `main` | DELETE | [ ] |
| BR-017 | needs2u_admin | `Deploy` | Old history (17 Sep); its KYC/bank/vehicle editing and account-deletion page are in `main`. Vercel builds from `main` (confirmed by the deploy log) | DELETE | [ ] |
| BR-018 | needs2u_admin | `master` | Initial history (Jul); superseded by `main` | DELETE | [ ] |
| BR-019 | needs2u_admin | `fix/tanstack-start-security-update` | Open fix for the Vercel deploy block, not yet merged | KEEP until merged, then DELETE | [ ] |

| ID | Check | Action | Done |
| --- | --- | --- | --- |
| BR-CHECK | Railway → backend service → Settings → Source → Branch | CHECK: must read `main` before deleting `master`, `production` or `fix/platform-qa-and-security` on the Backend repo | [ ] |

## 15. Docs to update after the cleanup

| ID | File | Action | Done |
| --- | --- | --- | --- |
| DOC-001 | `docs/BACKEND.md` | FIX: remove the "one-off scripts" and voice-route mentions once sections 1 and 8 are done | [ ] |
| DOC-002 | `docs/ADMIN-APP.md`, `docs/ARCHITECTURE.md` | FIX: remove the `wrangler.jsonc` / Cloudflare notes once FILE items for it are done | [ ] |
