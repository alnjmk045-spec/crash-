import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, fail, handleError, readJson, clientIp } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { audit } from '@/lib/audit';
import {
  LANGUAGE_COOKIE,
  isValidTimezone,
  parseLanguage,
  resolveTimezone,
  timezoneOffsetLabel
} from '@/lib/account-settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  language: z.enum(['ar', 'en']).optional(),
  timezone: z.string().min(1).max(64).optional()
});

const SELECT = { language: true, timezone: true } as const;

async function load(me: { id: string; username: string }) {
  return prisma.profile.upsert({
    where: { userId: me.id },
    update: {},
    create: { userId: me.id, displayName: me.username },
    select: SELECT
  });
}

function shape(profile: { language: string; timezone: string }) {
  return {
    language: parseLanguage(profile.language) ?? 'ar',
    timezone: resolveTimezone(profile.timezone),
    offset: timezoneOffsetLabel(profile.timezone)
  };
}

/** Interface language and the timezone every account timestamp is rendered in. */
export async function GET() {
  try {
    const me = await requireUser();
    return ok({ locale: shape(await load(me)) });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const me = await requireUser();
    await checkRateLimit(`account-locale:${me.id}`, 40, 3600);
    const body = schema.parse(await readJson(req));
    if (body.language === undefined && body.timezone === undefined) {
      return fail(400, 'مفيش تغيير مطلوب', 'EMPTY_PATCH');
    }
    if (body.timezone !== undefined && !isValidTimezone(body.timezone)) {
      return fail(400, 'المنطقة الزمنية غير معروفة', 'INVALID_TIMEZONE');
    }
    await load(me);
    const updated = await prisma.profile.update({
      where: { userId: me.id },
      data: {
        ...(body.language ? { language: body.language } : {}),
        ...(body.timezone ? { timezone: body.timezone } : {})
      },
      select: SELECT
    });
    await audit({ actorId: me.id, action: 'SETTINGS_UPDATE', targetType: 'locale', metadata: body, ip: clientIp(req) });

    const res = ok({ locale: shape(updated) });
    // The cookie is what every page reads on the next render, so the switch takes
    // effect immediately instead of waiting for the next sign-in.
    if (body.language) {
      res.cookies.set(LANGUAGE_COOKIE, body.language, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
    }
    return res;
  } catch (e) {
    return handleError(e);
  }
}
