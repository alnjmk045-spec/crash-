import { prisma } from '@/lib/db';
import { requireUser, verifyPassword, hashPassword } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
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

    const passwordHash = await hashPassword(newPassword);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });

    return ok({ changed: true });
  } catch (e) {
    return handleError(e);
  }
}
