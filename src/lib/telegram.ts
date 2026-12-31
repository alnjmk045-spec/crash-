import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { prisma } from './db';

import { SITE_URL } from './site';
/**
 * Telegram bot plumbing.
 *
 * The bot token and the owner's Telegram user id live in the `Setting` table so
 * the owner can rotate them without a redeploy. Environment variables act as a
 * fallback for local development.
 */
const TOKEN_KEY = 'telegram.bot.token';
const OWNER_KEY = 'telegram.owner.id';
const USERNAME_KEY = 'telegram.bot.username';

export type TelegramConfig = { token: string | null; ownerId: string | null; botUsername: string };

let cache: { value: TelegramConfig; at: number } | null = null;
const TTL_MS = 60_000;

export async function getTelegramConfig(): Promise<TelegramConfig> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.value;
  let token: string | null = process.env.TELEGRAM_BOT_TOKEN ?? null;
  let ownerId: string | null = process.env.TELEGRAM_OWNER_ID ?? null;
  let botUsername = process.env.TELEGRAM_BOT_USERNAME ?? 'Rewards0_bot';
  try {
    const rows = await prisma.setting.findMany({ where: { key: { in: [TOKEN_KEY, OWNER_KEY, USERNAME_KEY] } } });
    const t = rows.find((r) => r.key === TOKEN_KEY)?.value;
    const o = rows.find((r) => r.key === OWNER_KEY)?.value;
    const u = rows.find((r) => r.key === USERNAME_KEY)?.value;
    if (typeof t === 'string' && t.trim()) token = t.trim();
    if (typeof o === 'string' && o.trim()) ownerId = o.trim();
    else if (typeof o === 'number') ownerId = String(o);
    if (typeof u === 'string' && u.trim()) botUsername = u.trim().replace(/^@/, '');
  } catch {
    // DB unavailable — fall back to env values.
  }
  const value = { token, ownerId, botUsername };
  cache = { value, at: Date.now() };
  return value;
}

/**
 * Secret Telegram sends back in X-Telegram-Bot-Api-Secret-Token. Taken from env when set, otherwise
 * derived from the bot token, so the webhook can reject forged updates without extra configuration.
 */
export function webhookSecretFor(token: string): string {
  return process.env.TELEGRAM_WEBHOOK_SECRET || createHmac('sha256', token).update('fortress-telegram-webhook').digest('hex');
}

export function webhookSecretMatches(token: string, header: string | null): boolean {
  if (!header) return false;
  const a = Buffer.from(webhookSecretFor(token));
  const b = Buffer.from(header);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function clearTelegramCache() {
  cache = null;
}

/** Public base URL of the platform (used for deep links in buttons). */
export function appUrl(path = ''): string {
  const base = SITE_URL;
  if (!path) return base;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Low-level Bot API call. Returns `null` when the bot is not configured. */
export async function tgCall<T = unknown>(method: string, payload?: Record<string, unknown>): Promise<T | null> {
  const { token } = await getTelegramConfig();
  if (!token) return null;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload ?? {})
    });
    const json = (await res.json()) as { ok: boolean; result?: T; description?: string };
    if (!json.ok) return null;
    return json.result ?? null;
  } catch {
    return null;
  }
}

/** Like sendTelegramMessage but reports whether Telegram accepted it, and why not. */
export async function sendTelegramMessageDetailed(
  chatId: string | number,
  text: string,
  opts?: { markdown?: boolean; disablePreview?: boolean }
): Promise<{ ok: boolean; error?: string; messageId?: string }> {
  const { token } = await getTelegramConfig();
  if (!token) return { ok: false, error: 'no bot token' };
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: opts?.markdown === false ? undefined : 'HTML',
        disable_web_page_preview: opts?.disablePreview ?? true
      })
    });
    const json = (await res.json()) as { ok: boolean; result?: { message_id?: number }; description?: string };
    if (!json.ok) return { ok: false, error: (json.description || `http ${res.status}`).slice(0, 300) };
    return { ok: true, messageId: json.result?.message_id != null ? String(json.result.message_id) : undefined };
  } catch (e) {
    return { ok: false, error: (e instanceof Error ? e.message : 'fetch failed').slice(0, 300) };
  }
}

export type InlineButton = { text: string; callback_data?: string; url?: string };
export type InlineKeyboard = InlineButton[][];

export type SendOpts = {
  markdown?: boolean;
  disablePreview?: boolean;
  keyboard?: InlineKeyboard;
};

export async function sendTelegramMessage(chatId: string | number, text: string, opts?: SendOpts) {
  return tgCall('sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: opts?.markdown === false ? undefined : 'HTML',
    disable_web_page_preview: opts?.disablePreview ?? true,
    reply_markup: opts?.keyboard ? { inline_keyboard: opts.keyboard } : undefined
  });
}

/**
 * Send a photo with an HTML caption. Telegram caps captions at 1024 characters,
 * so the caller must keep the text short — the AutoPilot copy is trimmed to fit.
 * Falls back to a plain text message when the image URL is unusable.
 */
export async function sendTelegramPhoto(
  chatId: string | number,
  photoUrl: string,
  caption: string,
  opts?: SendOpts
) {
  const res = await tgCall('sendPhoto', {
    chat_id: chatId,
    photo: photoUrl,
    caption: caption.slice(0, 1024),
    parse_mode: opts?.markdown === false ? undefined : 'HTML',
    reply_markup: opts?.keyboard ? { inline_keyboard: opts.keyboard } : undefined
  });
  if (res) return res;
  // Telegram could not fetch the image — still deliver the words.
  return sendTelegramMessage(chatId, caption, opts);
}

