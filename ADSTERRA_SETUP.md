# دليل ربط Adsterra بـ FORTRESS V3.0

هذا الدليل يشرح خطوة بخطوة كيف تُشغّل شبكة **Adsterra** داخل الموقع، وكيف تتحكم في تبديلها مع **AdSense** دون تعديل أي كود.

---

## 1. لماذا يوجد مفتاح تبديل بين الشبكتين؟

شبكة **Google AdSense** تمنع صراحةً تشغيل مواقعها إلى جانب إعلانات من نوع **Pop-under** أو **Social Bar** أو أي إعلان يفتح نوافذ منبثقة. مخالفة هذا البند تؤدي إلى إيقاف الحساب. لذلك أضفنا متغيّر بيئة واحد يحكم الشبكة العاملة:

| القيمة | النتيجة |
| --- | --- |
| `adsense` | يعمل AdSense فقط، وتُعطَّل كل أكواد Adsterra |
| `adsterra` | يعمل Adsterra فقط، ويُعطَّل AdSense بالكامل |
| `both` | تعمل الشبكتان معًا — **لا تستخدمها إن كان حساب AdSense نشطًا** |

المتغيّر هو `NEXT_PUBLIC_AD_MODE`، وقيمته الافتراضية عند غيابه هي `both`.

> **مهم:** المتغيّرات التي تبدأ بـ `NEXT_PUBLIC_` تُدمج داخل حزمة JavaScript وقت البناء (build time) وليس وقت التشغيل. أي تغيير فيها على Vercel **يستلزم إعادة نشر (Redeploy)** حتى يسري.

---

## 2. الأكواد المطلوبة من لوحة Adsterra

ادخل إلى لوحة الناشر: `publisher.adsterra.com` ثم:

**Websites → اختر الموقع `kemo-vip-predictor.vercel.app` → Ad Units → زر GET CODE**

لكل وحدة إعلانية ستنسخ قيمة مختلفة. الوحدات الأربع المسجّلة في حسابك هي:

| الوحدة | معرّف الوحدة | ما تنسخه من GET CODE |
| --- | --- | --- |
| Popunder | `32571622` | رابط `invoke.js` |
| Native Banner | `32571623` | رابط `invoke.js` **+** قيمة `container-xxxxxxxx` |
| Smartlink | `32571624` | الرابط المباشر (Direct Link) |
| Social Bar | `32571723` | رابط `invoke.js` |

شكل الكود الذي ستراه في لوحة Adsterra:

```html
<!-- Popunder -->
<script type="text/javascript" src="//pl26612345.profitablecpmgate.com/cc/1a2b3c/invoke.js"></script>

<!-- Social Bar -->
<script type="text/javascript" src="//pl26612346.profitablecpmgate.com/ff/4d5e6f/invoke.js"></script>

<!-- Native Banner -->
<script async="async" data-cfasync="false"
        src="//pl26612347.profitablecpmgate.com/9g8h7i.js"></script>
<div id="container-9g8h7i"></div>

<!-- Smartlink -->
https://www.profitablecpmgate.com/xy7z12?key=abcdef123456
```

ما يهمّنا من كل مقطع:

- **رابط `invoke.js`** كاملًا — يبدأ بـ `//pl...` أو `https://pl...`. الكود عندنا يحوّل تلقائيًا الروابط التي تبدأ بـ `//` إلى `https://`.
- **معرّف الحاوية** في Native Banner — هو النص بعد `container-`، مثل `9g8h7i`.
- **رابط Smartlink** كاملًا ويبدأ بـ `https://`.

> لا تنسخ وسوم `<script>` نفسها، فقط القيم.

---

## 3. المتغيّرات المطلوبة

أضف هذه المتغيّرات في **Vercel → Project `fortress-v3` → Settings → Environment Variables** (Production و Preview و Development):

```env
NEXT_PUBLIC_AD_MODE="adsterra"
NEXT_PUBLIC_ADSTERRA_ENABLED="true"

NEXT_PUBLIC_ADSTERRA_POPUNDER_SRC="https://pl26612345.profitablecpmgate.com/cc/1a2b3c/invoke.js"
NEXT_PUBLIC_ADSTERRA_SOCIALBAR_SRC="https://pl26612346.profitablecpmgate.com/ff/4d5e6f/invoke.js"
NEXT_PUBLIC_ADSTERRA_NATIVE_SRC="https://pl26612347.profitablecpmgate.com/9g8h7i.js"
NEXT_PUBLIC_ADSTERRA_NATIVE_ID="container-9g8h7i"
NEXT_PUBLIC_ADSTERRA_SMARTLINK_URL="https://www.profitablecpmgate.com/xy7z12?key=abcdef123456"
```

ملاحظات على القيم:

1. `NEXT_PUBLIC_ADSTERRA_ENABLED` يجب أن تكون حرفيًا `true` (بحروف صغيرة). أي قيمة أخرى تُبقي الشبكة مغلقة.
2. `NEXT_PUBLIC_ADSTERRA_NATIVE_ID` يُكتب **مع** كلمة `container-` في البداية، لأن الكود يضعه كما هو في خاصية `id`.
3. يمكنك تعطيل أي وحدة بترك متغيّرها فارغًا؛ الكود يتعامل مع القيم الفارغة بأمان ولا يحقن شيئًا.
4. هذه القيم عامة وتظهر لكل زائر، لذا لا مشكلة في وضعها في متغيّرات `NEXT_PUBLIC_*`.

بعد إضافة المتغيّرات، اضغط **Redeploy** على آخر نشر حتى تُدمج القيم الجديدة.

---

## 4. أين تظهر كل وحدة داخل الموقع؟

