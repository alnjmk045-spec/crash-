import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson, clientIp, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { audit } from '@/lib/audit';
import { declaredAge, UNDER_AGE_CONFIRM_MESSAGE } from '@/lib/age';
import { z } from 'zod';

export const runtime = 'nodejs';

const schema = z.object({
  /** YYYY-MM-DD, exactly what the three selects produce. */
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ الميلاد غير صحيح'),
  /** The member ticked the 18+ confirmation. A literal true, never defaulted. */
  confirmAdult: z.literal(true, { errorMap: () => ({ message: 'لازم تأكد إن عمرك 18 عامًا أو أكثر' }) })
});

/**
 * The one-time birth date for an account created before the 18+ gate.
 *
 * The rule is the signup rule: an unusable date is refused, a date that puts
 * the member under 18 is refused with the same sentence in Arabic, and only a
 * valid 18+ date is stored. Nothing else on the row changes: no balance, no
 * status, no deletion. A date that is already declared is never rewritten.
 */
export async function POST(req: Request) {
  try {
    const me = await requireUser();
    const ip = clientIp(req);
    await checkRateLimit(`age-confirmation:${me.id}`, 10, 3600);

    const body = schema.parse(await readJson(req));

    // The declared date is a record, not a setting: once it exists this route
    // answers without touching it.
    if (me.dateOfBirth) return ok({ confirmed: true, alreadyConfirmed: true });

    const declared = declaredAge(body.dateOfBirth);
    if (!declared.ok) {
      const under = declared.code === 'UNDER_AGE';
      throw new ApiError(under ? 403 : 422, under ? UNDER_AGE_CONFIRM_MESSAGE : declared.message, declared.code);
    }

    await prisma.user.update({
      where: { id: me.id },
      data: { dateOfBirth: declared.date, ageConfirmedAt: new Date() }
    });
    await audit({
      actorId: me.id,
      action: 'USER_UPDATE',
      targetType: 'user',
      targetId: me.id,
      metadata: { ageConfirmed: true, source: 'login-confirmation' },
      ip
    });

    return ok({ confirmed: true });
  } catch (e) {
    return handleError(e);
  }
}
