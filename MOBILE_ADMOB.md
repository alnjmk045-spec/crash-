# دمج AdMob (إعلانات مقابل مكافأة) في FORTRESS

هذا الدليل يشرح ما تم تنفيذه في الكود، وما يجب عليك فعله في لوحة AdMob وفي Vercel
لتشغيل إعلانات المكافأة فعليًا.

| المعرّف | القيمة |
| --- | --- |
| App ID | `ca-app-pub-5883534617644283~1318334877` |
| Rewarded Ad Unit | `ca-app-pub-5883534617644283/9705246300` |
| Publisher ID | `pub-5883534617644283` |

---

## 1) لماذا يوجد تطبيق أندرويد في المستودع؟

حزمة **Google Mobile Ads SDK** تعمل داخل تطبيقات Android/iOS فقط، ولا تعمل داخل
موقع ويب. لذلك الموقع (Next.js) لا يستطيع عرض إعلان AdMob مباشرة.

الحل المُنفَّذ: **غلاف أندرويد رفيع** في `mobile/android` يفتح الموقع الرسمي داخل
WebView، ويعرض إعلان المكافأة عبر SDK الأصلي، ثم يُبلّغ الصفحة بالنتيجة.

```
المستخدم يضغط «شاهد الإعلان»
        │
        ▼
الموقع: POST /api/ads/rewarded  ──►  توكن موقّع (custom_data)
        │
        ▼
window.FortressAds.showRewarded(token)   ← جسر JS في تطبيق الأندرويد
        │
        ▼
AdMob SDK يعرض الإعلان ──► المستخدم يكمل الإعلان
        │
        ├──► onUserEarnedReward  ──► window.__fortressAdReward()  (تحديث الواجهة فقط)
        │
        └──► Google SSV ──► GET /api/ads/rewarded/ssv  (هنا تُضاف النقاط فعليًا)
```

**النقاط لا تُضاف أبدًا من المتصفح.** تُضاف فقط عندما يتصل خادم Google بعنوان
التحقق (SSV) بتوقيع RSA صحيح، ولكل `transaction_id` مرة واحدة فقط.

---

## 2) الملفات المضافة

| الملف | الوظيفة |
| --- | --- |
| `src/lib/admob.ts` | إعدادات AdMob + توقيع/تحقق توكن المكافأة (HMAC) |
| `src/lib/admob-ssv.ts` | تحقق توقيع Google عبر مفاتيح `verifier-keys.json` |
| `src/app/api/ads/rewarded/route.ts` | `GET` حالة اليوم، `POST` إصدار توكن |
| `src/app/api/ads/rewarded/ssv/route.ts` | استقبال مكافأة Google وإضافة النقاط |
| `src/app/app-ads.txt/route.ts` | ملف `app-ads.txt` المطلوب من AdMob |
| `src/components/RewardedAdCard.tsx` | بطاقة «شاهد إعلانًا واكسب نقاطًا» |
| `src/app/wallet/page.tsx` | إضافة البطاقة داخل تبويب النقاط |
| `prisma/schema.prisma` + migration | `PointsReason.AD_REWARDED` + جدول `AdRewardClaim` |
| `mobile/android/**` | تطبيق الأندرويد (WebView + AdMob Rewarded) |
| `.github/workflows/android.yml` | بناء APK تلقائيًا على GitHub Actions |

القيم الافتراضية: **60 نقطة لكل إعلان**، حد يومي **600 نقطة** (10 إعلانات)،
وفاصل **45 ثانية** بين إعلانين. كلها في `src/lib/admob.ts`.

---

## 3) الخطوات المطلوبة منك

### أ) متغيّرات البيئة على Vercel

Project → Settings → Environment Variables (لكل من Production و Preview):

```
ADMOB_SSV_SECRET=<سلسلة عشوائية 32+ حرف>
NEXT_PUBLIC_ADMOB_APP_ID=ca-app-pub-5883534617644283~1318334877
NEXT_PUBLIC_ADMOB_REWARDED_UNIT=ca-app-pub-5883534617644283/9705246300
```

لتوليد السر:

```bash
openssl rand -base64 48
```

> `ADMOB_SSV_SECRET` هو ما يمنع أي شخص من تزوير توكن مكافأة. لا تشاركه ولا ترفعه
> إلى GitHub. إن لم تضعه، سيُستخدم `AUTH_SECRET` كبديل.

