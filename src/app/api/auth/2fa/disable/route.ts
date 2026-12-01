import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser, verifyPassword } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { audit } from '@/lib/audit';
import { verifySecondFactor } from '@/lib/twofactor';

export const runtime = 'nodejs';

const schema = z.object({ password: z.string().min(1).max(128), code: z.string().trim().min(6).max(32) });

/** Turns 2FA off. Needs both the password and a valid authenticator or backup code. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`2fa-disable:${user.id}`, 8, 900);
    const { password, code } = schema.parse(await readJson(req));
    if (!user.totpEnabled) throw new ApiError(400, 'التحقق بخطوتين غير مفعّل.', 'TOTP_NOT_ENABLED');
    if (!(await verifyPassword(password, user.passwordHash))) {
      throw new ApiError(400, 'كلمة المرور غير صحيحة.', 'INVALID_PASSWORD');
    }
    if (!(await verifySecondFactor(user, code))) {
      throw new ApiError(400, 'الكود غير صحيح.', 'INVALID_TOTP');
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { totpEnabled: false, totpSecretEnc: null, totpBackupHashes: [], totpLastStep: null }
    });
    await audit({ actorId: user.id, action: 'TOTP_DISABLED', targetType: 'user', targetId: user.id });
    return ok({ enabled: false });
  } catch (e) {
    return handleError(e);
  }
}
