# خطة: شارات التحقق + توثيق الحسابات + إظهار/إخفاء المتابعين

## 1. الداتابيز
- [x] `User.verifiedAt`, `User.verificationNote`
- [x] `Profile.followersVisible` (زر مفتوح/مقفول)
- [x] `VerificationRequest` model + `VerificationStatus` enum
- [x] `prisma db push`

## 2. الشارات
- [x] `src/lib/badges.ts` — حساب الشارات من isRoot/role/verified
- [x] `src/components/UserBadges.tsx` — شارة تحقق زرقاء + تاج المالك + درع الأدمن

## 3. عرض الشارات
- [x] صفحة الملف `/u/[username]`
- [x] `FollowList` (قائمة المتابعين)
- [x] `/api/users/[username]` + `/api/auth/me` يرجّعوا الحقول

## 4. إظهار/إخفاء المتابعين
- [x] `Profile.followersVisible` + احترامه في صفحة الملف وصفحة المتابعين
- [x] toggle في `/settings`

## 5. طلب التوثيق
- [x] `/api/verification` (GET/POST)
- [x] كارت في `/settings` لتقديم الطلب

## 6. لوحة التحكم
- [x] `/api/admin/verifications` GET/POST
- [x] `/admin/verifications` صفحة المراجعة + لينك في القائمة
- [x] زر توثيق/إلغاء في `/admin/users`

## 7. تفعيل حساب المالك
- [x] verified=true + verifiedAt للمالك

## 8. التحقق والنشر
- [x] tsc + build + commit + push + deploy + اختبار لايف
