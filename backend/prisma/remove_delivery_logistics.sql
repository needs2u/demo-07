-- =============================================================================
-- NEEDS2U — REMOVE DELIVERY & LOGISTICS (run once in the Supabase SQL editor)
--
-- The Delivery & Logistics service has been removed from the code (customer
-- app, partner app, admin, backend). This removes its data and columns.
--
-- !! THIS DELETES DATA AND CANNOT BE UNDONE. Take a backup first. !!
--
-- Run it AFTER deploying the backend that no longer uses these columns.
-- Safe to run more than once (IF EXISTS everywhere).
-- =============================================================================

BEGIN;

-- 1. Settings: distance pricing (DELIVERY_BASE_KM, DELIVERY_BIKE_* ...) and
--    the partner recharge plans (DELIVERY_RECHARGE_PLANS).
DELETE FROM "Setting" WHERE "key" LIKE 'DELIVERY\_%';

-- 2. Cart items for delivery services.
DELETE FROM "CartItem"
WHERE "categoryId" = 'delivery-logistics'
   OR "subcategoryId" IN (SELECT "id" FROM "Subcategory" WHERE "categoryId" = 'delivery-logistics');

-- 3. Milestones that targeted a delivery service.
UPDATE "Milestone" SET "targetSubcategoryId" = NULL
WHERE "targetSubcategoryId" IN (SELECT "id" FROM "Subcategory" WHERE "categoryId" = 'delivery-logistics');

-- 4. The category itself. Its subcategories and sub-services are deleted with
--    it (ON DELETE CASCADE), as are partners' links to those services. Past
--    delivery bookings are kept, but lose their service link
--    (Booking.subcategoryId becomes NULL).
DELETE FROM "Category" WHERE "id" = 'delivery-logistics';

-- 5. Columns only the delivery flow used.
ALTER TABLE "Booking" DROP COLUMN IF EXISTS "dropAddress";
ALTER TABLE "Booking" DROP COLUMN IF EXISTS "dropLat";
ALTER TABLE "Booking" DROP COLUMN IF EXISTS "dropLng";
ALTER TABLE "Booking" DROP COLUMN IF EXISTS "parcelDeclaration";
ALTER TABLE "Booking" DROP COLUMN IF EXISTS "zeroCommission";
ALTER TABLE "Worker"  DROP COLUMN IF EXISTS "deliveryPlanName";
ALTER TABLE "Worker"  DROP COLUMN IF EXISTS "deliveryPlanExpiresAt";

COMMIT;
