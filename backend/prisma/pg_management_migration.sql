-- =============================================================================
-- PG MANAGEMENT TABLES (routes/pgManagement.ts, routes/pgTenant.ts)
-- For the Supabase SQL editor when PG Management goes live.
--
-- Every PG table belongs to a PgHostel: the PG's own record, separate from its
-- public listing (the link to a listing is optional).
--
-- Safe to run more than once, and on a database where an earlier version of
-- this file already ran: that one is upgraded in place WITHOUT losing any
-- row (part 2). Nothing outside the Pg* tables is changed.
-- Regenerate parts 1 and 3-5 with `prisma migrate diff` from schema.prisma.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. PgHostel
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "PgHostel" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "propertyId" TEXT,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "landmark" TEXT,
    "locationLink" TEXT,
    "hostelType" TEXT,
    "contactName" TEXT,
    "contactPhone" TEXT,
    "defaultDueDay" INTEGER NOT NULL DEFAULT 5,
    "noticeDays" INTEGER NOT NULL DEFAULT 30,
    "gateTimings" TEXT,
    "foodIncluded" BOOLEAN NOT NULL DEFAULT false,
    "rules" TEXT,
    "approvalStatus" TEXT NOT NULL DEFAULT 'pending',
    "requestedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PgHostel_pkey" PRIMARY KEY ("id")
);

-- Admin approval of PG Management. A PgHostel made before this existed is
-- already in use, so it is marked approved; new ones start pending.
ALTER TABLE "PgHostel" ADD COLUMN IF NOT EXISTS "approvalStatus" TEXT NOT NULL DEFAULT 'approved';
ALTER TABLE "PgHostel" ALTER COLUMN "approvalStatus" SET DEFAULT 'pending';
ALTER TABLE "PgHostel" ADD COLUMN IF NOT EXISTS "requestedAt" TIMESTAMP(3);
ALTER TABLE "PgHostel" ADD COLUMN IF NOT EXISTS "reviewedAt" TIMESTAMP(3);
ALTER TABLE "PgHostel" ADD COLUMN IF NOT EXISTS "reviewNote" TEXT;
CREATE INDEX IF NOT EXISTS "PgHostel_approvalStatus_idx" ON "PgHostel"("approvalStatus");

CREATE UNIQUE INDEX IF NOT EXISTS "PgHostel_propertyId_key" ON "PgHostel"("propertyId");
CREATE INDEX IF NOT EXISTS "PgHostel_ownerId_idx" ON "PgHostel"("ownerId");

DO $$ BEGIN ALTER TABLE "PgHostel" ADD CONSTRAINT "PgHostel_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgHostel" ADD CONSTRAINT "PgHostel_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- -----------------------------------------------------------------------------
-- 2. Upgrade PG tables made before PgHostel existed, KEEPING EVERY ROW.
--    Each listing that already has PG data gets a PgHostel with the listing's
--    own id (and is linked to that listing), so the existing rows already
--    point at the right PG: their "propertyId" column is only renamed to
--    "pgId" and re-pointed at PgHostel. No row is copied, changed or deleted.
--    Does nothing once done (no "propertyId" column left).
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  t text;
  idx record;
  pg_tables text[] := ARRAY['PgFloor', 'PgRoom', 'PgBed', 'PgTenant', 'PgAttendance', 'PgRentDue', 'PgPayment', 'PgExpense', 'PgComplaint', 'PgVisitor', 'PgAgreement'];
