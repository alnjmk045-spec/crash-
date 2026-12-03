-- Offers page (display-only promos) + avatar frame equip column.

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "equippedFrame" TEXT;

CREATE TABLE IF NOT EXISTS "Offer" (
    "id" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT,
    "description" TEXT NOT NULL DEFAULT '',
    "perkAr" TEXT NOT NULL DEFAULT '',
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Offer_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Offer_active_endsAt_idx" ON "Offer"("active", "endsAt");
