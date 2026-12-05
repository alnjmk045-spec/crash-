import { prisma } from './db';
import { evaluateTrigger } from './autopilot-events';
import type { AutoPilot, AutoPilotKind } from '@prisma/client';

/**
 * AutoPilot — the automatic broadcasting engine.
 *
 * The idea: instead of an admin remembering to post every few hours, the engine
 * wakes up on a schedule, looks at what actually happened on the platform
 * (trending videos, new creators, live offers), writes a message about it, and
 * delivers it to a *narrow, high-value* audience:
 *
 *   - every staff member / root admin, always
 *   - plus accounts that have at least `minFollowers` followers (default 1000)
 *
 * That is the whole point of the feature: the people who can actually amplify a
 * post (admins + accounts with a real audience) get the message, and we never
 * spam the long tail of inactive accounts.
 *
 * Delivery channels are independent and individually switchable per rule:
 *   channel  → the platform's Telegram channel (public broadcast)
 *   inApp    → Notification rows (bell icon)
 *   push     → Web Push to installed devices
 *   dm       → Telegram direct message to linked accounts
 */

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const CHANNEL_KEY = 'telegram.channel.id';

/** Chat id of the public channel, resolved from env first, then the DB. */
export async function getChannelId(): Promise<string | null> {
  const env = (process.env.TELEGRAM_CHANNEL_ID || '').trim();
  if (env) return env;
  try {
    const row = await prisma.setting.findUnique({ where: { key: CHANNEL_KEY } });
    const v = row?.value;
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (typeof v === 'number') return String(v);
  } catch {
    /* DB unavailable */
  }
  return null;
}

export async function setChannelId(id: string, updatedBy?: string) {
  const value = id.trim();
  return prisma.setting.upsert({
    where: { key: CHANNEL_KEY },
    create: { key: CHANNEL_KEY, value: value as never, updatedBy },
    update: { value: value as never, updatedBy }
  });
}

// ---------------------------------------------------------------------------
// Audience resolution
// ---------------------------------------------------------------------------

export type Audience = {
  /** Every id we will deliver to. */
  ids: string[];
  /** How many of them are staff/root (always included). */
  admins: number;
  /** How many were picked because of their follower count. */
  byFollowers: number;
};

/**
 * Resolve the target audience of a rule.
 *
 * Follower counts are aggregated in one grouped query instead of loading every
 * follow row, which keeps this cheap even with millions of edges.
 */
export async function resolveAudience(rule: {
  minFollowers: number;
  includeAdmins: boolean;
  activeWithinDays: number;
  audience?: 'EVERYONE' | 'CREATORS' | 'STAFF';
}): Promise<Audience> {
  // A notice written for staff can only ever resolve to staff. Members are not
  // in the set at all, so no targeting combination can leak it to them.
  if (rule.audience === 'STAFF') {
    const staff = await prisma.user.findMany({
      where: { status: 'ACTIVE', OR: [{ isRoot: true }, { role: 'STAFF' }, { role: 'ROOT_ADMIN' }] },
      select: { id: true }
    });
    return { ids: staff.map((s) => s.id), admins: staff.length, byFollowers: 0 };
  }

  const base: Record<string, unknown> = { status: 'ACTIVE' };
  if (rule.audience === 'CREATORS') base.profile = { isCreator: true };
  if (rule.activeWithinDays > 0) {
    base.lastLoginAt = { gte: new Date(Date.now() - rule.activeWithinDays * 86400_000) };
  }

  const ids = new Set<string>();
  let admins = 0;
  let byFollowers = 0;

  if (rule.includeAdmins) {
    const staff = await prisma.user.findMany({
      where: { ...base, OR: [{ isRoot: true }, { role: 'STAFF' }, { role: 'ROOT_ADMIN' }] },
      select: { id: true }
    });
    admins = staff.length;
    for (const s of staff) ids.add(s.id);
  }

  if (rule.minFollowers > 0) {
    const counts = await prisma.follow.groupBy({
      by: ['followingId'],
      _count: { followingId: true },
      having: { followingId: { _count: { gte: rule.minFollowers } } }
    });
    const candidates = counts.map((c) => c.followingId);
    if (candidates.length > 0) {
      // Re-check status/activity in the same pass so a banned account is never
      // included just because it used to have followers.
      const eligible = await prisma.user.findMany({
        where: { ...base, id: { in: candidates } },
        select: { id: true }
      });
      for (const u of eligible) {
        if (!ids.has(u.id)) byFollowers += 1;
        ids.add(u.id);
      }
    }
  }

  return { ids: [...ids], admins, byFollowers };
}

