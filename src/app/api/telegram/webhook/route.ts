import { prisma } from '@/lib/db';
import { referralStats, REFERRAL_SIGNUP_POINTS, REFERRAL_ACTIVE_POINTS, REFERRAL_JOINEE_POINTS } from '@/lib/referral';
import { awardPoints, pointsToEgp, MIN_REDEEM_POINTS, levelForPoints } from '@/lib/points';
import { notify } from '@/lib/notify';
import { audit } from '@/lib/audit';
import { shiftSummaryAr } from '@/lib/shift';
import { handleHiringText, handleHiringCallback } from '@/lib/hiring-bot';
import { checkRateLimit } from '@/lib/rate-limit';
import { handleRegisterText, handleRegisterCallback, registerPromptScreen, guestHomeScreen } from '@/lib/register-bot';
import { commandNeedsAccount, callbackNeedsAccount } from '@/lib/bot-gate';
import { claimDailyBonus, CASINO_GAMES } from '@/lib/casino';
import {
  sendTelegramMessage,
  editTelegramMessage,
  answerCallback,
  isTelegramOwner,
  esc,
  findUserByHandle,
  getTelegramConfig,
  webhookSecretMatches,
  appUrl,
  menuFor,
  userMenu,
  BTN
} from '@/lib/telegram';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type TgUser = { id: number; first_name?: string; username?: string };
type TgMessage = {
  message_id: number;
  from?: TgUser;
  chat: { id: number; type: string };
  text?: string;
};
type TgUpdate = {
  update_id: number;
  message?: TgMessage;
  callback_query?: {
    id: string;
    from: TgUser;
    data?: string;
    message?: { message_id: number; chat: { id: number } };
  };
};

const HELP_USER = [
  '<b>🛡️ أوامر بوت فورتريــس</b>',
  '',
  '💰 /balance — رصيدك ونقاطك',
  '🎁 /daily — مكافأة اليوم',
  '🎮 /games — ألعاب النقاط',
  '🎰 /casino — طاولات الكازينو',
  '🏆 /top — المتصدرون',
  '🎁 /invite — رابط دعوة أصدقائك',
  '🔗 /link &lt;كود&gt; — ربط حسابك',
  '🆘 /support — الدعم',
  '📋 /menu — القائمة بالأزرار',
  'ℹ️ /help — قائمة الأوامر'
].join('\n');

const HELP_OWNER = [
  HELP_USER,
  '',
  '<b>👑 أوامر المالك</b>',
  '➕ /credit &lt;يوزر&gt; &lt;نقاط&gt; [ملاحظة]',
  '💵 /cash &lt;يوزر&gt; &lt;جنيه&gt; [ملاحظة]',
  '📣 /broadcast &lt;رسالة&gt; — إرسال للجميع',
  '📊 /stats — إحصائيات المنصة'
].join('\n');

const HELP_STAFF = ['', '<b>🛡️ أوامر الموظفين</b>', '🕒 /shift — مواعيد شغلك وتنبيهات الشفت'].join('\n');

function helpFor(owner: boolean, staff = false) {
  const base = owner ? HELP_OWNER : HELP_USER;
  return staff ? `${base}\n${HELP_STAFF}` : base;
}

async function isStaffTelegram(telegramId: number): Promise<boolean> {
  const u = await prisma.user.findUnique({ where: { telegramId: String(telegramId) }, select: { staff: { select: { active: true } } } });
  return Boolean(u?.staff?.active);
}

function fmt(n: number) {
  return Number(n || 0).toLocaleString('en-US');
}

/** Resolve the platform account linked to a Telegram id. */
async function linkedUser(telegramId: number) {
  return prisma.user.findUnique({
    where: { telegramId: String(telegramId) },
    select: {
      id: true,
      username: true,
      pointsBalance: true,
      verified: true,
      createdAt: true,
      profile: { select: { displayName: true, avatarUrl: true } }
    }
  });
}

/* ------------------------------------------------------------------ */
/* Message screens                                                     */
/* ------------------------------------------------------------------ */

function welcomeText(firstName: string, _telegramId: number, owner: boolean) {
  return [
    '🛡️ <b>FORTRESS</b>',
    `أهلاً بيك يا <b>${esc(firstName)}</b>`,
    '━━━━━━━━━━━━━━━━',
    '',
    'كل خدمات حسابك في مكان واحد.',
    'تابع نقاطك ومكافآتك، افتح الألعاب، وشوف آخر التحديثات بسهولة.',
    '',
    '<b>اختار القسم اللي محتاجه من القائمة بالأسفل 👇</b>',
    owner ? '' : '',
    owner ? '👑 <b>وضع المالك مفعّل</b> — أدوات الإدارة متاحة في القائمة.' : ''
  ]
    .filter(Boolean)
    .join('\n');
}

