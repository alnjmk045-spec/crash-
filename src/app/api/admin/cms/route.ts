import { requireStaff } from '@/lib/auth';
import { ApiError, clientIp, handleError, ok, readJson } from '@/lib/http';
import { hasPermission, permissionsFor, requirePermission } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { setSetting } from '@/lib/settings';
import { CONTENT_KEY, DEFAULT_BLOCKS, getContentBlocks } from '@/lib/cms';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * FORTRESS CMS (directive section 9).
 *
 * Content blocks live in the Setting table under one key, so there is no table
 * and no migration. This endpoint edits the values; the layout provider that
 * renders them is wired on the other side of the boundary.
 */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.read');
    const blocks = await getContentBlocks();
    const perms = await permissionsFor(actor);
    return ok({
      canWrite: hasPermission({ ...actor, permissions: perms }, 'videos.moderate'),
      blocks: DEFAULT_BLOCKS.map((b) => ({
        key: b.key,
        note: b.note ?? null,
        ar: blocks[b.key]?.ar ?? b.ar,
        en: blocks[b.key]?.en ?? b.en,
        defaultAr: b.ar,
        defaultEn: b.en
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

const bodySchema = z.object({
  blocks: z
    .array(
      z.object({
        key: z.string().min(2).max(60),
        ar: z.string().max(600),
        en: z.string().max(600)
      })
    )
    .max(60)
});

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'videos.moderate');
    const input = bodySchema.parse(await readJson(req));
    const ip = clientIp(req);

    const allowed = new Set(DEFAULT_BLOCKS.map((b) => b.key));
    const unknown = input.blocks.filter((b) => !allowed.has(b.key));
    if (unknown.length > 0) throw new ApiError(422, `مفتاح مش معروف: ${unknown[0].key}`, 'UNKNOWN_BLOCK');

    await setSetting(CONTENT_KEY as never, input.blocks as never, actor.id);
    await audit({
      actorId: actor.id,
      action: 'SETTINGS_UPDATE',
      targetType: 'cms',
      targetId: CONTENT_KEY,
      metadata: { blocks: input.blocks.length },
      ip
    });
    return ok({ updated: true, blocks: input.blocks.length });
  } catch (e) {
    return handleError(e);
  }
}
