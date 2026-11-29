import { prisma } from './db';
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
}): Promise<Audience> {
  const base: Record<string, unknown> = { status: 'ACTIVE' };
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

export type Copy = { title: string; body: string; link: string };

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
export function composeCopy(kind: AutoPilotKind, ctx: PlatformContext, variant: number, ctaText: string, ctaLink: string): Copy {
  const opener = pick(TONE_OPENERS.energetic, variant) || '🔥';
  const hype = pick(HYPE, variant + 3);

  if (kind === 'VIDEO') {
    const v = ctx.trending[variant % Math.max(ctx.trending.length, 1)];
    if (v) {
      const templates = [
        {
          title: `${opener} فيديو كسر الدنيا: ${v.author}`,
          body: `«${v.caption.slice(0, 90)}»\nوصل ${nfmt(v.views)} مشاهدة في أقل من 48 ساعة.\nلو لسه مشفتوش، إنت فايتك حاجة.`
        },
        {
          title: `${opener} الأكثر مشاهدةً الآن على FORTRESS`,
          body: `${v.author} بياخد الترند بفيديو واحد — ${nfmt(v.views)} مشاهدة.\n${hype}.\nشوفه قبل ما الناس تخلص عليه.`
        },
        {
          title: `${opener} ${v.author} عملها تاني`,
          body: `فيديو جديد + ${nfmt(v.views)} مشاهدة.\n«${v.caption.slice(0, 80)}»\nدوس وشوف بنفسك.`
        }
      ];
      const t = templates[variant % templates.length];
      return { title: t.title, body: t.body, link: `/shorts?v=${v.id}` };
    }
    return {
      title: `${opener} فيديوهات جديدة كل ساعة`,
      body: `المنصة فيها ${nfmt(ctx.totals.videos)} فيديو و${nfmt(ctx.totals.users)} مستخدم.\n${hype} — اختار فيديو وابدأ.`,
      link: '/shorts'
    };
  }

  if (kind === 'OFFER') {
    const tier = ctx.offers.length ? ` (${ctx.offers.join(' / ')})` : '';
    const templates = [
      {
        title: `${opener} عرض محدود للأعضاء${tier}`,
        body: `ميزات حصرية + شارة على حسابك + أولوية في الظهور.\nالعرض متاح لفترة قصيرة بس.`
      },
      {
        title: `${opener} ترقية الحساب بأقل سعر`,
        body: `افتح كل الميزات: بث أسرع، تحليلات كاملة، وبدون إعلانات.\n${hype}.`
      },
      {
        title: `${opener} ليه تفضل عضو عادي؟`,
        body: `الأعضاء بيوصلوا لـ${nfmt(ctx.totals.users)} مستخدم بميزات إضافية.\nالترقية بتاخد دقيقة واحدة.`
      }
    ];
    const t = templates[variant % templates.length];
    return { title: t.title, body: t.body, link: '/premium' };
  }

  if (kind === 'MILESTONE') {
    const top = ctx.topCreator;
    return {
      title: `${opener} أرقام المنصة النهاردة`,
      body: `${nfmt(ctx.totals.users)} مستخدم · ${nfmt(ctx.totals.videos)} فيديو · ${nfmt(ctx.totals.views)} مشاهدة.${
        top ? `\nالمتصدّر: ${top.displayName} بـ${nfmt(top.followers)} متابع.` : ''
      }`,
      link: '/'
    };
  }

  // TIP
  const tips = [
    {
      title: `${opener} نصيحة تخلّي فيديوهاتك تنتشر`,
      body: `أول 3 ثواني هي كل حاجة. ابدأ بأقوى لحظة عندك، وسيب التفاصيل بعدين.\nالفيديوهات اللي بتوصل ${nfmt(Math.max(...ctx.trending.map((v) => v.views), 100))} مشاهدة كلها بتبدأ كده.`
    },
    {
      title: `${opener} إزاي تجيب 1000 متابع`,
      body: `انشر بانتظام، ردّ على كل تعليق في أول ساعة، واستخدم هاشتاج واحد قوي بدل عشرة ضعيف.`
    },
    {
      title: `${opener} الغلطة اللي بتقتل الفيديو`,
      body: `متسيبش الفيديو من غير مقدمة واضحة. الناس بتقرّر تكمّل أو تخرج في أول ثانيتين.`
    }
  ];
  const t = tips[variant % tips.length];
  return { title: t.title, body: t.body, link: '/studio' };
}

/**
 * Optional LLM upgrade: when OPENAI_API_KEY is present we ask a model to rewrite
 * the deterministic draft in the rule's tone. Any failure silently falls back to
 * the draft, so the engine never depends on an external service being up.
 */
export async function enhanceCopy(draft: Copy, tone: string): Promise<Copy> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return draft;
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        temperature: 0.8,
        max_tokens: 220,
        messages: [
          {
            role: 'system',
            content:
              'أنت محرّر محتوى عربي لمنصة فيديو قصير اسمها FORTRESS. أعد صياغة الرسالة بأسلوب ' +
              tone +
              '، بحد أقصى 3 أسطر، بدون مبالغة كاذبة وبدون رموز زائدة. أعد JSON فقط بالشكل {"title":"...","body":"..."}.'
          },
          { role: 'user', content: `العنوان: ${draft.title}\nالنص: ${draft.body}` }
        ],
        response_format: { type: 'json_object' }
      }),
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) return draft;
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const raw = json.choices?.[0]?.message?.content;
    if (!raw) return draft;
    const parsed = JSON.parse(raw) as { title?: string; body?: string };
    if (!parsed.title || !parsed.body) return draft;
    return { title: parsed.title.slice(0, 120), body: parsed.body.slice(0, 600), link: draft.link };
  } catch {
    return draft;
  }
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

/** Post to the Telegram channel. Returns the message id, or null on failure. */
export async function postToChannel(text: string, link?: string): Promise<number | null> {
  const chat = await getChannelId();
  if (!chat) return null;
  const { sendTelegramMessage, appUrl } = await import('./telegram');
  const keyboard = link
    ? [[{ text: 'افتح المنصة', url: appUrl(link) }]]
    : undefined;
  const res = await sendTelegramMessage(chat, text, { markdown: true, keyboard });
  const id = (res as { message_id?: number } | null)?.message_id;
  return typeof id === 'number' ? id : null;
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
    const id = await postToChannel(`<b>${args.title}</b>\n${args.body}`, args.link);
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
  const draft = composeCopy(rule.kind, ctx, variant, rule.ctaText, rule.ctaLink);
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
    kind: rule.kind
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

  await prisma.autoPilot.update({
    where: { id: rule.id },
    data: {
      variant,
      lastRunAt: now,
      sentToday: sentToday + 1,
      sentTodayDate: day,
      nextRunAt: new Date(now.getTime() + Math.max(rule.everyHours, 1) * 3600_000)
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
  const link = `/shorts?v=${video.id}`;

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
    kind: 'VIDEO'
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