async function balanceScreen(telegramId: number, owner: boolean) {
  const u = await linkedUser(telegramId);
  if (!u) {
    return {
      text: [
        '🔗 <b>حسابك مش مربوط لسه</b>',
        '',
        'اربط حسابك في ثانية واحدة:',
        '1. افتح إعدادات حسابك في المنصة',
        '2. اضغط «ربط تليجرام» وانسخ الكود',
        '3. ابعت هنا: <code>/link الكود</code>',
        '',
        'أو اضغط زر «ربط الحساب» تحت 👇'
      ].join('\n'),
      keyboard: [
        [{ text: BTN.link, callback_data: 'menu:link' }],
        [{ text: BTN.site, url: appUrl('/settings') }],
        [{ text: BTN.back, callback_data: 'menu:home' }]
      ]
    };
  }
  const level = levelForPoints(u.pointsBalance);
  const name = u.profile?.displayName || u.username;
  const text = [
    `💰 <b>محفظة ${esc(name)}</b>${u.verified ? ' ✅' : ''}`,
    '',
    `⭐ النقاط: <b>${fmt(u.pointsBalance)}</b>`,
    `💵 تعادل: <b>${fmt(pointsToEgp(u.pointsBalance))} جنيه</b>`,
    `🏅 المستوى: <b>${level}</b>`,
    `📅 عضو منذ: ${u.createdAt.toLocaleDateString('ar-EG')}`,
    '',
    `ℹ️ كل <b>100 نقطة = 1 جنيه</b> — الحد الأدنى للتحويل ${fmt(MIN_REDEEM_POINTS)} نقطة.`
  ].join('\n');
  return {
    text,
    keyboard: [
      [{ text: BTN.daily, callback_data: 'menu:daily' }, { text: BTN.redeem, callback_data: 'menu:redeem' }],
      [{ text: BTN.casino, callback_data: 'menu:casino' }, { text: BTN.games, callback_data: 'menu:games' }],
      [{ text: BTN.refresh, callback_data: 'menu:balance' }],
      [{ text: BTN.back, callback_data: 'menu:home' }]
    ]
  };
}

async function dailyScreen(telegramId: number) {
  const u = await linkedUser(telegramId);
  if (!u) {
    return {
      text: '🔗 لازم تربط حسابك الأول عشان تستلم المكافأة.\nابعت /link الكود أو اضغط زر «ربط الحساب».',
      keyboard: [
        [{ text: BTN.link, callback_data: 'menu:link' }],
        [{ text: BTN.back, callback_data: 'menu:home' }]
      ]
    };
  }
  const res = await claimDailyBonus(u.id);
  const fresh = await prisma.user.findUnique({ where: { id: u.id }, select: { casinoBalance: true } });
  const balance = fresh?.casinoBalance ?? 0;
  const text = res.claimed
    ? [
        '🎁 <b>مبروك! استلمت مكافأة اليوم</b>',
        '',
        `➕ أضفنا <b>${fmt(res.amount)} نقطة ترفيهية</b> لرصيد الكازينو (للعب فقط، مش بتتحوّل لفلوس ولا لنقاط المحفظة).`,
        `💰 نقاطك الترفيهية الحالية: <b>${fmt(balance)}</b>`,
        '',
        'ارجع بكره نفس الوقت لمكافأة جديدة 😉'
      ].join('\n')
    : [
        '⏳ <b>استلمت مكافأة اليوم بالفعل</b>',
        '',
        `⏰ المكافأة الجاية متاحة: <b>${res.nextAt.toLocaleString('ar-EG')}</b>`,
        `💰 نقاطك الترفيهية الحالية: <b>${fmt(balance)}</b>`
      ].join('\n');
  return {
    text,
    keyboard: [
      [{ text: BTN.casino, callback_data: 'menu:casino' }, { text: BTN.balance, callback_data: 'menu:balance' }],
      [{ text: BTN.back, callback_data: 'menu:home' }]
    ]
  };
}

function gamesScreen() {
  const rows = [
    [{ text: '🧠 العب ألعاب النقاط', url: appUrl('/games') }],
    [{ text: '🎯 تحدي اليوم', url: appUrl('/games/trivia-daily') }],
    [{ text: BTN.casino, callback_data: 'menu:casino' }],
    [{ text: BTN.back, callback_data: 'menu:home' }]
  ];
  return {
    text: [
      '🎮 <b>ألعاب النقاط</b>',
      '',
      'العب واجمع نقاط، وكل النتائج متحققة على السيرفر:',
      '• 🧠 Quiz — أسئلة ذكاء',
      '• 🃏 Memory — لعبة الذاكرة',
      '• ⚡ Reaction — سرعة الاستجابة',
      '• 🧩 Puzzle — ألغاز',
      '',
      'اختار لعبة وابدأ 👇'
    ].join('\n'),
    keyboard: rows
  };
}

function casinoScreen() {
  const rows = CASINO_GAMES.map((g) => [{ text: `${g.icon} ${g.titleAr}`, url: appUrl(`/casino/${g.slug}`) }]);
  return {
    text: [
      '🎰 <b>كازينو فورتريــس</b>',
      '',
      'العب بنقاط حسابك — عادل ومتحقق (Provably Fair):',
      ...CASINO_GAMES.map((g) => `${g.icon} <b>${esc(g.titleAr)}</b> — ${esc(g.taglineAr)}`),
      '',
      '⚠️ اللعب بالنقاط فقط، بلا أموال حقيقية.'
    ].join('\n'),
    keyboard: [...rows, [{ text: BTN.back, callback_data: 'menu:home' }]]
  };
}

