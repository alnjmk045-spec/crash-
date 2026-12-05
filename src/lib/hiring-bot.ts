import type { Prisma } from '@prisma/client';
import { prisma } from './db';
import { notify } from './notify';
import { audit } from './audit';
import {
  sendTelegramMessage,
  editTelegramMessage,
  answerCallback,
  getTelegramConfig,
  esc,
  type InlineKeyboard
} from './telegram';
import { parseName, parseAge, parsePhone, parseExperience, parseCvUrl, splitLines, toE164 } from './jobs';

/**
 * Hiring flow inside the existing bot (/jobs). Completely separate from the player flows:
 * nothing here touches points, money or the casino, and players only see it when they ask for /jobs.
 * Applications are visible to root and management_supervisor only (see notifyHiringStaff and /api/admin/hiring).
 */

type Step = 'name' | 'age' | 'phone' | 'experience' | 'cv' | 'confirm';
const ORDER: Step[] = ['name', 'age', 'phone', 'experience', 'cv', 'confirm'];
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_PER_DAY = 3;
const DUPLICATE_DAYS = 7;

type Data = { name?: string; age?: number; phone?: string; experience?: string; cvUrl?: string | null };
type Session = { step: Step; jobId: string | null; data: Data };
type Screen = { text: string; keyboard?: InlineKeyboard };
export type From = { id: number; first_name?: string; username?: string };

const BTN_CANCEL = { text: '❌ إلغاء', callback_data: 'job:x' };
const BTN_BACK = { text: '⬅️ رجوع', callback_data: 'job:b' };

/* ------------------------------ sessions ------------------------------ */

async function getSession(telegramId: number): Promise<Session | null> {
  const row = await prisma.hiringSession.findUnique({ where: { telegramId: String(telegramId) } });
  if (!row) return null;
  if (Date.now() - row.updatedAt.getTime() > SESSION_TTL_MS) {
    await prisma.hiringSession.deleteMany({ where: { telegramId: String(telegramId) } });
    return null;
  }
  return { step: row.step as Step, jobId: row.jobId, data: (row.data ?? {}) as Data };
}

async function saveSession(telegramId: number, s: Session) {
  const data = s.data as Prisma.InputJsonValue;
  await prisma.hiringSession.upsert({
    where: { telegramId: String(telegramId) },
    create: { telegramId: String(telegramId), step: s.step, jobId: s.jobId, data },
    update: { step: s.step, jobId: s.jobId, data }
  });
}

export async function hasHiringSession(telegramId: number): Promise<boolean> {
  return Boolean(await getSession(telegramId));
}

export async function cancelHiringSession(telegramId: number): Promise<boolean> {
  const r = await prisma.hiringSession.deleteMany({ where: { telegramId: String(telegramId) } });
  return r.count > 0;
}

/* ------------------------------- screens ------------------------------ */

export async function jobsListScreen(): Promise<Screen> {
  const jobs = await prisma.jobOpening.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], take: 40 });
  if (jobs.length === 0) {
    return { text: '💼 <b>الوظائف</b>\n\nمفيش وظائف مفتوحة حاليًا. تابعنا وهنعلن عن أي فرصة جديدة.' };
  }
  return {
    text: '💼 <b>وظائف فورتريس</b>\n\nانضم لفريق العمل. اختار القسم اللي يناسبك وشوف التفاصيل 👇',
    keyboard: jobs.map((j) => [{ text: j.title, callback_data: `job:v:${j.slug}` }])
  };
}

async function jobDetailScreen(slug: string): Promise<Screen> {
  const job = await prisma.jobOpening.findUnique({ where: { slug } });
  if (!job || !job.active) return { text: 'الوظيفة دي مش متاحة حاليًا.', keyboard: [[{ text: '⬅️ كل الوظائف', callback_data: 'job:l' }]] };
  const reqs = splitLines(job.requirements).map((r) => `• ${esc(r)}`);
  const text = [
    `💼 <b>${esc(job.title)}</b>`,
    '',
    esc(job.description),
    reqs.length ? '\n<b>المطلوب:</b>\n' + reqs.join('\n') : ''
  ]
    .filter((l) => l !== '')
    .join('\n');
  return {
    text,
    keyboard: [
      [{ text: '✅ قدّم على الوظيفة', callback_data: `job:a:${job.slug}` }],
      [{ text: '⬅️ كل الوظائف', callback_data: 'job:l' }]
    ]
  };
}

function nav(step: Step): InlineKeyboard {
  const rows: InlineKeyboard = [];
  if (step === 'cv') rows.push([{ text: '⏭️ تخطي', callback_data: 'job:s' }]);
  rows.push([BTN_BACK, BTN_CANCEL]);
  return rows;
}

