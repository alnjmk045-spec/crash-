-- Points store: a fuller cosmetics collection. Catalogue rows only; no change to
-- purchase rules, the ledger or any money path. Points prices, fixed, no randomness.
INSERT INTO "StoreItem" ("id", "code", "kind", "nameAr", "description", "pricePoints", "minTier", "vipDays", "vipTier", "emoji", "gradient", "active", "sortOrder") VALUES
  ('sti_frame_emerald',  'emerald',          'FRAME',  'إطار الزمرد',        'حلقة من الزمرد المصقول بحواف ذهبية رفيعة.',                    1900, NULL, 0, NULL, NULL, NULL, true, 11),
  ('sti_frame_inferno',  'inferno',          'FRAME',  'إطار الجحيم',        'لهب قرمزي بيلف حوالين صورتك على حديد أسود.',                   5500, NULL, 0, NULL, NULL, NULL, true, 31),
  ('sti_av_falcon',      'avatar-falcon',    'AVATAR', 'صورة الصقر',         'صقر حورس الذهبي بنظرة حادة.',                                  2200, NULL, 0, NULL, NULL, NULL, true, 41),
  ('sti_av_sultan',      'avatar-sultan',    'AVATAR', 'صورة السلطان',       'سلطان بعمامة سودا وياقوتة حمرا.',                              5200, NULL, 0, NULL, NULL, NULL, true, 61),
  ('sti_av_phantom',     'avatar-phantom',   'AVATAR', 'صورة الشبح',         'شبح بقناع ذهبي وعيون كهرمانية.',                               2400, NULL, 0, NULL, NULL, NULL, true, 51),
  ('sti_badge_lion',     'badge-lion',       'BADGE',  'شارة الأسد',         'ميدالية سودا بأسد ذهبي منقوش.',                                900,  NULL, 0, NULL, NULL, NULL, true, 100),
  ('sti_badge_shield',   'badge-shield',     'BADGE',  'شارة الدرع الملكي',  'درع ياقوتي أزرق فوقه تاج.',                                    2800, NULL, 0, NULL, NULL, NULL, true, 101),
  ('sti_badge_diamond',  'badge-diamond',    'BADGE',  'شارة الألماسة',      'ألماسة كبيرة على ميدالية أرجوانية بإكليل ذهبي.',               6500, NULL, 0, NULL, NULL, NULL, true, 102),
  ('sti_banner_dunes',   'banner-dunes',     'BADGE',  'بنر كثبان الذهب',    'كثبان رمل ذهبية وقت الغروب.',                                  1400, NULL, 0, NULL, NULL, NULL, true, 110),
  ('sti_banner_nile',    'banner-nile',      'BADGE',  'بنر ليل النيل',      'مركب شراعي على النيل تحت القمر.',                              3000, NULL, 0, NULL, NULL, NULL, true, 111),
  ('sti_banner_citadel', 'banner-citadel',   'BADGE',  'بنر القلعة',         'قلعة مضيئة على جبل تحت سما عاصفة.',                            6000, NULL, 0, NULL, NULL, NULL, true, 112),
  ('sti_chat_goldrain',  'chat-goldrain',    'BADGE',  'تأثير المطر الذهبي', 'عملات ذهبية بتنزل حوالين رسايلك.',                             2000, NULL, 0, NULL, NULL, NULL, true, 120),
  ('sti_chat_embers',    'chat-embers',      'BADGE',  'تأثير الجمر',        'شرار وجمر متوهج حوالين فقاعة الشات.',                          3800, NULL, 0, NULL, NULL, NULL, true, 121),
  ('sti_entry_smoke',    'entry-smoke',      'BADGE',  'دخول الدخان',        'دخان أسود بينفتح وانت داخل.',                                  1500, NULL, 0, NULL, NULL, NULL, true, 130),
  ('sti_entry_lightning','entry-lightning',  'BADGE',  'دخول البرق',         'صواعق زرقا بتضرب المسرح عند دخولك.',                           2600, NULL, 0, NULL, NULL, NULL, true, 131),
  ('sti_entry_goldburst','entry-goldburst',  'BADGE',  'دخول الانفجار الذهبي','انفجار ضوء وغبار ذهبي. أندر تأثير دخول.',                      7500, NULL, 0, NULL, NULL, NULL, true, 132),
  ('sti_name_gold',      'name-gold',        'TITLE',  'اسم ذهبي',           'اسمك بخامة ذهب مصقول.',                                        1100, NULL, 0, NULL, NULL, NULL, true, 140),
  ('sti_name_royal',     'name-royal',       'TITLE',  'اسم ملكي متوهج',     'خط أرجواني وذهبي بزخارف ملكية.',                               4500, NULL, 0, NULL, NULL, NULL, true, 141),
  ('sti_theme_midnight', 'theme-midnight',   'BADGE',  'ثيم منتصف الليل',    'أزرق ليلي هادي بلمسات ذهبية.',                                 2500, NULL, 0, NULL, NULL, NULL, true, 150),
  ('sti_theme_desert',   'theme-desert',     'BADGE',  'ثيم الصحراء الذهبية','أهرامات وشمس متوهجة على أسود. الأغلى في الثيمات.',             8000, NULL, 0, NULL, NULL, NULL, true, 151)
ON CONFLICT ("code") DO NOTHING;
