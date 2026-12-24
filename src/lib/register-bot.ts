import type { Prisma } from '@prisma/client';
import { prisma } from './db';
import { hashPassword, verifyPassword } from './auth';
import { registerSchema, usernameSchema } from './validation';
import { checkRateLimit } from './rate-limit';
import { getSettings } from './settings';
import { audit } from './audit';
import { followPlatformOwner } from './follow';
import { alertAdmins } from './admin-alerts';
import { sendVerificationEmail } from './email-verify';
import { appUrl, deleteTelegramMessage, esc, sendTelegramMessage, type InlineKeyboard } from './telegram';
import { normalizeDigits } from './jobs';
import { awardPoints, POINTS_RULES } from './points';
import { bump } from './metrics';
import { ageInYears, parseBirthDate } from './age';

/**
 * Account registration inside the bot (/register). Same field rules as web signup (registerSchema)
 * and the same bcrypt hashing. Passwords typed in chat are deleted right after they are read, only a
 * bcrypt hash of the first entry is kept in the session, and nothing here is ever logged.
 * The signup bonus uses the same award call and idempotency key as web signup, so one account can
 * only ever receive it once, whichever way it was created.
 */

type Step = 'dob' | 'email' | 'username' | 'password' | 'password2';
type Data = { dob?: string; email?: string; username?: string; pwHash?: string };
type Screen = { text: string; keyboard?: InlineKeyboard };
type ScreenWithKeys = { text: string; keyboard: InlineKeyboard };
export type RegFrom = { id: number; first_name?: string; username?: string };

const SESSION_TTL_MS = 30 * 60 * 1000;
const CANCEL: InlineKeyboard = [[{ text: '❌ إلغاء', callback_data: 'reg:x' }]];

async function getSession(telegramId: number): Promise<{ step: Step; data: Data } | null> {
  const row = await prisma.regSession.findUnique({ where: { telegramId: String(telegramId) } });
  if (!row) return null;
  if (Date.now() - row.updatedAt.getTime() > SESSION_TTL_MS) {
    await prisma.regSession.deleteMany({ where: { telegramId: String(telegramId) } });
    return null;
  }
  return { step: row.step as Step, data: (row.data ?? {}) as Data };
}

async function save(telegramId: number, step: Step, data: Data) {
  const d = data as Prisma.InputJsonValue;
  await prisma.regSession.upsert({
    where: { telegramId: String(telegramId) },
    create: { telegramId: String(telegramId), step, data: d },
    update: { step, data: d }
  });
}

export async function hasRegSession(telegramId: number): Promise<boolean> {
  return Boolean(await getSession(telegramId));
}

export async function cancelRegSession(telegramId: number): Promise<boolean> {
  const r = await prisma.regSession.deleteMany({ where: { telegramId: String(telegramId) } });
  return r.count > 0;
}

/** The home screen for someone who has no account yet: only the buttons that work without one. */
export function guestHomeScreen(firstName: string, telegramId: number): ScreenWithKeys {
  return {
    text: [
      `👋 أهلاً <b>${esc(firstName)}</b> في <b>فورتريــس</b> 🛡️`,
      '',
      'اللوحة كلها (النقاط، المكافأة اليومية، المحفظة، الكازينو) بتشتغل بعد ما يكون عندك حساب على المنصة.',
      'اعمل حساب جديد في دقيقة من هنا، أو اربط حسابك لو عندك واحد 👇',
      '',
      '💼 قسم التوظيف متاح للجميع من غير حساب: /jobs',
      '',
      `🆔 آيدي تليجرام: <code>${telegramId}</code>`
    ].join('\n'),
    keyboard: registerPromptScreen().keyboard
  };
}