async function redeemScreen(telegramId: number) {
  const u = await linkedUser(telegramId);
  const points = u?.pointsBalance ?? 0;
  const canRedeem = points >= MIN_REDEEM_POINTS;
  return {
    text: [
      '🏦 <b>تحويل النقاط لرصيد</b>',
      '',
      `⭐ رصيدك: <b>${fmt(points)} نقطة</b>`,
      `💵 يعادل: <b>${fmt(pointsToEgp(points))} جنيه</b>`,
      `📉 الحد الأدنى: ${fmt(MIN_REDEEM_POINTS)} نقطة`,
      '',
      canRedeem
        ? '✅ رصيدك كافي — افتح المحفظة واضغط «تحويل النقاط».'
        : `❗ ناقصك <b>${fmt(MIN_REDEEM_POINTS - points)} نقطة</b> — العب أو استلم مكافأة اليوم.`
    ].join('\n'),
    keyboard: [
      [{ text: '🏦 فتح المحفظة', url: appUrl('/wallet') }],
      [{ text: BTN.daily, callback_data: 'menu:daily' }, { text: BTN.casino, callback_data: 'menu:casino' }],
      [{ text: BTN.back, callback_data: 'menu:home' }]
    ]
  };
}

async function leaderboardScreen() {
  const top = await prisma.user.findMany({
    where: { status: 'ACTIVE' },
    orderBy: { pointsBalance: 'desc' },
    take: 10,
    select: { username: true, pointsBalance: true, profile: { select: { displayName: true } } }
  });
  const medals = ['🥇', '🥈', '🥉'];
  const lines = top.map(
    (u, i) =>
      `${medals[i] || `${i + 1}.`} <b>${esc(u.profile?.displayName || u.username)}</b> — ${fmt(u.pointsBalance)} ⭐`
  );
  return {
    text: ['🏆 <b>أفضل 10 لاعبين بالنقاط</b>', '', ...(lines.length ? lines : ['لا يوجد لاعبون بعد.'])].join('\n'),
    keyboard: [
      [{ text: BTN.casino, callback_data: 'menu:casino' }, { text: BTN.balance, callback_data: 'menu:balance' }],
      [{ text: BTN.back, callback_data: 'menu:home' }]
    ]
  };
}

async function linkScreen(telegramId: number) {
  const u = await linkedUser(telegramId);
  if (u) {
    return {
      text: `✅ حسابك مربوط بالفعل: <b>@${esc(u.username)}</b>\n💰 رصيدك: ${fmt(u.pointsBalance)} نقطة`,
      keyboard: [
        [{ text: BTN.balance, callback_data: 'menu:balance' }],
        [{ text: BTN.back, callback_data: 'menu:home' }]
      ]
    };
  }
  return {
    text: [
      '🔗 <b>ربط حسابك</b>',
      '',
      'الطريقة الأسهل:',
      '1. افتح <b>الإعدادات</b> في المنصة',
      '2. اضغط «ربط تليجرام» وانسخ الكود',
      '3. ابعت الكود هنا بالأمر:',
      '<code>/link الكود</code>',
      '',
      '⚠️ الكود صالحة لمدة محدودة — لو انتهت اطلب واحد جديد.'
    ].join('\n'),
    keyboard: [
      [{ text: '⚙️ فتح الإعدادات', url: appUrl('/settings') }],
      [{ text: BTN.back, callback_data: 'menu:home' }]
    ]
  };
}

async function inviteScreen(telegramId: number) {
  const u = await linkedUser(telegramId);
  if (!u) {
    return {
      text: [
        '🔗 <b>اربط حسابك الأول</b>',
        '',
        'عشان أقدر أطلعلك رابط الدعوة الخاص بك، اربط حسابك:',
        '<code>/link الكود</code>'
      ].join('\n'),
      keyboard: [[{ text: BTN.link, callback_data: 'menu:link' }], [{ text: BTN.back, callback_data: 'menu:home' }]]
    };
  }

  const s = await referralStats(u.id);
  const link = appUrl(`/join/${s.code}`);
  return {
    text: [
      '🎁 <b>ادعُ أصدقاءك واكسب نقاطًا</b>',
      '',
      `كودك: <code>${s.code}</code>`,
      `رابطك: ${link}`,
      '',
      `👥 دعوات مسجّلة: <b>${fmt(s.total)}</b>`,
      `⚡ أعضاء نشطون: <b>${fmt(s.active)}</b>`,
      `⭐ نقاط كسبتها من الدعوات: <b>${fmt(s.pointsEarned)}</b>`,
      '',
      `<b>النقاط:</b> +${REFERRAL_SIGNUP_POINTS} عند تسجيل صديقك، +${REFERRAL_ACTIVE_POINTS} لما يبدأ يتفرّج أو يلعب، وهو بياخد +${REFERRAL_JOINEE_POINTS} هدية.`,
      '',
      'شارك الرابط على واتساب أو تلجرام 👇'
    ].join('\n'),
    keyboard: [
      [{ text: '📤 مشاركة الرابط', url: `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent('انضم إليّ على FORTRESS واحصل على نقاط هدية 🎁')}` }],
      [{ text: '🔗 فتح صفحة الدعوات', url: appUrl('/invite') }],
      [{ text: BTN.back, callback_data: 'menu:home' }]
    ]
  };
}

function shortsScreen() {
  return {
    text: [
      '🎬 <b>فيديوهات فورتريس</b>',
      '',
      'شورتس قصيرة، ترند يومي، ومحتوى من صنّاع عرب.',
      'شاهد واربح نقاط مع كل فيديو — وارفع فيديوهاتك من المنصة.',
      '',
      '• الرائج الآن — الأكثر مشاهدة اليوم',
      '• الأحدث — نزل توّاً',
      '• ارفع فيديو — وابدأ تكسب من المشاهدات'
    ].join('\n'),
    keyboard: [
      [{ text: '🔥 الرائج', url: appUrl('/shorts?sort=trending') }, { text: '🆕 الأحدث', url: appUrl('/shorts?sort=latest') }],
      [{ text: '⬆️ ارفع فيديو', url: appUrl('/upload') }],
      [{ text: BTN.back, callback_data: 'menu:home' }]
    ]
  };
}

