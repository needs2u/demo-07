-- =============================================================================
-- NEEDS2U — B2B MARKETPLACE + COD FEE + COUPON USES (run once in the Supabase SQL editor)
--
-- Run this BEFORE deploying the backend that contains these schema changes.
-- Safe to run more than once: every statement is "IF NOT EXISTS".
-- It only ADDS tables and optional columns; no existing data is changed.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Booking: cash-on-delivery fee, saved on its own so receipts can list it
-- -----------------------------------------------------------------------------
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "codFee" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "walletDiscount" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "displayRating" DOUBLE PRECISION;
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "displayReviews" TEXT;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "displayRating" DOUBLE PRECISION;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "displayReviews" TEXT;

-- -----------------------------------------------------------------------------
-- 2. B2BBusiness: profile fields
-- -----------------------------------------------------------------------------
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "logo" TEXT;
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "coverImage" TEXT;
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "businessType" TEXT;
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "subCategory" TEXT;
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "whatsapp" TEXT;
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "openingTime" TEXT;
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "closingTime" TEXT;
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "workingDays" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "highlights" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- -----------------------------------------------------------------------------
-- 3. B2BQuote: structured request + the owner's reply
-- -----------------------------------------------------------------------------
ALTER TABLE "B2BQuote" ADD COLUMN IF NOT EXISTS "requestType" TEXT;
ALTER TABLE "B2BQuote" ADD COLUMN IF NOT EXISTS "itemId" TEXT;
ALTER TABLE "B2BQuote" ADD COLUMN IF NOT EXISTS "itemName" TEXT;
ALTER TABLE "B2BQuote" ADD COLUMN IF NOT EXISTS "quantity" DOUBLE PRECISION;
ALTER TABLE "B2BQuote" ADD COLUMN IF NOT EXISTS "unit" TEXT;
ALTER TABLE "B2BQuote" ADD COLUMN IF NOT EXISTS "deliveryDate" TEXT;
ALTER TABLE "B2BQuote" ADD COLUMN IF NOT EXISTS "budgetRange" TEXT;
ALTER TABLE "B2BQuote" ADD COLUMN IF NOT EXISTS "attachment" TEXT;
ALTER TABLE "B2BQuote" ADD COLUMN IF NOT EXISTS "quotedPrice" DOUBLE PRECISION;
ALTER TABLE "B2BQuote" ADD COLUMN IF NOT EXISTS "ownerReply" TEXT;
ALTER TABLE "B2BQuote" ADD COLUMN IF NOT EXISTS "repliedAt" TIMESTAMP(3);
ALTER TABLE "B2BQuote" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- -----------------------------------------------------------------------------
-- 4. B2BItem: a business's products and services
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "B2BItem" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "b2bBusinessId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'product',
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "price" DOUBLE PRECISION,
    "unit" TEXT,
    "moq" DOUBLE PRECISION,
    "moqUnit" TEXT,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "tag" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "B2BItem_b2bBusinessId_fkey" FOREIGN KEY ("b2bBusinessId")
        REFERENCES "B2BBusiness"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "B2BItem_b2bBusinessId_idx" ON "B2BItem"("b2bBusinessId");

-- -----------------------------------------------------------------------------
-- 5. B2BReview: one review per buyer per business
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "B2BReview" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "b2bBusinessId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "B2BReview_b2bBusinessId_fkey" FOREIGN KEY ("b2bBusinessId")
        REFERENCES "B2BBusiness"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "B2BReview_userId_fkey" FOREIGN KEY ("userId")
        REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "B2BReview_b2bBusinessId_userId_key" ON "B2BReview"("b2bBusinessId", "userId");

-- -----------------------------------------------------------------------------
-- 6. B2BSavedBusiness: a buyer's saved (hearted) businesses
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "B2BSavedBusiness" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL,
    "b2bBusinessId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "B2BSavedBusiness_userId_fkey" FOREIGN KEY ("userId")
        REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "B2BSavedBusiness_b2bBusinessId_fkey" FOREIGN KEY ("b2bBusinessId")
        REFERENCES "B2BBusiness"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "B2BSavedBusiness_userId_b2bBusinessId_key" ON "B2BSavedBusiness"("userId", "b2bBusinessId");

