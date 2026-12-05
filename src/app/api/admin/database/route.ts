import { requireStaff } from '@/lib/auth';
import { handleError, ok } from '@/lib/http';
import { isRootActor, permissionsFor, requirePermission } from '@/lib/rbac';
import { collectScreen } from '@/lib/command/collect';
import { parseRange } from '@/lib/command/range';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/**
 * Database analytics (directive section 6, item 23).
 *
 * Reuses the COMMAND CENTER database collector so there is one definition of
 * "how big is this table": live row counts per table, the biggest tables, and
 * what could not be measured. No cached snapshot.
 */
export async function GET(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'audit.read');

    const url = new URL(req.url);
    const range = parseRange(url.searchParams.get('range') ?? '1h');
    const perms = await permissionsFor(actor);
    const payload = await collectScreen('database', {
      range,
      now: new Date(),
      permissions: perms,
      isRoot: isRootActor(actor),
      timeoutMs: 20_000
    });

    return ok({
      generatedAt: payload.generatedAt,
      kpis: payload.kpis,
      tables: payload.tables,
      unavailable: payload.unavailable,
      notes: payload.notes
    });
  } catch (e) {
    return handleError(e);
  }
}
