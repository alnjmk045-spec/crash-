-- First real Help Center articles.
--
-- Data migration, not a schema change: nine published articles written from how
-- the platform actually behaves today. They are inserted only when a top admin
-- account exists (the author of record); on a database with no root admin this
-- inserts nothing and changes nothing.
--
-- Idempotent: the unique slug plus ON CONFLICT DO NOTHING means a re-run or a
-- later edit made in /admin/help is never overwritten.
--
-- ROLLBACK:
-- DELETE FROM "HelpArticle" WHERE "slug" IN (
--   'how-points-work','withdrawals-manual','two-factor-authentication',
--   'become-a-creator','groups-and-forums','casino-chips-only',
--   'daily-reward','weekly-contest','contact-support');

INSERT INTO "HelpArticle"
  ("id","slug","category","titleAr","titleEn","bodyAr","bodyEn","tags","status","views","helpful","notHelpful","authorId","createdAt","updatedAt","publishedAt")
SELECT
  'help-' || a.slug, a.slug, a.category, a.title_ar, a.title_en, a.body_ar, a.body_en,
  a.tags, 'PUBLISHED', 0, 0, 0, root.id, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (
  SELECT
    'how-points-work' AS slug, 'points' AS category,
    'إزاي بتكسب نقاط في فورتريس' AS title_ar,
    'How points work on FORTRESS' AS title_en,
    $ar$النقاط هي العملة الأساسية اللي بتكسبها من استخدامك للمنصة. المصادر الحقيقية اللي بتزيد رصيدك:

١. المهام اليومية والأسبوعية من صفحة المهام — كل مهمة بتتحسب مرة واحدة في فترتها.
٢. مشاهدة الفيديوهات المؤهلة: المشاهدة بتتحسب لما تتفرج فعلاً للآخر، مش بمجرد فتح الصفحة.
٣. الألعاب: كل لعبة مكتملة بترجع نقاط حسب نتيجتها، والنتيجة بتتحسب على السيرفر مش من المتصفح.
٤. تسجيل الدخول اليومي والمكافأة اليومية من صفحة المكافآت.
٥. الإحالات: لما شخص يسجل بكودك ويكمل شروط الإحالة، بتاخد مكافأتك.
٦. المسابقات والإعلانات المكافأة (rewarded ads) لما تكون متاحة.

كل حركة نقاط بتتسجل في سجل النقاط باسم السبب ووقت الحركة، وتقدر تشوفها في صفحة المحفظة وسجل المعاملات. لو رصيدك مش مطابق للي متوقع، افتح السجل وشوف آخر الحركات، ولو لسه فيه فرق كلم الدعم من صفحة الدعم.

ملاحظتين مهمين: النقاط مش بتتحول لبعضها من أقسام تانية، ورصيد الكازينو (الشيبس) منفصل تماماً عن النقاط ومش بيتحول لفلوس.$ar$ AS body_ar,
    $en$Points are the currency you earn by using the platform. The real sources that raise your balance:

1. Daily and weekly tasks on the Tasks page; each task counts once per period.
2. Watching qualified videos: a view counts when you actually watch through, not when the page opens.
3. Games: every completed game pays points based on its result, and the result is computed on the server, not in the browser.
4. The daily login and the daily reward on the Rewards page.
5. Referrals: when someone signs up with your code and completes the referral conditions, you get your reward.
6. Contests and rewarded ads when they are available.

Every points movement is written to the points ledger with its reason and time, and you can see it on the wallet page and in transaction history. If your balance does not match what you expect, open the ledger and check the latest entries; if it still does not add up, contact support.

Two things worth knowing: points do not convert between sections, and the casino chips balance is completely separate from points and never converts to money.$en$ AS body_en,
    ARRAY['نقاط','مكافآت','رصيد']::TEXT[] AS tags
  UNION ALL SELECT
    'withdrawals-manual', 'wallet',
    'السحب: إزاي بيتم وليه مش فوري',
    'Withdrawals: how they work and why they are not instant',
    $ar$السحب على فورتريس بيتم بمراجعة بشرية، مش بتحويل تلقائي. الخطوات:

١. من صفحة المحفظة تطلب سحب بالمبلغ المتاح.
٢. الطلب بيدخل قائمة المراجعة المالية بحالة "قيد الانتظار".
٣. فريق المراجعة بيتأكد من الرصيد ومن إن النقاط مكتسبة فعلاً ومن إن الحساب مش عليه أي مشكلة أمنية.
٤. بعد الموافقة الطلب بيتنفذ يدوياً، وبعدها حالته بتتحول لمدفوع.

السبب إن السحب مش فوري: مفيش بوابة دفع مفعّلة على المنصة، فكل تحويل بيتم خارجها بمراجعة بشرية. ده مقصود لحماية الرصيد ومنع أي تحويل بالغلط.

لو طلبك مرفوض، بيظهر سبب الرفض في سجل الطلبات. أشهر الأسباب: بيانات استلام ناقصة أو غلط، أو رصيد غير مكتسب، أو حساب تحت مراجعة أمنية. صحح السبب وقدم الطلب تاني. متبعتش بيانات حسابك البنكي في الشات العام أو في منشور؛ استخدم تذكرة الدعم بس.$ar$,
    $en$Withdrawals on FORTRESS are reviewed by a human, not transferred automatically. The steps:

1. From the wallet page you request a withdrawal for an available amount.
2. The request enters the finance review queue with the status "pending".
3. The review team confirms the balance, that the points were genuinely earned, and that the account has no security issue.
4. After approval the payout is executed manually and the status moves to paid.

Why it is not instant: no payment gateway is enabled on the platform, so every transfer happens outside it with human review. That is deliberate, to protect balances and prevent a wrong transfer.

If a request is rejected, the reason appears in your requests list. The usual reasons are missing or wrong payout details, points that were not genuinely earned, or an account under security review. Fix the cause and submit again. Never send bank details in public chat or in a post; use a support ticket.$en$,
    ARRAY['سحب','محفظة','دفع']::TEXT[]
  UNION ALL SELECT
    'two-factor-authentication', 'account',
    'تفعيل التحقق الثنائي وحماية الحساب',
    'Two-factor authentication and protecting your account',
    $ar$التحقق الثنائي بيضيف طبقة تانية فوق كلمة السر: كود من تطبيق المصادقة على تليفونك.

التفعيل: افتح صفحة الأمان من حسابك، اختار تفعيل التحقق الثنائي، امسح الكود بكاميرا تطبيق (Google Authenticator أو أي تطبيق TOTP)، وبعدها اكتب الكود الظاهر للتأكيد. في الآخر هتظهر لك أكواد احتياطية — احفظها في مكان آمن، لأنها الطريقة الوحيدة للدخول لو التليفون ضاع.

حسابات الإدارة والموظفين لازم تفعّل التحقق الثنائي قبل ما تقدر تدخل لوحة الإدارة، وده شرط إجباري مش اختياري.

لو ضاع التليفون: استخدم كود احتياطي واحد للدخول، وبعدها افتح صفحة الأمان واربط جهاز جديد. لو الأكواد الاحتياطية كمان ضاعت، مفيش طريقة تستعيد الحساب لوحدك — افتح تذكرة دعم من إيميل الحساب نفسه، وفريق الأمان هيتحقق من هويتك.

من نفس صفحة الأمان تقدر تشوف الجلسات النشطة وتسجل خروج من أي جهاز مش بتاعك، وتشوف سجل تسجيل الدخول بالوقت والبلد.$ar$,
    $en$Two-factor authentication adds a second layer above your password: a code from an authenticator app on your phone.

To enable it: open the Security page on your account, choose enable 2FA, scan the code with an authenticator app (Google Authenticator or any TOTP app), then type the shown code to confirm. You will then see backup codes; store them somewhere safe, because they are the only way in if the phone is lost.

Admin and staff accounts must enable 2FA before they can use the admin panel; it is mandatory, not optional.

If the phone is lost: use one backup code to sign in, then open the Security page and link a new device. If the backup codes are gone too, there is no self-service recovery; open a support ticket from the account email and the security team will verify you.

The same page lists your active sessions, lets you sign out any device that is not yours, and shows your login history with time and country.$en$,
    ARRAY['أمان','2fa','تحقق ثنائي','حساب']::TEXT[]
  UNION ALL SELECT
    'become-a-creator', 'creators',
    'إزاي تبقى مبدع على فورتريس',
    'How to become a creator on FORTRESS',
    $ar$المبدع على فورتريس هو عضو عنده قناة منشورة على المنصة، والناس بتقدر تتابعه وتشوف فيديوهاته وقوائم التشغيل بتاعته.

الطريق: من استوديو المبدع تقدم طلب الانضمام. الطلب بيراجع من فريق إدارة المبدعين، ومش كل طلب بيتقبل — المعيار هو محتوى حقيقي ومنتظم، مش عدد المتابعين.

بعد القبول: قناتك بتظهر في صفحة المبدعين على /creators/اسمك، ومعاها فيديوهاتك المنشورة وقوائم التشغيل اللي بتعملها. تقدر تضيف فيديوهات لقوائم تشغيل من صفحة تحليلات المبدع.

تحليلات المبدع بتوريك مشاهداتك آخر ٣٠ يوم يوم بيوم، والإعجابات والتعليقات والمتابعين الجدد، ونسبة التفاعل، وأقوى فيديوهاتك. الأرقام دي من بيانات حقيقية على فيديوهاتك، ولو مفيش مشاهدات هتقولك مفيش بيانات بدل ما تعرض رقم مزيف.

أرباح المبدع بتتسجل في سجل الأرباح بحالة معلّق لحد ما تتأكد، وبعدها بتمر على مراجعة مالية. السحب بيتم بنفس طريقة السحب العادية: طلب ومراجعة بشرية.

الالتزام الأساسي: الفيديو لازم يكون من حقك تنشره، وممنوع المحتوى المسروق أو المضلل. المخالفة بتوقف القناة.$ar$,
    $en$A creator on FORTRESS is a member with a published channel on the platform; people can follow them and see their videos and playlists.

The path: apply from the Creator Studio. The creator management team reviews the application, and not every application is accepted; the standard is real, consistent content, not follower count.

Once accepted, your channel appears on the creators page at /creators/yourname with your published videos and the playlists you build. You can add videos to playlists from the creator analytics page.

Creator analytics shows your views for the last 30 days day by day, likes, comments, new followers, engagement rate and your top videos. Those numbers come from real data on your videos; with no views it says there is no data instead of showing a fake figure.

Creator earnings are recorded in the earnings ledger as pending until verified, then go through finance review. Withdrawal follows the normal route: a request and a human review.

The core rule: you must own the right to publish the video. Stolen or misleading content is not allowed, and a violation stops the channel.$en$,
    ARRAY['مبدع','قناة','فيديو','تحليلات']::TEXT[]
  UNION ALL SELECT
    'groups-and-forums', 'community',
    'المجموعات والمنتديات: قواعد الاستخدام',
    'Groups and forums: the rules',
    $ar$المجتمع في فورتريس فيه نوعين من المساحات:

المجموعات: فيد مشترك، أي عضو في المجموعة يكتب فيه.
المنتديات: كل موضوع له عنوان وردود، مناسبة للنقاشات الطويلة والأسئلة.

أي عضو يقدر ينشئ مجموعة أو منتدى من صفحة المجتمع، وهو بيبقى مالكها. المالك بيقدر يحدد إذا كانت المساحة عامة (أي عضو يقرأ) أو للأعضاء فقط، ويقدر يمسح أي منشور مخالف فيها.

الانضمام: زر الانضمام بيضيفك لعضوية المساحة، والمالك مش بيقدر يغادر مساحته. لو مساحة للأعضاء فقط، المنشورات فيها مش بتظهر لغير الأعضاء حتى لو معاهم رابط المنشور.

الإشراف: فريق مراجعة المحتوى عنده صلاحية إزالة أي منشور أو تعليق مخالف في أي مساحة. الإزالة مش مسح نهائي للبيانات من السجل، بس بتخفي المحتوى.

ممنوع: السب والإهانة، نشر بيانات شخصية لحد بدون إذنه، روابط نصب، محتوى جنسي، أو تحريض. الإشارة بـ @ بتوصل تنبيه للعضو، فاستخدمها باحترام.

لو شوفت محتوى مخالف، افتح تذكرة دعم من صفحة الدعم وحط رابط المنشور أو التعليق، وفريق مراجعة المحتوى هيتصرف.$ar$,
    $en$The community has two kinds of spaces:

Groups: a shared feed that any member of the group can post in.
Forums: every thread has a title and replies, better for long discussions and questions.

Any member can create a group or a forum from the community page and becomes its owner. The owner chooses whether the space is public (any member can read) or members only, and can remove any rule-breaking post in it.

Joining: the join button adds you to the space membership, and an owner cannot leave their own space. In a members-only space, posts are not shown to non-members even if they have the post link.

Moderation: the content review team can remove any rule-breaking post or comment in any space. Removal hides the content; it is not a silent wipe of the record.

Not allowed: abuse and insults, publishing someone's personal data without consent, scam links, sexual content, or incitement. @ mentions notify the member, so use them respectfully.

If you see rule-breaking content, use the report button or open a support ticket with the link.$en$,
    ARRAY['مجتمع','مجموعات','منتديات','قواعد']::TEXT[]
  UNION ALL SELECT
    'casino-chips-only', 'games',
    'الكازينو: شيبس للعب بس',
    'The casino: chips are for play only',
    $ar$قسم الكازينو على فورتريس بيشتغل بالشيبس، وهي عملة لعب منفصلة تماماً عن النقاط وعن أي رصيد مالي.

قواعد لازم تكون واضحة:
- الشيبس مش بتتحول لفلوس ولا لنقاط، ولا النقاط بتتحول لشيبس.
- مفيش أي مسار في المنصة بيحوّل بين رصيد الكازينو وأي رصيد تاني.
- الشيبس للترفيه بس، ومفيش أي وعد بأرباح منها.

لو رصيد الشيبس خلص، مش هتقدر تكمل لعب لحد ما يزيد من مصادره المعتادة. اللعب مش وسيلة ربح.

الألعاب بتاعة المنصة (الألعاب الأصلية والمسابقات) ليها نظام نقاط منفصل، ونتايجها بتتحسب على السيرفر. أي محاولة للتلاعب بالنتيجة من المتصفح بتلغي الجلسة.

لو حسيت إنك بتلعب أكتر من اللازم، ابعت تذكرة دعم وهنساعدك تحدد لنفسك حدود واضحة. اللعب المسؤول جزء من قواعد المنصة.$ar$,
    $en$The casino section runs on chips, a play currency completely separate from points and from any money balance.

Rules to be clear about:
- Chips never convert to money or to points, and points never convert to chips.
- No path on the platform converts between the casino balance and any other balance.
- Chips are for entertainment only, with no promise of earnings.

If your chips run out you cannot keep playing until they increase from their usual sources. Play is not a way to earn.

The platform's own games (original games and contests) have a separate points system and their results are computed on the server. Any attempt to tamper with a result from the browser cancels the session.

If you feel you are playing more than you want to, use the play limits in settings or contact support. Responsible play is part of the platform rules.$en$,
    ARRAY['كازينو','شيبس','لعب مسؤول']::TEXT[]
  UNION ALL SELECT
    'daily-reward', 'points',
    'المكافأة اليومية وسلسلة الأيام',
    'The daily reward and your streak',
    $ar$كل يوم بتدخل فيه المنصة بيبقى لك مكافأة يومية من صفحة المكافآت.

إزاي بتشتغل:
- المكافأة بتتطالب مرة واحدة في اليوم، وبتتسجل في سجل النقاط بسبب واضح.
- لو دخلت أيام متتالية، سلسلة الأيام بتزيد والمكافأة بتكبر معاها.
- لو فوّت يوم، السلسلة بتبدأ من جديد.
- المكافأة اليومية مختلفة عن المهام اليومية: المهام بتتعمل، والمكافأة بتتطالب.

المهام الأسبوعية بتتجدد كل أسبوع، وليها مكافأة أكبر من اليومية. صفحة المهام بتوريك المتبقي على كل مهمة والوقت المتبقي قبل التجديد.

مفيش مكافأة بتتضاعف من غير سبب مسجل: أي زيادة بتيجي من مستوى VIP أو من مناسبة معلنة، ومكتوبة في السجل. لو شفت رصيد زاد من غير حركة في السجل، كلم الدعم.$ar$,
    $en$Every day you open the platform you have a daily reward waiting on the Rewards page.

How it works:
- The reward is claimed once per day and recorded in the points ledger with a clear reason.
- Consecutive days grow your streak and the reward grows with it.
- Miss a day and the streak restarts.
- The daily reward is separate from daily tasks: tasks are completed, the reward is claimed.

Weekly tasks reset every week and pay more than the daily ones. The tasks page shows what is left on each task and the time until the reset.

No reward is multiplied without a recorded reason: any bonus comes from a VIP level or an announced occasion, and it is written to the ledger. If a balance changed with no ledger entry, contact support.$en$,
    ARRAY['مكافأة','يومي','سلسلة','مهام']::TEXT[]
  UNION ALL SELECT
    'weekly-contest', 'games',
    'المسابقة الأسبوعية: الدخول والترتيب',
    'The weekly contest: entry and ranking',
    $ar$المسابقة الأسبوعية بتتجمع في صفحة المسابقات.

إزاي تشارك: بتدخل المسابقة المفتوحة، وبتلعب أو بتنفذ شرط الدخول اللي مكتوب في صفحتها. الدخول بيتسجل باسمك ووقته، ومش بيتكرر.

الترتيب: بيتحسب من نتايجك الحقيقية في المسابقة، مش من عدد مرات الفتح. النتايج بتتحسب على السيرفر، وأي محاولة تلاعب بتلغي مشاركتك.

الجوايز: بتتحدد من إدارة المنصة قبل بداية المسابقة، وبتتوزع بعد إغلاقها. لو فزت، الجايزة بتتسجل في حسابك وبيمشي عليها نفس قواعد الرصيد العادية.

المواعيد: صفحة المسابقة بتعرض وقت البداية والنهاية والوقت المتبقي. لو المسابقة اتأجلت أو اتلغت، الإعلان بيظهر في نفس الصفحة وفي الإشعارات.

في حالة أي خلاف في النتيجة، القرار النهائي للإدارة بعد مراجعة سجل الجلسات، وتقدر تفتح تذكرة دعم بالتفاصيل.$ar$,
    $en$Weekly contests are collected on the contests page.

How to take part: open the running contest and play, or meet the entry condition written on its page. Your entry is recorded with your name and its time, once only.

Ranking: computed from your real results in the contest, not from how many times you opened it. Results are computed on the server, and any tampering cancels your entry.

Prizes: set by the platform administration before the contest starts and paid out after it closes. If you win, the prize is recorded on your account and follows the normal balance rules.

Timing: the contest page shows the start, the end and the time remaining. If a contest is postponed or cancelled, the announcement appears on the same page and in your notifications.

If there is any dispute over a result, the administration's decision is final after reviewing the session log, and you can open a support ticket with the details.$en$,
    ARRAY['مسابقة','ترتيب','جوائز']::TEXT[]
  UNION ALL SELECT
    'contact-support', 'support',
    'إزاي توصل للدعم بسرعة',
    'How to reach support quickly',
    $ar$الدعم على فورتريس من مكانين:

١. المساعد الذكي: موجود في زرار المحادثة جوه المنصة. بيجاوب على الأسئلة الشائعة عن النقاط والمهام والسحب والألعاب فوراً. لو سؤالك محتاج إنسان، بيظهر لك زرار تحويل لفريق الدعم في المحادثة نفسها.

٢. تذكرة الدعم: من صفحة الدعم. التذكرة بتتحول للقسم المناسب (دعم فني، مالية، مراجعة محتوى) حسب نوع المشكلة، وبتتسجل باسمك وبتقدر تتابع ردود الموظف في نفس التذكرة.

عشان نساعدك بسرعة، اكتب في التذكرة: اسم المستخدم، وقت المشكلة، وإيه اللي حصل بالتفصيل، وصورة شاشة لو ممكن. متبعتش كلمة السر أو أكواد التحقق أو بيانات حسابك البنكي في أي تذكرة.

بعد ما المشكلة تتحل، بيظهر لك تقييم للموظف اللي ساعدك. التقييم بيتسجل على اسمه ومهم جداً لتحسين الخدمة.

وقت الرد بيعتمد على ضغط التذاكر، والتذاكر بتتوزع على الموظفين اللي على الشيفت. لو التذكرة اتأخرت، متفتحش تذكرة جديدة بنفس المشكلة — التذكرة المفتوحة بتفضل في الدور.$ar$,
    $en$Support on FORTRESS comes from two places:

1. The assistant: the chat button inside the platform answers common questions about points, tasks, withdrawals and games immediately. If your question needs a human, a handoff button to the support team appears in that same chat.

2. Support tickets: from the support page. The ticket is routed to the right department (technical, finance, content review) based on the issue, is recorded under your name, and you follow the staff replies in the same ticket.

To get help fast, include in the ticket: your username, when it happened, exactly what happened, and a screenshot if you can. Never send your password, verification codes or bank details in any ticket.

Once the issue is solved you are asked to rate the staff member who helped. The rating is recorded against them and matters for service quality.

Reply time depends on ticket load, and tickets go to staff who are on shift. If a ticket is slow, do not open a second one for the same issue; the open ticket keeps its place in the queue.$en$,
    ARRAY['دعم','تذكرة','مساعدة']::TEXT[]
) AS a
CROSS JOIN LATERAL (
  SELECT "id" FROM "User"
  WHERE "isRoot" = true OR "role"::text = 'ROOT_ADMIN'
  ORDER BY "isRoot" DESC, "createdAt" ASC
  LIMIT 1
) AS root
ON CONFLICT ("slug") DO NOTHING;
