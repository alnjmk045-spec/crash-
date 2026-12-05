import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ApiError, clientIp, handleError, ok, readJson } from '@/lib/http';
import { hasPermission, permissionsFor, requirePermission } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { LANGS, defaultFor, dictionaryKeys, getOverrides } from '@/lib/translations';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** FORTRESS TRANSLATOR: every dictionary key, its default and any override. */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.read');
    const overrides = await getOverrides();
    const perms = await permissionsFor(actor);

    return ok({
      canWrite: hasPermission({ ...actor, permissions: perms }, 'settings.write'),
      langs: LANGS,
      rows: dictionaryKeys().map((key) => ({
        key,
        values: Object.fromEntries(
          LANGS.map((lang) => [
            lang,
            {
              default: defaultFor(key, lang),
              override: overrides[key]?.[lang] ?? null
            }
          ])
        )
      })),
      overridden: Object.keys(overrides).length
    });
  } catch (e) {
    return handleError(e);
  }
}

const schema = z.object({
  updates: z
    .array(
      z.object({
        key: z.string().min(1).max(80),
        lang: z.enum(['ar', 'en']),
        /** Empty string clears the override and restores the dictionary value. */
        value: z.string().max(600)
      })
    )
    .max(200)
});

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.write');
    const input = schema.parse(await readJson(req));
    const ip = clientIp(req);

    const keys = new Set(dictionaryKeys());
    for (const update of input.updates) {
      if (!keys.has(update.key)) throw new ApiError(422, `مفتاح غير معروف: ${update.key}`, 'UNKNOWN_KEY');
    }

    let cleared = 0;
    for (const update of input.updates) {
      if (update.value === '') {
        await prisma.translation.deleteMany({ where: { key: update.key, lang: update.lang } });
        cleared += 1;
      } else {
        await prisma.translation.upsert({
          where: { key_lang: { key: update.key, lang: update.lang } },
          create: { key: update.key, lang: update.lang, value: update.value, updatedBy: actor.id },
          update: { value: update.value, updatedBy: actor.id }
        });
      }
    }

    await audit({
      actorId: actor.id,
      action: 'SETTINGS_UPDATE',
      targetType: 'translation',
      metadata: { updated: input.updates.length - cleared, cleared },
      ip
    });
    return ok({ updated: input.updates.length - cleared, cleared });
  } catch (e) {
    return handleError(e);
  }
}
