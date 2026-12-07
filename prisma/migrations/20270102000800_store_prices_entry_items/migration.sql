-- Points store: every cosmetic stays under the 5,000-point cash-out floor so an
-- item never competes with withdrawing. VIP passes are subscriptions and are not touched.
-- Plus three starter items under 500 points. Catalogue rows only.
UPDATE "StoreItem" SET "pricePoints" = 4800 WHERE "code" = 'relic';
UPDATE "StoreItem" SET "pricePoints" = 4600 WHERE "code" = 'entry-goldburst';
UPDATE "StoreItem" SET "pricePoints" = 4400 WHERE "code" = 'theme-desert';
UPDATE "StoreItem" SET "pricePoints" = 3900 WHERE "code" = 'badge-diamond';
UPDATE "StoreItem" SET "pricePoints" = 3700 WHERE "code" = 'banner-citadel';
UPDATE "StoreItem" SET "pricePoints" = 3500 WHERE "code" = 'inferno';
UPDATE "StoreItem" SET "pricePoints" = 3300 WHERE "code" = 'avatar-sultan';
UPDATE "StoreItem" SET "pricePoints" = 3000 WHERE "code" = 'name-royal';

INSERT INTO "StoreItem" ("id", "code", "kind", "nameAr", "description", "pricePoints", "minTier", "vipDays", "vipTier", "emoji", "gradient", "active", "sortOrder") VALUES
  ('sti_badge_starter', 'badge-starter', 'BADGE', 'شارة البداية',  'أول شارة ليك. نجمة ذهبية على ميدالية سودا.',  250, NULL, 0, NULL, NULL, NULL, true, 99),
  ('sti_name_silver',   'name-silver',   'TITLE', 'اسم فضي',       'اسمك بخامة فضة مصقولة.',                        350, NULL, 0, NULL, NULL, NULL, true, 139),
  ('sti_frame_steel',   'steel',         'FRAME', 'إطار الفولاذ',  'حلقة فولاذ داكنة بمسامير ذهبية صغيرة.',         450, NULL, 0, NULL, NULL, NULL, true, 9)
ON CONFLICT ("code") DO NOTHING;
