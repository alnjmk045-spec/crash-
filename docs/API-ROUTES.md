# FORTRESS API — فهرس جميع المسارات

هذا فهرس للمسارات الموجودة في `src/app/api/**/route.ts` على `main` عند إعداد المستند. تم استخراج المسارات من شجرة المستودع؛ الوصف يحدد المسؤولية العامة من اسم المجال والمسار، وليس عقدًا تفصيليًا للطلب أو الاستجابة. **المرجع النهائي للـ HTTP methods، والتحقق، والصلاحيات، والـ schemas، والـ status codes هو ملف `route.ts` نفسه والملفات التي يستدعيها.**

## قواعد عامة

- جميع المسارات تحت `/api`.
- استجابات JSON. مساعدات الاستجابة موجودة في `src/lib/http.ts`: `ok` و`fail` و`handleError` و`readJson` و`noStore`.
- لا تفترض أن كل مسار يقبل GET أو POST؛ افتح `route.ts` وتحقق من الدوال المصدّرة قبل استدعائه.
- الجلسات والصلاحيات والتحقق من المدخلات تتم على الخادم. لا تعتبر إخفاء زر في الواجهة حماية.
- لا ترسل أسرارًا أو بيانات شخصية أو محتوى جلسات في تقارير الأخطاء.
- مسارات الإدارة تتطلب صلاحيات المجال وقد تسجل العمليات الحساسة في سجل التدقيق.
- لا تستخدم مسارات الإنتاج في الاختبارات؛ اختبر منطقًا معزولًا وببيانات اصطناعية.

## فهرس المسارات

