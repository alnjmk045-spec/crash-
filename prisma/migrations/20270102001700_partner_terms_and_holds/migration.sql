-- Partner agreement clauses 5 and 6.
--
-- Clause 5: dated commission terms, so a cap or rate change applies from the
-- first day of the following month and accrual can read the version that was
-- in force when the points were earned.
--
-- Clause 6: a deterministic void list per member, and hold columns on the
-- commission ledger so a suspected row cannot be approved while the desk
-- looks at it.
CREATE TABLE "PartnerTermsVersion" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT,
    "ratesBps" INTEGER[],
    "monthlyCapPoints" INTEGER,
    "note" TEXT,
    "createdById" TEXT,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PartnerTermsVersion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CommissionVoid" (
    "id" TEXT NOT NULL,
    "sourceUserId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CommissionVoid_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CommissionVoid_sourceUserId_key" ON "CommissionVoid"("sourceUserId");
CREATE INDEX "CommissionVoid_createdAt_idx" ON "CommissionVoid"("createdAt");
CREATE INDEX "PartnerTermsVersion_partnerId_effectiveFrom_idx" ON "PartnerTermsVersion"("partnerId", "effectiveFrom");
CREATE INDEX "PartnerTermsVersion_effectiveFrom_idx" ON "PartnerTermsVersion"("effectiveFrom");

ALTER TABLE "PartnerTermsVersion" ADD CONSTRAINT "PartnerTermsVersion_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CommissionEntry" ADD COLUMN "holdReason" TEXT;
ALTER TABLE "CommissionEntry" ADD COLUMN "heldAt" TIMESTAMP(3);
ALTER TABLE "CommissionEntry" ADD COLUMN "holdResolvedAt" TIMESTAMP(3);
ALTER TABLE "CommissionEntry" ADD COLUMN "holdResolvedById" TEXT;
ALTER TABLE "CommissionEntry" ADD COLUMN "holdDecision" TEXT;