| الوحدة | مكان الظهور | الملف المسؤول |
| --- | --- | --- |
| Popunder | كل صفحات الموقع (يُحقن مرة واحدة) | `src/components/Adsterra.tsx` عبر `AdsterraSiteFormats` في `src/app/layout.tsx` |
| Social Bar | كل صفحات الموقع (شريط سفلي عائم) | نفس الملف أعلاه |
| Native Banner | الصفحة الرئيسية، صفحة الألعاب، صفحة الفيديو | `src/app/page.tsx`، `src/app/games/page.tsx`، `src/app/v/[id]/page.tsx` |
| Smartlink | زر «اكتشف عروضًا أخرى» في المحفظة | `src/app/wallet/page.tsx` |

### كيف يعمل الحقن؟

المكوّن `Adsterra.tsx` مكوّن عميل (client component). عند تحميل الصفحة ينفّذ `useEffect` يبحث عن `<script data-adsterra="...">` في `<head>`، فإن لم يجده أضافه. يوجد `Set` على مستوى الوحدة (module-level) يمنع تكرار نفس السكربت عند التنقل بين الصفحات داخل نفس الجلسة، وهو ما يمنع احتساب مشاهدات مكرّرة أو أخطاء من Adsterra.

Native Banner يُحقن بعد `setTimeout(0)` حتى يكون عنصر الحاوية `<div id="container-...">` موجودًا في DOM قبل أن يبحث عنه سكربت Adsterra.

---

## 5. التحقق من أن كل شيء يعمل

بعد النشر، افتح الموقع ثم افتح **DevTools → Console** ونفّذ:

```js
Array.from(document.querySelectorAll('script[data-adsterra]')).map(s => s.src)
```

يجب أن ترى روابط `invoke.js` التي أضفتها. وللتحقق من الوضع الحالي للشبكة:

```js
document.querySelectorAll('script[src*="adsbygoogle"]').length
```

- في وضع `adsterra` يجب أن تكون النتيجة `0` (أي أن AdSense متوقف فعلًا).
- في وضع `adsense` يجب أن تكون النتيجة `1`.

وقد تحققنا فعليًا من ذلك أثناء التطوير: في وضع `adsterra` ظهر سكربتا Popunder وSocial Bar في `<head>` وكان عدد سكربتات AdSense صفرًا.

### اختبار محلي

```bash
NEXT_PUBLIC_AD_MODE=adsterra \
NEXT_PUBLIC_ADSTERRA_ENABLED=true \
NEXT_PUBLIC_ADSTERRA_POPUNDER_SRC="https://example.com/cc/x/invoke.js" \
npm run build && npm run start
```

استخدم أي رابط وهمي — المهم أن تتحقق من ظهور الوسم `<script data-adsterra>` في الصفحة.

---

## 6. تحذيرات مهمة

1. **لا تجمع AdSense مع Popunder.** إن كان حساب AdSense يعمل على نفس النطاق، اجعل `NEXT_PUBLIC_AD_MODE="adsterra"` أو أوقف AdSense من لوحة Google أولًا.
2. **Popunder يفتح نافذة عند أول نقرة من الزائر.** بعض المتصفحات (وأدوات حجب الإعلانات) تمنعه، وهذا طبيعي ولا يعني خطأً في الكود.
3. **Social Bar يظهر كشريط أسفل الشاشة على الموبايل.** تأكد من أنه لا يغطّي أزرارًا مهمة مثل زر الشراء أو تسجيل الدخول؛ إن حدث ذلك أبلغنا لنعدّل الإزاحة (offset).
4. **Native Banner يحتاج ارتفاعًا محجوزًا.** الكود يحجز `minHeight` (250 بكسل افتراضيًا) لمنع «قفزة التصميم» (layout shift) أثناء تحميل الإعلان.
5. **سياسات المحتوى:** Adsterra أقل صرامة من AdSense لكنها ما زالت تمنع المحتوى المقرصن أو المضلّل. راجع صفحة السياسات في لوحتك قبل زيادة الحمل الإعلاني.
6. **لا تضع أكثر من وحدة Native Banner في نفس الصفحة**؛ الحمل الزائد يخفض الـ CPM ويضرّ بتجربة المستخدم.

---

## 7. جدول الملفات

| الملف | الوظيفة |
| --- | --- |
| `src/lib/admode.ts` | قراءة `NEXT_PUBLIC_AD_MODE` وتوفير `adsenseAllowed()` و`adsterraAllowed()` |
| `src/lib/adsterra.ts` | قراءة متغيّرات Adsterra، تطبيع الروابط، ودوال `popunderReady()` وغيرها |
| `src/components/Adsterra.tsx` | `AdsterraSiteFormats` و`AdsterraNativeBanner` و`AdsterraSmartlink` |
| `src/components/AdSense.tsx` | معدّل ليحترم `adsenseAllowed()` |
| `src/app/layout.tsx` | يحقن Popunder وSocial Bar على كل الصفحات |
| `src/app/page.tsx` | Native Banner في الرئيسية |
| `src/app/games/page.tsx` | Native Banner في الألعاب |
| `src/app/v/[id]/page.tsx` | Native Banner في صفحة الفيديو |
| `src/app/wallet/page.tsx` | زر Smartlink |

---

## 8. الخطوة التالية المطلوبة منك

أرسل لنا القيم الخمس التالية من أزرار **GET CODE** في لوحة Adsterra:

1. رابط `invoke.js` الخاص بـ Popunder (`32571622`)
2. رابط `invoke.js` الخاص بـ Social Bar (`32571723`)
3. رابط `invoke.js` الخاص بـ Native Banner (`32571623`)
4. معرّف حاوية Native Banner (`container-xxxxxxxx`)
5. رابط Smartlink (`32571624`)

بمجرد وصولها سنضبطها على Vercel ونعيد النشر، وتصبح الإعلانات حيّة.