/** Shown to anyone without a platform account who asks for a player feature. */
export function registerPromptScreen(): ScreenWithKeys {
  return {
    text: [
      '🔒 <b>الميزة دي للأعضاء بس</b>',
      '',
      'لازم يكون عندك حساب على المنصة الأول. اعمل حساب جديد من هنا في دقيقة، أو اربط حسابك لو عندك واحد.',
      '',
      '💼 قسم التوظيف متاح للجميع من غير حساب: /jobs'
    ].join('\n'),
    keyboard: [
      [{ text: '🆕 إنشاء حساب', callback_data: 'reg:s' }],
      [{ text: '🔗 ربط حساب موجود', callback_data: 'menu:link' }],
      [{ text: '💼 الوظائف', callback_data: 'job:l' }]
    ]
  };
}

export async function startRegistration(from: RegFrom): Promise<Screen> {
  const existing = await prisma.user.findUnique({ where: { telegramId: String(from.id) }, select: { username: true } });
  if (existing) return { text: `✅ حسابك مربوط بالفعل: <b>@${esc(existing.username)}</b>` };
  const settings = await getSettings();
  if (!settings.registrationOpen) return { text: 'التسجيل مقفول حاليًا. جرّب بعدين.' };
  await checkRateLimit(`bot-register-start:${from.id}`, 6, 3600);
  await prisma.hiringSession.deleteMany({ where: { telegramId: String(from.id) } });
  await save(from.id, 'dob', {});
  return {
    text: [
      '🆕 <b>إنشاء حساب</b>',
      '',
      'هنسألك على تاريخ الميلاد والبريد واسم المستخدم وكلمة السر.',
      'إنشاء الحساب متاح لمن عمره 18 عامًا أو أكثر.',
      '⚠️ رسالة كلمة السر بتتمسح من الشات فور ما نقراها. ومع ذلك استخدم كلمة سر مش مستخدمة في أي مكان تاني.',
      'وتقدر تسجّل من الموقع بدل كده: ' + appUrl('/register'),
      '',
      'اكتب تاريخ ميلادك بالشكل ده: يوم/شهر/سنة',
      'مثال: 17/04/1995'
    ].join('\n'),
    keyboard: CANCEL
  };
}

const bad = (error: string): Screen => ({ text: `⚠️ ${esc(error)}`, keyboard: CANCEL });