function rewardsScreen() {
  return {
    text: [
      '🏆 <b>مركز المكافآت</b>',
      '',
      'كل نشاط على المنصة يتحوّل نقاط:',
      '• مشاهدة الفيديوهات والإعلانات المكافأة',
      '• المهام اليومية وتحديات اللعب',
      '• دعوة الأصدقاء (نقاط لك ولصاحبك)',
      '• الترقّي في المستويات وفتح مزايا VIP',
      '',
      'النقاط تُحوَّل لرصيد قابل للسحب من المحفظة عند بلوغ الحد الأدنى.'
    ].join('\n'),
    keyboard: [
      [{ text: '🎁 مكافأة اليوم', callback_data: 'menu:daily' }, { text: '🏦 تحويل نقاط', callback_data: 'menu:redeem' }],
      [{ text: '🎁 دعوة أصدقاء', callback_data: 'menu:invite' }],
      [{ text: '🏆 فتح مركز المكافآت', url: appUrl('/rewards') }],
      [{ text: BTN.back, callback_data: 'menu:home' }]
    ]
  };
}

function vipScreen() {
  return {
    text: [
      '👑 <b>عضوية VIP</b>',
      '',
      'مزايا حصرية لأعضاء فورتريس VIP:',
      '• مضاعف نقاط على المشاهدة والإعلانات',
      '• سحب أسرع وأولوية في المعالجة',
      '• طاولات وبطولات حصرية',
      '• شارة VIP بجانب اسمك في كل مكان',
      '',
      'ترقّى بمستواك تلقائياً كل ما زاد نشاطك.'
    ].join('\n'),
    keyboard: [
      [{ text: '👑 صفحة VIP', url: appUrl('/vip') }],
      [{ text: '💼 المحفظة', callback_data: 'menu:wallet' }],
      [{ text: BTN.back, callback_data: 'menu:home' }]
    ]
  };
}

function downloadScreen() {
  return {
    text: [
      '📲 <b>تطبيق فورتريس للأندرويد</b>',
      '',
      'نفس المنصة على موبايلك:',
      '• إشعارات فورية للفيديوهات والمكافآت',
      '• تشغيل أسرع وإعلانات مكافأة',
      '• تثبيت بضغطة واحدة (تثبيت / إلغاء)',
      '',
      'اضغط «تحميل التطبيق» واتبع نافذة التثبيت.'
    ].join('\n'),
    keyboard: [
      [{ text: '📲 تحميل التطبيق', url: appUrl('/download') }],
      [{ text: '🌐 فتح المنصة', url: appUrl('/') }],
      [{ text: BTN.back, callback_data: 'menu:home' }]
    ]
  };
}

function walletScreen(balance: number | null) {
  return {
    text: [
      '👛 <b>المحفظة</b>',
      '',
      balance === null ? 'اربط حسابك الأول عشان تشوف رصيدك.' : `💰 رصيد النقاط: <b>${fmt(balance)}</b> نقطة`,
      '',
      'المحفظة فيها 4 أرصدة منفصلة:',
      '• نقاط المكافآت',
      '• رصيد قابل للسحب (من المكافآت)',
      '• رصيد الكازينو الحقيقي (حيث يكون مرخّصاً)',
      '• عملات اللعب الافتراضية'
    ].join('\n'),
    keyboard: [
      [{ text: '🏦 تحويل نقاط', callback_data: 'menu:redeem' }, { text: '🔗 ربط الحساب', callback_data: 'menu:link' }],
      [{ text: '💼 فتح المحفظة', url: appUrl('/wallet') }],
      [{ text: BTN.back, callback_data: 'menu:home' }]
    ]
  };
}

function supportScreen() {
  return {
    text: [
      '🆘 <b>الدعم الفني</b>',
      '',
      'لو عندك مشكلة في الحساب أو الدفع أو البلاغات:',
      '• افتح صفحة الدعم وابعت تذكرة',
      '• أو راسلنا من المنصة مباشرة',
      '',
      'هنرد عليك في أقرب وقت 💙'
    ].join('\n'),
    keyboard: [
      [{ text: '🆘 فتح الدعم', url: appUrl('/support') }],
      [{ text: BTN.back, callback_data: 'menu:home' }]
    ]
  };
}

/* ------------------------------------------------------------------ */
/* Owner screens                                                       */
/* ------------------------------------------------------------------ */

