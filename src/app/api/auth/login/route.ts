import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { verifyPassword, createSessionToken, setSessionCookie, toSafeUser } from '@/lib/auth';
import { ok, handleError, readJson, clientIp, ApiError } from '@/lib/http';
import { loginSchema } from '@/lib/validation';
import { checkRateLimit, ipKey } from '@/lib/rate-limit';
import { awardPoints, POINTS_RULES } from '@/lib/points';
import { bump, cairoDayKey } from '@/lib/metrics';
import { audit } from '@/lib/audit';
import { verifySecondFactor } from '@/lib/twofactor';
import { recordLoginSession } from '@/lib/sessions';
import { detectCountry, maskIp } from '@/lib/geo';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const ip = clientIp(req);
    const body = loginSchema.parse(await readJson(req));
    const email = body.email.toLowerCase().trim();
    await checkRateLimit(`login:${ipKey(ip)}:${email}`, 10, 900);

    const user = await prisma.user.findUnique({
      where: { email },
      include: { profile: { select: { language: true } } }
    });
    const ua = req.headers.get('user-agent');
    // Records the attempt and applies the per-account failed-login lockout:
    // 5 failures inside 15 minutes lock the account out of password tries.
    const recordFailure = async () => {
      if (!user) return;
      await prisma.loginEvent
        .create({ data: { userId: user.id, ok: false, userAgent: ua, ipMasked: maskIp(ip), country: detectCountry(req) } })
        .catch(() => null);
      await checkRateLimit(`login-fail:${user.id}`, 5, 900);
    };

    // Never reveal whether the email exists.
    if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
      await recordFailure();
      throw new ApiError(401, 'بيانات الدخول غير صحيحة / Invalid credentials', 'INVALID_CREDENTIALS');
    }
    if (user.status !== 'ACTIVE') {
      throw new ApiError(403, 'الحساب موقوف / Account is not active', 'ACCOUNT_INACTIVE');
    }

    if (user.totpEnabled) {
      if (!body.code) {
        throw new ApiError(401, 'أدخل كود التحقق بخطوتين / Two-factor code required', 'TOTP_REQUIRED');
      }
      if (!(await verifySecondFactor(user, body.code))) {
        await recordFailure();
        throw new ApiError(401, 'كود التحقق غير صحيح / Invalid two-factor code', 'INVALID_TOTP');
      }
    }

    // Successful sign-in: record it and reset the failed-attempt counter.
    await prisma.loginEvent
      .create({ data: { userId: user.id, ok: true, userAgent: ua, ipMasked: maskIp(ip), country: detectCountry(req) } })
      .catch(() => null);
    await prisma.rateLimit.delete({ where: { key: `login-fail:${user.id}` } }).catch(() => null);

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

    // Daily login reward, idempotent per UTC day.
    const day = new Date().toISOString().slice(0, 10);
    const awarded = await awardPoints({
      userId: user.id,
      amount: POINTS_RULES.DAILY_LOGIN,
      reason: 'DAILY_LOGIN',
      idempotencyKey: `daily-login:${user.id}:${day}`
    }).catch(() => null);
    // Funnel counters only: a first visit of the day, and a return on a later day.
    if (awarded && !awarded.duplicate) await bump('daily_claim');
    if (user.lastLoginAt && cairoDayKey(user.lastLoginAt) !== cairoDayKey()) await bump('daily_return');

    const token = await createSessionToken({
      sub: user.id,
      username: user.username,
      role: user.role,
      isRoot: user.isRoot
    });
    setSessionCookie(token);
    // The cookie is the only language source. An account's stored language is
    // applied here, once, and never read again at render time.
    const storedLang = user.profile?.language;
    if (storedLang === 'ar' || storedLang === 'en') {
      cookies().set('fortress_lang', storedLang, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
    }
    await recordLoginSession({
      userId: user.id,
      token,
      userAgent: req.headers.get('user-agent'),
      ip,
      country: detectCountry(req)
    });
    await audit({ actorId: user.id, action: 'LOGIN', targetType: 'user', targetId: user.id, ip });

    // Accounts created before the 18+ gate have no declared birth date. The
    // client sends them to the one-time confirmation; the session is already
    // set, so this asks, it does not lock anyone out.
    return ok({ user: toSafeUser(user), needsAgeConfirmation: !user.dateOfBirth });
  } catch (e) {
    return handleError(e);
  }
}