| المسار | الوظيفة العامة |
|---|---|
| `//api/account/daily-reminder` | تفضيلات الحساب والتذكيرات |
| `//api/account/login-history` | سجل محاولات/تاريخ تسجيل الدخول |
| `//api/account/sessions/[id]` | إدارة جلسات وأجهزة الحساب |
| `//api/account/sessions` | إدارة جلسات وأجهزة الحساب |
| `//api/achievements` | استعراض إنجازات المستخدم |
| `//api/activity` | سجل نشاط المستخدم |
| `//api/admin/[...path]` | إدارة [...path] — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/ad-requests/[id]` | إدارة ad-requests/[id] — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/ad-requests` | إدارة ad-requests — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/ai-config` | إدارة ai-config — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/alerts` | إدارة alerts — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/app-update` | إدارة app-update — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/autopilot/channel` | إدارة autopilot/channel — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/autopilot/content` | إدارة autopilot/content — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/autopilot/publish` | إدارة autopilot/publish — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/autopilot` | إدارة autopilot — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/autopilot/run` | إدارة autopilot/run — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/balance-requests` | إدارة balance-requests — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/broadcast` | إدارة broadcast — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/chips` | إدارة chips — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/command/[screen]` | إدارة command/[screen] — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/command/ai-probe` | إدارة command/ai-probe — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/command/export` | إدارة command/export — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/command/layout` | إدارة command/layout — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/command/stream` | إدارة command/stream — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/consoles/[console]` | إدارة consoles/[console] — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/contest` | إدارة contest — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/coupons` | إدارة coupons — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/email-test` | إدارة email-test — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/funnel` | إدارة funnel — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/help/[id]` | إدارة help/[id] — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/help` | إدارة help — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/hiring/[id]` | إدارة hiring/[id] — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/hiring` | إدارة hiring — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/jobs/[id]` | إدارة jobs/[id] — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/jobs` | إدارة jobs — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/messages` | إدارة messages — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/offers` | إدارة offers — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/offerwall/redemptions` | إدارة offerwall/redemptions — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/offerwall` | إدارة offerwall — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/orders` | إدارة orders — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/overview` | إدارة overview — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/polls` | إدارة polls — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/reset-link` | إدارة reset-link — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/revenue` | إدارة revenue — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/staff-ratings` | إدارة staff-ratings — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/store` | إدارة store — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/supervisor/presence` | إدارة supervisor/presence — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/supervisor` | إدارة supervisor — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/tasks` | إدارة tasks — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/admin/verifications` | إدارة verifications — صلاحيات إدارية؛ يُراجع التنفيذ في المصدر. |
| `//api/ads/campaigns/[id]` | الإعلانات: campaigns — [id] |
| `//api/ads/campaigns` | الإعلانات: campaigns |
| `//api/ads/creatives` | الإعلانات: creatives |
| `//api/ads/event` | الإعلانات: event |
| `//api/ads/rewarded` | الإعلانات: rewarded |
| `//api/ads/rewarded/ssv` | الإعلانات: rewarded — ssv |
| `//api/ads/serve` | الإعلانات: serve |
| `//api/advertise/[id]/click` | عرض فرص الإعلان وتتبع النقرات |
| `//api/advertise` | عرض فرص الإعلان وتتبع النقرات |
| `//api/ai/caption` | خدمات المساعد والكتابة والتصعيد إلى الدعم |
| `//api/ai/chat` | خدمات المساعد والكتابة والتصعيد إلى الدعم |
| `//api/ai/handoff` | خدمات المساعد والكتابة والتصعيد إلى الدعم |
| `//api/analytics/me` | تحليلات المستخدم الخاصة |
| `//api/app/version` | معلومات إصدار التطبيق والتحديث |
| `//api/auth/2fa/disable` | المصادقة: 2fa — disable |
| `//api/auth/2fa/enable` | المصادقة: 2fa — enable |
| `//api/auth/2fa/setup` | المصادقة: 2fa — setup |
| `//api/auth/change-password` | المصادقة: change-password |
| `//api/auth/forgot-password` | المصادقة: forgot-password |
| `//api/auth/login` | المصادقة: login |
| `//api/auth/logout` | المصادقة: logout |
| `//api/auth/me` | المصادقة: me |
| `//api/auth/register` | المصادقة: register |
| `//api/auth/reset-password` | المصادقة: reset-password |
| `//api/auth/verify-email/confirm` | المصادقة: verify-email — confirm |
| `//api/auth/verify-email` | المصادقة: verify-email |
| `//api/casino/bet` | واجهات ألعاب الكازينو؛ لا تُجرى عليها اختبارات أو تغييرات ضمن هذا النطاق (bet) |
| `//api/casino/blackjack` | واجهات ألعاب الكازينو؛ لا تُجرى عليها اختبارات أو تغييرات ضمن هذا النطاق (blackjack) |
| `//api/casino/daily` | واجهات ألعاب الكازينو؛ لا تُجرى عليها اختبارات أو تغييرات ضمن هذا النطاق (daily) |
| `//api/casino/leaderboard` | واجهات ألعاب الكازينو؛ لا تُجرى عليها اختبارات أو تغييرات ضمن هذا النطاق (leaderboard) |
| `//api/casino/seed` | واجهات ألعاب الكازينو؛ لا تُجرى عليها اختبارات أو تغييرات ضمن هذا النطاق (seed) |
| `//api/casino/state` | واجهات ألعاب الكازينو؛ لا تُجرى عليها اختبارات أو تغييرات ضمن هذا النطاق (state) |
| `//api/challenges/daily` | التحديات اليومية |
| `//api/community/comments/[id]` | المجتمع: comments — [id] |
| `//api/community/posts/[id]/comments` | المجتمع: posts — [id] — comments |
| `//api/community/posts/[id]/like` | المجتمع: posts — [id] — like |
| `//api/community/posts/[id]` | المجتمع: posts — [id] |
| `//api/community/posts` | المجتمع: posts |
| `//api/community/spaces/[slug]/join` | المجتمع: spaces — [slug] — join |
| `//api/community/spaces/[slug]/members` | المجتمع: spaces — [slug] — members |
| `//api/community/spaces/[slug]` | المجتمع: spaces — [slug] |
| `//api/community/spaces` | المجتمع: spaces |
| `//api/contest` | المسابقات والمشاركة |
| `//api/coupons/[id]/claim` | قائمة القسائم والمطالبة بها |
| `//api/coupons` | قائمة القسائم والمطالبة بها |
| `//api/creator/analytics` | طلبات وإحصاءات صناع المحتوى |
| `//api/creator/apply` | طلبات وإحصاءات صناع المحتوى |
| `//api/creator/stats` | طلبات وإحصاءات صناع المحتوى |
| `//api/cron/autopilot` | مهام مجدولة داخلية محمية |
| `//api/cron/daily-nudge` | مهام مجدولة داخلية محمية |
| `//api/cron/shift-sweep` | مهام مجدولة داخلية محمية |
| `//api/earnings/payout` | مسارات مالية محظورة عن هذا العمل (payout) |
| `//api/earnings` | مسارات مالية محظورة عن هذا العمل |
| `//api/favorites` | العناصر المفضلة |
| `//api/feed` | تغذية المحتوى |
| `//api/games/[slug]/start` | الألعاب: [slug] — start |
| `//api/games/[slug]/submit` | الألعاب: [slug] — submit |
| `//api/games/catalog` | الألعاب: catalog |
| `//api/games/leaderboard` | الألعاب: leaderboard |
| `//api/games/limits` | الألعاب: limits |
| `//api/games` | الألعاب:  |
| `//api/geo` | تحديد بلد الاتصال ومعلومات الموقع التقريبية |
| `//api/health` | فحص صحة الخدمة |
| `//api/help/articles/[slug]/feedback` | مقالات مركز المساعدة والتقييم |
| `//api/help/articles/[slug]` | مقالات مركز المساعدة والتقييم |
| `//api/help/articles` | مقالات مركز المساعدة والتقييم |
| `//api/history` | سجل النشاط/المشاهدة |
| `//api/leaderboard` | لوحة المتصدرين |
| `//api/membership` | مستوى العضوية ومزاياها |
| `//api/messages/[username]/block` | الرسائل: [username] — block |
| `//api/messages/[username]/report` | الرسائل: [username] — report |
| `//api/messages/[username]` | الرسائل: [username] |
| `//api/messages/[username]/typing` | الرسائل: [username] — typing |
| `//api/messages` | الرسائل:  |
| `//api/metrics` | مقاييس تشغيلية |
| `//api/notifications/fcm` | الإشعارات: fcm |
| `//api/notifications` | الإشعارات:  |
| `//api/notifications/subscribe` | الإشعارات: subscribe |
| `//api/notifications/vapid` | الإشعارات: vapid |
| `//api/offers` | العروض المتاحة |
| `//api/offerwall/config` | تكامل جدار العروض والـ postbacks |
| `//api/offerwall/postback/[network]` | تكامل جدار العروض والـ postbacks |
| `//api/offerwall/vip` | تكامل جدار العروض والـ postbacks |
| `//api/platform/flags` | إعدادات الأعلام والميزات العامة |
| `//api/playlists/[id]/items` | قوائم التشغيل وعناصرها |
| `//api/playlists/[id]` | قوائم التشغيل وعناصرها |
| `//api/playlists` | قوائم التشغيل وعناصرها |
| `//api/points/redeem` | نقاط المكافآت؛ لا تُعدّل أو تختبر أرصدتها ضمن هذا العمل (redeem) |
| `//api/points` | نقاط المكافآت؛ لا تُعدّل أو تختبر أرصدتها ضمن هذا العمل |
| `//api/polls/[id]/vote` | الاستطلاعات والتصويت |
| `//api/polls` | الاستطلاعات والتصويت |
| `//api/presence` | حالة التواجد |
| `//api/profile/frame` | إعدادات إطار الملف الشخصي |
| `//api/referral` | معلومات الإحالة |
| `//api/reports` | إرسال البلاغات |
| `//api/search` | البحث في المنصة |
| `//api/skill/start` | بدء تحديات المهارة وتسليم الإجابات |
| `//api/skill/submit` | بدء تحديات المهارة وتسليم الإجابات |
| `//api/sports/predict` | مسارات الرياضة التجريبية؛ لا تُغيّر أو تُفعّل ضمن هذا العمل (predict) |
| `//api/sports` | مسارات الرياضة التجريبية؛ لا تُغيّر أو تُفعّل ضمن هذا العمل |
| `//api/staff/attendance` | الحضور والتقارير والجداول للموظفين؛ منطقة محجوزة (attendance) |
| `//api/staff/daily-report` | الحضور والتقارير والجداول للموظفين؛ منطقة محجوزة (daily-report) |
| `//api/staff/schedule` | الحضور والتقارير والجداول للموظفين؛ منطقة محجوزة (schedule) |
| `//api/store/orders` | المتجر والطلبات؛ أي مسار يؤثر على الدفع أو الرصيد محظور (orders) |
| `//api/store` | المتجر والطلبات؛ أي مسار يؤثر على الدفع أو الرصيد محظور |
| `//api/support/tickets/[id]` | تذاكر الدعم والمحادثات |
| `//api/support/tickets/[id]/typing` | تذاكر الدعم والمحادثات |
| `//api/support/tickets` | تذاكر الدعم والمحادثات |
| `//api/tasks/claim` | المهام والمطالبة بها |
| `//api/tasks` | المهام والمطالبة بها |
| `//api/telegram/link` | ربط Telegram وإعداد البوت والـ webhook |
| `//api/telegram/setup` | ربط Telegram وإعداد البوت والـ webhook |
| `//api/telegram/webhook` | ربط Telegram وإعداد البوت والـ webhook |
| `//api/upload/signature` | توقيع/تهيئة رفع الملفات |
| `//api/users/[username]/follow` | الملفات العامة والمتابعة |
| `//api/users/[username]` | الملفات العامة والمتابعة |
| `//api/verification` | طلبات التحقق وحالتها |
| `//api/videos/[id]/comments` | الفيديوهات: [id] — comments |
| `//api/videos/[id]/like` | الفيديوهات: [id] — like |
| `//api/videos/[id]` | الفيديوهات: [id] |
| `//api/videos/[id]/save` | الفيديوهات: [id] — save |
| `//api/videos/[id]/view` | الفيديوهات: [id] — view |
| `//api/videos` | الفيديوهات:  |
| `//api/wallet/daily` | مسارات مالية محظورة عن هذا العمل (daily) |
| `//api/wallet` | مسارات مالية محظورة عن هذا العمل |
| `//api/wallet/transfer` | مسارات مالية محظورة عن هذا العمل (transfer) |