async function ownerStats() {
  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000);
  const [users, videos, openReports, pendingPayouts, bets24, staked] = await Promise.all([
    prisma.user.count(),
    prisma.video.count({ where: { status: 'PUBLISHED' } }),
    prisma.report.count({ where: { status: 'OPEN' } }),
    prisma.payout.count({ where: { status: { in: ['REQUESTED', 'APPROVED', 'PROCESSING'] } } }),
    prisma.casinoBet.count({ where: { createdAt: { gte: dayAgo } } }),
    prisma.casinoBet.aggregate({ where: { createdAt: { gte: dayAgo } }, _sum: { betPoints: true, payoutPoints: true } })
  ]);
  return {
    text: [
      '📊 <b>إحصائيات فورتريــس</b>',
      '',
      `👥 المستخدمون: <b>${fmt(users)}</b>`,
      `🎬 الفيديوهات: <b>${fmt(videos)}</b>`,
      `🚩 بلاغات مفتوحة: <b>${fmt(openReports)}</b>`,
      `💸 طلبات صرف معلقة: <b>${fmt(pendingPayouts)}</b>`,
      '',
      '🎰 <b>كازينو آخر 24 ساعة</b>',
      `• جولات: ${fmt(bets24)}`,
      `• إجمالي الرهان: ${fmt(staked._sum.betPoints ?? 0)} ⭐`,
      `• إجمالي المدفوع: ${fmt(staked._sum.payoutPoints ?? 0)} ⭐`
    ].join('\n'),
    keyboard: [
      [{ text: '🖥️ لوحة الإدارة', url: appUrl('/admin') }],
      [{ text: BTN.refresh, callback_data: 'owner:stats' }, { text: BTN.back, callback_data: 'menu:home' }]
    ]
  };
}

async function ownerReports() {
  const reports = await prisma.report.findMany({
    where: { status: 'OPEN' },
    orderBy: { createdAt: 'desc' },
    take: 6,
    select: { id: true, targetType: true, reason: true, createdAt: true }
  });
  const lines = reports.map(
    (r) => `• <b>${r.targetType}</b> — ${esc(r.reason)} <i>(${r.createdAt.toLocaleDateString('ar-EG')})</i>`
  );
  return {
    text: ['🚩 <b>أحدث البلاغات المفتوحة</b>', '', ...(lines.length ? lines : ['✅ لا توجد بلاغات مفتوحة.'])].join('\n'),
    keyboard: [
      [{ text: '🖥️ مراجعة البلاغات', url: appUrl('/admin/reports') }],
      [{ text: BTN.refresh, callback_data: 'owner:reports' }, { text: BTN.back, callback_data: 'menu:home' }]
    ]
  };
}

async function ownerPayouts() {
  const payouts = await prisma.payout.findMany({
    where: { status: { in: ['REQUESTED', 'APPROVED', 'PROCESSING'] } },
    orderBy: { requestedAt: 'desc' },
    take: 6,
    select: { id: true, amountCents: true, currency: true, status: true, user: { select: { username: true } } }
  });
  const lines = payouts.map(
    (p) => `• <b>@${esc(p.user.username)}</b> — ${fmt(p.amountCents / 100)} ${p.currency} <i>${p.status}</i>`
  );
  return {
    text: ['💸 <b>طلبات الصرف المعلقة</b>', '', ...(lines.length ? lines : ['✅ لا توجد طلبات معلقة.'])].join('\n'),
    keyboard: [
      [{ text: '🖥️ إدارة الصرف', url: appUrl('/admin/payouts') }],
      [{ text: BTN.refresh, callback_data: 'owner:payouts' }, { text: BTN.back, callback_data: 'menu:home' }]
    ]
  };
}

function ownerInstruction(kind: 'credit' | 'cash' | 'broadcast') {
  const map = {
    credit: [
      '➕ <b>إضافة نقاط</b>',
      '',
      'ابعت الأمر بالشكل ده:',
      '<code>/credit @username 5000 مكافأة</code>'
    ],
    cash: [
      '💵 <b>إضافة رصيد مالي</b>',
      '',
      'ابعت الأمر بالشكل ده:',
      '<code>/cash @username 50 مكافأة</code>'
    ],
    broadcast: [
      '📣 <b>رسالة جماعية</b>',
      '',
      'ابعت الأمر بالشكل ده:',
      '<code>/broadcast نص الرسالة</code>',
      '',
      '⚠️ الرسالة تروح لكل المستخدمين المربوطين بتليجرام.'
    ]
  };
  return {
    text: map[kind].join('\n'),
    keyboard: [[{ text: BTN.back, callback_data: 'menu:home' }]]
  };
}

/* ------------------------------------------------------------------ */
/* Callback router                                                     */
/* ------------------------------------------------------------------ */