// ---------------------------------------------------------------------------
// Context: what is actually happening on the platform right now
// ---------------------------------------------------------------------------

export type PlatformContext = {
  trending: { id: string; caption: string; author: string; views: number }[];
  freshCreators: { username: string; displayName: string; followers: number }[];
  totals: { users: number; videos: number; views: number };
  topCreator: { username: string; displayName: string; followers: number } | null;
  offers: string[];
};

export async function loadContext(): Promise<PlatformContext> {
  const since = new Date(Date.now() - 48 * 3600_000);

  const [videos, users, videoCount, viewCount, creators, tiers] = await Promise.all([
    prisma.video.findMany({
      where: { status: 'PUBLISHED', visibility: 'PUBLIC', createdAt: { gte: since } },
      orderBy: [{ viewCount: 'desc' }, { createdAt: 'desc' }],
      take: 6,
      select: {
        id: true,
        caption: true,
        viewCount: true,
        author: { select: { username: true, profile: { select: { displayName: true } } } }
      }
    }),
    prisma.user.count({ where: { status: 'ACTIVE' } }),
    prisma.video.count({ where: { status: 'PUBLISHED' } }),
    prisma.viewEvent.count(),
    prisma.user.findMany({
      where: { status: 'ACTIVE', profile: { isCreator: true } },
      orderBy: { createdAt: 'desc' },
      take: 3,
      select: {
        username: true,
        profile: { select: { displayName: true } },
        _count: { select: { followsTo: true } }
      }
    }),
    prisma.subscription.findMany({
      where: { status: 'ACTIVE' },
      select: { tier: true },
      distinct: ['tier'],
      take: 4
    })
  ]);

  const top = await prisma.follow.groupBy({
    by: ['followingId'],
    _count: { followingId: true },
    orderBy: { _count: { followingId: 'desc' } },
    take: 1
  });
  let topCreator: PlatformContext['topCreator'] = null;
  if (top[0]) {
    const u = await prisma.user.findUnique({
      where: { id: top[0].followingId },
      select: {
        username: true,
        profile: { select: { displayName: true } },
        _count: { select: { followsTo: true } }
      }
    });
    if (u) {
      topCreator = {
        username: u.username,
        displayName: u.profile?.displayName || u.username,
        followers: u._count.followsTo
      };
    }
  }

  return {
    trending: videos.map((v) => ({
      id: v.id,
      caption: v.caption,
      author: v.author.profile?.displayName || v.author.username,
      views: v.viewCount
    })),
    freshCreators: creators.map((c) => ({
      username: c.username,
      displayName: c.profile?.displayName || c.username,
      followers: c._count.followsTo
    })),
    totals: { users, videos: videoCount, views: viewCount },
    topCreator,
    offers: tiers.map((t) => t.tier)
  };
}

// ---------------------------------------------------------------------------
// The copywriter
// ---------------------------------------------------------------------------

export type Copy = {
  title: string;
  body: string;
  link: string;
  /** Public URL of the branded card that ships with the message. */
  image?: string;
  /** Creator handle shown on the card, when the message is about a video. */
  author?: string;
  /** Big number on the card (views, followers, points...). */
  stat?: string;
  /** Caption under the big number. */
  statLabel?: string;
};

const TONE_OPENERS: Record<string, string[]> = {
  energetic: ['🔥', '⚡', '🚀', '💥'],
  calm: ['✨', '📌', '🎯'],
  urgent: ['⏰', '🚨', '❗']
};

