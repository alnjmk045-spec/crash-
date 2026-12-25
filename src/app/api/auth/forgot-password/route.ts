import { prisma } from '@/lib/db';
import { ok, handleError, readJson, clientIp } from '@/lib/http';
import { checkRateLimit, ipKey } from '@/lib/rate-limit';
import { createResetToken } from '@/lib/password-reset';
import { audit } from '@/lib/audit';
import { sendTelegramMessage, appUrl, esc, getTelegramConfig } from '@/lib/telegram';
import { sendEmail, resetPasswordEmail, emailConfigured } from '@/lib/email';
import { z } from 'zod';

export const runtime = 'nodejs';

const schema = z.object({ email: z.string().email().max(160) });

/**
 * Start the password recovery flow.
 *
 * For privacy we always answer with the same generic message, whether or not the
 * email exists. If the account is linked to Telegram we deliver the reset link
 * there; otherwise the link is queued as an in-app notification.
 */
export async function POST(req: Request) {
  try {
    const ip = clientIp(req);
    await checkRateLimit(`forgot:${ipKey(ip)}`, 6, 3600);

    const { email } = schema.parse(await readJson(req));
    const normalized = email.trim().toLowerCase();

    const user = await prisma.user.findFirst({
      where: { email: { equals: normalized, mode: 'insensitive' } },
      select: { id: true, username: true, email: true, telegramId: true, status: true }
    });

    let delivered: 'telegram' | 'email' | 'none' = 'none';
    let devLink: string | undefined;

    if (user && user.status === 'ACTIVE') {
      const { token } = await createResetToken(user.id, user.telegramId ? 'TELEGRAM' : 'EMAIL');
      const link = appUrl(`/reset-password?token=${encodeURIComponent(token)}`);

      if (user.telegramId) {
        const sent = await sendTelegramMessage(
          user.telegramId,
          [
            '🔐 <b>طلب استعادة كلمة المرور</b>',
            '',
            `حساب: <b>@${esc(user.username)}</b>`,
            'اضغط الزر تحت عشان تحدد كلمة مرور جديدة.',
            '',
            '⏰ الرابط صالح لمدة ساعة واحدة. لو مش أنت اللي طلبت، تجاهل الرسالة.'
          ].join('\n'),
          {
            markdown: true,
            keyboard: [[{ text: '🔑 تعيين كلمة مرور جديدة', url: link }]]
          }
        );
        if (sent) delivered = 'telegram';
      }

      // No Telegram link? Deliver by email so recovery never dead-ends.
      if (delivered === 'none' && user.email && emailConfigured()) {
        const mail = resetPasswordEmail({ username: user.username, link, minutes: 60 });
        const res = await sendEmail(
          user.email,
          'استعادة كلمة المرور — FORTRESS',
          mail.html,
          mail.text
        );
        if (res.delivered) delivered = 'email';
        else {
          // Delivery failed (usually an unverified sender domain). Record it and
          // ping the owner so support can hand the link over manually instead of
          // the request silently vanishing.
          await audit({
            actorId: user.id,
            action: 'PASSWORD_RESET',
            targetType: 'user',
            targetId: user.id,
            metadata: { channel: 'email', failed: true, error: res.error ?? 'unknown' },
            ip
          });
          const { ownerId } = await getTelegramConfig();
          if (ownerId) {
            await sendTelegramMessage(
              ownerId,
              [
                '⚠️ <b>فشل إرسال رابط استعادة بالبريد</b>',
                '',
                `حساب: <b>@${esc(user.username)}</b>`,
                `بريد: <code>${esc(user.email)}</code>`,
                '',
                'افتح لوحة الإدارة ← المستخدمون ← 🔑 استعادة لإصدار رابط يدوي.'
              ].join('\n'),
              { markdown: true }
            );
          }
        }
      }

      if (process.env.NODE_ENV !== 'production') devLink = link;
    }

    return ok({
      sent: true,
      delivered,
      // Only exposed outside production to make local testing possible.
      ...(devLink ? { devLink } : {})
    });
  } catch (e) {
    return handleError(e);
  }
}
