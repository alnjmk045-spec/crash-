import { prisma } from '@/lib/db';
import { ok, handleError, readJson, clientIp, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { hashPassword } from '@/lib/auth';
import { findResetToken, consumeResetToken } from '@/lib/password-reset';
import { notify } from '@/lib/notify';
import { audit } from '@/lib/audit';
import { checkPassword, passwordProblemMessage } from '@/lib/password-policy';
import { revokeAllOtherSessions } from '@/lib/sessions';
import { z } from 'zod';

export const runtime = 'nodejs';

const schema = z.object({
  token: z.string().min(10).max(200),
  password: z.string().min(8).max(128)
});

/** Complete the reset flow with a valid, unused, unexpired token. */
export async function POST(req: Request) {
  try {
    const ip = clientIp(req);
    await checkRateLimit(`reset:${ip}`, 10, 3600);

    const { token, password } = schema.parse(await readJson(req));
    const record = await findResetToken(token);

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new ApiError(400, 'الرابط غير صالح أو منتهي الصلاحية. اطلب رابطًا جديدًا.', 'INVALID_TOKEN');
    }
    if (record.user.status !== 'ACTIVE') {
      throw new ApiError(403, 'الحساب موقوف — تواصل مع الدعم.', 'ACCOUNT_INACTIVE');
    }

    const strength = checkPassword(password, { username: record.user.username, email: record.user.email });
    if (!strength.ok) {
      throw new ApiError(
        400,
        passwordProblemMessage(strength.problems[0], 'ar') + ' / ' + passwordProblemMessage(strength.problems[0], 'en'),
        strength.problems[0]
      );
    }

    const passwordHash = await hashPassword(password);
    await prisma.user.update({ where: { id: record.userId }, data: { passwordHash } });
    await consumeResetToken(record.id);
    // A reset is the recovery path after a scare: every existing session ends.
    const { revoked } = await revokeAllOtherSessions(record.userId).catch(() => ({ revoked: 0 }));

    await notify({
      userId: record.userId,
      type: 'SYSTEM',
      title: 'تم تغيير كلمة المرور 🔐',
      body: `تم تعيين كلمة مرور جديدة لحسابك، وتم إنهاء ${revoked} جلسة قديمة. لو مش أنت اللي عملت ده، تواصل مع الدعم فورًا.`,
      link: '/settings'
    }).catch(() => null);

    await audit({
      actorId: record.userId,
      action: 'PASSWORD_RESET',
      targetType: 'user',
      targetId: record.userId,
      metadata: { channel: record.channel }
    }).catch(() => null);

    return ok({ reset: true, username: record.user.username });
  } catch (e) {
    return handleError(e);
  }
}

/** Lightweight token check so the reset page can show a friendly error early. */
export async function GET(req: Request) {
  try {
    const token = new URL(req.url).searchParams.get('token') || '';
    if (!token) return ok({ valid: false });
    const record = await findResetToken(token);
    const valid = Boolean(record && !record.usedAt && record.expiresAt > new Date());
    return ok({ valid, username: valid ? record?.user.username : undefined });
  } catch (e) {
    return handleError(e);
  }
}
