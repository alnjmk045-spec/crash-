import type { User } from '@prisma/client';
import { prisma } from './db';
import { decryptSecret, hashBackupCode, verifyTotp } from './totp';

/**
 * Checks an authenticator code (each 30s step usable once) or a single-use backup code.
 * Updates replay / backup-code state on success.
 */
export async function verifySecondFactor(user: User, code: string): Promise<boolean> {
  if (!user.totpEnabled || !user.totpSecretEnc) return false;
  const trimmed = code.trim();

  if (/^\d{3}\s?\d{3}$/.test(trimmed)) {
    const step = verifyTotp(decryptSecret(user.totpSecretEnc), trimmed);
    if (step === null) return false;
    if (user.totpLastStep !== null && step <= user.totpLastStep) return false; // replay
    // Atomic: only advances if nobody used a newer step meanwhile.
    const res = await prisma.user.updateMany({
      where: { id: user.id, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
      data: { totpLastStep: step }
    });
    return res.count === 1;
  }

  const h = hashBackupCode(trimmed);
  if (!user.totpBackupHashes.includes(h)) return false;
  const remaining = user.totpBackupHashes.filter((x) => x !== h);
  const res = await prisma.user.updateMany({
    where: { id: user.id, totpBackupHashes: { has: h } },
    data: { totpBackupHashes: remaining }
  });
  return res.count === 1;
}
