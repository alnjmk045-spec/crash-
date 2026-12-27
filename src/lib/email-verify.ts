import { randomBytes } from 'crypto';
import { prisma } from './db';
import { hashResetToken, VERIFY_CHANNEL } from './password-reset';
import { sendEmail, verifyEmailMail, emailConfigured } from './email';
import { SITE_URL } from './site';
import { ApiError } from './http';

export const VERIFY_TTL_MS = 24 * 3600 * 1000;

/** Issue a verification link and email it. Throws a clear error when no email provider is set up. */
export async function sendVerificationEmail(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, username: true, emailVerified: true } });
  if (!user) throw new ApiError(404, 'المستخدم غير موجود', 'NOT_FOUND');
  if (user.emailVerified) throw new ApiError(409, 'البريد متأكد بالفعل', 'ALREADY_VERIFIED');
  if (!emailConfigured()) throw new ApiError(503, 'خدمة البريد لسه مش متفعّلة على المنصة. الإدارة لازم تضيف مفتاح مزود البريد.', 'EMAIL_NOT_CONFIGURED');

  const token = randomBytes(32).toString('base64url');
  await prisma.passwordResetToken.updateMany({ where: { userId, usedAt: null, channel: VERIFY_CHANNEL }, data: { usedAt: new Date() } });
  await prisma.passwordResetToken.create({
    data: { userId, tokenHash: hashResetToken(token), channel: VERIFY_CHANNEL, expiresAt: new Date(Date.now() + VERIFY_TTL_MS) }
  });
  const link = `${SITE_URL}/verify-email?token=${encodeURIComponent(token)}`;
  const mail = verifyEmailMail({ username: user.username, link, hours: 24 });
  const res = await sendEmail(user.email, 'تأكيد البريد الإلكتروني — FORTRESS', mail.html, mail.text);
  if (!res.delivered) throw new ApiError(502, 'تعذّر إرسال البريد دلوقتي، جرّب بعد شوية.', 'EMAIL_SEND_FAILED');
}

/** Consume a verification token and mark the user's email as verified. */
export async function confirmVerification(token: string): Promise<{ username: string }> {
  const rec = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashResetToken(token) },
    select: { id: true, userId: true, channel: true, usedAt: true, expiresAt: true, user: { select: { username: true } } }
  });
  if (!rec || rec.channel !== VERIFY_CHANNEL || rec.usedAt || rec.expiresAt < new Date()) {
    throw new ApiError(400, 'الرابط غير صالح أو منتهي. اطلب رابط جديد من صفحة الأمان.', 'INVALID_TOKEN');
  }
  await prisma.$transaction([
    prisma.passwordResetToken.update({ where: { id: rec.id }, data: { usedAt: new Date() } }),
    prisma.user.update({ where: { id: rec.userId }, data: { emailVerified: true } })
  ]);
  // The invite does not pay on verification any more: it pays when the invited
  // account has been played for three separate days (see lib/referral.ts), so a
  // build with no working mail can still run the invite programme.
  return { username: rec.user.username };
}
