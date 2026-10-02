-- =============================================================================
-- NEEDS2U DATABASE MIGRATION SCRIPT (FOR SUPABASE SQL EDITOR)
-- Safe & Idempotent: Can be run multiple times without data loss.
-- =============================================================================

-- Enable UUID extension if not enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- -----------------------------------------------------------------------------
-- 1. ENSURE ALL TABLES EXIST
-- -----------------------------------------------------------------------------

-- User
CREATE TABLE IF NOT EXISTS "User" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "name" TEXT NOT NULL,
    "email" TEXT UNIQUE NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "phone" TEXT,
    "avatar" TEXT,
    "role" TEXT NOT NULL DEFAULT 'customer',
    "walletBalance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "rewardCoins" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "expoPushToken" TEXT,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "permanentDeleteAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Worker
CREATE TABLE IF NOT EXISTS "Worker" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "name" TEXT NOT NULL,
    "email" TEXT UNIQUE,
    "passwordHash" TEXT,
    "phone" TEXT UNIQUE NOT NULL,
    "walletBalance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "onlineStatus" BOOLEAN NOT NULL DEFAULT false,
    "rating" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reviews" INTEGER NOT NULL DEFAULT 0,
    "completedJobs" INTEGER NOT NULL DEFAULT 0,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "avatar" TEXT NOT NULL DEFAULT '',
    "qrCode" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "address" TEXT DEFAULT '',
    "experienceYears" INTEGER NOT NULL DEFAULT 3,
    "about" TEXT NOT NULL DEFAULT 'Professional worker.',
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "dob" TEXT DEFAULT '',
    "gender" TEXT DEFAULT '',
    "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "prefArea" TEXT DEFAULT '',
    "expoPushToken" TEXT,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "permanentDeleteAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Category
CREATE TABLE IF NOT EXISTS "Category" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "icon" TEXT NOT NULL,
    "image" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Subcategory
CREATE TABLE IF NOT EXISTS "Subcategory" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "price" DOUBLE PRECISION DEFAULT 500,
    "icon" TEXT NOT NULL,
    "imageKey" TEXT,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "features" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "estimatedTime" TEXT DEFAULT '1 hr',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "categoryId" TEXT NOT NULL REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "discount" DOUBLE PRECISION DEFAULT 0,
    "discountType" TEXT DEFAULT 'percent',
    "strikeoutPrice" DOUBLE PRECISION,
    "gstRate" DOUBLE PRECISION DEFAULT 18,
    "gstType" TEXT DEFAULT 'percent',
    "convenienceRate" DOUBLE PRECISION DEFAULT 10,
    "convenienceType" TEXT DEFAULT 'percent',
    "insuranceFee" DOUBLE PRECISION DEFAULT 0,
    "insuranceType" TEXT DEFAULT 'flat',
    "platformFee" DOUBLE PRECISION DEFAULT 0,
    "platformFeeType" TEXT DEFAULT 'flat',
    "visitationFee" DOUBLE PRECISION DEFAULT 0,
    "chargesType" TEXT DEFAULT 'Inclusive',
    "platformCommission" DOUBLE PRECISION DEFAULT 18,
    "freeVisitsPerUser" INTEGER DEFAULT 0,
    "isTrending" BOOLEAN NOT NULL DEFAULT false,
    "isRecommended" BOOLEAN NOT NULL DEFAULT false,
    "whatsIncluded" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "whatsNotIncluded" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "whyChooseUs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "trustSafety" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "serviceRequestType" TEXT DEFAULT 'Direct Worker',
    "serviceCode" TEXT UNIQUE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- SubService (Leaf-level bookable sub-services)
CREATE TABLE IF NOT EXISTS "SubService" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "subcategoryId" TEXT NOT NULL REFERENCES "Subcategory"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "imageUrl" TEXT,
    "price" DOUBLE PRECISION,
    "discount" DOUBLE PRECISION,
    "discountType" TEXT,
    "strikeoutPrice" DOUBLE PRECISION,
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
    "estimatedTime" TEXT,
    "serviceCode" TEXT UNIQUE,
    "isTrending" BOOLEAN NOT NULL DEFAULT false,
    "isRecommended" BOOLEAN NOT NULL DEFAULT false,
    "serviceRequestType" TEXT DEFAULT 'Direct Worker',
    "whatsIncluded" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "whatsNotIncluded" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "whyChooseUs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "trustSafety" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "SubService_subcategoryId_idx" ON "SubService"("subcategoryId");

