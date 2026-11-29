import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';
import { prisma } from '@/lib/db';
import { createResetToken } from '@/lib/password-reset';
import { appUrl } from '@/lib/telegram';
import { sendEmail, resetPasswordEmail, emailConfigured } from '@/lib/email';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  userId: z.string().min(1),
  /** When true the link is also emailed to the account address. */
  sendEmail: z.boolean().optional()
});

/**
 * Issue a password-reset link on behalf of a user.
 *
 * This is the manual safety net for accounts that have neither Telegram nor a
 * working mailbox: support can generate a single-use link and hand it over
 * through whatever channel the user actually has (WhatsApp, phone, in person).
 * The link is single-use, expires in one hour and is only returned to staff
 * holding `users.write`.
 */
export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'users.write');

    const body = schema.parse(await readJson(req));
    const target = await prisma.user.findUnique({
      where: { id: body.userId },
      select: { id: true, username: true, email: true, status: true }
    });
    if (!target) throw new ApiError(404, 'المستخدم غير موجود', 'NOT_FOUND');
    if (target.status === 'DELETED') throw new ApiError(422, 'الحساب محذوف', 'DELETED');

    const { token, expiresAt } = await createResetToken(target.id, 'EMAIL');
    const link = appUrl(`/reset-password?token=${encodeURIComponent(token)}`);

    let emailed = false;
    if (body.sendEmail && target.email && emailConfigured()) {
      const mail = resetPasswordEmail({ username: target.username, link, minutes: 60 });
      const res = await sendEmail(target.email, 'استعادة كلمة المرور — FORTRESS', mail.html, mail.text);
      emailed = res.delivered;
    }

    await prisma.auditLog
      .create({
        data: {
          actorId: actor.id,
          action: 'PASSWORD_RESET',
          targetType: 'USER',
          targetId: target.id,
          metadata: { emailed, by: 'staff' } as never
        }
      })
      .catch(() => null);

    return ok({
      link,
      expiresAt,
      username: target.username,
      email: target.email,
      emailed
    });
  } catch (e) {
    return handleError(e);
  }
}