/** Delete a message in a private chat (used to remove a typed password right after reading it). */
export async function deleteTelegramMessage(chatId: string | number, messageId: number) {
  return tgCall('deleteMessage', { chat_id: chatId, message_id: messageId });
}

/** Edit an existing bot message (used for menu navigation via callback buttons). */export async function editTelegramMessage(
  chatId: string | number,
  messageId: number,
  text: string,
  opts?: SendOpts
) {
  return tgCall('editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: opts?.markdown === false ? undefined : 'HTML',
    disable_web_page_preview: opts?.disablePreview ?? true,
    reply_markup: opts?.keyboard ? { inline_keyboard: opts.keyboard } : undefined
  });
}

/** Acknowledge a button tap so Telegram stops the loading spinner. */
export async function answerCallback(callbackQueryId: string, text?: string, showAlert = false) {
  return tgCall('answerCallbackQuery', {
    callback_query_id: callbackQueryId,
    text,
    show_alert: showAlert
  });
}

export async function isTelegramOwner(telegramUserId: string | number): Promise<boolean> {
  const { ownerId } = await getTelegramConfig();
  return Boolean(ownerId) && String(telegramUserId) === String(ownerId);
}

/** Escape user-supplied text for Telegram's HTML parse mode. */
export function esc(text: string): string {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Find a platform user by @username, username, email, or id. */
export async function findUserByHandle(handle: string) {
  const raw = handle.trim().replace(/^@/, '');
  if (!raw) return null;
  return prisma.user.findFirst({
    where: { OR: [{ username: raw }, { email: raw }, { id: raw }] },
    select: { id: true, username: true, pointsBalance: true, status: true }
  });
}

/**
 * One-time code a member types into the bot to attach their Telegram account.
 *
 * This one is a credential, not an attribution handle: redeeming it makes the
 * bot act for that account. So it comes from the crypto source, and it is ten
 * characters rather than eight, because the generator must never be the thing
 * an attacker can model.
 */
export const LINK_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const LINK_CODE_LENGTH = 10;

export function makeLinkCode(): string {
  let out = '';
  for (let i = 0; i < LINK_CODE_LENGTH; i++) out += LINK_CODE_ALPHABET[randomInt(LINK_CODE_ALPHABET.length)];
  return out;
}

/* ------------------------------------------------------------------ */
/* Menus                                                              */
/* ------------------------------------------------------------------ */

export const BTN = {
  balance: '💰 رصيدي',
  daily: '🎁 مكافأة اليوم',
  games: '🎮 ألعاب النقاط',
  casino: '🎰 الكازينو',
  redeem: '🏦 تحويل نقاط',
  leaderboard: '🏆 المتصدرون',
  support: '🆘 الدعم',
  link: '🔗 ربط الحساب',
  help: 'ℹ️ المساعدة',
  back: '⬅️ رجوع',
  refresh: '🔄 تحديث',
  stats: '📊 الإحصائيات',
  credit: '➕ إضافة نقاط',
  cash: '💵 إضافة رصيد',
  reports: '🚩 البلاغات',
  payouts: '💸 طلبات الصرف',
  broadcast: '📣 رسالة جماعية',
  invite: '🎁 دعوة أصدقاء',
  site: '🌐 فتح المنصة',
  shorts: '🎬 الفيديوهات',
  rewards: '🏆 المكافآت',
  wallet: '👛 المحفظة',
  vip: '👑 عضوية VIP',
  download: '📲 تحميل التطبيق'
} as const;

/** Main menu for regular users. */
export function userMenu(): InlineKeyboard {
  // Compact two-column navigation keeps the bot menu balanced on phone screens.
  return [
    [{ text: BTN.balance, callback_data: 'menu:balance' }, { text: BTN.daily, callback_data: 'menu:daily' }],
    [{ text: BTN.games, callback_data: 'menu:games' }, { text: BTN.casino, callback_data: 'menu:casino' }],
    [{ text: BTN.rewards, callback_data: 'menu:rewards' }, { text: BTN.shorts, callback_data: 'menu:shorts' }],
    [{ text: BTN.wallet, callback_data: 'menu:wallet' }, { text: BTN.vip, callback_data: 'menu:vip' }],
    [{ text: BTN.invite, callback_data: 'menu:invite' }, { text: BTN.leaderboard, callback_data: 'menu:leaderboard' }],
    [{ text: BTN.link, callback_data: 'menu:link' }, { text: BTN.support, callback_data: 'menu:support' }],
    [{ text: BTN.site, url: appUrl('/') }, { text: BTN.download, callback_data: 'menu:download' }],
    [{ text: BTN.help, callback_data: 'menu:help' }]
  ];
}

/** Extra rows appended for the owner. */
export function ownerRows(): InlineKeyboard {
  return [
    [{ text: BTN.stats, callback_data: 'owner:stats' }, { text: BTN.reports, callback_data: 'owner:reports' }],
    [{ text: BTN.payouts, callback_data: 'owner:payouts' }, { text: BTN.broadcast, callback_data: 'owner:broadcast' }],
    [{ text: BTN.credit, callback_data: 'owner:credit' }, { text: BTN.cash, callback_data: 'owner:cash' }]
  ];
}

export function menuFor(isOwner: boolean): InlineKeyboard {
  return isOwner ? [...userMenu(), ...ownerRows()] : userMenu();
}