-- Property
CREATE TABLE IF NOT EXISTS "Property" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "title" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "locationLink" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "price" DOUBLE PRECISION NOT NULL,
    "area" TEXT,
    "furnishing" TEXT,
    "rating" DOUBLE PRECISION DEFAULT 0,
    "bedrooms" INTEGER,
    "bathrooms" INTEGER,
    "bathroomType" TEXT,
    "sharing" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "type" TEXT NOT NULL,
    "seats" INTEGER,
    "purpose" TEXT DEFAULT 'Rent',
    "tenantPreference" TEXT,
    "availability" TEXT,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "rejected" BOOLEAN NOT NULL DEFAULT false,
    "noBrokerage" BOOLEAN NOT NULL DEFAULT false,
    "postedByAgent" BOOLEAN NOT NULL DEFAULT false,
    "ownerName" TEXT,
    "ownerPhone" TEXT,
    "ownerAltPhone" TEXT,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "description" TEXT,
    "amenities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "hostelType" TEXT,
    "isRented" BOOLEAN DEFAULT false,
    "ownerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Booking
CREATE TABLE IF NOT EXISTS "Booking" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "workerId" TEXT REFERENCES "Worker"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "propertyId" TEXT REFERENCES "Property"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "propertyOwnerId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "subcategoryId" TEXT REFERENCES "Subcategory"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "qualityStatus" TEXT,
    "date" TEXT NOT NULL,
    "time" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "dropAddress" TEXT,
    "dropLat" DOUBLE PRECISION,
    "dropLng" DOUBLE PRECISION,
    "totalAmount" DOUBLE PRECISION NOT NULL,
    "baseAmount" DOUBLE PRECISION DEFAULT 0,
    "gstAmount" DOUBLE PRECISION DEFAULT 0,
    "convenienceFee" DOUBLE PRECISION DEFAULT 0,
    "insuranceFee" DOUBLE PRECISION DEFAULT 0,
    "platformFee" DOUBLE PRECISION DEFAULT 0,
    "visitationFee" DOUBLE PRECISION DEFAULT 0,
    "chargesType" TEXT DEFAULT 'Inclusive',
    "paymentMethod" TEXT NOT NULL DEFAULT 'UPI',
    "paymentStatus" TEXT NOT NULL DEFAULT 'Pending',
    "razorpayOrderId" TEXT,
    "razorpayPaymentId" TEXT,
    "couponCode" TEXT,
    "discountAmount" DOUBLE PRECISION DEFAULT 0,
    "coinsUsed" DOUBLE PRECISION DEFAULT 0,
    "finalAmount" DOUBLE PRECISION,
    "priorityFee" DOUBLE PRECISION DEFAULT 0,
    "additionalCharges" DOUBLE PRECISION DEFAULT 0,
    "additionalChargesNote" TEXT,
    "subServicePreference" TEXT,
    "notes" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "rating" INTEGER,
    "review" TEXT,
    "customerRating" INTEGER,
    "customerReview" TEXT,
    "cancelReason" TEXT,
    "startOtp" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "workerStartLat" DOUBLE PRECISION,
    "workerStartLng" DOUBLE PRECISION,
    "workerStartAddress" TEXT,
    "beforeImage" TEXT,
    "afterImage" TEXT,
    "quantity" INTEGER DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- B2BBusiness
CREATE TABLE IF NOT EXISTS "B2BBusiness" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "locationLink" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "email" TEXT,
    "phone" TEXT,
    "altPhone" TEXT,
    "description" TEXT,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "brochure" TEXT,
    "rating" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reviews" INTEGER NOT NULL DEFAULT 0,
    "views" INTEGER NOT NULL DEFAULT 0,
    "isSponsored" BOOLEAN NOT NULL DEFAULT false,
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- B2BQuote
CREATE TABLE IF NOT EXISTS "B2BQuote" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "b2bBusinessId" TEXT NOT NULL REFERENCES "B2BBusiness"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "customerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Message
CREATE TABLE IF NOT EXISTS "Message" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "text" TEXT NOT NULL,
    "isUser" BOOLEAN NOT NULL,
    "userId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "workerId" TEXT REFERENCES "Worker"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "b2bBusinessId" TEXT REFERENCES "B2BBusiness"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- BookingMessage