const HYPE = [
  'مش هتصدّق اللي بيحصل دلوقتي',
  'المنصة ولعت النهاردة',
  'حاجة جديدة نزلت ومحدش شافها لسه',
  'فرصة متتكررش',
  'الرقم ده بيتغير كل ساعة'
];

function pick<T>(arr: T[], seed: number): T {
  if (arr.length === 0) return undefined as unknown as T;
  return arr[Math.abs(seed) % arr.length];
}

function nfmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

/**
 * Deterministic-but-varied copy generator.
 *
 * `variant` rotates the template so two consecutive posts never read the same,
 * and the generator always grounds the message in real platform numbers — that
 * is what makes it feel written by a human editor rather than a bot.
 */
/** Escapes the few characters Telegram's HTML parser cares about. */
function esc(value: string): string {
  return value.replace(/&/g, '&').replace(/</g, '<').replace(/>/g, '>');
}

/** Builds the branded card URL for a message. */
function cardUrl(args: {
  title: string;
  author?: string;
  stat?: string;
  statLabel?: string;
  kind: string;
}): string {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://kemo-vip-predictor.vercel.app').replace(/\/+$/, '');
  const q = new URLSearchParams();
  q.set('title', args.title);
  if (args.author) q.set('author', args.author);
  if (args.stat) q.set('stat', args.stat);
  if (args.statLabel) q.set('label', args.statLabel);
  q.set('kind', args.kind);
  return `${base}/api/og/autopilot?${q.toString()}`;
}

/**
 * Deterministic copywriter.
 *
 * Every message is built as a small, readable block: a bold hook, the real
 * numbers, one line of context, then a call to action. No filler, no fake
 * claims — the numbers always come from `PlatformContext`, which is loaded
 * straight from the database.
 */