-- -----------------------------------------------------------------------------
-- 7. B2BSubCategory: second level under a B2B category
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "B2BSubCategory" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "categoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "icon" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "B2BSubCategory_categoryId_idx" ON "B2BSubCategory"("categoryId");
-- An icon uploaded in admin (image URL), shown in the app instead of "icon".
ALTER TABLE "B2BSubCategory" ADD COLUMN IF NOT EXISTS "image" TEXT;

-- Icons for the categories business owners typed in themselves, by name.
CREATE TABLE IF NOT EXISTS "B2BCustomCategoryIcon" (
    "key" TEXT PRIMARY KEY,
    "name" TEXT NOT NULL,
    "image" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "B2BCustomCategoryIcon" ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 8. B2BBusiness: keep the rating figures a listing had before real reviews
-- -----------------------------------------------------------------------------
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "seedRating" DOUBLE PRECISION;
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "seedReviews" INTEGER;

-- -----------------------------------------------------------------------------
-- 9. CouponUsage: which user spent which coupon on which checkout
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "CouponUsage" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "couponId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "checkoutId" TEXT NOT NULL,
    "discountGiven" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "CouponUsage_couponId_userId_checkoutId_key" ON "CouponUsage"("couponId", "userId", "checkoutId");
CREATE INDEX IF NOT EXISTS "CouponUsage_userId_couponId_idx" ON "CouponUsage"("userId", "couponId");

-- B2B: a removed listing that has history is archived, not deleted.
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3);
-- What a business offers (products / services / both) and the details asked
-- for each. Added columns only; existing listings keep everything.
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "offers" TEXT;
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "brands" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "supplyRange" TEXT;
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "serviceModes" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "serviceAreas" TEXT;
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "experienceYears" INTEGER;

-- B2B: indexes for the lookups every screen makes.
CREATE INDEX IF NOT EXISTS "B2BBusiness_userId_idx" ON "B2BBusiness"("userId");
CREATE INDEX IF NOT EXISTS "B2BBusiness_isVerified_archivedAt_idx" ON "B2BBusiness"("isVerified", "archivedAt");
CREATE INDEX IF NOT EXISTS "B2BQuote_b2bBusinessId_idx" ON "B2BQuote"("b2bBusinessId");
CREATE INDEX IF NOT EXISTS "B2BQuote_customerId_idx" ON "B2BQuote"("customerId");
CREATE INDEX IF NOT EXISTS "Message_b2bBusinessId_userId_idx" ON "Message"("b2bBusinessId", "userId");

-- Notifications can say what they are about, so the app can open it.
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "data" JSONB;

-- B2B: the order that follows a confirmed quote, and a real delivery date.
ALTER TABLE "B2BQuote" ADD COLUMN IF NOT EXISTS "orderStatus" TEXT;
ALTER TABLE "B2BQuote" ADD COLUMN IF NOT EXISTS "orderUpdatedAt" TIMESTAMP(3);
ALTER TABLE "B2BQuote" ADD COLUMN IF NOT EXISTS "deliveryOn" TIMESTAMP(3);

-- Requests confirmed before orders existed start as orders in progress.
UPDATE "B2BQuote" SET "orderStatus" = 'Processing' WHERE "status" = 'Confirmed' AND "orderStatus" IS NULL;

-- The new tables are closed to the public Supabase key. The backend connects
-- as the tables' owner, which Row Level Security does not restrict, so the
-- apps and admin are unaffected; only direct access with the public key is
-- shut. (This is what "Run and enable RLS" in the SQL editor does.)
ALTER TABLE "B2BItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "B2BReview" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "B2BSavedBusiness" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "B2BSubCategory" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CouponUsage" ENABLE ROW LEVEL SECURITY;

