import type { NotificationType } from '@prisma/client';
import { prisma } from './db';
import { SITE_URL } from './site';
import { pushToUser } from './push';
import { isNotificationAllowed, notificationsFromUser } from './account-settings';
import { pushPlan, quietEnd, urgencyForType, type Urgency } from './quiet-hours';

export async function notify(args: {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  link?: string;
  /** Wait (up to 6s) for the Telegram mirror before returning. Use in serverless jobs that must not be frozen mid-send. */
  awaitTelegram?: boolean;
  /**
   * Override the type's default urgency. `silent` writes the in-app row and
   * nothing else; `normal` holds a push inside the Cairo quiet window;
   * `urgent` pushes at any hour.
   */
  urgency?: Urgency;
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

  // The member's own switches on /account/notifications decide delivery: the
  // channel switches (push, Telegram) and the category switches (community,
  // rewards). SYSTEM and SUPPORT are account-critical and always go through.
  // The in-app row above is the member's own record and is never suppressed.
  const settings = notificationsFromUser(
    await prisma.user
      .findUnique({
        where: { id: args.userId },
        select: { notifyPush: true, notifyTelegram: true, notifyCommunity: true, notifyRewards: true }
      })
      .catch(() => null)
  );
  const categoryAllowed = isNotificationAllowed(settings, args.type);
  const urgency = args.urgency ?? urgencyForType(args.type);
  const plan = pushPlan(urgency);

  // Mirror to Telegram when the user has linked their account and left the
  // channel on. Fire-and-forget so a Telegram hiccup never blocks the in-app
  // notification.
  const mirror =
    settings.telegram && categoryAllowed && plan !== 'none' ? mirrorToTelegram(args).catch(() => null) : Promise.resolve(null);
  if (!args.awaitTelegram) void mirror;

  // Real device push (web push / installed app). Never blocks or breaks the caller.
  if (settings.push && categoryAllowed && plan !== 'none') {
    const payload = {
      title: args.title,
      body: args.body,
      url: args.link || '/notifications',
      tag: `${args.type}:${args.link || notification.id}`
    };
    if (plan === 'hold') {
      // Inside the quiet window: the in-app row is already written, the push
      // waits for 08:00 Cairo and is sent by the notification watcher.
      await prisma.pendingPush
        .create({
          data: {
            userId: args.userId,
            title: payload.title,
            body: payload.body ?? null,
            url: payload.url,
            tag: payload.tag,
            notBefore: quietEnd()
          }
        })
        .catch(() => null);
    } else {
      await pushToUser(args.userId, payload).catch(() => null);
    }
  }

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
