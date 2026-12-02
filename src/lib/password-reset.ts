import { createHash, randomBytes } from 'crypto';
import { prisma } from './db';

/** Reset links stay valid for one hour. */
/** Email-verification tokens share the table but are never valid for password reset. */
export const VERIFY_CHANNEL = 'VERIFY_EMAIL';
export const RESET_TTL_MS = 60 * 60 * 1000;

export function hashResetToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Issue a single-use password reset token for a user.
 * Any previous unused tokens are invalidated so only the newest link works.
 */
export async function createResetToken(userId: string, channel: 'EMAIL' | 'TELEGRAM' = 'EMAIL') {
  const token = randomBytes(32).toString('base64url');
  const tokenHash = hashResetToken(token);
  const expiresAt = new Date(Date.now() + RESET_TTL_MS);

  await prisma.passwordResetToken.updateMany({
    where: { userId, usedAt: null, channel: { not: VERIFY_CHANNEL } },
    data: { usedAt: new Date() }
  });

  await prisma.passwordResetToken.create({
    data: { userId, tokenHash, channel, expiresAt }
  });

  return { token, expiresAt };
}

/** Validate a raw token without consuming it. */
export async function findResetToken(token: string) {
  const tokenHash = hashResetToken(token);
  const rec = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      userId: true,
      expiresAt: true,
      usedAt: true,
      channel: true,
      user: { select: { id: true, username: true, email: true, status: true } }
    }
  });
  return rec && rec.channel !== VERIFY_CHANNEL ? rec : null;
}

/** Mark a token as used (single use). */
export async function consumeResetToken(id: string) {
  await prisma.passwordResetToken.update({ where: { id }, data: { usedAt: new Date() } });
}