async function handleCallback(cq: NonNullable<TgUpdate['callback_query']>) {
  const chatId = cq.message?.chat.id;
  const messageId = cq.message?.message_id;
  const data = cq.data || '';
  // Hiring flow (/jobs) is separate from the player menus.
  if (data.startsWith('job:')) {
    await handleHiringCallback(cq);
    return;
  }
  // Signup from the bot (/register) runs on its own session, before any player menu.
  if (data.startsWith('reg:')) {
    const reg = await handleRegisterCallback(cq.from, data.slice(4));
    await answerCallback(cq.id, reg ? undefined : 'الإجراء ده مش متاح.');
    if (reg && chatId) {
      const edited = messageId
        ? await editTelegramMessage(chatId, messageId, reg.text, { markdown: true, keyboard: reg.keyboard })
        : false;
      if (!edited) await sendTelegramMessage(chatId, reg.text, { markdown: true, keyboard: reg.keyboard });
    }
    return;
  }

  const owner = await isTelegramOwner(cq.from.id);

  // Player buttons need a platform account; signup, linking, hiring and help stay open.
  if (!owner && callbackNeedsAccount(data)) {
    const linked = await linkedUser(cq.from.id);
    if (!linked) {
      const gate = registerPromptScreen();
      await answerCallback(cq.id, 'محتاج حساب الأول.');
      if (chatId && messageId) {
        const edited = await editTelegramMessage(chatId, messageId, gate.text, { markdown: true, keyboard: gate.keyboard });
        if (edited) return;
      }
      if (chatId) await sendTelegramMessage(chatId, gate.text, { markdown: true, keyboard: gate.keyboard });
      return;
    }
  }

  let screen: { text: string; keyboard: ReturnType<typeof userMenu> } | null = null;

  if (data === 'menu:home') {
    const guest = !owner && !(await linkedUser(cq.from.id));
    screen = guest
      ? guestHomeScreen(cq.from.first_name || 'صديقي', cq.from.id)
      : {
          text: welcomeText(cq.from.first_name || 'صديقي', cq.from.id, owner),
          keyboard: menuFor(owner)
        };
  } else if (data === 'menu:balance') {
    screen = await balanceScreen(cq.from.id, owner);
  } else if (data === 'menu:daily') {
    screen = await dailyScreen(cq.from.id);
  } else if (data === 'menu:games') {
    screen = gamesScreen();
  } else if (data === 'menu:casino') {
    screen = casinoScreen();
  } else if (data === 'menu:redeem') {
    screen = await redeemScreen(cq.from.id);
  } else if (data === 'menu:leaderboard') {
    screen = await leaderboardScreen();
  } else if (data === 'menu:link') {
    screen = await linkScreen(cq.from.id);
  } else if (data === 'menu:invite') {
    screen = await inviteScreen(cq.from.id);
  } else if (data === 'menu:support') {
    screen = supportScreen();
  } else if (data === 'menu:shorts') {
    screen = shortsScreen();
  } else if (data === 'menu:rewards') {
    screen = rewardsScreen();
  } else if (data === 'menu:vip') {
    screen = vipScreen();
  } else if (data === 'menu:download') {
    screen = downloadScreen();
  } else if (data === 'menu:wallet') {
    const u = await linkedUser(cq.from.id);
    screen = walletScreen(u ? u.pointsBalance : null);
  } else if (data === 'menu:help') {
    screen = { text: helpFor(owner, await isStaffTelegram(cq.from.id)), keyboard: menuFor(owner) };
  } else if (data === 'owner:stats' && owner) {
    screen = await ownerStats();
  } else if (data === 'owner:reports' && owner) {
    screen = await ownerReports();
  } else if (data === 'owner:payouts' && owner) {
    screen = await ownerPayouts();
  } else if (data === 'owner:credit' && owner) {
    screen = ownerInstruction('credit');
  } else if (data === 'owner:cash' && owner) {
    screen = ownerInstruction('cash');
  } else if (data === 'owner:broadcast' && owner) {
    screen = ownerInstruction('broadcast');
  }

  await answerCallback(cq.id, screen ? undefined : 'الإجراء ده مش متاح.');
  if (!screen) return;

  if (chatId && messageId) {
    const edited = await editTelegramMessage(chatId, messageId, screen.text, { markdown: true, keyboard: screen.keyboard });
    if (edited) return;
  }
  if (chatId) {
    await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
  }
}

/* ------------------------------------------------------------------ */
/* Webhook entry point                                                 */
/* ------------------------------------------------------------------ */

