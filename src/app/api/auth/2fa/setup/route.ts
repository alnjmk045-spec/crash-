import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { encryptSecret, generateSecret, otpauthUri } from '@/lib/totp';

export const runtime = 'nodejs';

/** Starts 2FA setup: stores a pending (not yet enabled) secret and returns it for the authenticator app. */
export async function POST() {
  try {
    const user = await requireUser();
    await checkRateLimit(`2fa-setup:${user.id}`, 10, 3600);
    if (user.totpEnabled) {
      throw new ApiError(400, 'التحقق بخطوتين مفعّل بالفعل.', 'TOTP_ALREADY_ENABLED');
    }
    const secret = generateSecret();
    await prisma.user.update({ where: { id: user.id }, data: { totpSecretEnc: encryptSecret(secret) } });
    return ok({ secret, otpauthUri: otpauthUri(secret, user.email) });
  } catch (e) {
    return handleError(e);
  }
}
