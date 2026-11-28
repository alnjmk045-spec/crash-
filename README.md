# FORTRESS V3.0

منصة متكاملة للتواصل الاجتماعي والترفيه والإعلانات — واجهة عربية/إنجليزية (RTL/LTR)، تصميم أسود وذهبي فاخر، مبنية على **Next.js 14 (App Router) + TypeScript + Prisma + PostgreSQL**، ومهيّأة للنشر على **Vercel** مع تخزين فيديو خارجي (Cloudinary).

> هذا المستند يشرح التشغيل المحلي، ورفع المشروع على GitHub، وربطه بـ Vercel، وإعداد قاعدة البيانات والتخزين، والمتغيّرات البيئية، والميزات التي تحتاج مفاتيح خدمات خارجية.

---

## 1) ما الذي يعمل فعليًا في هذا الإصدار؟

كل ما يلي **منفّذ ومُختبر** (اختبارات وحدة + اختبار E2E حقيقي على قاعدة بيانات حقيقية):

- **الحسابات والمصادقة**: تسجيل، دخول، خروج، جلسات JWT في كوكي `httpOnly`، تشفير كلمات المرور bcrypt، حدّ معدّل للتسجيل.
- **FORTRESS SHORTS**: تغذية فيديوهات (رائج/الأحدث)، بحث، إعجاب، تعليقات، مشاهدات مؤهّلة، حفظ، متابعة، إبلاغ، رفع فيديو عبر توقيع Cloudinary، تعديل/حذف فيديوهاتك، خصوصية (عام/متابعون/خاص).
- **الملف الشخصي**: اسم مستخدم، صورة، متابعون/متابَعون، فيديوهات، إحصاءات، سجل النقاط.
- **الألعاب**: 4 ألعاب (اختبار معلومات، ذاكرة، سرعة استجابة، تحدّي يومي)، جلسات مؤمّنة، **تصحيح الاختبارات على الخادم**، نقاط، إنجازات، لوحة صدارة، حدّ يومي للنقاط.
- **النقاط والأرباح (منفصلان تمامًا)**: دفتر نقاط (Ledger) ودفتر أرباح (Ledger) مستقلان، حالات أرباح `PENDING → VERIFIED → APPROVED → PAYABLE → PAID`، موافقة مزدوجة للعمليات المالية، **صرف النقد معطّل** حتى الربط بمزوّد مرخّص.
- **FORTRESS ADS**: حملات، تصاميم إعلانية، مراجعة قبل النشر، إيقاف/استئناف، تقديم إعلانات للواجهات، أحداث ظهور/نقر مع منع التكرار، تقارير أداء، خصم من الميزانية.
- **Creator Studio**: إحصاءات، حملات، أرباح معلّقة/معتمدة، سجل التسويات، التقدّم لبرنامج تحقيق الدخل.
- **لوحة Root Admin**: إحصاءات، مستخدمون، فيديوهات، بلاغات، حملات، أرباح، تسويات، موظفون وصلاحيات، تدقيق، إعدادات، تذاكر دعم.
- **الموظفون والصلاحيات**: 9 أقسام، 24 صلاحية، مبدأ أقل صلاحية، تجاوز الجذر، سجل تدقيق لكل عملية حسّاسة.
- **الإشعارات والدعم**: إشعارات داخلية، تذاكر دعم مع محادثة، تنبيهات إدارية.
- **الأمان ومكافحة الاحتيال**: تجزئة IP، مفاتيح مشاهدة، نافذة 6 ساعات لمنع التكرار، مشاهدة مؤهّلة (≥3 ثوانٍ)، كشف المزارع، منع التلاعب بالنقاط، جلسات ألعاب منتهية الصلاحية، سجل تدقيق.

---

## 2) التشغيل المحلي

### المتطلبات
- Node.js 20+
- PostgreSQL 15+ (محليًا أو سحابيًا)

### الخطوات
```bash
# 1) تثبيت الحزم
npm install

# 2) إنشاء ملف البيئة
cp .env.example .env
# ثم عدّل DATABASE_URL و AUTH_SECRET على الأقل

# 3) توليد عميل Prisma وتطبيق الترحيلات
npx prisma generate
npx prisma migrate deploy

# 4) تعبئة بيانات تجريبية (اختياري لكن مفيد)
npm run db:seed

# 5) تشغيل التطوير
npm run dev
# افتح http://localhost:3000
```