async function promptFor(step: Step, session: Session): Promise<Screen> {
  switch (step) {
    case 'name':
      return { text: '📝 <b>التقديم</b>\n\nاكتب اسمك الكامل:', keyboard: nav(step) };
    case 'age':
      return { text: 'كام سنك؟ (رقم فقط)', keyboard: nav(step) };
    case 'phone':
      return { text: 'رقم موبايلك للتواصل (واتساب لو أمكن):\nمثال: 01012345678', keyboard: nav(step) };
    case 'experience':
      return { text: 'اكتب نبذة قصيرة عن خبرتك ومهاراتك، وليه تناسب الوظيفة دي:', keyboard: nav(step) };
    case 'cv':
      return { text: 'لو عندك سيرة ذاتية ابعت رابطها (Google Drive أو LinkedIn مثلًا)، أو اضغط «تخطي».', keyboard: nav(step) };
    case 'confirm': {
      const job = session.jobId ? await prisma.jobOpening.findUnique({ where: { id: session.jobId } }) : null;
      const d = session.data;
      const text = [
        '📋 <b>راجع بياناتك قبل الإرسال</b>',
        '',
        `💼 الوظيفة: <b>${esc(job?.title ?? '—')}</b>`,
        `👤 الاسم: ${esc(d.name ?? '')}`,
        `🎂 السن: ${d.age ?? ''}`,
        `📱 الموبايل: <code>${esc(d.phone ?? '')}</code>`,
        `🧠 الخبرة: ${esc(d.experience ?? '')}`,
        `📎 السيرة الذاتية: ${d.cvUrl ? esc(d.cvUrl) : 'مفيش'}`
      ].join('\n');
      return {
        text,
        keyboard: [
          [{ text: '✅ إرسال الطلب', callback_data: 'job:ok' }],
          [{ text: '🔁 تغيير الوظيفة', callback_data: 'job:l' }, { text: '✏️ إعادة من الأول', callback_data: 'job:r' }],
          [BTN_BACK, BTN_CANCEL]
        ]
      };
    }
  }
}

const COMPLETE = (d: Data) => Boolean(d.name && d.age && d.phone && d.experience);

/* ------------------------------- actions ------------------------------ */

async function startApply(from: From, slug: string): Promise<Screen> {
  const job = await prisma.jobOpening.findUnique({ where: { slug } });
  if (!job || !job.active) return { text: 'الوظيفة دي مش متاحة حاليًا.', keyboard: [[{ text: '⬅️ كل الوظائف', callback_data: 'job:l' }]] };

  const since = new Date(Date.now() - DUPLICATE_DAYS * 24 * 3600 * 1000);
  const dup = await prisma.hiringApplication.findFirst({ where: { telegramId: String(from.id), jobId: job.id, createdAt: { gte: since } } });
  if (dup) {
    return { text: `✅ قدّمت على وظيفة <b>${esc(job.title)}</b> قبل كده، وطلبك عندنا. هنتواصل معاك لو فيه جديد.`, keyboard: [[{ text: '⬅️ كل الوظائف', callback_data: 'job:l' }]] };
  }
  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000);
  const today = await prisma.hiringApplication.count({ where: { telegramId: String(from.id), createdAt: { gte: dayAgo } } });
  if (today >= MAX_PER_DAY) {
    return { text: 'قدّمت على عدد كبير من الوظائف النهارده. جرّب تاني بكرة.' };
  }

  const existing = await getSession(from.id);
  // Changing mind after filling the form: keep the answers, only swap the job.
  if (existing && COMPLETE(existing.data)) {
    const s: Session = { step: 'confirm', jobId: job.id, data: existing.data };
    await saveSession(from.id, s);
    return promptFor('confirm', s);
  }
  const s: Session = { step: 'name', jobId: job.id, data: {} };
  await saveSession(from.id, s);
  return {
    text: `💼 <b>${esc(job.title)}</b>\n\n` + (await promptFor('name', s)).text,
    keyboard: nav('name')
  };
}

async function goTo(from: From, session: Session, step: Step): Promise<Screen> {
  const s: Session = { ...session, step };
  await saveSession(from.id, s);
  return promptFor(step, s);
}

