-- Cap on the combined earn multiplier (paid membership × VIP ladder) applied to
-- redeemable points. Kareem's decision, 2026-12-04: put a ceiling on it.
-- Default ×2; root can change it from /admin/settings. Existing balances are
-- untouched — the cap only applies to earnings awarded after this.
INSERT INTO "Setting" ("key", "value", "updatedAt")
VALUES ('points.multiplierCap', '2'::jsonb, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