export function composeCopy(
  kind: AutoPilotKind,
  ctx: PlatformContext,
  variant: number,
  ctaText: string,
  ctaLink: string
): Copy {
  const opener = pick(TONE_OPENERS.energetic, variant) || '🔥';
  const hype = pick(HYPE, variant + 3);

  if (kind === 'VIDEO') {
    const v = ctx.trending[variant % Math.max(ctx.trending.length, 1)];
    if (v) {
      const hooks = [
        `فيديو كسر المنصة`,
        `الأكثر مشاهدةً الآن`,
        `رقم مش طبيعي على FORTRESS`
      ];
      const hook = hooks[variant % hooks.length];
      const views = nfmt(v.views);
      const caption = v.caption.trim().replace(/\s+/g, ' ').slice(0, 110);
      const title = `${opener} ${hook} — @${v.author}`;
      const body = [
        `👤 <b>@${esc(v.author)}</b>`,
        ``,
        `«${esc(caption)}»`,
        ``,
        `👀 <b>${views}</b> مشاهدة`,
        ``,
        `${hype}.`,
        `افتح الفيديو قبل ما الترند يتغيّر.`
      ].join('\n');
      return {
        title,
        body,
        link: `/v/${v.id}`,
        author: v.author,
        stat: views,
        statLabel: 'مشاهدة',
        image: cardUrl({ title: hook, author: v.author, stat: views, statLabel: 'مشاهدة', kind: 'video' })
      };
    }
    const title = `${opener} فيديوهات جديدة كل ساعة`;
    const body = [
      `📊 <b>${nfmt(ctx.totals.videos)}</b> فيديو · <b>${nfmt(ctx.totals.users)}</b> مستخدم`,
      ``,
      `${hype}.`,
      `اختار فيديو وابدأ — كل مشاهدة بتقرّبك لمستوى VIP جديد.`
    ].join('\n');
    return {
      title,
      body,
      link: '/shorts',
      stat: nfmt(ctx.totals.videos),
      statLabel: 'فيديو على المنصة',
      image: cardUrl({ title: 'فيديوهات جديدة', stat: nfmt(ctx.totals.videos), statLabel: 'فيديو', kind: 'video' })
    };
  }

  if (kind === 'OFFER') {
    const tier = ctx.offers.length ? ` (${ctx.offers.join(' / ')})` : '';
    const titles = [
      `عرض محدود للأعضاء${tier}`,
      `ترقية الحساب بأقل سعر`,
      `ليه تفضل عضو عادي؟`
    ];
    const title = `${opener} ${titles[variant % titles.length]}`;
    const body = [
      `⭐ <b>مزايا حصرية</b> + شارة على حسابك + أولوية في الظهور.`,
      ``,
      `📈 المنصة فيها <b>${nfmt(ctx.totals.users)}</b> مستخدم — الأعضاء بيوصلوا لهم بمزايا إضافية.`,
      ``,
      `⏳ العرض متاح لفترة قصيرة بس.`,
      `الترقية بتاخد دقيقة واحدة.`
    ].join('\n');
    return {
      title,
      body,
      link: '/premium',
      stat: nfmt(ctx.totals.users),
      statLabel: 'مستخدم على المنصة',
      image: cardUrl({ title: 'عرض حصري للأعضاء', stat: nfmt(ctx.totals.users), statLabel: 'مستخدم', kind: 'offer' })
    };
  }

  if (kind === 'MILESTONE') {
    const top = ctx.topCreator;
    const title = `${opener} أرقام المنصة النهاردة`;
    const body = [
      `👥 <b>${nfmt(ctx.totals.users)}</b> مستخدم`,
      `🎬 <b>${nfmt(ctx.totals.videos)}</b> فيديو`,
      `👀 <b>${nfmt(ctx.totals.views)}</b> مشاهدة`,
      top ? `` : null,
      top ? `🏆 المتصدّر: <b>@${esc(top.username)}</b> بـ ${nfmt(top.followers)} متابع` : null
    ]
      .filter(Boolean)
      .join('\n');
    return {
      title,
      body,
      link: '/',
      author: top?.username,
      stat: nfmt(ctx.totals.users),
      statLabel: 'مستخدم',
      image: cardUrl({
        title: 'أرقام المنصة',
        author: top?.username,
        stat: nfmt(ctx.totals.users),
        statLabel: 'مستخدم',
        kind: 'milestone'
      })
    };
  }

  // TIP
  const tips = [
    {
      title: `نصيحة تخلي فيديوهاتك تنتشر`,
      body: `أول 3 ثواني هي كل حاجة. ابدأ بأقوى لحظة عندك، وسيب التفاصيل بعدين.`
    },
    {
      title: `إزاي تجيب 1000 متابع`,
      body: `انشر بانتظام، ردّ على كل تعليق في أول ساعة، واستخدم هاشتاج واحد قوي بدل عشرة ضعيف.`
    },
    {
      title: `الغلطة اللي بتقتل الفيديو`,
      body: `متسيبش الفيديو من غير مقدمة واضحة. الناس بتقرّر تكمّل أو تخرج في أول ثانيتين.`
    }
  ];
  const t = tips[variant % tips.length];
  return {
    title: `${opener} ${t.title}`,
    body: [
      `💡 <b>${esc(t.title)}</b>`,
      ``,
      esc(t.body),
      ``,
      `🎯 جرّبها في الفيديو الجاي وشوف الفرق.`
    ].join('\n'),
    link: '/studio',
    stat: nfmt(Math.max(...ctx.trending.map((v) => v.views), 100)),
    statLabel: 'مشاهدة لأقوى فيديو',
    image: cardUrl({
      title: t.title,
      stat: nfmt(Math.max(...ctx.trending.map((v) => v.views), 100)),
      statLabel: 'مشاهدة',
      kind: 'tip'
    })
  };
}

export type AnnouncementRule = {
  headline: string | null;
  message: string | null;
  ctaLink: string;
};