export async function POST(req: Request) {
  // Reject forged updates: Telegram echoes the secret we registered with setWebhook.
  const { token } = await getTelegramConfig();
  if (!token || !webhookSecretMatches(token, req.headers.get('x-telegram-bot-api-secret-token'))) {
    return new Response('forbidden', { status: 403 });
  }
  let update: TgUpdate;
  try {
    update = (await req.json()) as TgUpdate;
  } catch {
    return Response.json({ ok: true });
  }

  try {
    if (update.callback_query) {
      await handleCallback(update.callback_query);
      return Response.json({ ok: true });
    }

    const msg = update.message;
    if (!msg?.text || !msg.from) return Response.json({ ok: true });

    const chatId = msg.chat.id;
    const fromId = msg.from.id;
    const text = msg.text.trim();
    const owner = await isTelegramOwner(fromId);

    // /jobs and the guided application answers; any other command falls through unchanged.
    if (await handleHiringText(chatId, msg.from, text)) return Response.json({ ok: true });

    // /register and its guided answers (email, username, password). Separate from hiring.
    if (await handleRegisterText(chatId, msg.from, text, msg.message_id)) return Response.json({ ok: true });

    const [rawCmd, ...args] = text.split(/\s+/);
    const cmd = rawCmd.toLowerCase().split('@')[0];

    // Player features need a platform account. Hiring, linking and signup stay open to everyone.
    if (!owner && commandNeedsAccount(cmd) && !(await linkedUser(fromId))) {
      const gate = registerPromptScreen();
      await sendTelegramMessage(chatId, gate.text, { markdown: true, keyboard: gate.keyboard });
      return Response.json({ ok: true });
    }

    switch (cmd) {
      case '/start': {
        const code = args[0];
        if (code) {
          // A link code is a credential, so guesses are counted per Telegram
          // account: ten tries per quarter hour, then a pause. Without this the
          // bot is an unlimited oracle for anyone willing to send messages.
          try {
            await checkRateLimit(`tg-link-attempt:${fromId}`, 10, 900);
          } catch {
            await sendTelegramMessage(chatId, '⏳ محاولات ربط كتير من الحساب ده. استنى ربع ساعة وجرب تاني.', { markdown: true });
            return Response.json({ ok: true });
          }
          const linked = await linkByCode(code, fromId);
          if (linked) {
            await sendTelegramMessage(
              chatId,
              `✅ تم ربط حسابك <b>@${esc(linked.username)}</b> بنجاح.\n💰 رصيدك: ${fmt(linked.pointsBalance)} نقطة${await staffNote(linked.id)}`,
              { markdown: true, keyboard: menuFor(owner) }
            );
            break;
          }
        }
        const guest = !owner && !(await linkedUser(fromId));
        if (guest) {
          const screen = guestHomeScreen(msg.from.first_name || 'صديقي', fromId);
          await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
          break;
        }
        await sendTelegramMessage(chatId, welcomeText(msg.from.first_name || 'صديقي', fromId, owner), {
          markdown: true,
          keyboard: menuFor(owner)
        });
        break;
      }

      case '/menu': {
        const guest = !owner && !(await linkedUser(fromId));
        if (guest) {
          const screen = guestHomeScreen(msg.from.first_name || 'صديقي', fromId);
          await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
          break;
        }
        await sendTelegramMessage(chatId, welcomeText(msg.from.first_name || 'صديقي', fromId, owner), {
          markdown: true,
          keyboard: menuFor(owner)
        });
        break;
      }

      case '/help': {
        await sendTelegramMessage(chatId, helpFor(owner, await isStaffTelegram(fromId)), { markdown: true, keyboard: menuFor(owner) });
        break;
      }

      case '/id': {
        await sendTelegramMessage(
          chatId,
          `🆔 آيدي تليجرام: <code>${fromId}</code>\n👤 يوزرنيم: ${msg.from.username ? '@' + esc(msg.from.username) : '—'}`,
          { markdown: true }
        );
        break;
      }

      case '/link': {
        const code = args[0];
        if (code) {
          // A link code is a credential, so guesses are counted per Telegram
          // account: ten tries per quarter hour, then a pause. Without this the
          // bot is an unlimited oracle for anyone willing to send messages.
          try {
            await checkRateLimit(`tg-link-attempt:${fromId}`, 10, 900);
          } catch {
            await sendTelegramMessage(chatId, '⏳ محاولات ربط كتير من الحساب ده. استنى ربع ساعة وجرب تاني.', { markdown: true });
            return Response.json({ ok: true });
          }
        }
        if (!code) {
          const screen = await linkScreen(fromId);
          await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
          break;
        }
        const linked = await linkByCode(code, fromId);
        await sendTelegramMessage(
          chatId,
          linked
            ? `✅ تم ربط حسابك <b>@${esc(linked.username)}</b>.\n💰 رصيدك: ${fmt(linked.pointsBalance)} نقطة${await staffNote(linked.id)}`
            : '❌ الكود غلط أو انتهت صلاحيته. اطلب كود جديد من إعدادات حسابك.',
          { markdown: true, keyboard: menuFor(owner) }
        );
        break;
      }

      case '/shift': {
        const me = await linkedUser(fromId);
        if (!me) {
          await sendTelegramMessage(chatId, '🔗 اربط حسابك الأول: <code>/link الكود</code>', { markdown: true });
          break;
        }
        const note = await staffNote(me.id);
        await sendTelegramMessage(chatId, note ? note.trim() : 'الأمر ده للموظفين بس.', { markdown: true });
        break;
      }

      case '/balance': {
        const screen = await balanceScreen(fromId, owner);
        await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
        break;
      }

      case '/daily': {
        const screen = await dailyScreen(fromId);
        await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
        break;
      }

      case '/games': {
        const screen = gamesScreen();
        await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
        break;
      }

      case '/casino': {
        const screen = casinoScreen();
        await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
        break;
      }

      case '/top': {
        const screen = await leaderboardScreen();
        await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
        break;
      }

      case '/invite':
      case '/referral': {
        const screen = await inviteScreen(fromId);
        await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
        break;
      }

      case '/support': {
        const screen = supportScreen();
        await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
        break;
      }

      case '/shorts':
      case '/videos': {
        const screen = shortsScreen();
        await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
        break;
      }

      case '/rewards': {
        const screen = rewardsScreen();
        await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
        break;
      }

      case '/vip': {
        const screen = vipScreen();
        await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
        break;
      }

      case '/wallet': {
        const u = await linkedUser(fromId);
        const screen = walletScreen(u ? u.pointsBalance : null);
        await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
        break;
      }

      case '/download':
      case '/app': {
        const screen = downloadScreen();
        await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
        break;
      }

      /* ----------------------- owner-only commands ----------------------- */
      case '/credit': {
        if (!owner) {
          await sendTelegramMessage(chatId, '🔒 الأمر ده للمالك بس.');
          break;
        }
        const [handle, ptsRaw, ...noteParts] = args;
        const pts = Number(ptsRaw);
        if (!handle || !Number.isFinite(pts) || pts <= 0) {
          await sendTelegramMessage(chatId, 'الاستخدام: <code>/credit @user 5000 ملاحظة</code>', { markdown: true });
          break;
        }
        const target = await findUserByHandle(handle);
        if (!target) {
          await sendTelegramMessage(chatId, `❌ مفيش مستخدم بالاسم ${esc(handle)}`);
          break;
        }
        const note = noteParts.join(' ') || 'إضافة رصيد من تليجرام';
        await awardPoints({
          userId: target.id,
          amount: Math.round(pts),
          reason: 'ADMIN_ADJUSTMENT',
          note,
          idempotencyKey: `tg-credit:${update.update_id}`
        });
        await notify({
          userId: target.id,
          type: 'SYSTEM',
          title: 'تمت إضافة نقاط لرصيدك 🎁',
          body: `أضافت الإدارة ${fmt(Math.round(pts))} نقطة لرصيدك. ${note}`,
          link: '/wallet'
        });
        await audit({
          actorId: target.id,
          action: 'BALANCE_CREDIT',
          targetType: 'user',
          targetId: target.id,
          metadata: { via: 'telegram', points: Math.round(pts), note }
        });
        await sendTelegramMessage(chatId, `✅ تمت إضافة ${fmt(Math.round(pts))} نقطة لـ @${esc(target.username)}`, {
          markdown: true
        });
        break;
      }

      case '/cash': {
        if (!owner) {
          await sendTelegramMessage(chatId, '🔒 الأمر ده للمالك بس.');
          break;
        }
        const [handle, egpRaw, ...noteParts] = args;
        const egp = Number(egpRaw);
        if (!handle || !Number.isFinite(egp) || egp <= 0) {
          await sendTelegramMessage(chatId, 'الاستخدام: <code>/cash @user 50 ملاحظة</code>', { markdown: true });
          break;
        }
        const target = await findUserByHandle(handle);
        if (!target) {
          await sendTelegramMessage(chatId, `❌ مفيش مستخدم بالاسم ${esc(handle)}`);
          break;
        }
        const note = noteParts.join(' ') || 'إضافة رصيد مالي من تليجرام';
        await prisma.earningsLedger.create({
          data: {
            userId: target.id,
            amountCents: Math.round(egp * 100),
            currency: 'EGP',
            reason: 'ADJUSTMENT',
            status: 'PAYABLE',
            refType: 'admin_credit',
            note,
            idempotencyKey: `tg-cash:${update.update_id}`
          }
        });
        await notify({
          userId: target.id,
          type: 'EARNINGS',
          title: 'تمت إضافة رصيد مالي 💰',
          body: `أضافت الإدارة ${fmt(egp)} جنيه لأرباحك القابلة للسحب. ${note}`,
          link: '/wallet'
        });
        await audit({
          actorId: target.id,
          action: 'BALANCE_CREDIT',
          targetType: 'user',
          targetId: target.id,
          metadata: { via: 'telegram', egp, note }
        });
        await sendTelegramMessage(chatId, `✅ تمت إضافة ${fmt(egp)} جنيه لـ @${esc(target.username)}`, { markdown: true });
        break;
      }

      case '/broadcast': {
        if (!owner) {
          await sendTelegramMessage(chatId, '🔒 الأمر ده للمالك بس.');
          break;
        }
        const body = args.join(' ').trim();
        if (!body) {
          const screen = ownerInstruction('broadcast');
          await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
          break;
        }
        const recipients = await prisma.user.findMany({
          where: { telegramId: { not: null }, status: 'ACTIVE' },
          select: { telegramId: true }
        });
        let sent = 0;
        for (const r of recipients) {
          if (!r.telegramId) continue;
          const ok = await sendTelegramMessage(r.telegramId, `📣 <b>رسالة من الإدارة</b>\n\n${esc(body)}`, {
            markdown: true
          });
          if (ok) sent++;
        }
        await sendTelegramMessage(chatId, `✅ تم إرسال الرسالة لـ ${fmt(sent)} مستخدم.`);
        break;
      }

      case '/stats': {
        if (!owner) {
          await sendTelegramMessage(chatId, '🔒 الأمر ده للمالك بس.');
          break;
        }
        const screen = await ownerStats();
        await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
        break;
      }

      default:
        await sendTelegramMessage(chatId, '🤔 أمر غير معروف. ابعت /menu عشان تشوف كل الأزرار المتاحة.', {
          keyboard: menuFor(owner)
        });
    }
  } catch (e) {
    console.error('telegram webhook error', e);
  }

  return Response.json({ ok: true });
}

