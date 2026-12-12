-- Titles show on the profile, so the equipped title needs a column of its own.
ALTER TABLE "User" ADD COLUMN "equippedTitle" TEXT;

-- Three cosmetics in the points store, priced in points and payable from the
-- reward balance the wheel pays into. Idempotent: re-running adds nothing.
-- Prices are the owner's proposal (500 / 1,000 / 2,000) and each is a row he can
-- change from the admin without a deploy.
INSERT INTO "StoreItem" ("id", "code", "kind", "nameAr", "description", "pricePoints", "minTier", "vipDays", "vipTier", "emoji", "gradient", "stock", "soldCount", "active", "sortOrder", "createdAt")
VALUES
  ('si_royal_frame_2026', 'royal', 'FRAME', 'إطار ملكي', 'إطار دهبي بيتعرض حوالين صورتك في كل مكان.', 500, NULL, 0, NULL, '👑', NULL, NULL, 0, true, 10, CURRENT_TIMESTAMP),
  ('si_royal_avatar_2026', 'avatar-royal', 'AVATAR', 'صورة ملكية', 'صورة شخصية جاهزة تختارها من المتجر.', 1000, NULL, 0, NULL, '🖼️', NULL, NULL, 0, true, 20, CURRENT_TIMESTAMP),
  ('si_veteran_title_2026', 'veteran', 'TITLE', 'لقب مخضرم', 'لقب بيظهر جنب اسمك على بروفايلك.', 2000, NULL, 0, NULL, '🎖️', NULL, NULL, 0, true, 30, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;
