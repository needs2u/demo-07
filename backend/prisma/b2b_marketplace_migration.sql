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
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "zeroCommission" BOOLEAN DEFAULT false;
ALTER TABLE "Worker" ADD COLUMN IF NOT EXISTS "deliveryPlanName" TEXT;
ALTER TABLE "Worker" ADD COLUMN IF NOT EXISTS "deliveryPlanExpiresAt" TIMESTAMP(3);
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