/** Extra lines for staff accounts: shift summary and a note that shift alerts arrive here. Empty for players. */
async function staffNote(userId: string): Promise<string> {
  const staff = await prisma.staffMember.findUnique({ where: { userId }, select: { active: true, user: { select: { shift: true } } } });
  if (!staff?.active) return '';
  const shift = staff.user.shift;
  if (!shift || !shift.active) return '\n\n🛡️ حسابك موظف. لسه مفيش جدول دوام متحدد ليك، لما يتحدد هيوصلك تنبيه بداية ونهاية الشفت هنا.';
  return `\n\n🛡️ حسابك موظف. تنبيهات بداية ونهاية الشفت هتوصلك هنا.\n🕒 ${esc(shiftSummaryAr(shift))}`;
}

/** Validates a one-time code and attaches the Telegram id to the account. */
async function linkByCode(code: string, telegramId: number) {
  const normalized = code.trim().toUpperCase();
  const user = await prisma.user.findFirst({
    where: { telegramLinkCode: normalized, telegramLinkExpires: { gt: new Date() } },
    select: { id: true, username: true, pointsBalance: true }
  });
  if (!user) return null;
  // Detach this Telegram id from any other account first (unique constraint).
  await prisma.user.updateMany({ where: { telegramId: String(telegramId) }, data: { telegramId: null } });
  await prisma.user.update({
    where: { id: user.id },
    data: { telegramId: String(telegramId), telegramLinkCode: null, telegramLinkExpires: null }
  });
  return user;
}

/** Simple health probe so the owner can confirm the webhook is deployed. */
export async function GET() {
  const { token, ownerId } = await getTelegramConfig();
  return Response.json({ ok: true, configured: Boolean(token), ownerSet: Boolean(ownerId) });
}
