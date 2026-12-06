-- Money surfaces: the points store, the partner/agent program, white-label leads.
--
-- Additive only. Nothing here reads or writes WalletAccount, WalletEntry,
-- deposit/withdrawal requests or ClubAgent.balance. Points store items are
-- priced in points and nothing in this migration creates an EGP path.

ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'STORE_PURCHASE';
ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'STORE_REFUND';
ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'COMMISSION';

ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'PARTNER_REVIEW';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'COMMISSION_APPROVE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'COMMISSION_REVERSE';

CREATE TYPE "StoreItemKind" AS ENUM ('FRAME', 'BADGE', 'AVATAR', 'TITLE', 'VIP');
CREATE TYPE "PartnerStatus" AS ENUM ('APPLIED', 'ACTIVE', 'SUSPENDED');
CREATE TYPE "PartnerLevel" AS ENUM ('DIRECTOR', 'MANAGER', 'AGENT');
CREATE TYPE "CommissionStatus" AS ENUM ('PENDING', 'APPROVED', 'REVERSED');

CREATE TABLE "StoreItem" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "kind" "StoreItemKind" NOT NULL,
    "nameAr" TEXT NOT NULL,
    "description" TEXT,
    "pricePoints" INTEGER NOT NULL,
    "minTier" "MembershipTier",
    "vipDays" INTEGER NOT NULL DEFAULT 0,
    "vipTier" "MembershipTier",
    "emoji" TEXT,
    "gradient" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StoreItem_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "StoreItem_code_key" ON "StoreItem"("code");
CREATE INDEX "StoreItem_kind_active_idx" ON "StoreItem"("kind", "active");

CREATE TABLE "UserItem" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "pricePaid" INTEGER NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'POINTS',
    "acquiredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "UserItem_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "UserItem_userId_itemId_key" ON "UserItem"("userId", "itemId");
CREATE INDEX "UserItem_userId_acquiredAt_idx" ON "UserItem"("userId", "acquiredAt");
ALTER TABLE "UserItem" ADD CONSTRAINT "UserItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UserItem" ADD CONSTRAINT "UserItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "StoreItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Partner" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "level" "PartnerLevel" NOT NULL DEFAULT 'AGENT',
    "parentId" TEXT,
    "status" "PartnerStatus" NOT NULL DEFAULT 'APPLIED',
    "note" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Partner_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Partner_userId_key" ON "Partner"("userId");
CREATE UNIQUE INDEX "Partner_code_key" ON "Partner"("code");
CREATE INDEX "Partner_parentId_status_idx" ON "Partner"("parentId", "status");
CREATE INDEX "Partner_status_createdAt_idx" ON "Partner"("status", "createdAt");
ALTER TABLE "Partner" ADD CONSTRAINT "Partner_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Partner" ADD CONSTRAINT "Partner_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "PartnerClick" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "path" TEXT,
    "ipHash" TEXT,
    "uaHash" TEXT,
    "convertedUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PartnerClick_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PartnerClick_convertedUserId_key" ON "PartnerClick"("convertedUserId");
CREATE INDEX "PartnerClick_partnerId_createdAt_idx" ON "PartnerClick"("partnerId", "createdAt");
CREATE INDEX "PartnerClick_code_createdAt_idx" ON "PartnerClick"("code", "createdAt");
ALTER TABLE "PartnerClick" ADD CONSTRAINT "PartnerClick_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CommissionEntry" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "sourceUserId" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "basisPoints" INTEGER NOT NULL,
    "rateBps" INTEGER NOT NULL,
    "amountPoints" INTEGER NOT NULL,
    "status" "CommissionStatus" NOT NULL DEFAULT 'PENDING',
    "dedupeKey" TEXT NOT NULL,
    "refType" TEXT,
    "refId" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedAt" TIMESTAMP(3),
    CONSTRAINT "CommissionEntry_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CommissionEntry_dedupeKey_key" ON "CommissionEntry"("dedupeKey");
CREATE INDEX "CommissionEntry_partnerId_status_createdAt_idx" ON "CommissionEntry"("partnerId", "status", "createdAt");
CREATE INDEX "CommissionEntry_sourceUserId_idx" ON "CommissionEntry"("sourceUserId");
CREATE INDEX "CommissionEntry_status_createdAt_idx" ON "CommissionEntry"("status", "createdAt");
ALTER TABLE "CommissionEntry" ADD CONSTRAINT "CommissionEntry_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "WhiteLabelLead" (
    "id" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "ownerName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "country" TEXT,
    "members" TEXT,
    "plan" TEXT,
    "message" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WhiteLabelLead_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "WhiteLabelLead_status_createdAt_idx" ON "WhiteLabelLead"("status", "createdAt");

-- Starter catalog. Points only; every price is a whole number of points.
INSERT INTO "StoreItem" ("id", "code", "kind", "nameAr", "description", "pricePoints", "minTier", "vipDays", "vipTier", "emoji", "gradient", "active", "sortOrder") VALUES
  ('sti_obsidian',   'obsidian',      'FRAME',  'إطار أوبسيديان',   'إطار أسود بلمعة ذهبية، بيظهر حوالين صورتك في كل مكان.', 1200, NULL,   0, NULL,   '🖤', 'from-zinc-800 via-amber-500 to-zinc-900', true, 10),
  ('sti_aurora',     'aurora',        'FRAME',  'إطار أورورا',      'تدرّج بنفسجي وأخضر متحرك، للي بيحب يبان.',              2600, NULL,   0, NULL,   '🌌', 'from-fuchsia-500 via-violet-500 to-emerald-400', true, 20),
  ('sti_royal',      'royal',         'FRAME',  'إطار رويال',       'إطار ذهبي ملكي، لأعضاء برو وإيليت فقط.',                 4000, 'PRO',  0, NULL,   '👑', 'from-amber-300 via-yellow-500 to-amber-700', true, 30),
  ('sti_av_pharaoh', 'avatar-pharaoh','AVATAR', 'صورة فرعون',       'صورة شخصية بتصميم فرعوني ذهبي.',                        1800, NULL,   0, NULL,   '🏺', 'from-amber-600 via-amber-400 to-yellow-200', true, 40),
  ('sti_av_neon',    'avatar-neon',   'AVATAR', 'صورة نيون',        'صورة شخصية بنيون بنفسجي.',                              1500, NULL,   0, NULL,   '💜', 'from-violet-600 via-fuchsia-500 to-cyan-400', true, 50),
  ('sti_av_royal',   'avatar-royal',  'AVATAR', 'صورة التاج',       'صورة شخصية بتاج ذهبي، لأعضاء إيليت.',                    3000, 'ELITE', 0, NULL,  '🤴', 'from-yellow-300 via-amber-500 to-amber-800', true, 60),
  ('sti_vip_pro',    'vip-pro-week',  'VIP',    'أسبوع برو',        'سبعة أيام عضوية برو: مضاعف نقاط، إطارات حصرية، دعم أسرع.', 3500, NULL,   7, 'PRO',   '⚡', 'from-sky-500 via-cyan-400 to-blue-600', true, 70),
  ('sti_vip_elite',  'vip-elite-week','VIP',    'أسبوع إيليت',      'سبعة أيام عضوية إيليت: أعلى مضاعف وإطارات إيليت الحصرية.', 9000, 'PRO', 7, 'ELITE', '💎', 'from-amber-300 via-yellow-500 to-amber-700', true, 80)
ON CONFLICT ("code") DO NOTHING;
