import { prisma } from '@/lib/db';
import { verifyPassword, createSessionToken, setSessionCookie, toSafeUser } from '@/lib/auth';
import { ok, handleError, readJson, clientIp, ApiError } from '@/lib/http';
import { loginSchema } from '@/lib/validation';
import { checkRateLimit } from '@/lib/rate-limit';
import { awardPoints, POINTS_RULES } from '@/lib/points';
import { audit } from '@/lib/audit';
import { recordLoginSession } from '@/lib/sessions';
import { detectCountry } from '@/lib/geo';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const ip = clientIp(req);
    const body = loginSchema.parse(await readJson(req));
    const email = body.email.toLowerCase().trim();
    await checkRateLimit(`login:${ip}:${email}`, 10, 900);

    const user = await prisma.user.findUnique({ where: { email } });
    // Never reveal whether the email exists.
    if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
      throw new ApiError(401, 'بيانات الدخول غير صحيحة / Invalid credentials', 'INVALID_CREDENTIALS');
    }
    if (user.status !== 'ACTIVE') {
      throw new ApiError(403, 'الحساب موقوف / Account is not active', 'ACCOUNT_INACTIVE');
    }

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

    // Daily login reward, idempotent per UTC day.
    const day = new Date().toISOString().slice(0, 10);
    await awardPoints({
      userId: user.id,
      amount: POINTS_RULES.DAILY_LOGIN,
      reason: 'DAILY_LOGIN',
      idempotencyKey: `daily-login:${user.id}:${day}`
    }).catch(() => null);

    const token = await createSessionToken({
      sub: user.id,
      username: user.username,
      role: user.role,
      isRoot: user.isRoot
    });
    setSessionCookie(token);
    await recordLoginSession({
      userId: user.id,
      token,
      userAgent: req.headers.get('user-agent'),
      ip,
      country: req.headers.get('x-vercel-ip-country')
    });
    await audit({ actorId: user.id, action: 'LOGIN', targetType: 'user', targetId: user.id, ip });

    return ok({ user: toSafeUser(user) });
  } catch (e) {
    return handleError(e);
  }
}