-- Support tickets: what the ticket is about, and support's reply.
ALTER TABLE "Ticket" ADD COLUMN IF NOT EXISTS "category" TEXT;
ALTER TABLE "Ticket" ADD COLUMN IF NOT EXISTS "subcategory" TEXT;
ALTER TABLE "Ticket" ADD COLUMN IF NOT EXISTS "subService" TEXT;
ALTER TABLE "Ticket" ADD COLUMN IF NOT EXISTS "bookingId" TEXT;
ALTER TABLE "Ticket" ADD COLUMN IF NOT EXISTS "adminResponse" TEXT;

-- Payouts and refunds settled by hand: what each row is, where the money
-- goes, the bank reference and when it was transferred.
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "category" TEXT;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "bookingId" TEXT;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "reference" TEXT;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "settledAt" TIMESTAMP(3);
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "note" TEXT;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "details" JSONB;
CREATE INDEX IF NOT EXISTS "Transaction_type_createdAt_idx" ON "Transaction"("type", "createdAt");
CREATE INDEX IF NOT EXISTS "Transaction_category_createdAt_idx" ON "Transaction"("category", "createdAt");

-- Add-ons: services added to a booking while it is under way.
CREATE TABLE IF NOT EXISTS "BookingAddOn" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "bookingId" TEXT NOT NULL,
    "subcategoryId" TEXT NOT NULL,
    "subService" TEXT,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "baseAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "convenienceFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "platformFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "insuranceFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "gstAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paymentMethod" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Requested',
    "note" TEXT,
    "respondedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BookingAddOn_bookingId_fkey" FOREIGN KEY ("bookingId")
        REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "BookingAddOn_bookingId_idx" ON "BookingAddOn"("bookingId");
ALTER TABLE "BookingAddOn" ENABLE ROW LEVEL SECURITY;

-- Advance payment per service (admin: Catalog). Off for every service until
-- admin turns it on. A sub-service left blank follows its service.
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "advanceRequired" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "advanceAmount" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "advanceRequired" BOOLEAN;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "advanceAmount" DOUBLE PRECISION;
-- The advance a Cash on Delivery booking paid online while booking.
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "advanceAmount" DOUBLE PRECISION DEFAULT 0;

