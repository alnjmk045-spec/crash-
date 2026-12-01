import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { audit } from '@/lib/audit';
import { decryptSecret, generateBackupCodes, hashBackupCode, verifyTotp } from '@/lib/totp';

export const runtime = 'nodejs';

const schema = z.object({ code: z.string().trim().min(6).max(12) });

/** Confirms the first code from the authenticator app, turns 2FA on and returns one-time backup codes. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`2fa-enable:${user.id}`, 10, 900);
    const { code } = schema.parse(await readJson(req));
    if (user.totpEnabled) throw new ApiError(400, 'التحقق بخطوتين مفعّل بالفعل.', 'TOTP_ALREADY_ENABLED');
    if (!user.totpSecretEnc) throw new ApiError(400, 'ابدأ الإعداد أولًا.', 'TOTP_NOT_STARTED');

    const step = verifyTotp(decryptSecret(user.totpSecretEnc), code);
    if (step === null) throw new ApiError(400, 'الكود غير صحيح.', 'INVALID_TOTP');

    const backupCodes = generateBackupCodes();
    await prisma.user.update({
      where: { id: user.id },
      data: { totpEnabled: true, totpLastStep: step, totpBackupHashes: backupCodes.map(hashBackupCode) }
    });
    await audit({ actorId: user.id, action: 'TOTP_ENABLED', targetType: 'user', targetId: user.id });
    return ok({ enabled: true, backupCodes });
  } catch (e) {
    return handleError(e);
  }
}