/**
 * Copy for an ANNOUNCE rule.
 *
 * A platform notice is written by a person, so nothing here is generated from
 * platform numbers: the headline and the message come straight from the rule.
 * `message` may hold several variants separated by a line containing only
 * `---`, which lets one rule speak differently on each send.
 */
export function composeAnnouncement(rule: AnnouncementRule, variant: number): Copy {
  const title = (rule.headline ?? '').trim() || 'إعلان من منصة FORTRESS';
  const variants = (rule.message ?? '')
    .split(/\n\s*---\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);
  const body = variants.length > 0 ? variants[Math.abs(variant) % variants.length] : 'افتح المنصة وشوف اللي نزل جديد.';

  return {
    title,
    body,
    link: rule.ctaLink || '/',
    image: cardUrl({ title, kind: 'announce' })
  };
}

/**
 * AI editor pass.
 *
 * The draft already carries verified numbers, the creator handle and a branded
 * card URL, so this step is only allowed to rewrite the *wording* — never the
 * facts. Every field the model is not supposed to touch is copied back from the
 * draft, which makes a bad or missing model response harmless.
 */
export async function enhanceCopy(draft: Copy, tone: string): Promise<Copy> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return draft;

  const system = [
    'أنت محرّر محتوى عربي محترف لقناة تيليجرام تابعة لمنصة FORTRESS (منصة فيديو قصير عربية).',
    'المطلوب: إعادة صياغة العنوان والنص فقط، بنفس المعنى والأرقام الموجودة حرفيًا.',
    `الأسلوب المطلوب: ${tone}.`,
    'قواعد صارمة:',
    '1) لا تخترع أي رقم أو اسم حساب أو ادعاء غير موجود في المسودة.',
    '2) حافظ على وسوم HTML المسموحة فقط: <b> و <i> و <a href="...">. لا تستخدم Markdown ولا وسوم أخرى.',
    '3) النص من 3 إلى 6 أسطر قصيرة، كل سطر فكرة واحدة، بدون حشو أو كلام بلا معنى.',
    '4) ابدأ النص بفائدة واضحة للقارئ (ماذا يشاهد/يكسب/يتعلم) واختم بدعوة واحدة فقط.',
    '5) لا تستخدم أكثر من 3 إيموجي في النص كله، وفي بداية السطر فقط.',
    '6) العنوان 60 حرفًا كحد أقصى، والنص 700 حرف كحد أقصى.',
    'أعد JSON فقط بالشكل: {"title":"...","body":"..."}'
  ].join('\n');

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        temperature: 0.7,
        max_tokens: 500,
        messages: [
          { role: 'system', content: system },
          {
            role: 'user',
            content: [
              `العنوان الحالي: ${draft.title}`,
              `النص الحالي:\n${draft.body}`,
              draft.author ? `اسم الحساب (لا تغيّره): @${draft.author}` : '',
              draft.stat ? `الرقم الحقيقي (لا تغيّره): ${draft.stat} ${draft.statLabel ?? ''}` : ''
            ]
              .filter(Boolean)
              .join('\n')
          }
        ],
        response_format: { type: 'json_object' }
      }),
      signal: AbortSignal.timeout(12000)
    });
    if (!res.ok) return draft;

    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const raw = json.choices?.[0]?.message?.content;
    if (!raw) return draft;

    const parsed = JSON.parse(raw) as { title?: string; body?: string };
    const title = (parsed.title ?? '').trim();
    const body = (parsed.body ?? '').trim();

    // Reject thin or obviously broken rewrites instead of shipping them.
    if (title.length < 8 || body.length < 30) return draft;

    return {
      // Facts and assets always come from the draft, never from the model.
      ...draft,
      title: sanitizeHtml(title).slice(0, 120),
      body: sanitizeHtml(body).slice(0, 900)
    };
  } catch {
    return draft;
  }
}

