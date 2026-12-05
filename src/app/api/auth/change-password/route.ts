import { prisma } from '@/lib/db';
import { requireUser, verifyPassword, hashPassword, SESSION_COOKIE } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { revokeAllOtherSessions } from '@/lib/sessions';
import { checkPassword, passwordProblemMessage } from '@/lib/password-policy';
import { audit } from '@/lib/audit';
import { cookies } from 'next/headers';
import { z } from 'zod';

export const runtime = 'nodejs';

const schema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128)
});

/** Change the password of the signed-in user after verifying the current one. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`change-password:${user.id}`, 8, 3600);

    const { currentPassword, newPassword } = schema.parse(await readJson(req));

    const valid = await verifyPassword(currentPassword, user.passwordHash);
    if (!valid) throw new ApiError(400, 'كلمة المرور الحالية غير صحيحة.', 'INVALID_PASSWORD');

    if (currentPassword === newPassword) {
      throw new ApiError(400, 'كلمة المرور الجديدة لازم تختلف عن الحالية.', 'SAME_PASSWORD');
    }

    // Strength is checked on the new password only; the minimum for everyone
    // stays where it was, so nobody is forced to reset anything.
    const strength = checkPassword(newPassword, { username: user.username, email: user.email });
    if (!strength.ok) {
      throw new ApiError(400, passwordProblemMessage(strength.problems[0], 'ar') + ' / ' + passwordProblemMessage(strength.problems[0], 'en'), strength.problems[0]);
    }

    const passwordHash = await hashPassword(newPassword);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });

    // Changing a password ends every other session: that is the whole point of
    // changing it after a scare. This browser stays signed in.
    const currentToken = cookies().get(SESSION_COOKIE)?.value;
    const { revoked } = await revokeAllOtherSessions(user.id, currentToken).catch(() => ({ revoked: 0 }));
    await audit({ actorId: user.id, action: 'PASSWORD_RESET', targetType: 'user', targetId: user.id, metadata: { sessionsRevoked: revoked } });

    return ok({ changed: true, sessionsRevoked: revoked });
  } catch (e) {
    return handleError(e);
  }
}