## المسارات ذات القيود الخاصة

المسارات التي تتعامل مع أرصدة أو نقاط أو أرباح أو دفع أو تحويل أو رهانات أو تسويات أو مشتريات ليست ضمن نطاق التوثيق التشغيلي التفصيلي أو الاختبارات في هذا الفرع. تظهر هنا لأغراض جرد المسارات فقط. لا تستنتج من وجود المسار أن الوظيفة مفعّلة في الإنتاج أو أنها مرخصة أو قابلة للاستخدام. لا تستدعها ولا تعدّلها ولا تختبرها ضمن هذا العمل.

## كيف توثق عقد مسار بعينه

عند الحاجة إلى توثيق تفصيلي لاحقًا، اقرأ ملف `route.ts` والاعتمادات المباشرة ذات الصلة، ثم سجّل:
1. HTTP methods المصدّرة فعليًا.
2. هل يتطلب جلسة؟ وما الصلاحية المطلوبة؟
3. Zod schema أو شكل المدخلات، مع أمثلة وهمية لا تحتوي أسرارًا.
4. شكل الاستجابة الناجحة والأخطاء المتوقعة.
5. حدود المعدل أو idempotency أو متطلبات CSRF عند وجودها.
6. الآثار الجانبية وسجل التدقيق، مع عدم تضمين إجراءات مالية محظورة في هذا الفرع.

## عدد المسارات

عند استخراج الشجرة من `main` كان عدد ملفات API route هو **177**. قد يتغير العدد بعد دمج فروع أخرى؛ أعد استخراج شجرة المستودع لتحديث الفهرس بدل الاعتماد على الرقم وحده.