BEGIN
  FOREACH t IN ARRAY pg_tables LOOP
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = t AND column_name = 'propertyId') THEN
      EXECUTE format(
        'INSERT INTO "PgHostel" ("id", "ownerId", "propertyId", "name", "address", "landmark", "locationLink", "hostelType", "contactName", "contactPhone", "approvalStatus", "createdAt", "updatedAt")
         SELECT p."id", p."ownerId", p."id", p."title", p."location", p."landmark", p."locationLink", p."hostelType", p."ownerName", p."ownerPhone", ''approved'', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
         FROM "Property" p
         WHERE p."id" IN (SELECT DISTINCT "propertyId" FROM %I)
         ON CONFLICT ("id") DO NOTHING', t);
    END IF;
  END LOOP;

  FOREACH t IN ARRAY pg_tables LOOP
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = t AND column_name = 'propertyId') THEN
      EXECUTE format('ALTER TABLE %I DROP CONSTRAINT IF EXISTS %I', t, t || '_propertyId_fkey');
      EXECUTE format('ALTER TABLE %I RENAME COLUMN "propertyId" TO "pgId"', t);
      FOR idx IN SELECT indexname FROM pg_indexes WHERE schemaname = current_schema() AND tablename = t AND indexname LIKE '%propertyId%' LOOP
        EXECUTE format('ALTER INDEX %I RENAME TO %I', idx.indexname, replace(idx.indexname, 'propertyId', 'pgId'));
      END LOOP;
    END IF;
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 3. The PG tables (only created where missing)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "PgFloor" (
    "id" TEXT NOT NULL,
    "pgId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PgFloor_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PgRoom" (
    "id" TEXT NOT NULL,
    "pgId" TEXT NOT NULL,
    "floorId" TEXT NOT NULL,
    "roomNo" TEXT NOT NULL,
    "sharing" INTEGER NOT NULL,
    "rent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PgRoom_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PgBed" (
    "id" TEXT NOT NULL,
    "pgId" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PgBed_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PgTenant" (
    "id" TEXT NOT NULL,
    "pgId" TEXT NOT NULL,
    "bedId" TEXT,
    "roomNo" TEXT,
    "bedLabel" TEXT,
    "userId" TEXT,
    "linkedAt" TIMESTAMP(3),
    "declinedUserId" TEXT,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "photo" TEXT,
    "idType" TEXT,
    "idNumberMasked" TEXT,
    "idProofs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "emergencyName" TEXT,
    "emergencyPhone" TEXT,
    "joinDate" TIMESTAMP(3) NOT NULL,
    "rent" DOUBLE PRECISION NOT NULL,
    "deposit" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "dueDay" INTEGER NOT NULL DEFAULT 5,
    "status" TEXT NOT NULL DEFAULT 'active',
    "noticeDate" TIMESTAMP(3),
    "lastDay" TIMESTAMP(3),
    "exitDate" TIMESTAMP(3),
    "exitReason" TEXT,
    "depositRefund" DOUBLE PRECISION,
    "settlementDue" DOUBLE PRECISION,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PgTenant_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PgAttendance" (
    "id" TEXT NOT NULL,
    "pgId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "markedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PgAttendance_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PgRentDue" (
    "id" TEXT NOT NULL,
    "pgId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "slot" TEXT NOT NULL DEFAULT 'rent',
    "title" TEXT,
    "note" TEXT,
    "amount" DOUBLE PRECISION NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "paidAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PgRentDue_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PgPayment" (
    "id" TEXT NOT NULL,
    "pgId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "dueId" TEXT,
    "amount" DOUBLE PRECISION NOT NULL,
    "method" TEXT NOT NULL,
    "paidOn" TIMESTAMP(3) NOT NULL,
    "receiptNo" TEXT,
    "note" TEXT,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PgPayment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PgExpense" (
    "id" TEXT NOT NULL,
    "pgId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "spentOn" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PgExpense_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PgComplaint" (
    "id" TEXT NOT NULL,
    "pgId" TEXT NOT NULL,
    "tenantId" TEXT,
    "roomNo" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "raisedBy" TEXT NOT NULL DEFAULT 'owner',
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PgComplaint_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PgVisitor" (
    "id" TEXT NOT NULL,
    "pgId" TEXT NOT NULL,
    "tenantId" TEXT,
    "guestName" TEXT NOT NULL,
    "guestPhone" TEXT,
    "purpose" TEXT,
    "roomNo" TEXT,
    "inTime" TIMESTAMP(3) NOT NULL,
    "outTime" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PgVisitor_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PgAgreement" (
    "id" TEXT NOT NULL,
    "pgId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "rent" DOUBLE PRECISION NOT NULL,
    "deposit" DOUBLE PRECISION NOT NULL,
    "dueDay" INTEGER NOT NULL,
    "noticeDays" INTEGER NOT NULL DEFAULT 30,
    "lockInMonths" INTEGER NOT NULL DEFAULT 0,
    "terms" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'sent',
    "acceptedAt" TIMESTAMP(3),
    "acceptedName" TEXT,
    "documents" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PgAgreement_pkey" PRIMARY KEY ("id")
);

-- Columns added after the first version of this file (for upgraded tables).
ALTER TABLE "PgTenant" ADD COLUMN IF NOT EXISTS "linkedAt" TIMESTAMP(3);
ALTER TABLE "PgTenant" ADD COLUMN IF NOT EXISTS "declinedUserId" TEXT;
ALTER TABLE "PgTenant" ADD COLUMN IF NOT EXISTS "idProofs" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "PgRentDue" ADD COLUMN IF NOT EXISTS "slot" TEXT NOT NULL DEFAULT 'rent';
ALTER TABLE "PgRentDue" ADD COLUMN IF NOT EXISTS "title" TEXT;
ALTER TABLE "PgRentDue" ADD COLUMN IF NOT EXISTS "note" TEXT;
-- A month can now hold extra charges beside its rent.
DROP INDEX IF EXISTS "PgRentDue_tenantId_month_key";
-- The PG's own terms and conditions.
ALTER TABLE "PgHostel" ADD COLUMN IF NOT EXISTS "terms" TEXT;
ALTER TABLE "PgHostel" ADD COLUMN IF NOT EXISTS "termsUpdatedAt" TIMESTAMP(3);
-- A bed given to a guest for their stay.
ALTER TABLE "PgVisitor" ADD COLUMN IF NOT EXISTS "bedId" TEXT;
ALTER TABLE "PgVisitor" ADD COLUMN IF NOT EXISTS "bedLabel" TEXT;
-- Signatures drawn on the phone, and the tenant's live photo.
ALTER TABLE "PgAgreement" ADD COLUMN IF NOT EXISTS "ownerSign" TEXT;
ALTER TABLE "PgAgreement" ADD COLUMN IF NOT EXISTS "ownerSignedAt" TIMESTAMP(3);
ALTER TABLE "PgAgreement" ADD COLUMN IF NOT EXISTS "tenantSign" TEXT;
ALTER TABLE "PgAgreement" ADD COLUMN IF NOT EXISTS "tenantPhoto" TEXT;
ALTER TABLE "PgAgreement" ADD COLUMN IF NOT EXISTS "acceptedVia" TEXT;
-- Signatures on the PG's terms and conditions: the owner's, and each tenant's
-- with the version of the terms they signed.
ALTER TABLE "PgHostel" ADD COLUMN IF NOT EXISTS "termsOwnerSign" TEXT;
ALTER TABLE "PgHostel" ADD COLUMN IF NOT EXISTS "termsOwnerSignedAt" TIMESTAMP(3);
ALTER TABLE "PgTenant" ADD COLUMN IF NOT EXISTS "termsSign" TEXT;
ALTER TABLE "PgTenant" ADD COLUMN IF NOT EXISTS "termsSignedAt" TIMESTAMP(3);
ALTER TABLE "PgTenant" ADD COLUMN IF NOT EXISTS "termsSignedFor" TIMESTAMP(3);
ALTER TABLE "PgTenant" ADD COLUMN IF NOT EXISTS "termsSignedVia" TEXT;
ALTER TABLE "PgTenant" ADD COLUMN IF NOT EXISTS "termsPhoto" TEXT;

-- -----------------------------------------------------------------------------
-- 4. Indexes
-- -----------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS "PgFloor_pgId_number_key" ON "PgFloor"("pgId", "number");
CREATE INDEX IF NOT EXISTS "PgRoom_floorId_idx" ON "PgRoom"("floorId");
CREATE UNIQUE INDEX IF NOT EXISTS "PgRoom_pgId_roomNo_key" ON "PgRoom"("pgId", "roomNo");
CREATE INDEX IF NOT EXISTS "PgBed_pgId_idx" ON "PgBed"("pgId");
CREATE UNIQUE INDEX IF NOT EXISTS "PgBed_roomId_label_key" ON "PgBed"("roomId", "label");
CREATE INDEX IF NOT EXISTS "PgTenant_pgId_status_idx" ON "PgTenant"("pgId", "status");
CREATE INDEX IF NOT EXISTS "PgTenant_bedId_idx" ON "PgTenant"("bedId");
CREATE INDEX IF NOT EXISTS "PgTenant_phone_idx" ON "PgTenant"("phone");
CREATE INDEX IF NOT EXISTS "PgTenant_userId_idx" ON "PgTenant"("userId");
CREATE INDEX IF NOT EXISTS "PgAttendance_pgId_date_idx" ON "PgAttendance"("pgId", "date");
CREATE UNIQUE INDEX IF NOT EXISTS "PgAttendance_tenantId_date_key" ON "PgAttendance"("tenantId", "date");
CREATE INDEX IF NOT EXISTS "PgRentDue_pgId_month_idx" ON "PgRentDue"("pgId", "month");
CREATE UNIQUE INDEX IF NOT EXISTS "PgRentDue_tenantId_month_slot_key" ON "PgRentDue"("tenantId", "month", "slot");
CREATE INDEX IF NOT EXISTS "PgPayment_pgId_paidOn_idx" ON "PgPayment"("pgId", "paidOn");
CREATE INDEX IF NOT EXISTS "PgPayment_tenantId_idx" ON "PgPayment"("tenantId");
CREATE INDEX IF NOT EXISTS "PgExpense_pgId_spentOn_idx" ON "PgExpense"("pgId", "spentOn");
CREATE INDEX IF NOT EXISTS "PgComplaint_pgId_status_idx" ON "PgComplaint"("pgId", "status");
CREATE INDEX IF NOT EXISTS "PgVisitor_pgId_inTime_idx" ON "PgVisitor"("pgId", "inTime");
CREATE INDEX IF NOT EXISTS "PgVisitor_bedId_idx" ON "PgVisitor"("bedId");
CREATE INDEX IF NOT EXISTS "PgAgreement_tenantId_idx" ON "PgAgreement"("tenantId");
CREATE INDEX IF NOT EXISTS "PgAgreement_pgId_idx" ON "PgAgreement"("pgId");

-- -----------------------------------------------------------------------------
-- 5. Foreign keys
-- -----------------------------------------------------------------------------
DO $$ BEGIN ALTER TABLE "PgFloor" ADD CONSTRAINT "PgFloor_pgId_fkey" FOREIGN KEY ("pgId") REFERENCES "PgHostel"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgRoom" ADD CONSTRAINT "PgRoom_pgId_fkey" FOREIGN KEY ("pgId") REFERENCES "PgHostel"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgRoom" ADD CONSTRAINT "PgRoom_floorId_fkey" FOREIGN KEY ("floorId") REFERENCES "PgFloor"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgBed" ADD CONSTRAINT "PgBed_pgId_fkey" FOREIGN KEY ("pgId") REFERENCES "PgHostel"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgBed" ADD CONSTRAINT "PgBed_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "PgRoom"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgTenant" ADD CONSTRAINT "PgTenant_pgId_fkey" FOREIGN KEY ("pgId") REFERENCES "PgHostel"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgTenant" ADD CONSTRAINT "PgTenant_bedId_fkey" FOREIGN KEY ("bedId") REFERENCES "PgBed"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgAttendance" ADD CONSTRAINT "PgAttendance_pgId_fkey" FOREIGN KEY ("pgId") REFERENCES "PgHostel"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgAttendance" ADD CONSTRAINT "PgAttendance_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "PgTenant"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgRentDue" ADD CONSTRAINT "PgRentDue_pgId_fkey" FOREIGN KEY ("pgId") REFERENCES "PgHostel"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgRentDue" ADD CONSTRAINT "PgRentDue_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "PgTenant"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgPayment" ADD CONSTRAINT "PgPayment_pgId_fkey" FOREIGN KEY ("pgId") REFERENCES "PgHostel"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgPayment" ADD CONSTRAINT "PgPayment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "PgTenant"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgPayment" ADD CONSTRAINT "PgPayment_dueId_fkey" FOREIGN KEY ("dueId") REFERENCES "PgRentDue"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgExpense" ADD CONSTRAINT "PgExpense_pgId_fkey" FOREIGN KEY ("pgId") REFERENCES "PgHostel"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgComplaint" ADD CONSTRAINT "PgComplaint_pgId_fkey" FOREIGN KEY ("pgId") REFERENCES "PgHostel"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgComplaint" ADD CONSTRAINT "PgComplaint_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "PgTenant"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgVisitor" ADD CONSTRAINT "PgVisitor_pgId_fkey" FOREIGN KEY ("pgId") REFERENCES "PgHostel"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgVisitor" ADD CONSTRAINT "PgVisitor_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "PgTenant"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgVisitor" ADD CONSTRAINT "PgVisitor_bedId_fkey" FOREIGN KEY ("bedId") REFERENCES "PgBed"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgAgreement" ADD CONSTRAINT "PgAgreement_pgId_fkey" FOREIGN KEY ("pgId") REFERENCES "PgHostel"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgAgreement" ADD CONSTRAINT "PgAgreement_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "PgTenant"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- -----------------------------------------------------------------------------
-- 6. Closed to the public Supabase key (the backend connects as the tables'
--    owner, which Row Level Security does not restrict).
-- -----------------------------------------------------------------------------
ALTER TABLE "PgHostel" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PgFloor" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PgRoom" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PgBed" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PgTenant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PgAttendance" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PgRentDue" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PgPayment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PgExpense" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PgComplaint" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PgVisitor" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PgAgreement" ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 7. PG Management plans (2026-12-04): plans admin sells to PG owners (paid
--    in the app), each PG's subscriptions, and the free trial.
--    Additive: nothing existing is changed or removed.
-- -----------------------------------------------------------------------------
ALTER TABLE "PgHostel" ADD COLUMN IF NOT EXISTS "trialEndsAt" TIMESTAMP(3);
ALTER TABLE "PgHostel" ADD COLUMN IF NOT EXISTS "trialRemindedAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "PgPlan" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price" DOUBLE PRECISION NOT NULL,
    "durationDays" INTEGER NOT NULL,
    "maxTenants" INTEGER,
    "maxRooms" INTEGER,
    "maxBeds" INTEGER,
    "features" JSONB NOT NULL DEFAULT '{}',
    "color" TEXT NOT NULL DEFAULT '#1D4ED8',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PgPlan_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PgSubscription" (
    "id" TEXT NOT NULL,
    "pgId" TEXT NOT NULL,
    "planId" TEXT,
    "planName" TEXT NOT NULL,
    "maxTenants" INTEGER,
    "maxRooms" INTEGER,
    "maxBeds" INTEGER,
    "features" JSONB NOT NULL DEFAULT '{}',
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
    "cancelledAt" TIMESTAMP(3),
    "note" TEXT,
    "remindedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PgSubscription_pkey" PRIMARY KEY ("id")
);



CREATE INDEX IF NOT EXISTS "PgPlan_active_sortOrder_idx" ON "PgPlan"("active", "sortOrder");
CREATE UNIQUE INDEX IF NOT EXISTS "PgSubscription_paymentId_key" ON "PgSubscription"("paymentId");
CREATE INDEX IF NOT EXISTS "PgSubscription_pgId_endsAt_idx" ON "PgSubscription"("pgId", "endsAt");
CREATE INDEX IF NOT EXISTS "PgSubscription_planId_idx" ON "PgSubscription"("planId");

DO $$ BEGIN ALTER TABLE "PgSubscription" ADD CONSTRAINT "PgSubscription_pgId_fkey" FOREIGN KEY ("pgId") REFERENCES "PgHostel"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PgSubscription" ADD CONSTRAINT "PgSubscription_planId_fkey" FOREIGN KEY ("planId") REFERENCES "PgPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "PgPlan" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PgSubscription" ENABLE ROW LEVEL SECURITY;

-- PGs already approved start their free trial now (30 days, the default), so
-- nothing stops working for them on the day plans go live.
UPDATE "PgHostel" SET "trialEndsAt" = CURRENT_TIMESTAMP + INTERVAL '30 days'
 WHERE "approvalStatus" = 'approved' AND "trialEndsAt" IS NULL;


COMMIT;