CREATE TABLE IF NOT EXISTS "BookingMessage" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "text" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "senderRole" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CallLog
CREATE TABLE IF NOT EXISTS "CallLog" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "bookingId" TEXT NOT NULL REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "callerId" TEXT NOT NULL,
    "receiverId" TEXT NOT NULL,
    "callerRole" TEXT NOT NULL,
    "duration" INTEGER NOT NULL DEFAULT 0,
    "recordingUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Completed',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Favorite
CREATE TABLE IF NOT EXISTS "Favorite" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "propertyId" TEXT NOT NULL REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Favorite_userId_propertyId_key" UNIQUE ("userId", "propertyId")
);

-- PropertyChat
CREATE TABLE IF NOT EXISTS "PropertyChat" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "propertyId" TEXT NOT NULL REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "enquirerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "ownerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- PropertyMessage
CREATE TABLE IF NOT EXISTS "PropertyMessage" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "chatId" TEXT NOT NULL REFERENCES "PropertyChat"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "senderId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Setting
CREATE TABLE IF NOT EXISTS "Setting" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "key" TEXT UNIQUE NOT NULL,
    "value" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CartItem
CREATE TABLE IF NOT EXISTS "CartItem" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "itemKey" TEXT NOT NULL,
    "categoryId" TEXT,
    "subcategoryId" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "icon" TEXT,
    "imageKey" TEXT,
    "price" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "estimatedTime" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CartItem_userId_itemKey_key" UNIQUE ("userId", "itemKey")
);

-- Coupon
CREATE TABLE IF NOT EXISTS "Coupon" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "code" TEXT UNIQUE NOT NULL,
    "discountType" TEXT NOT NULL,
    "discountValue" DOUBLE PRECISION NOT NULL,
    "maxDiscount" DOUBLE PRECISION,
    "minOrderValue" DOUBLE PRECISION DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "expiryDate" TIMESTAMP(3),
    "usageLimitPerUser" INTEGER NOT NULL DEFAULT 1,
    "applicableCategories" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "applicableSubcategories" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Milestone
CREATE TABLE IF NOT EXISTS "Milestone" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "conditionType" TEXT NOT NULL,
    "conditionValue" DOUBLE PRECISION NOT NULL,
    "rewardCoins" DOUBLE PRECISION NOT NULL,
    "targetCategoryId" TEXT,
    "targetSubcategoryId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- UserMilestone
CREATE TABLE IF NOT EXISTS "UserMilestone" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "milestoneId" TEXT NOT NULL REFERENCES "Milestone"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "achievedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "UserMilestone_userId_milestoneId_key" UNIQUE ("userId", "milestoneId")
);

-- TranslationCache
CREATE TABLE IF NOT EXISTS "TranslationCache" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "sourceHash" TEXT NOT NULL,
    "targetLang" TEXT NOT NULL,
    "sourceText" TEXT NOT NULL,
    "translatedText" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TranslationCache_sourceHash_targetLang_key" UNIQUE ("sourceHash", "targetLang")
);

-- AccountDeletionRequest
CREATE TABLE IF NOT EXISTS "AccountDeletionRequest" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "accountType" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "reviewedBy" TEXT
);
CREATE INDEX IF NOT EXISTS "AccountDeletionRequest_accountType_accountId_idx" ON "AccountDeletionRequest"("accountType", "accountId");