### بناء وتشغيل نسخة الإنتاج
```bash
npm run build
npm run start
```

### الاختبارات
```bash
npm test          # 32 اختبار وحدة (نقاط، صلاحيات، أرباح، مكافحة احتيال، ألعاب)
npm run smoke     # 50 اختبار E2E حقيقي — يتطلب خادمًا يعمل على :3000
```
> شغّل `npm run build && npm run start` في طرفية، ثم `npm run smoke` في طرفية أخرى. يمكن توجيه الاختبار بخادم آخر عبر `SMOKE_BASE_URL`.

---

## 3) بيانات الدخول التجريبية (بعد `npm run db:seed`)

| الدور | البريد | كلمة المرور |
|---|---|---|
| Root Admin | `owner@fortress.local` | `FortressOwner!2026` |
| Staff (كل الأقسام) | `staff.<department>@fortress.local` | `FortressStaff!2026` |
| Creator | `layla@fortress.local` / `omar@fortress.local` / `sara@fortress.local` | `FortressDemo!2026` |
| Advertiser | `ads@aurora.example` | `FortressAds!2026` |

> ⚠️ غيّر كلمة مرور الجذر فورًا بعد أول نشر إنتاجي، واحذف الحسابات التجريبية أو عطّلها.

---

## 4) رفع المشروع على GitHub

المشروع يحتوي على `.gitignore` يستثني `node_modules` و `.next` و `.env` تلقائيًا.

```bash
git init
git add .
git commit -m "FORTRESS V3.0 initial commit"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO>.git
git push -u origin main
```

**قاعدة ذهبية:** لا ترفع `.env` أبدًا. الأسرار تُضاف فقط في لوحة Vercel (Environment Variables). ملف `.env.example` هو المرجع الوحيد الذي يُرفع.

---

## 5) النشر على Vercel