/** Strip every tag except the three Telegram understands. */
function sanitizeHtml(input: string): string {
  const allowed = /<\/?(b|i)>|<a\s+href="[^"]*">|<\/a>/gi;
  const kept: string[] = [];
  const masked = input.replace(allowed, (m) => {
    kept.push(m);
    return `\u0000${kept.length - 1}\u0000`;
  });
  const stripped = masked.replace(/<[^>]*>/g, '');
  return stripped.replace(/\u0000(\d+)\u0000/g, (_, i) => kept[Number(i)] ?? '');
}

// ---------------------------------------------------------------------------
// Delivery
// ---------------------------------------------------------------------------

export type DeliveryResult = {
  audience: number;
  inAppSent: number;
  pushSent: number;
  dmSent: number;
  channelSent: boolean;
};

/**
 * Post to the Telegram channel.
 *
 * When `image` is present the message ships as a real photo post with the copy
 * as its caption, so the channel feed looks like a designed publication and not
 * like a wall of plain text. Falls back to a text message if Telegram cannot
 * fetch the image. Returns the message id, or null on failure.
 */
export async function postToChannel(
  text: string,
  link?: string,
  image?: string
): Promise<number | null> {
  const chat = await getChannelId();
  if (!chat) return null;
  const { sendTelegramMessage, sendTelegramPhoto, appUrl } = await import('./telegram');
  const keyboard = link
    ? [[{ text: '🚀 افتح المنصة', url: appUrl(link) }]]
    : undefined;

  if (image) {
    const photo = await sendTelegramPhoto(chat, image, text, { markdown: true, keyboard });
    const photoId = (photo as { message_id?: number } | null)?.message_id;
    if (typeof photoId === 'number') return photoId;
  }

  const res = await sendTelegramMessage(chat, text, { markdown: true, keyboard });
  const id = (res as { message_id?: number } | null)?.message_id;
  return typeof id === 'number' ? id : null;
}

/**
 * Build the final channel post: a bold headline, the body, and a signature line
 * that ties the message back to the platform and (when relevant) the creator.
 */
function formatChannelPost(args: { title: string; body: string; author?: string; kind: AutoPilotKind }): string {
  const sig = args.author
    ? `\n\n— على منصة <b>FORTRESS</b> · <b>@${args.author}</b>`
    : `\n\n— على منصة <b>FORTRESS</b>`;
  return `<b>${args.title}</b>\n\n${args.body}${sig}`;
}

/**
 * Deliver one message to one audience.
 *
 * Batched on purpose: `createMany` for notifications and chunked pushes keep a
 * 5,000-recipient send inside a single serverless invocation.
 */
export async function deliver(args: {
  rule: Pick<AutoPilot, 'toChannel' | 'toInApp' | 'toPush' | 'toTelegramDm'>;
  audience: string[];
  title: string;
  body: string;
  link: string;
  kind: AutoPilotKind;
  /** Branded card URL rendered by /api/og/autopilot. */
  image?: string;
  /** Creator handle the message is about, if any. */
  author?: string;
}): Promise<DeliveryResult> {
  const result: DeliveryResult = {
    audience: args.audience.length,
    inAppSent: 0,
    pushSent: 0,
    dmSent: 0,
    channelSent: false
  };

  if (args.rule.toInApp && args.audience.length > 0) {
    const CHUNK = 1000;
    for (let i = 0; i < args.audience.length; i += CHUNK) {
      const slice = args.audience.slice(i, i + CHUNK);
      try {
        const created = await prisma.notification.createMany({
          data: slice.map((userId) => ({
            userId,
            type: 'SYSTEM' as const,
            title: args.title,
            body: args.body,
            link: args.link
          }))
        });
        result.inAppSent += created.count;
      } catch {
        /* keep going: one bad chunk must not kill the whole send */
      }
    }
  }

  if (args.rule.toPush && args.audience.length > 0) {
    try {
      const { pushToUsers } = await import('./push');
      const r = await pushToUsers(args.audience, {
        title: args.title,
        body: args.body.slice(0, 140),
        url: args.link
      });
      result.pushSent = r.sent;
    } catch {
      /* push is best-effort */
    }
  }

  if (args.rule.toTelegramDm && args.audience.length > 0) {
    try {
      const { sendTelegramMessage, esc, appUrl } = await import('./telegram');
      const linked = await prisma.user.findMany({
        where: { id: { in: args.audience }, telegramId: { not: null } },
        select: { telegramId: true },
        take: 200 // hard cap: Telegram rate limits are unforgiving
      });
      const text = `<b>${esc(args.title)}</b>\n${esc(args.body)}\n${appUrl(args.link)}`;
      for (const u of linked) {
        if (!u.telegramId) continue;
        const ok = await sendTelegramMessage(u.telegramId, text, { markdown: true });
        if (ok) result.dmSent += 1;
      }
    } catch {
      /* dm is best-effort */
    }
  }

  if (args.rule.toChannel) {
    const id = await postToChannel(formatChannelPost(args), args.link, args.image);
    result.channelSent = id !== null;
  }

  return result;
}

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------