-- DeletedAccount
CREATE TABLE IF NOT EXISTS "DeletedAccount" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "accountType" TEXT NOT NULL,
    "originalAccountId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "walletBalance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "expoPushToken" TEXT,
    "originalCreatedAt" TIMESTAMP(3),
    "originalUpdatedAt" TIMESTAMP(3),
    "role" TEXT,
    "rewardCoins" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isVerified" BOOLEAN,
    "onlineStatus" BOOLEAN,
    "rating" DOUBLE PRECISION,
    "reviews" INTEGER,
    "completedJobs" INTEGER,
    "isAvailable" BOOLEAN,
    "avatar" TEXT,
    "qrCode" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "address" TEXT,
    "experienceYears" INTEGER,
    "about" TEXT,
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "dob" TEXT,
    "gender" TEXT,
    "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "prefArea" TEXT,
    "reason" TEXT,
    "requestedAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedBy" TEXT,
    "permanentDeleteAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX IF NOT EXISTS "DeletedAccount_originalAccountId_idx" ON "DeletedAccount"("originalAccountId");
CREATE INDEX IF NOT EXISTS "DeletedAccount_permanentDeleteAt_idx" ON "DeletedAccount"("permanentDeleteAt");

-- AuditLog
CREATE TABLE IF NOT EXISTS "AuditLog" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "actorId" TEXT,
    "actorName" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT,
    "targetLabel" TEXT,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- LoanApplication
CREATE TABLE IF NOT EXISTS "LoanApplication" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "workerId" TEXT NOT NULL REFERENCES "Worker"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "loanType" TEXT NOT NULL,
    "desiredAmount" DOUBLE PRECISION NOT NULL,
    "tenurePreferenceMonths" INTEGER,
    "monthlyIncome" DOUBLE PRECISION,
    "existingLoansEmi" DOUBLE PRECISION DEFAULT 0,
    "bankAccountHolderName" TEXT,
    "bankName" TEXT,
    "accountNumber" TEXT,
    "ifscCode" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Submitted',
    "consentAcceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- InsuranceApplication
CREATE TABLE IF NOT EXISTS "InsuranceApplication" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "workerId" TEXT NOT NULL REFERENCES "Worker"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "insuranceType" TEXT NOT NULL,
    "nomineeName" TEXT,
    "nomineeRelation" TEXT,
    "nomineePhone" TEXT,
    "declarationNotes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Submitted',
    "consentAcceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- OtpRequest