async function submit(from: From): Promise<Screen> {
  const session = await getSession(from.id);
  if (!session) return { text: 'الطلب ده اتبعت قبل كده أو الجلسة انتهت. ابدأ من /jobs لو عايز تقدّم تاني.' };
  const job = session.jobId ? await prisma.jobOpening.findUnique({ where: { id: session.jobId } }) : null;
  const d = session.data;
  if (!COMPLETE(d)) return goTo(from, session, 'name');
  if (!job || !job.active) {
    return { text: 'الوظيفة دي اتقفلت. تقدر تختار وظيفة تانية.', keyboard: [[{ text: '🔁 كل الوظائف', callback_data: 'job:l' }]] };
  }
  // Claim the session first so a double tap cannot create two applications.
  const claimed = await prisma.hiringSession.deleteMany({ where: { telegramId: String(from.id) } });
  if (claimed.count === 0) return { text: 'الطلب ده اتبعت قبل كده.' };

  let app;
  try {
    const linked = await prisma.user.findUnique({ where: { telegramId: String(from.id) }, select: { id: true } });
    app = await prisma.hiringApplication.create({
      data: {
        jobId: job.id,
        jobTitle: job.title,
        name: d.name!,
        age: d.age!,
        // Stored as E.164 when it is a real Egyptian mobile, so links built from it work.
        // Anything else is kept exactly as the applicant typed it.
        phone: toE164(d.phone!) ?? d.phone!,
        experience: d.experience!,
        cvUrl: d.cvUrl ?? null,
        userId: linked?.id ?? null,
        telegramId: String(from.id),
        telegramUsername: from.username ?? null
      }
    });
  } catch {
    await saveSession(from.id, session);
    return { text: 'حصلت مشكلة وإحنا بنحفظ الطلب. اضغط «إرسال» تاني بعد لحظات.', keyboard: [[{ text: '✅ إرسال الطلب', callback_data: 'job:ok' }]] };
  }
  await audit({ action: 'SETTINGS_UPDATE', targetType: 'hiring_application', targetId: app.id, metadata: { event: 'created' } });
  await notifyHiringStaff(app).catch((e) => console.error('hiring notify failed', e));
  return {
    text: [
      '✅ <b>تم استلام طلبك</b>',
      '',
      `شكرًا يا ${esc(d.name!)}. طلبك على وظيفة <b>${esc(job.title)}</b> وصل لفريق التوظيف.`,
      'هنراجعه ونتواصل معاك على رقم الموبايل اللي كتبته لو طلبك مناسب.',
      '',
      `رقم الطلب: <code>${app.id.slice(-8).toUpperCase()}</code>`
    ].join('\n')
  };
}

/** Root and management_supervisor only. Platform notification for each (mirrored to Telegram when linked) plus the owner chat. */
async function notifyHiringStaff(app: { id: string; jobTitle: string; name: string; age: number; phone: string; experience: string; cvUrl: string | null }) {
  const hr = await prisma.staffMember.findMany({ where: { active: true, department: 'management_supervisor' }, select: { userId: true } });
  const roots = await prisma.user.findMany({
    where: { status: 'ACTIVE', OR: [{ isRoot: true }, { role: 'ROOT_ADMIN' }] },
    select: { id: true, telegramId: true }
  });
  const ids = new Set<string>([...hr.map((h) => h.userId), ...roots.map((r) => r.id)]);
  const body = [
    `الوظيفة: ${app.jobTitle}`,
    `الاسم: ${app.name}`,
    `السن: ${app.age}`,
    `الموبايل: ${app.phone}`,
    `الخبرة: ${app.experience.slice(0, 300)}`,
    app.cvUrl ? `السيرة الذاتية: ${app.cvUrl}` : ''
  ]
    .filter(Boolean)
    .join('\n');
  for (const userId of ids) {
    await notify({ userId, type: 'SYSTEM', title: '📨 طلب توظيف جديد', body, link: '/admin/jobs', awaitTelegram: true }).catch(() => null);
  }
  // The owner's Telegram chat gets it even if the owner account is not linked.
  const { ownerId } = await getTelegramConfig();
  if (ownerId) {
    const linkedIds = await prisma.user.findMany({ where: { id: { in: [...ids] }, telegramId: { not: null } }, select: { telegramId: true } });
    if (!linkedIds.some((u) => u.telegramId === String(ownerId))) {
      await sendTelegramMessage(ownerId, `<b>📨 طلب توظيف جديد</b>\n${esc(body)}`, { markdown: true });
    }
  }
}

/* ------------------------------ entry points -------------------------- */

/**
 * Handles a text message when it belongs to the hiring flow. Returns true when handled.
 * - /jobs shows the list. /cancel cancels an active application.
 * - Any other command abandons an unfinished application and falls through to the normal bot.
 * - Plain text is an answer only while an application is in progress.
 */
