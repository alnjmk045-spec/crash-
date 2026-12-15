-- The cosmetic anchors: a frame at 500 and an avatar at 1,000, both paid from
-- the reward wallet the wheel pays into. The title anchor at 2,000 already
-- exists as the veteran title, so it is not duplicated here.
--
-- The insert in 20270102060000 used codes ('royal', 'avatar-royal', 'veteran')
-- that this catalog already had at other prices, so ON CONFLICT skipped all
-- three and nothing appeared at these prices. These codes are their own, so
-- they cannot be skipped, and no existing price is touched.
INSERT INTO "StoreItem" ("id", "code", "kind", "nameAr", "description", "pricePoints", "minTier", "vipDays", "vipTier", "emoji", "gradient", "stock", "soldCount", "active", "sortOrder", "createdAt")
VALUES
  ('si_anchor_frame_2026', 'anchor-frame', 'FRAME', 'إطار البداية', 'إطار بيتعرض حوالين صورتك، وأرخص طريقة تبدأ بيها.', 500, NULL, 0, NULL, '🔰', NULL, NULL, 0, true, 5, CURRENT_TIMESTAMP),
  ('si_anchor_avatar_2026', 'anchor-avatar', 'AVATAR', 'صورة البداية', 'صورة شخصية جاهزة تختارها من المتجر.', 1000, NULL, 0, NULL, '🖼️', NULL, NULL, 0, true, 15, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;