function isQuietHour(rule: { quietStart: number; quietEnd: number }, now = new Date()): boolean {
  if (rule.quietStart === rule.quietEnd) return false;
  const h = now.getHours();
  if (rule.quietStart < rule.quietEnd) return h >= rule.quietStart && h < rule.quietEnd;
  return h >= rule.quietStart || h < rule.quietEnd; // window crosses midnight
}

function todayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Run a single rule now: pick copy, resolve audience, deliver, log, reschedule.
 * Returns null when the rule is skipped (paused, quiet hours, daily cap).
 */
export async function runRule(ruleId: string, trigger: 'cron' | 'manual' | 'video' | 'milestone' = 'cron') {
  const rule = await prisma.autoPilot.findUnique({ where: { id: ruleId } });
  if (!rule) return null;
  if (rule.status !== 'ACTIVE' && trigger !== 'manual') return null;

  const now = new Date();
  const day = todayKey(now);
  const sentToday = rule.sentTodayDate === day ? rule.sentToday : 0;

  // ---- event gate -------------------------------------------------------
  // A rule with an event trigger only fires when that change was actually
  // recorded inside its window. Manual runs skip the gate on purpose: an
  // admin pressing "run" wants the notice, not a history lesson.
  let triggerState: Awaited<ReturnType<typeof evaluateTrigger>> = null;
  if (rule.triggerEvent && trigger !== 'manual') {
    const state = await evaluateTrigger(rule);
    triggerState = state;
    if (state) {
      if (state.alreadyFired) return null;
      if (!state.eligible) {
        await prisma.autoPilot.update({
          where: { id: rule.id },
          data: {
            triggerLastCount: state.count,
            nextRunAt: new Date(now.getTime() + 3600_000)
          }
        });
        return null;
      }
    }
  }

  if (trigger !== 'manual') {
    if (isQuietHour(rule, now)) {
      await prisma.autoPilot.update({
        where: { id: rule.id },
        data: { nextRunAt: new Date(now.getTime() + 3600_000) }
      });
      return null;
    }
    if (sentToday >= rule.maxPerDay) {
      await prisma.autoPilot.update({
        where: { id: rule.id },
        data: { nextRunAt: new Date(now.getTime() + 3600_000) }
      });
      return null;
    }
  }

  const [ctx, audience] = await Promise.all([loadContext(), resolveAudience(rule)]);
  const variant = rule.variant + 1;
  const draft =
    rule.kind === 'ANNOUNCE'
      ? composeAnnouncement(rule, variant)
      : composeCopy(rule.kind, ctx, variant, rule.ctaText, rule.ctaLink);
  const copy = await enhanceCopy(draft, rule.tone);

  const delivered = await deliver({
    rule: {
      toChannel: rule.toChannel,
      toInApp: rule.toInApp,
      toPush: rule.toPush,
      toTelegramDm: rule.toTelegramDm
    },
    audience: audience.ids,
    title: copy.title,
    body: copy.body,
    link: copy.link || rule.ctaLink,
    kind: rule.kind,
    image: copy.image,
    author: copy.author
  });

  const log = await prisma.autoPilotLog.create({
    data: {
      autopilotId: rule.id,
      kind: rule.kind,
      title: copy.title,
      body: copy.body,
      link: copy.link,
      audience: delivered.audience,
      inAppSent: delivered.inAppSent,
      pushSent: delivered.pushSent,
      dmSent: delivered.dmSent,
      channelSent: delivered.channelSent,
      trigger,
      variant
    }
  });

  // A once-only trigger stops itself after the first fire: pausing is the
  // honest state, because leaving it ACTIVE would keep it due every hour.
  const stopAfterFire = !!rule.triggerEvent && rule.triggerOnce;

  await prisma.autoPilot.update({
    where: { id: rule.id },
    data: {
      variant,
      lastRunAt: now,
      sentToday: sentToday + 1,
      sentTodayDate: day,
      ...(rule.triggerEvent
        ? { triggerFiredAt: stopAfterFire ? now : rule.triggerFiredAt,
            triggerLastCount: triggerState?.count ?? rule.triggerLastCount ?? 0 }
        : {}),
      ...(stopAfterFire
        ? { status: 'PAUSED' as const, nextRunAt: null }
        : { nextRunAt: new Date(now.getTime() + Math.max(rule.everyHours, 1) * 3600_000) })
    }
  });

  return { log, delivered, audience };
}

