-- Limited-stock rare items in the points store.
--
-- Rare items are sold at a fixed points price with a hard cap on units. There
-- is no randomness and no bid: a member sees the price and the remaining units
-- and either buys one or does not. Points only.

ALTER TABLE "StoreItem" ADD COLUMN IF NOT EXISTS "stock" INTEGER;
ALTER TABLE "StoreItem" ADD COLUMN IF NOT EXISTS "soldCount" INTEGER NOT NULL DEFAULT 0;

INSERT INTO "StoreItem" ("id", "code", "kind", "nameAr", "description", "pricePoints", "minTier", "vipDays", "vipTier", "emoji", "gradient", "stock", "soldCount", "active", "sortOrder") VALUES
  ('sti_relic',       'relic',           'FRAME', 'إطار الأثر',      'إصدار محدود — 25 قطعة بس. سعر ثابت بالنقاط، ومش بيتكرر.',        7000, NULL,  0, NULL,    '🏺', 'from-amber-200 via-orange-500 to-rose-700', 25, 0, true, 15),
  ('sti_vip_elite_m', 'vip-elite-month', 'VIP',   'شهر إيليت',      'إصدار محدود — 10 باقات بس. شهر كامل إيليت بسعر ثابت بالنقاط.',  30000, 'PRO', 30, 'ELITE', '💠', 'from-amber-300 via-yellow-500 to-amber-700', 10, 0, true, 85)
ON CONFLICT ("code") DO NOTHING;
