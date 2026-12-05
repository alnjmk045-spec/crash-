import { requireStaff } from '@/lib/auth';
import { permissionsFor, requirePermission } from '@/lib/rbac';
import { fail, handleError, noStore, ok } from '@/lib/http';
import { screenByKey } from '@/lib/command/screens';
import { collectScreen } from '@/lib/command/collect';
import { parseRange } from '@/lib/command/range';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Data for one COMMAND CENTER screen.
 *
 * The permission check comes from the screen registry, so a screen cannot be
 * served without the permission it declares. The range comes from the query
 * string and is validated against the fixed list.
 */
export async function GET(req: Request, { params }: { params: { screen: string } }) {
  try {
    const actor = await requireStaff();
    const def = screenByKey(params.screen);
    if (!def) return fail(404, 'شاشة غير معروفة / Unknown screen', 'NOT_FOUND');

    await requirePermission(actor, def.permission);
    const permissions = await permissionsFor(actor);
    const range = parseRange(new URL(req.url).searchParams.get('range'));
    const payload = await collectScreen(def.key, {
      range,
      now: new Date(),
      permissions,
      isRoot: Boolean(actor.isRoot || actor.role === 'ROOT_ADMIN')
    });
    return noStore(ok(payload));
  } catch (e) {
    return handleError(e);
  }
}