/** Handles a text answer while a registration is in progress. Returns true when handled. */
export async function handleRegisterText(chatId: number, from: RegFrom, text: string, messageId: number): Promise<boolean> {
  const cmd = text.trim().split(/\s+/)[0].toLowerCase().split('@')[0];
  const session = await getSession(from.id);
  if (cmd === '/register') {
    const s = await startRegistration(from).catch((e) => ({ text: e instanceof Error ? esc(e.message) : 'حصلت مشكلة. جرّب بعدين.' }) as Screen);
    await sendTelegramMessage(chatId, s.text, { markdown: true, keyboard: s.keyboard });
    return true;
  }
  if (cmd === '/cancel') {
    if (!session) return false;
    await cancelRegSession(from.id);
    await sendTelegramMessage(chatId, 'تم إلغاء إنشاء الحساب.');
    return true;
  }
  if (cmd.startsWith('/')) {
    if (session) await cancelRegSession(from.id);
    return false;
  }
  if (!session) return false;

  const reply = (s: Screen) => sendTelegramMessage(chatId, s.text, { markdown: true, keyboard: s.keyboard });
  const isPassword = session.step === 'password' || session.step === 'password2';
  const value = text.trim();
  // Remove the typed password from the chat as soon as it is read.
  if (isPassword) await deleteTelegramMessage(chatId, messageId);

  try {
    switch (session.step) {
      case 'dob': {
        // The 18+ rule, read from a date typed in chat. Accepts 17/04/1995,
        // 17-04-1995 or 1995-04-17; anything else is refused with the rule.
        const parsed = parseChatDate(value);
        if (!parsed) {
          return (
            await reply(bad('مش فاهم التاريخ. اكتبه بالشكل ده: يوم/شهر/سنة، مثال 17/04/1995')),
            true
          );
        }
        if (ageInYears(parsed) < 18) {
          return (
            await reply(
              bad(
                'إنشاء الحساب متاح لمن عمره 18 عامًا أو أكثر. التاريخ اللي أدخلته يوضّح أن العمر أقل من 18، فمش ممكن ننشئ الحساب.'
              )
            ),
            true
          );
        }
        await save(from.id, 'email', { ...session.data, dob: parsed.toISOString().slice(0, 10) });
        return (await reply({ text: 'تمام. اكتب بريدك الإلكتروني:', keyboard: CANCEL }), true);
      }
      case 'email': {
        const r = registerSchema.shape.email.safeParse(value);
        if (!r.success) return (await reply(bad('البريد مش مظبوط. اكتبه بالشكل ده: name@example.com')), true);
        const email = r.data.toLowerCase();
        if (await prisma.user.findFirst({ where: { email }, select: { id: true } })) {
          return (await reply(bad('البريد ده مستخدم بالفعل. لو ده حسابك اربطه بدل ما تعمل واحد جديد.')), true);
        }
        await save(from.id, 'username', { ...session.data, email });
        return (await reply({ text: 'اختار اسم مستخدم (إنجليزي وأرقام و _ فقط، من 3 لـ 24 حرف):', keyboard: CANCEL }), true);
      }
      case 'username': {
        const r = usernameSchema.safeParse(normalizeDigits(value));
        if (!r.success) return (await reply(bad('اسم المستخدم: أحرف إنجليزية وأرقام و _ فقط، من 3 لـ 24 حرف.')), true);
        const taken = await prisma.user.findFirst({ where: { username: { equals: r.data, mode: 'insensitive' } }, select: { id: true } });
        if (taken) return (await reply(bad('اسم المستخدم ده محجوز. اختار غيره.')), true);
        await save(from.id, 'password', { ...session.data, username: r.data });
        return (await reply({ text: 'اكتب كلمة السر (8 حروف على الأقل). هتتمسح من الشات فورًا:', keyboard: CANCEL }), true);
      }
      case 'password': {
        await checkRateLimit(`bot-register-pw:${from.id}`, 12, 3600);
        const r = registerSchema.shape.password.safeParse(text);
        if (!r.success) return (await reply(bad('كلمة السر لازم تكون 8 حروف على الأقل.')), true);
        const pwHash = await hashPassword(r.data);
        await save(from.id, 'password2', { ...session.data, pwHash });
        return (await reply({ text: 'اكتب كلمة السر تاني للتأكيد:', keyboard: CANCEL }), true);
      }
      case 'password2': {
        await checkRateLimit(`bot-register-pw:${from.id}`, 12, 3600);
        if (!session.data.pwHash || !(await verifyPassword(text, session.data.pwHash))) {
          await save(from.id, 'password', { ...session.data, email: session.data.email, username: session.data.username });
          return (await reply(bad('كلمتين السر مش متطابقين. اكتب كلمة السر من الأول:')), true);
        }
        return (await reply(await finish(from, session.data)), true);
      }
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'حصلت مشكلة. جرّب بعدين.';
    await reply({ text: `⚠️ ${esc(msg)}`, keyboard: CANCEL });
    return true;
  }
  return true;
}

async function finish(from: RegFrom, data: Data): Promise<Screen> {
  if (!data.email || !data.username || !data.pwHash || !data.dob) {
    return { text: 'البيانات ناقصة. ابدأ من جديد بـ /register' };
  }
  // Belt and braces: the date was checked when it was typed, and it is checked
  // again here so no path can create an account without an 18+ date.
  const birthDate = parseBirthDate(data.dob);
  if (!birthDate || ageInYears(birthDate) < 18) {
    await cancelRegSession(from.id);
    return {
      text:
        'إنشاء الحساب متاح لمن عمره 18 عامًا أو أكثر. التاريخ اللي أدخلته يوضّح أن العمر أقل من 18، فمش ممكن ننشئ الحساب.'
    };
  }
  const settings = await getSettings();
  if (!settings.registrationOpen) {
    await cancelRegSession(from.id);
    return { text: 'التسجيل مقفول حاليًا. جرّب بعدين.' };
  }
  await checkRateLimit(`bot-register-create:${from.id}`, 3, 3600);
  const email = data.email;
  const clash = await prisma.user.findFirst({
    where: { OR: [{ email }, { username: { equals: data.username, mode: 'insensitive' } }, { telegramId: String(from.id) }] },
    select: { id: true }
  });
  if (clash) {
    await cancelRegSession(from.id);
    return { text: 'البريد أو اسم المستخدم أو حساب تيليجرام ده مستخدم بالفعل. ابدأ من جديد بـ /register' };
  }
  // The registration claim: deleting the session first stops a double submit from creating two accounts.
  const claimed = await prisma.regSession.deleteMany({ where: { telegramId: String(from.id) } });
  if (claimed.count === 0) return { text: 'الحساب اتعمل قبل كده.' };

  const displayName = (from.first_name || data.username).slice(0, 50).padEnd(2, '_');
  const user = await prisma.user.create({
    data: {
      email,
      username: data.username,
      passwordHash: data.pwHash,
      role: 'USER',
      isRoot: false,
      telegramId: String(from.id),
      // Same declaration the web form records, so both signup paths answer the
      // same question later.
      dateOfBirth: birthDate,
      ageConfirmedAt: new Date(),
      profile: { create: { displayName, language: 'ar' } }
    },
    select: { id: true, username: true }
  });
  // Same award path as web signup: one SIGNUP_BONUS per account, keyed by the user id.
  await awardPoints({
    userId: user.id,
    amount: POINTS_RULES.SIGNUP_BONUS,
    reason: 'SIGNUP_BONUS',
    idempotencyKey: `signup:${user.id}`
  });
  await bump('signup_done');
  await followPlatformOwner(user.id).catch(() => null);
  await sendVerificationEmail(user.id).catch(() => null);
  await audit({ actorId: user.id, action: 'REGISTER', targetType: 'user', targetId: user.id, metadata: { via: 'telegram' } });
  await alertAdmins({ kind: 'SIGNUP', title: `عضو جديد: @${user.username}`, body: 'تسجيل من البوت', link: `/u/${user.username}`, excludeUserIds: [user.id] }).catch(() => null);
  return {
    text: [
      `✅ <b>تم إنشاء حسابك</b>`,
      '',
      `اسم المستخدم: <b>@${esc(user.username)}</b>`,
      `🎁 حصلت على ${POINTS_RULES.SIGNUP_BONUS} نقطة ترحيبية في رصيدك.`,
      'دخّل على المنصة بالبريد وكلمة السر اللي اخترتها. وحسابك مربوط بالبوت دلوقتي.',
      'اكتب /menu للقائمة.'
    ].join('\n')
  };
}

/** Handles `reg:*` callback buttons. Returns the screen to show. */
export async function handleRegisterCallback(from: RegFrom, action: string): Promise<Screen | null> {
  if (action === 's') {
    try {
      return await startRegistration(from);
    } catch (e) {
      return { text: e instanceof Error ? esc(e.message) : 'حصلت مشكلة. جرّب بعدين.' };
    }
  }
  if (action === 'x') {
    await cancelRegSession(from.id);
    return { text: 'تم إلغاء إنشاء الحساب.', keyboard: registerPromptScreen().keyboard };
  }
  return null;
}

/**
 * Reads a date of birth typed in chat. Accepts 17/04/1995, 17-04-1995, 17.04.1995
 * and 1995-04-17, with Arabic-Indic digits normalised first. Returns null when
 * the text is not a real date, so the caller can restate the format.
 */
export function parseChatDate(text: string): Date | null {
  const value = normalizeDigits(text.trim()).replace(/[.\s]+/g, '/').replace(/-/g, '/');
  const iso = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(value);
  if (iso) return parseBirthDate(`${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`);
  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (dmy) return parseBirthDate(`${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`);
  return null;
}
