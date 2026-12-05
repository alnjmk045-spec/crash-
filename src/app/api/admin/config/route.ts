import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ApiError, clientIp, handleError, ok, readJson } from '@/lib/http';
import { hasPermission, permissionsFor, requirePermission } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { DEFAULT_SETTINGS, getSettings, setSetting } from '@/lib/settings';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Global configuration (directive section 6, item 30).
 *
 * Every row in the Setting table, next to the effective value the app resolves
 * after merging defaults. Rows are written one key at a time with a JSON value,
 * validated and audited, so a bad config change is visible and reversible.
 */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.read');

    const [rows, effective] = await Promise.all([prisma.setting.findMany({ orderBy: { key: 'asc' } }), getSettings()]);
    const perms = await permissionsFor(actor);
    return ok({
      canWrite: hasPermission({ ...actor, permissions: perms }, 'settings.write'),
      rows: rows.map((r) => ({ key: r.key, value: r.value, updatedAt: r.updatedAt.toISOString(), updatedBy: r.updatedBy })),
      effective,
      known: Object.keys(DEFAULT_SETTINGS)
    });
  } catch (e) {
    return handleError(e);
  }
}

const keySchema = z.string().regex(/^[A-Za-z][A-Za-z0-9_.]{1,49}$/, 'مفتاح غير صالح');

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.write');
    const body = await readJson<Record<string, unknown>>(req);
    const ip = clientIp(req);

    const key = keySchema.parse(body.key);
    if (!('value' in body)) throw new ApiError(422, 'القيمة مطلوبة', 'MISSING_VALUE');
    const value = body.value;
    const encoded = JSON.stringify(value ?? null);
    if (encoded.length > 8000) throw new ApiError(422, 'القيمة كبيرة جدًا (الحد 8 كيلوبايت)', 'VALUE_TOO_LARGE');

    await setSetting(key as never, value, actor.id);
    await audit({ actorId: actor.id, action: 'SETTINGS_UPDATE', targetType: 'setting', targetId: key, metadata: { value: value as never }, ip });
    return ok({ updated: true, key });
  } catch (e) {
    return handleError(e);
  }
}
