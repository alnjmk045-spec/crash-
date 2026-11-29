import type { NotificationType } from '@prisma/client';
import { prisma } from './db';

export async function notify(args: {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  link?: string;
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
  void mirrorToTelegram(args).catch(() => null);

  return notification;
}

async function mirrorToTelegram(args: { userId: string; title: string; body?: string; link?: string }) {
  const user = await prisma.user.findUnique({ where: { id: args.userId }, select: { telegramId: true } });
  if (!user?.telegramId) return;
  const { sendTelegramMessage, esc } = await import('./telegram');
  const base = process.env.NEXT_PUBLIC_APP_URL || 'https://kemo-vip-predictor-crash22.vercel.app';
  const lines = [`<b>${esc(args.title)}</b>`];
  if (args.body) lines.push(esc(args.body));
  if (args.link) lines.push(`${base}${args.link.startsWith('/') ? '' : '/'}${args.link}`);
  await sendTelegramMessage(user.telegramId, lines.join('\n'), { markdown: true });
}

/** Optional Telegram push for admins (no-op when not configured). */
export async function telegramAdminAlert(text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!token || !chat) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text, parse_mode: 'HTML' })
    });
    return res.ok;
  } catch {
    return false;
  }
}
