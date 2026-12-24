import { prisma } from '@/lib/db';
import { hashPassword, createSessionToken, setSessionCookie, toSafeUser } from '@/lib/auth';
import { ok, handleError, readJson, clientIp, ApiError } from '@/lib/http';
import { registerSchema } from '@/lib/validation';
import { checkRateLimit } from '@/lib/rate-limit';
import { awardPoints, POINTS_RULES } from '@/lib/points';
import { bump } from '@/lib/metrics';
import { getSettings } from '@/lib/settings';
import { audit } from '@/lib/audit';
import { attachReferral } from '@/lib/referral';
import { attributeSignup } from '@/lib/partners';
import { followPlatformOwner } from '@/lib/follow';
import { alertAdmins } from '@/lib/admin-alerts';
import { normalizeCountry } from '@/lib/countries';
import { detectCountry } from '@/lib/geo';
import { recordLoginSession } from '@/lib/sessions';
import { sendVerificationEmail } from '@/lib/email-verify';
import { ageInYears, parseBirthDate } from '@/lib/age';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const ip = clientIp(req);
    await checkRateLimit(`register:${ip}`, 8, 3600);

    const settings = await getSettings();
    if (!settings.registrationOpen) {
      throw new ApiError(403, 'التسجيل مغلق حاليًا / Registration is closed', 'REGISTRATION_CLOSED');
    }

    const body = registerSchema.parse(await readJson(req));
    const email = body.email.toLowerCase().trim();
    const username = body.username.trim();

    // A country is optional, but if one is sent it must be a real ISO code —
    // free text would make the flag and the mismatch check meaningless.
    const declaredCountry = body.country ? normalizeCountry(body.country) : null;
    if (body.country && !declaredCountry) {
      throw new ApiError(422, 'الدولة غير معروفة / Unknown country', 'INVALID_COUNTRY');
    }
    const detectedCountry = detectCountry(req);

    // 18+ gate. The declared date of birth decides it, and the server refuses
    // here rather than trusting the form: a request without a usable date, or
    // one that puts the member under 18, never reaches user.create.
    const birthDate = parseBirthDate(body.dateOfBirth);
    if (!birthDate) {
      throw new ApiError(422, 'تاريخ الميلاد غير صحيح', 'INVALID_DOB');
    }
    const age = ageInYears(birthDate);
    if (age < 0 || age > 120) {
      throw new ApiError(422, 'تاريخ الميلاد غير صحيح', 'INVALID_DOB');
    }
    if (age < 18) {
      throw new ApiError(
        403,
        'إنشاء الحساب متاح لمن عمره 18 عامًا أو أكثر. التاريخ اللي أدخلته يوضّح أن العمر أقل من 18، فمش ممكن ننشئ الحساب.',
        'UNDER_AGE'
      );
    }

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { username: { equals: username, mode: 'insensitive' } }] },
      select: { email: true, username: true }
    });
    if (existing) {
      throw new ApiError(
        409,
        existing.email === email ? 'البريد مستخدم بالفعل' : 'اسم المستخدم محجوز',
        'ALREADY_EXISTS'
      );
    }

    const isRoot = Boolean(process.env.ROOT_ADMIN_EMAIL) && email === process.env.ROOT_ADMIN_EMAIL!.toLowerCase();
    const passwordHash = await hashPassword(body.password);

    const user = await prisma.user.create({
      data: {
        email,
        username,
        passwordHash,
        role: isRoot ? 'ROOT_ADMIN' : 'USER',
        isRoot,
        // Kept on the row so a complaint about a minor account can be answered
        // later. We do not verify identity at signup; this is the declaration.
        dateOfBirth: birthDate,
        ageConfirmedAt: new Date(),
        profile: {
          create: {
            displayName: body.displayName,
            language: body.language,
            // Self-declared at signup; editable later in settings.
            country: declaredCountry ?? detectedCountry
          }
        }
      }
    });

    await awardPoints({
      userId: user.id,
      amount: POINTS_RULES.SIGNUP_BONUS,
      reason: 'SIGNUP_BONUS',
      idempotencyKey: `signup:${user.id}`
    });

    await bump('signup_done');

    // Every new member follows the platform owner on day one, so the owner's
    // follower count grows by itself with each signup. Best-effort only.
    await followPlatformOwner(user.id);

    // Best-effort: send the email verification link when a mail provider is configured.
    await sendVerificationEmail(user.id).catch(() => null);

    // Attribution happens after the account exists so a bad invite code can
    // never block a signup. Failures are swallowed on purpose.
    let referral: { attached: boolean; referrer?: { id: string; username: string } } = { attached: false };
    if (body.ref) {
      try {
        referral = await attachReferral(user.id, body.ref);
        // Partner links are the same codes: mark the visit that converted.
        await attributeSignup(user.id, body.ref).catch(() => null);
      } catch (e) {
        console.error('[register] referral attach failed', e);
      }
    }

    const token = await createSessionToken({
      sub: user.id,
      username: user.username,
      role: user.role,
      isRoot: user.isRoot
    });
    setSessionCookie(token);
    // Capture the very first session so the connection's real country and the
    // masked IP exist from minute one — otherwise a brand-new account looks
    // like it has no device history until its second login.
    await recordLoginSession({
      userId: user.id,
      token,
      userAgent: req.headers.get('user-agent'),
      ip,
      country: detectedCountry
    });
    await audit({ actorId: user.id, action: 'REGISTER', targetType: 'user', targetId: user.id, ip });

    // The owner is told about every new member — real signups are rare enough
    // that this stays useful rather than noisy.
    await alertAdmins({
      kind: 'SIGNUP',
      title: `عضو جديد: @${user.username}`,
      body: referral.attached ? `جاء عبر دعوة @${referral.referrer?.username ?? 'مجهول'}` : 'تسجيل مباشر',
      link: `/u/${user.username}`,
      excludeUserIds: [user.id]
    });

    // Re-read so the response reflects the signup bonus just awarded.
    const fresh = (await prisma.user.findUnique({ where: { id: user.id } })) ?? user;
    return ok({ user: toSafeUser(fresh), referral: referral.attached }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
