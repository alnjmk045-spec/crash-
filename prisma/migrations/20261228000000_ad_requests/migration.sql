-- Self-serve sponsored ads from outside businesses. Payment is collected
-- manually (root marks it paid); no gateway is involved.
DO $$ BEGIN
    CREATE TYPE "AdRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'PAID', 'ENDED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "AdRequest" (
    "id" TEXT NOT NULL,
    "business" TEXT NOT NULL,
    "contactName" TEXT NOT NULL,
    "contactPhone" TEXT NOT NULL,
    "contactEmail" TEXT,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "imageUrl" TEXT,
    "linkUrl" TEXT NOT NULL,
    "budgetEgp" INTEGER NOT NULL,
    "days" INTEGER NOT NULL DEFAULT 7,
    "status" "AdRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewNote" TEXT,
    "paidAt" TIMESTAMP(3),
    "views" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AdRequest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "AdRequest_status_createdAt_idx" ON "AdRequest"("status", "createdAt");
