# خطة: شارات التحقق + توثيق الحسابات + إظهار/إخفاء المتابعين

## 1. الداتابيز
- [ ] `User.verifiedAt`, `User.verificationNote`
- [ ] `Profile.followersVisible` (زر مفتوح/مقفول)
- [ ] `VerificationRequest` model + `VerificationStatus` enum
- [ ] `prisma db push`

## 2. الشارات
- [ ] `src/lib/badges.ts` — حساب الشارات من isRoot/role/verified
- [ ] `src/components/UserBadges.tsx` — شارة تحقق زرقاء + تاج المالك + درع الأدمن

## 3. عرض الشارات
- [ ] صفحة الملف `/u/[username]`
- [ ] `FollowList` (قائمة المتابعين)
- [ ] `/api/users/[username]` + `/api/auth/me` يرجّعوا الحقول

## 4. إظهار/إخفاء المتابعين
- [ ] `Profile.followersVisible` + احترامه في صفحة الملف وصفحة المتابعين
- [ ] toggle في `/settings`

## 5. طلب التوثيق
- [ ] `/api/verification` (GET/POST)
- [ ] كارت في `/settings` لتقديم الطلب

## 6. لوحة التحكم
- [ ] `/api/admin/verifications` GET/POST
- [ ] `/admin/verifications` صفحة المراجعة + لينك في القائمة
- [ ] زر توثيق/إلغاء في `/admin/users`

## 7. تفعيل حساب المالك
- [ ] verified=true + verifiedAt للمالك

## 8. التحقق والنشر
- [ ] tsc + build + commit + push + deploy + اختبار لايف
