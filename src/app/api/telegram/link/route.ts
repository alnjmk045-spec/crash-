import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError } from '@/lib/http';
import { makeLinkCode, getTelegramConfig } from '@/lib/telegram';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Returns the current Telegram link status for the signed-in user. */
export async function GET() {
  try {
    const user = await requireUser();
    const me = await prisma.user.findUnique({
      where: { id: user.id },
      select: { telegramId: true, telegramLinkCode: true, telegramLinkExpires: true }
    });
    const { token, botUsername } = await getTelegramConfig();
    const botReady = Boolean(token);
    const linked = Boolean(me?.telegramId);
    const activeCode =
      me?.telegramLinkCode && me.telegramLinkExpires && me.telegramLinkExpires > new Date()
        ? me.telegramLinkCode
        : null;
    return ok({
      botReady,
      botUsername,
      linked,
      telegramId: me?.telegramId ?? null,
      code: activeCode,
      expiresAt: activeCode ? me?.telegramLinkExpires : null
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Generates a fresh one-time code (valid 15 minutes). */
export async function POST() {
  try {
    const user = await requireUser();
    await checkRateLimit(`telegram-link:${user.id}`, 10, 3600);
    const code = makeLinkCode();
    const expires = new Date(Date.now() + 15 * 60 * 1000);
    await prisma.user.update({
      where: { id: user.id },
      data: { telegramLinkCode: code, telegramLinkExpires: expires }
    });
    const { token, botUsername } = await getTelegramConfig();
    return ok({
      code,
      expiresAt: expires,
      botReady: Boolean(token),
      botUsername,
      deepLink: `https://t.me/${botUsername}?start=${code}`
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Unlinks the Telegram account. */
export async function DELETE() {
  try {
    const user = await requireUser();
    await prisma.user.update({
      where: { id: user.id },
      data: { telegramId: null, telegramLinkCode: null, telegramLinkExpires: null }
    });
    return ok({ linked: false });
  } catch (e) {
    return handleError(e);
  }
}