/** Run every rule whose `nextRunAt` has passed. Safe to call from cron. */
export async function runDueRules(limit = 5) {
  const due = await prisma.autoPilot.findMany({
    where: {
      status: 'ACTIVE',
      OR: [{ nextRunAt: null }, { nextRunAt: { lte: new Date() } }]
    },
    orderBy: { nextRunAt: 'asc' },
    take: limit,
    select: { id: true }
  });

  const results = [];
  for (const r of due) {
    try {
      const out = await runRule(r.id, 'cron');
      if (out) results.push({ id: r.id, ...out.delivered });
    } catch (e) {
      results.push({ id: r.id, error: e instanceof Error ? e.message : 'failed' });
    }
  }
  return results;
}

/**
 * Announce a freshly published video.
 *
 * Called right after a video is created. It only fires when at least one VIDEO
 * rule is active, so the feature stays completely silent until an admin opts in.
 */
export async function announceVideo(videoId: string) {
  const rule = await prisma.autoPilot.findFirst({
    where: { status: 'ACTIVE', kind: 'VIDEO' },
    orderBy: { createdAt: 'asc' }
  });
  if (!rule) return null;

  const video = await prisma.video.findUnique({
    where: { id: videoId },
    select: {
      id: true,
      caption: true,
      author: { select: { username: true, profile: { select: { displayName: true } } } }
    }
  });
  if (!video) return null;

  const author = video.author.profile?.displayName || video.author.username;
  const audience = await resolveAudience(rule);

  const title = `🎬 فيديو جديد من ${author}`;
  const body = `«${video.caption.slice(0, 120)}»\nشوفه الآن على FORTRESS.`;
  const link = `/v/${video.id}`;
  const image = cardUrl({
    title: video.caption.slice(0, 90) || 'فيديو جديد',
    author: video.author.username,
    statLabel: 'فيديو جديد',
    kind: 'video'
  });

  const delivered = await deliver({
    rule: {
      toChannel: rule.toChannel,
      toInApp: rule.toInApp,
      toPush: rule.toPush,
      toTelegramDm: false
    },
    audience: audience.ids,
    title,
    body,
    link,
    kind: 'VIDEO',
    image,
    author: video.author.username
  });

  await prisma.autoPilotLog.create({
    data: {
      autopilotId: rule.id,
      kind: 'VIDEO',
      title,
      body,
      link,
      audience: delivered.audience,
      inAppSent: delivered.inAppSent,
      pushSent: delivered.pushSent,
      dmSent: delivered.dmSent,
      channelSent: delivered.channelSent,
      trigger: 'video',
      variant: rule.variant
    }
  });

  return delivered;
}