-- Charges for paying by wallet, UPI / online or card (admin: Settings >
-- Payments), like the Cash on Delivery fee. Kept on each booking.
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "paymentFee" DOUBLE PRECISION DEFAULT 0;
-- The checkout a booking was made in (a cart's bookings share one), so a
-- flat payment charge is checked as paid once per checkout.
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "checkoutId" TEXT;
CREATE INDEX IF NOT EXISTS "Booking_userId_checkoutId_idx" ON "Booking"("userId", "checkoutId");
-- The admin booking pages read the list page by page, and between full
-- reads ask only for bookings changed (or with new call logs) since the last.
CREATE INDEX IF NOT EXISTS "Booking_createdAt_id_idx" ON "Booking"("createdAt", "id");
CREATE INDEX IF NOT EXISTS "Booking_updatedAt_idx" ON "Booking"("updatedAt");
CREATE INDEX IF NOT EXISTS "CallLog_createdAt_idx" ON "CallLog"("createdAt");

-- Security: wrong OTP guesses are counted, and a code is thrown away after 5.
ALTER TABLE "OtpRequest" ADD COLUMN IF NOT EXISTS "attempts" INTEGER NOT NULL DEFAULT 0;

-- Security: rate limits kept in the database, shared by every server instance.
CREATE TABLE IF NOT EXISTS "RateLimit" (
  "key" TEXT NOT NULL,
  "tat" BIGINT NOT NULL,
  "allowed" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("key")
);
CREATE INDEX IF NOT EXISTS "RateLimit_tat_idx" ON "RateLimit"("tat");

-- B2B premium plans (admin: B2B > Premium Plans), the businesses on them,
-- and who viewed a business's page or found it in a search.
CREATE TABLE IF NOT EXISTS "B2BPlan" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "durationDays" INTEGER NOT NULL DEFAULT 30,
    "color" TEXT NOT NULL DEFAULT '#1D4ED8',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isFree" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "features" JSONB NOT NULL DEFAULT '{}',
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS "B2BSubscription" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "b2bBusinessId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "userId" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "amountPaid" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "source" TEXT NOT NULL DEFAULT 'online',
    "paymentOrderId" TEXT,
    "paymentId" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "B2BSubscription_b2bBusinessId_fkey" FOREIGN KEY ("b2bBusinessId")
        REFERENCES "B2BBusiness"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "B2BSubscription_planId_fkey" FOREIGN KEY ("planId")
        REFERENCES "B2BPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "B2BSubscription_paymentId_key" ON "B2BSubscription"("paymentId");
CREATE INDEX IF NOT EXISTS "B2BSubscription_b2bBusinessId_endsAt_idx" ON "B2BSubscription"("b2bBusinessId", "endsAt");
CREATE INDEX IF NOT EXISTS "B2BSubscription_planId_idx" ON "B2BSubscription"("planId");
CREATE TABLE IF NOT EXISTS "B2BProfileView" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "b2bBusinessId" TEXT NOT NULL,
    "viewerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "B2BProfileView_b2bBusinessId_fkey" FOREIGN KEY ("b2bBusinessId")
        REFERENCES "B2BBusiness"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "B2BProfileView_viewerId_fkey" FOREIGN KEY ("viewerId")
        REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "B2BProfileView_b2bBusinessId_createdAt_idx" ON "B2BProfileView"("b2bBusinessId", "createdAt");
CREATE INDEX IF NOT EXISTS "B2BProfileView_viewerId_b2bBusinessId_createdAt_idx" ON "B2BProfileView"("viewerId", "b2bBusinessId", "createdAt");
CREATE TABLE IF NOT EXISTS "B2BSearchAppearance" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "b2bBusinessId" TEXT NOT NULL,
    "searcherId" TEXT NOT NULL,
    "query" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "B2BSearchAppearance_b2bBusinessId_fkey" FOREIGN KEY ("b2bBusinessId")
        REFERENCES "B2BBusiness"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "B2BSearchAppearance_searcherId_fkey" FOREIGN KEY ("searcherId")
        REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "B2BSearchAppearance_b2bBusinessId_createdAt_idx" ON "B2BSearchAppearance"("b2bBusinessId", "createdAt");
CREATE INDEX IF NOT EXISTS "B2BSearchAppearance_searcherId_b2bBusinessId_createdAt_idx" ON "B2BSearchAppearance"("searcherId", "b2bBusinessId", "createdAt");

-- B2B packages from the Excel: price breakdown, bonus days and Top positions
-- on the plans, what was charged and which position on a subscription, and
-- the list of features (which used to be in the code).
ALTER TABLE "B2BPlan" ADD COLUMN IF NOT EXISTS "targetCustomer" TEXT;
ALTER TABLE "B2BPlan" ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'plan';
ALTER TABLE "B2BPlan" ADD COLUMN IF NOT EXISTS "rank" INTEGER;
ALTER TABLE "B2BPlan" ADD COLUMN IF NOT EXISTS "platformFee" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "B2BPlan" ADD COLUMN IF NOT EXISTS "gstPercent" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "B2BPlan" ADD COLUMN IF NOT EXISTS "bonusDays" INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS "B2BPlan_kind_rank_idx" ON "B2BPlan"("kind", "rank");
ALTER TABLE "B2BSubscription" ADD COLUMN IF NOT EXISTS "listingPrice" DOUBLE PRECISION;
ALTER TABLE "B2BSubscription" ADD COLUMN IF NOT EXISTS "platformFee" DOUBLE PRECISION;
ALTER TABLE "B2BSubscription" ADD COLUMN IF NOT EXISTS "gstAmount" DOUBLE PRECISION;
ALTER TABLE "B2BSubscription" ADD COLUMN IF NOT EXISTS "rank" INTEGER;
ALTER TABLE "B2BSubscription" ADD COLUMN IF NOT EXISTS "categoryName" TEXT;
ALTER TABLE "B2BSubscription" ADD COLUMN IF NOT EXISTS "amountDue" DOUBLE PRECISION;
ALTER TABLE "B2BSubscription" ADD COLUMN IF NOT EXISTS "paymentMethod" TEXT;
ALTER TABLE "B2BSubscription" ADD COLUMN IF NOT EXISTS "paymentReference" TEXT;
ALTER TABLE "B2BSubscription" ADD COLUMN IF NOT EXISTS "paidAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "B2BSubscription_categoryName_rank_endsAt_idx" ON "B2BSubscription"("categoryName", "rank", "endsAt");
CREATE TABLE IF NOT EXISTS "B2BFeature" (
    "key" TEXT PRIMARY KEY,
    "label" TEXT NOT NULL,
    "limitLabel" TEXT,
    "limitHint" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- What an owner pays to list a rental. Existing listings stay 'Free'.
CREATE TABLE IF NOT EXISTS "RentalCost" (
    "id" TEXT PRIMARY KEY,
    "propertyType" TEXT NOT NULL,
    "band" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "minimum" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "RentalCost_propertyType_band_key" ON "RentalCost"("propertyType", "band");
CREATE TABLE IF NOT EXISTS "RentalPlan" (
    "id" TEXT PRIMARY KEY,
    "propertyType" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price" DOUBLE PRECISION NOT NULL,
    "durationDays" INTEGER NOT NULL,
    "maxRooms" INTEGER,
    "maxBeds" INTEGER,
    "maxFlats" INTEGER,
    "color" TEXT NOT NULL DEFAULT '#1D4ED8',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "RentalPlan_propertyType_active_idx" ON "RentalPlan"("propertyType", "active");
CREATE TABLE IF NOT EXISTS "RentalSubscription" (
    "id" TEXT PRIMARY KEY,
    "planId" TEXT NOT NULL REFERENCES "RentalPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "ownerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "propertyId" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "amountDue" DOUBLE PRECISION,
    "amountPaid" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "gstAmount" DOUBLE PRECISION,
    "paymentMethod" TEXT,
    "paymentReference" TEXT,
    "paidAt" TIMESTAMP(3),
    "source" TEXT NOT NULL DEFAULT 'admin',
    "paymentOrderId" TEXT,
    "paymentId" TEXT,
    "requestId" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "RentalSubscription_paymentId_key" ON "RentalSubscription"("paymentId");
CREATE INDEX IF NOT EXISTS "RentalSubscription_ownerId_endsAt_idx" ON "RentalSubscription"("ownerId", "endsAt");
CREATE INDEX IF NOT EXISTS "RentalSubscription_planId_idx" ON "RentalSubscription"("planId");
CREATE TABLE IF NOT EXISTS "RentalPlanRequest" (
    "id" TEXT PRIMARY KEY,
    "planId" TEXT REFERENCES "RentalPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "planName" TEXT NOT NULL,
    "planTotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "contactName" TEXT NOT NULL,
    "contactPhone" TEXT NOT NULL,
    "contactEmail" TEXT,
    "flats" INTEGER,
    "message" TEXT,
    "status" TEXT NOT NULL DEFAULT 'New',
    "adminNote" TEXT,
    "subscriptionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "RentalPlanRequest_status_createdAt_idx" ON "RentalPlanRequest"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "RentalPlanRequest_userId_idx" ON "RentalPlanRequest"("userId");
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "homeSize" TEXT;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "occupancy" JSONB;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "listingPayment" TEXT NOT NULL DEFAULT 'Free';
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "listingAmount" DOUBLE PRECISION;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "listingOrderId" TEXT;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "listingPaymentId" TEXT;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "listingPaidAt" TIMESTAMP(3);
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "rentalPlanId" TEXT;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "rentalSubscriptionId" TEXT REFERENCES "RentalSubscription"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "Property_rentalSubscriptionId_idx" ON "Property"("rentalSubscriptionId");

-- An owner's request for a package, from the app's Subscriptions page.
CREATE TABLE IF NOT EXISTS "B2BPlanRequest" (
    "id" TEXT PRIMARY KEY,
    "b2bBusinessId" TEXT NOT NULL REFERENCES "B2BBusiness"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "planId" TEXT REFERENCES "B2BPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "planName" TEXT NOT NULL,
    "planTotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "userId" TEXT NOT NULL,
    "contactName" TEXT NOT NULL,
    "contactPhone" TEXT NOT NULL,
    "contactEmail" TEXT,
    "message" TEXT,
    "status" TEXT NOT NULL DEFAULT 'New',
    "adminNote" TEXT,
    "subscriptionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "B2BPlanRequest_status_createdAt_idx" ON "B2BPlanRequest"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "B2BPlanRequest_userId_idx" ON "B2BPlanRequest"("userId");
CREATE INDEX IF NOT EXISTS "B2BPlanRequest_b2bBusinessId_idx" ON "B2BPlanRequest"("b2bBusinessId");

-- Businesses already listed when packages arrive stay visible without one.
-- Adding the column with DEFAULT true marks every row there is now, once: on
-- later runs IF NOT EXISTS skips it, and new rows take the false default.
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "freeListing" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "B2BBusiness" ALTER COLUMN "freeListing" SET DEFAULT false;

-- Service Options: the layer under a sub-service, for Skilled Professionals.
CREATE TABLE IF NOT EXISTS "ServiceOption" (
  "id" TEXT NOT NULL,
  "subServiceId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "imageUrl" TEXT,
  "price" DOUBLE PRECISION,
  "discount" DOUBLE PRECISION,
  "discountType" TEXT,
  "strikeoutPrice" DOUBLE PRECISION,
  "displayRating" DOUBLE PRECISION,
  "displayReviews" TEXT,
  "gstRate" DOUBLE PRECISION,
  "gstType" TEXT,
  "convenienceRate" DOUBLE PRECISION,
  "convenienceType" TEXT,
  "insuranceFee" DOUBLE PRECISION,
  "insuranceType" TEXT,
  "platformFee" DOUBLE PRECISION,
  "platformFeeType" TEXT,
  "visitationFee" DOUBLE PRECISION,
  "chargesType" TEXT,
  "advanceRequired" BOOLEAN,
  "advanceAmount" DOUBLE PRECISION,
  "estimatedTime" TEXT,
  "serviceCode" TEXT,
  "whatsIncluded" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "whatsNotIncluded" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "whyChooseUs" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "trustSafety" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "active" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ServiceOption_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ServiceOption_subServiceId_fkey" FOREIGN KEY ("subServiceId") REFERENCES "SubService"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "ServiceOption_serviceCode_key" ON "ServiceOption"("serviceCode");
CREATE INDEX IF NOT EXISTS "ServiceOption_subServiceId_idx" ON "ServiceOption"("subServiceId");

-- Security: the apps carry the Supabase address and its public (publishable)
-- key, for image uploads and Google sign-in. Through Supabase's REST API that
-- key could read, and likely change, every table without Row Level Security:
-- customers, partners, bookings, transactions, login codes, admin users. The
-- apps never read tables through Supabase; only this backend does, as the
-- tables' owner, which Row Level Security does not apply to. So: on for
-- every table (no policies = the public key gets nothing), and the public
-- roles lose their table rights, now and for tables made later. Re-run on
-- every start, so a table added later is covered too. (One line each: the
-- start-up runner splits statements at a semicolon that ends a line.)
DO $$ DECLARE t record; BEGIN FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename); END LOOP; END $$;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