CREATE TABLE IF NOT EXISTS "OtpRequest" (
    "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "identifier" TEXT UNIQUE NOT NULL,
    "otp" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- _SubcategoryToWorker implicit table
CREATE TABLE IF NOT EXISTS "_SubcategoryToWorker" (
    "A" TEXT NOT NULL REFERENCES "Subcategory"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "B" TEXT NOT NULL REFERENCES "Worker"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "_SubcategoryToWorker_AB_unique" ON "_SubcategoryToWorker"("A", "B");
CREATE INDEX IF NOT EXISTS "_SubcategoryToWorker_B_index" ON "_SubcategoryToWorker"("B");

-- -----------------------------------------------------------------------------
-- 2. ENSURE ALL COLUMNS EXIST ON EXISTING TABLES (Safe / Non-destructive)
-- -----------------------------------------------------------------------------

-- Subcategory
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "visitationFee" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "strikeoutPrice" DOUBLE PRECISION;
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "gstRate" DOUBLE PRECISION DEFAULT 18;
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "gstType" TEXT DEFAULT 'percent';
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "convenienceRate" DOUBLE PRECISION DEFAULT 10;
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "convenienceType" TEXT DEFAULT 'percent';
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "insuranceFee" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "insuranceType" TEXT DEFAULT 'flat';
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "platformFee" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "platformFeeType" TEXT DEFAULT 'flat';
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "chargesType" TEXT DEFAULT 'Inclusive';
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "platformCommission" DOUBLE PRECISION DEFAULT 18;
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "freeVisitsPerUser" INTEGER DEFAULT 0;
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "serviceRequestType" TEXT DEFAULT 'Direct Worker';
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "serviceCode" TEXT;
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "whatsIncluded" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "whatsNotIncluded" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "whyChooseUs" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Subcategory" ADD COLUMN IF NOT EXISTS "trustSafety" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Booking
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "visitationFee" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "baseAmount" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "gstAmount" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "convenienceFee" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "insuranceFee" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "platformFee" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "chargesType" TEXT DEFAULT 'Inclusive';
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "dropAddress" TEXT;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "dropLat" DOUBLE PRECISION;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "dropLng" DOUBLE PRECISION;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "priorityFee" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "additionalCharges" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "additionalChargesNote" TEXT;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "subServicePreference" TEXT;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "qualityStatus" TEXT;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "propertyId" TEXT;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "propertyOwnerId" TEXT;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "workerStartLat" DOUBLE PRECISION;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "workerStartLng" DOUBLE PRECISION;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "workerStartAddress" TEXT;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "beforeImage" TEXT;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "afterImage" TEXT;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "startOtp" TEXT;
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "startedAt" TIMESTAMP(3);
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "completedAt" TIMESTAMP(3);
ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "quantity" INTEGER DEFAULT 1;

-- SubService
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "visitationFee" DOUBLE PRECISION;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "strikeoutPrice" DOUBLE PRECISION;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "gstRate" DOUBLE PRECISION;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "gstType" TEXT;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "convenienceRate" DOUBLE PRECISION;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "convenienceType" TEXT;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "insuranceFee" DOUBLE PRECISION;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "insuranceType" TEXT;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "platformFee" DOUBLE PRECISION;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "platformFeeType" TEXT;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "chargesType" TEXT;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "estimatedTime" TEXT;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "serviceCode" TEXT;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "isTrending" BOOLEAN DEFAULT false;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "isRecommended" BOOLEAN DEFAULT false;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "serviceRequestType" TEXT DEFAULT 'Direct Worker';
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "whatsIncluded" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "whatsNotIncluded" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "whyChooseUs" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "trustSafety" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "active" BOOLEAN DEFAULT true;
ALTER TABLE "SubService" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER DEFAULT 0;

-- Property
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "ownerName" TEXT;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "ownerPhone" TEXT;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "ownerAltPhone" TEXT;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "postedByAgent" BOOLEAN DEFAULT false;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "bathroomType" TEXT;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "sharing" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "seats" INTEGER;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "purpose" TEXT DEFAULT 'Rent';
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "tenantPreference" TEXT;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "availability" TEXT;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "rejected" BOOLEAN DEFAULT false;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "noBrokerage" BOOLEAN DEFAULT false;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "locationLink" TEXT;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "lat" DOUBLE PRECISION;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "lng" DOUBLE PRECISION;
ALTER TABLE "Property" ADD COLUMN IF NOT EXISTS "isRented" BOOLEAN DEFAULT false;

-- B2BBusiness
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "altPhone" TEXT;
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "locationLink" TEXT;
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "lat" DOUBLE PRECISION;
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "lng" DOUBLE PRECISION;
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "isSponsored" BOOLEAN DEFAULT false;
ALTER TABLE "B2BBusiness" ADD COLUMN IF NOT EXISTS "isVerified" BOOLEAN DEFAULT false;

-- User
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "avatar" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "isDeleted" BOOLEAN DEFAULT false;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "permanentDeleteAt" TIMESTAMP(3);

-- Worker
ALTER TABLE "Worker" ADD COLUMN IF NOT EXISTS "isDeleted" BOOLEAN DEFAULT false;
ALTER TABLE "Worker" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "Worker" ADD COLUMN IF NOT EXISTS "permanentDeleteAt" TIMESTAMP(3);
ALTER TABLE "Worker" ADD COLUMN IF NOT EXISTS "prefArea" TEXT DEFAULT '';

-- WorkerKYC
ALTER TABLE "WorkerKYC" ADD COLUMN IF NOT EXISTS "aadhaarBackImage" TEXT DEFAULT '';
ALTER TABLE "WorkerKYC" ADD COLUMN IF NOT EXISTS "panBackImage" TEXT DEFAULT '';
ALTER TABLE "WorkerKYC" ADD COLUMN IF NOT EXISTS "drivingLicense" TEXT DEFAULT '';
ALTER TABLE "WorkerKYC" ADD COLUMN IF NOT EXISTS "drivingLicenseBackImage" TEXT DEFAULT '';
ALTER TABLE "WorkerKYC" ADD COLUMN IF NOT EXISTS "verifiedAt" TIMESTAMP(3);

-- Vehicle
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "rcBackImage" TEXT DEFAULT '';
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "vehicleImage" TEXT DEFAULT '';
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "rcStatus" TEXT DEFAULT 'Pending';
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "insuranceStatus" TEXT DEFAULT 'Pending';
