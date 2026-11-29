import { prisma } from './db';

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

export function clearTelegramCache() {
  cache = null;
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

export async function sendTelegramMessage(
  chatId: string | number,
  text: string,
  opts?: { markdown?: boolean; disablePreview?: boolean }
) {
  return tgCall('sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: opts?.markdown ? 'HTML' : undefined,
    disable_web_page_preview: opts?.disablePreview ?? true
  });
}

export async function isTelegramOwner(telegramUserId: string | number): Promise<boolean> {
  const { ownerId } = await getTelegramConfig();
  return Boolean(ownerId) && String(telegramUserId) === String(ownerId);
}

/** Escape user-supplied text for Telegram's HTML parse mode. */
export function esc(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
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

/** One-time code the user types into the bot to link their account. */
export function makeLinkCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 8; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}