1. اذهب إلى [vercel.com/new](https://vercel.com/new) واختر **Import Git Repository** ثم مستودع المشروع.
2. Framework Preset: **Next.js** (يُكتشف تلقائيًا). Build Command: `npm run build` (يتضمّن `prisma generate`).
3. أضف متغيّرات البيئة (Production + Preview):
   - `DATABASE_URL`
   - `AUTH_SECRET` (32+ حرفًا عشوائيًا)
   - `ROOT_ADMIN_EMAIL`
   - `NEXT_PUBLIC_APP_URL` = رابط النشر (مثال `https://fortress.vercel.app`)
   - `NEXT_PUBLIC_APP_NAME` = `FORTRESS V3.0`
   - مفاتيح Cloudinary (انظر القسم 6)
   - `PAYOUTS_ENABLED=false`
4. اضغط **Deploy**.
5. بعد أول نشر، طبّق الترحيلات على قاعدة الإنتاج من جهازك:
   ```bash
   DATABASE_URL="<رابط الإنتاج>" npx prisma migrate deploy
   DATABASE_URL="<رابط الإنتاج>" npm run db:seed   # اختياري
   ```
   أو أضف خطوة `prisma migrate deploy` إلى أمر البناء إذا كنت تفضّل ذلك.

> **مهم:** استخدم رابط قاعدة البيانات المتوافق مع Serverless (Pooler) من Neon/Supabase/Vercel Postgres، مع `?sslmode=require`.

---

## 6) إعداد قاعدة البيانات

### الخيار الموصى به: Neon / Vercel Postgres / Supabase
1. أنشئ قاعدة PostgreSQL.
2. انسخ **Pooled connection string** إلى `DATABASE_URL`.
3. تأكّد من إضافة `?sslmode=require`.
4. نفّذ:
   ```bash
   npx prisma migrate deploy
   npm run db:seed
   ```

### محليًا (PostgreSQL)
```bash
createdb fortress
# أو:
psql -c "CREATE USER fortress WITH PASSWORD 'fortress';"
psql -c "CREATE DATABASE fortress OWNER fortress;"
```
ثم `DATABASE_URL="postgresql://fortress:fortress@localhost:5432/fortress?schema=public"`.

### الجداول
كل الكيانات موجودة في `prisma/schema.prisma` والترحيل الأول في `prisma/migrations/20261128210552_init/`. تشمل: المستخدمون، الملفات الشخصية، الفيديوهات، المشاهدات، الإعجابات، الحفظ، التعليقات، المتابعات، الألعاب والجلسات والإنجازات، دفتر النقاط، دفتر الأرباح، التسويات، المعلنون، الحملات، التصاميم، أحداث الإعلانات، البلاغات، الإشعارات، تذاكر الدعم، سجل التدقيق، الإعدادات، وحدود المعدّل.

---

## 7) إعداد تخزين الفيديو (Cloudinary)

الفيديوهات **لا تُخزّن في GitHub ولا في قاعدة البيانات**؛ تُرفع إلى Cloudinary ويُحفظ الرابط فقط.

1. أنشئ حسابًا على [cloudinary.com](https://cloudinary.com).
2. من **Dashboard → API Keys** انسخ: Cloud Name، API Key، API Secret.
3. أضفها إلى البيئة:
   ```env
   CLOUDINARY_CLOUD_NAME="..."
   CLOUDINARY_API_KEY="..."
   CLOUDINARY_API_SECRET="..."
   CLOUDINARY_UPLOAD_FOLDER="fortress"
   MAX_VIDEO_MB=200
   ```
4. التطبيق يوقّع الرفع على الخادم (`/api/upload/signature`) ولا يُرسل السر إلى المتصفح أبدًا.
5. عند غياب المفاتيح، يرجع الرفع `503 STORAGE_NOT_CONFIGURED` بوضوح بدل الادّعاء بأنه يعمل — وهذا مُختبر في `npm run smoke`.

> بديل احترافي لمعالجة الفيديو: Mux (`MUX_TOKEN_ID`, `MUX_TOKEN_SECRET`). الواجهة تدعم `provider = MUX` في مخطط الفيديو.

---

## 8) المتغيّرات البيئية

| المتغيّر | إلزامي | الوصف |
|---|---|---|
| `DATABASE_URL` | نعم | رابط PostgreSQL (Pooler في الإنتاج) |
| `AUTH_SECRET` | نعم | مفتاح توقيع الجلسات، 32+ حرفًا |
| `SESSION_TTL` | لا | مدة الجلسة بالثواني (افتراضي 604800) |
| `ROOT_ADMIN_EMAIL` | نعم | بريد مالك المنصة؛ يُرقّى تلقائيًا عند التسجيل |
| `NEXT_PUBLIC_APP_URL` | نعم | رابط التطبيق العام |
| `NEXT_PUBLIC_APP_NAME` | لا | اسم التطبيق |
| `CLOUDINARY_*` | للرفع | مفاتيح تخزين الفيديو |
| `MAX_VIDEO_MB` | لا | حدّ حجم الفيديو |
| `MUX_TOKEN_ID/SECRET` | لا | بديل معالجة فيديو |
| `PAYOUTS_ENABLED` | لا | `false` افتراضيًا؛ لا تفعّله قبل المراجعة القانونية |
| `PAYMENT_PROVIDER` / `PAYMENT_API_KEY` | لا | مزوّد الدفع المرخّص (غير مربوط بعد) |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_ADMIN_CHAT_ID` | لا | إشعارات تيليجرام (اختياري) |

---

## 9) الميزات التي تحتاج مفاتيح/حسابات خدمات خارجية

هذه الميزات **مبنية في الكود** لكنها تحتاج إعدادًا خارجيًا لتُفعّل بالكامل:

| الميزة | الخدمة | ما تحتاجه | السلوك الحالي دون إعداد |
|---|---|---|---|
| رفع الفيديوهات | Cloudinary | Cloud name + API key + secret | `503 STORAGE_NOT_CONFIGURED` (مُختبر) |
| معالجة فيديو متقدّمة | Mux | Token ID + Secret | غير مفعّلة |
| صرف الأرباح النقدية | مزوّد دفع مرخّص (Stripe/PayPal/Wise) | حساب + مفاتيح + مراجعة قانونية | معطّل عبر `PAYOUTS_ENABLED=false` |
| إشعارات تيليجرام | Telegram Bot API | Bot token + chat id | غير مفعّلة |
| بريد المعاملات (تحقق/استعادة) | SMTP | مضيف + بيانات اعتماد | غير مفعّل |
| تسجيل الدخول الاجتماعي | OAuth providers | Client ID/Secret | غير مفعّل |

> لا يوجد أي زر في الواجهة يدّعي وظيفة غير منفّذة. الأزرار المرتبطة بخدمات غير مهيّأة تُظهر حالة واضحة (معطّل/غير مهيّأ) بدل الفشل الصامت.

---

## 10) الأمان

- كلمات المرور: bcrypt (cost 12)، ولا تُعاد أبدًا في أي استجابة.
- الجلسات: JWT موقّع HS256 في كوكي `httpOnly` + `sameSite=lax`، ويُرفض المفتاح القصير في الإنتاج.
- الصلاحيات: تُفحص على الخادم في كل مسار إداري عبر `requirePermission`، مع تجاوز الجذر فقط.
- العمليات المالية: تتطلّب `approverId` مختلفًا عن المنفّذ (موافقة مزدوجة) وتُسجّل في سجل التدقيق.
- مكافحة الاحتيال: مشاهدة مؤهّلة، منع تكرار المشاهدة/الظهور في نافذة 6 ساعات، كشف المزارع، تصحيح الألعاب على الخادم، حدّ يومي للنقاط.
- الإدخال: كل الحقول الحسّاسة تُتحقّق عبر zod.
- الأسرار: لا تُرسل إلى المتصفح ولا تُرفع إلى GitHub.

### قبل الإنتاج
1. غيّر كلمة مرور الجذر التجريبية.
2. ضع `AUTH_SECRET` عشوائيًا طويلًا.
3. فعّل النسخ الاحتياطي الدوري لقاعدة البيانات.
4. راجع سياسة الخصوصية وشروط الاستخدام قانونيًا.
5. لا تفعّل `PAYOUTS_ENABLED` قبل الربط بمزوّد دفع مرخّص ومراجعة مالية.

---

## 11) البنية

```
fortress/
├─ prisma/
│  ├─ schema.prisma          # كل الجداول والعلاقات
│  ├─ migrations/            # ترحيل SQL جاهز للنشر
│  └─ seed.ts                # بيانات تجريبية (idempotent)
├─ src/
│  ├─ app/
│  │  ├─ api/                # مسارات الـ API (Auth, Videos, Games, Ads, Admin…)
│  │  ├─ admin/              # لوحة الإدارة (11 صفحة)
│  │  ├─ shorts/ games/ wallet/ studio/ ads/ upload/
│  │  ├─ notifications/ support/ settings/ search/ u/[username]/
│  │  └─ login/ register/
│  ├─ components/            # مكوّنات الواجهة
│  └─ lib/                   # auth, rbac, points, earnings, antifraud, games, storage…
└─ tests/
   ├─ unit.test.ts           # 32 اختبار وحدة
   └─ smoke.ts               # 50 اختبار E2E
```

---

## 12) ملاحظات وحدود معروفة

- **صرف النقد معطّل بالتصميم** حتى استكمال المراجعة القانونية وربط مزوّد دفع مرخّص؛ سجل الأرباح وحالاته يعمل بالكامل.
- **رفع الفيديو** يحتاج مفاتيح Cloudinary؛ بدونه يرجع خطأ واضحًا.
- **التحقق من البريد واستعادة كلمة المرور** يحتاجان SMTP ولم يُربطا بعد.
- **تيليجرام** اختياري وغير مفعّل افتراضيًا.
- الألعاب ترفيهية بالكامل: لا مراهنات ولا دفع مقابل الفوز.
- النقاط ليست أموالًا ولا تُحوّل إلى نقد إطلاقًا.

---

## 13) أوامر سريعة

```bash
npm run dev            # تطوير
npm run build          # بناء إنتاج
npm run start          # تشغيل إنتاج
npm run db:migrate     # تطبيق الترحيلات
npm run db:seed        # بيانات تجريبية
npm test               # اختبارات الوحدة
npm run smoke          # اختبار E2E (يتطلب خادمًا يعمل)
```

---

صُنع بعناية ليكون **FORTRESS V3.0** أساسًا حقيقيًا قابلًا للتوسّع، لا واجهة تجريبية.