export async function handleHiringText(chatId: number, from: From, text: string): Promise<boolean> {
  const cmd = text.trim().split(/\s+/)[0].toLowerCase().split('@')[0];
  if (cmd === '/jobs' || cmd === '/careers') {
    const s = await jobsListScreen();
    await sendTelegramMessage(chatId, s.text, { markdown: true, keyboard: s.keyboard });
    return true;
  }
  const session = await getSession(from.id);
  if (cmd === '/cancel') {
    if (!session) return false;
    await cancelHiringSession(from.id);
    await sendTelegramMessage(chatId, 'تم إلغاء التقديم. تقدر تبدأ من جديد بـ /jobs');
    return true;
  }
  if (cmd.startsWith('/')) {
    if (session) await cancelHiringSession(from.id);
    return false;
  }
  if (!session) return false;

  const reply = async (s: Screen) => sendTelegramMessage(chatId, s.text, { markdown: true, keyboard: s.keyboard });
  const bad = async (error: string) => reply({ text: `⚠️ ${esc(error)}`, keyboard: nav(session.step) });

  switch (session.step) {
    case 'name': {
      const r = parseName(text);
      if (!r.ok) return (await bad(r.error), true);
      session.data.name = r.value;
      return (await reply(await goTo(from, session, 'age')), true);
    }
    case 'age': {
      const r = parseAge(text);
      if (!r.ok) return (await bad(r.error), true);
      session.data.age = r.value;
      return (await reply(await goTo(from, session, 'phone')), true);
    }
    case 'phone': {
      const r = parsePhone(text);
      if (!r.ok) return (await bad(r.error), true);
      session.data.phone = r.value;
      return (await reply(await goTo(from, session, 'experience')), true);
    }
    case 'experience': {
      const r = parseExperience(text);
      if (!r.ok) return (await bad(r.error), true);
      session.data.experience = r.value;
      return (await reply(await goTo(from, session, 'cv')), true);
    }
    case 'cv': {
      const r = parseCvUrl(text);
      if (!r.ok) return (await bad(r.error), true);
      session.data.cvUrl = r.value;
      return (await reply(await goTo(from, session, 'confirm')), true);
    }
    case 'confirm':
      return (await reply({ text: 'اضغط «إرسال الطلب» أو عدّل بياناتك من الأزرار تحت 👇', keyboard: (await promptFor('confirm', session)).keyboard }), true);
  }
}

/** Handles `job:*` callback buttons. */
export async function handleHiringCallback(cq: { id: string; from: From; data?: string; message?: { message_id: number; chat: { id: number } } }) {
  const data = cq.data || '';
  const chatId = cq.message?.chat.id;
  const messageId = cq.message?.message_id;
  const from = cq.from;
  const [, action, arg] = data.split(':');
  let screen: Screen | null = null;

  try {
    const session = await getSession(from.id);
    switch (action) {
      case 'l':
        screen = await jobsListScreen();
        break;
      case 'v':
        screen = await jobDetailScreen(arg || '');
        break;
      case 'a':
        screen = await startApply(from, arg || '');
        break;
      case 'x':
        await cancelHiringSession(from.id);
        screen = { text: 'تم إلغاء التقديم. تقدر تبدأ من جديد بـ /jobs', keyboard: [[{ text: '💼 الوظائف', callback_data: 'job:l' }]] };
        break;
      case 'r':
        if (!session) screen = await jobsListScreen();
        else screen = await goTo(from, { ...session, data: {} }, 'name');
        break;
      case 'b': {
        if (!session) {
          screen = await jobsListScreen();
          break;
        }
        const i = ORDER.indexOf(session.step);
        screen = i <= 0 ? await jobsListScreen() : await goTo(from, session, ORDER[i - 1]);
        break;
      }
      case 's':
        if (!session || session.step !== 'cv') screen = await jobsListScreen();
        else {
          session.data.cvUrl = null;
          screen = await goTo(from, session, 'confirm');
        }
        break;
      case 'ok':
        screen = await submit(from);
        break;
      default:
        screen = null;
    }
  } catch (e) {
    console.error('hiring callback error', e);
    screen = { text: 'حصلت مشكلة مؤقتة. جرّب تاني بعد لحظات.' };
  }

  await answerCallback(cq.id, screen ? undefined : 'الإجراء ده مش متاح.');
  if (!screen || !chatId) return;
  if (messageId) {
    const edited = await editTelegramMessage(chatId, messageId, screen.text, { markdown: true, keyboard: screen.keyboard });
    if (edited) return;
  }
  await sendTelegramMessage(chatId, screen.text, { markdown: true, keyboard: screen.keyboard });
}