### ب) تفعيل التحقق من جهة الخادم (SSV) في AdMob

AdMob → **Apps → FORTRESS → Ad units → Rewarded → 9705246300** →
*Server-side verification (SSV)* → ضع العنوان:

```
https://kemo-vip-predictor.vercel.app/api/ads/rewarded/ssv
```

(استبدل الدومين بدومينك المخصص إن ربطت واحدًا.)

### ج) ملف app-ads.txt

AdMob يتحقق من التطبيق عبر `app-ads.txt` على دومين المطوّر. الملف جاهز على:

```
https://kemo-vip-predictor.vercel.app/app-ads.txt
```

يجب أن يُخرج:

```
google.com, pub-5883534617644283, DIRECT, f08c47fec0942fa0
```

وتأكد أن رابط الموقع (Developer website) في Play Console هو نفس هذا الدومين.

### د) بناء ملف APK

الطريقة الأسهل: GitHub → **Actions → Build Android APK → Run workflow**، ثم نزّل
الـ APK من قسم Artifacts.

أو محليًا:

```bash
cd mobile/android
gradle assembleDebug
# الناتج: app/build/outputs/apk/debug/app-debug.apk
```

### هـ) اختبار الإعلان قبل النشر

Google **لا يعرض إعلانات حقيقية** على الأجهزة غير المسجّلة أثناء التطوير، وغالبًا
يرجع الخطأ `ERROR_CODE_NO_FILL`. استخدم وحدة الاختبار الرسمية مؤقتًا:

```
ca-app-pub-3940256099942544/5224354917
```

ضعها في `mobile/android/app/build.gradle` مكان `rewarded_ad_unit`، وبعد التأكد من
عمل الدورة كاملة (توكن → إعلان → SSV → نقاط) أعد الوحدة الحقيقية.

---

## 4) ملاحظات سياسات AdMob (مهمة جدًا)

1. **الإعلان اختياري دائمًا.** المكافأة مقابل المشاهدة فقط، ولا تُحجب المحتوى
   الأساسي خلف الإعلان.
2. **لا مكافأة على النقر.** النقاط تُمنح عند `onUserEarnedReward` (إكمال المشاهدة)،
   لا عند النقر — وهذا مطبّق في الكود.
3. **لا تحفيز على النقر على الإعلانات** في نصوص الواجهة، ولا تضع أزرارًا ملاصقة
   للإعلان.
4. **المحتوى المحظور:** سياسات AdMob تمنع المقامرة (Gambling). قسم `/casino`
   والمراهنات بالنقاط قد يؤدي إلى رفض التطبيق أو إيقافه. راجع `ADSENSE_SETUP.md`
   للتفاصيل — نفس القاعدة تنطبق على AdMob.
5. **الخصوصية:** إن كان تطبيقك يستهدف أو قد يستخدمه أطفال، فعّل علامة
   "Tag for child-directed treatment" واضبط `maxAdContentRating` في الطلب.
   أضف أيضًا بندًا في سياسة الخصوصية يذكر AdMob وGoogle كمعالج إعلانات،
   ووفّر آلية موافقة (UMP SDK) للمستخدمين في الاتحاد الأوروبي.
6. **حدود النقاط:** الحد اليومي والفواصل الزمنية تحمي من الاحتيال وتحافظ على
   تجربة مستخدم مقبولة.

---

## 5) كيف تتحقق أن كل شيء يعمل؟

```bash
# 1) حالة إعلانات المكافأة (يحتاج تسجيل دخول)
curl -s https://kemo-vip-predictor.vercel.app/api/ads/rewarded | jq

# 2) ملف app-ads.txt
curl -s https://kemo-vip-predictor.vercel.app/app-ads.txt

# 3) نقطة SSV ترفض أي طلب غير موقّع (يجب أن ترجع 403)
curl -s -o /dev/null -w "%{http_code}\n" \
  "https://kemo-vip-predictor.vercel.app/api/ads/rewarded/ssv?transaction_id=fake&signature=abc"
```

بعد مشاهدة إعلان حقيقي، راقب جدول `AdRewardClaim` وسجل النقاط:

```sql
SELECT * FROM "AdRewardClaim" ORDER BY "createdAt" DESC LIMIT 10;
SELECT * FROM "PointsLedger" WHERE reason = 'AD_REWARDED' ORDER BY "createdAt" DESC LIMIT 10;
```
