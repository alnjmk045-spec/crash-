import type { NotificationType } from '@prisma/client';
import { prisma } from './db';
import { SITE_URL } from './site';
import { pushToUser } from './push';

export async function notify(args: {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  link?: string;
  /** Wait (up to 6s) for the Telegram mirror before returning. Use in serverless jobs that must not be frozen mid-send. */
  awaitTelegram?: boolean;
}) {
  const notification = await prisma.notification.create({
    data: {
      userId: args.userId,
      type: args.type,
      title: args.title,
      body: args.body,
      link: args.link
    }
  });

  // Mirror to Telegram when the user has linked their account. Fire-and-forget
  // so a Telegram hiccup never blocks the in-app notification.
  const mirror = mirrorToTelegram(args).catch(() => null);
  if (!args.awaitTelegram) void mirror;

  // Real device push (web push / installed app). Never blocks or breaks the caller.
  await pushToUser(args.userId, {
    title: args.title,
    body: args.body,
    url: args.link || '/notifications',
    tag: `${args.type}:${args.link || notification.id}`
  }).catch(() => null);

  if (args.awaitTelegram) await Promise.race([mirror, new Promise((r) => setTimeout(r, 6000))]);

  return notification;
}

async function mirrorToTelegram(args: { userId: string; title: string; body?: string; link?: string }) {
  const user = await prisma.user.findUnique({ where: { id: args.userId }, select: { telegramId: true } });
  if (!user?.telegramId) return;
  const { sendTelegramMessageDetailed, esc } = await import('./telegram');
  const base = SITE_URL;
  const lines = [`<b>${esc(args.title)}</b>`];
  if (args.body) lines.push(esc(args.body));
  if (args.link) lines.push(`${base}${args.link.startsWith('/') ? '' : '/'}${args.link}`);
  const r = await sendTelegramMessageDetailed(user.telegramId, lines.join('\n'), { markdown: true });
  // Delivery proof: every attempt and Telegram's answer is kept, so "did it reach Telegram" is a DB question.
  await prisma.telegramSendLog
    .create({ data: { userId: args.userId, chatId: user.telegramId, title: args.title.slice(0, 200), ok: r.ok, error: r.error, messageId: r.messageId } })
    .catch(() => null);
}

/**
 * Telegram push for the admin channel.
 *
 * The bot token and the owner's chat id are normally stored in the Setting
 * table (so they can be rotated without a redeploy), so we resolve them through
 * `getTelegramConfig` instead of reading the environment directly — otherwise
 * alerts would silently disappear on any deployment that configures the bot
 * from the admin panel rather than from env vars.
 */
export async function telegramAdminAlert(text: string) {
  try {
    const { getTelegramConfig } = await import('./telegram');
    const config = await getTelegramConfig();
    const token = config.token;
    const chat = process.env.TELEGRAM_ADMIN_CHAT_ID || config.ownerId;
    if (!token || !chat) return false;

    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true })
    });
    return res.ok;
  } catch {
    return false;
  }
}
