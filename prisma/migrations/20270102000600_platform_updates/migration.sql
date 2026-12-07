-- News and updates the platform writes into, so the page is never empty.
CREATE TABLE "PlatformUpdate" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "bodyAr" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'UPDATE',
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlatformUpdate_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PlatformUpdate_slug_key" ON "PlatformUpdate"("slug");
CREATE INDEX "PlatformUpdate_publishedAt_idx" ON "PlatformUpdate"("publishedAt");

INSERT INTO "PlatformUpdate" ("id", "slug", "titleAr", "bodyAr", "category", "pinned", "publishedAt") VALUES
  ('upd_store', 'points-store', 'متجر النقاط فتح', 'بقيت تقدر تشتري إطارات وصور وباقات VIP بالنقاط من غير ما تدفع فلوس. فيه قطع محدودة الكمية بسعر ثابت، وأول ما تخلص مش بترجع تاني. كل حاجة بتتسجل في رصيدك ومتقدر تجهّزها من «متجري».', 'UPDATE', true, CURRENT_TIMESTAMP - INTERVAL '6 hours'),
  ('upd_clubs', 'clubs-launch', 'نوادي فورتريس', 'النوادي بقت متاحة: أي حد يقدر يفتح نادي خاص بيه، يحدد اشتراك شهري بالنقاط، وياخد نصيبه من كل اشتراك. المنصة بتاخد 20% والباقي لصاحب النادي. أول نادي على المنصة «نادي فورتريس الذهبي».', 'UPDATE', false, CURRENT_TIMESTAMP - INTERVAL '5 hours'),
  ('upd_partner', 'partner-programme', 'برنامج الشركاء', 'شارك لينكك واكسب من كل عضو يجي منه: 10% من المستوى الأول، 3% من التاني، و1% من التالت. الأرباح بتنزل نقاط، وفيه سقف شهري لكل شريك عشان ما يبقاش فيه التزام مفتوح.', 'UPDATE', false, CURRENT_TIMESTAMP - INTERVAL '4 hours'),
  ('upd_affiliate', 'affiliate-links', 'لينكات منتجات', 'من صفحة «لينكات المنتجات» تختار منتج من برامج الشركاء وتاخد لينك باسمك. كل زيارة بتتحسب، والنقاط بتنزل بعد ما الشريك يأكد التحويل. الزيارة لوحدها مش بتدفع.', 'UPDATE', false, CURRENT_TIMESTAMP - INTERVAL '2 hours'),
  ('upd_verify', 'paid-verification', 'الشارة الزرقاء', 'التوثيق بقى برسوم نقاط، والإدارة لسه هي اللي بتقرر. لو الطلب اترفض، الرسوم بترجع لحسابك كاملة.', 'UPDATE', false, CURRENT_TIMESTAMP - INTERVAL '1 hours')
ON CONFLICT ("slug") DO NOTHING;
