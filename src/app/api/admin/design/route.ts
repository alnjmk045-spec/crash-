import { requireStaff } from '@/lib/auth';
import { clientIp, handleError, ok, readJson } from '@/lib/http';
import { hasPermission, permissionsFor, requirePermission } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { setSetting } from '@/lib/settings';
import { DESIGN_KEY, DEFAULT_TOKENS, getDesignTokens, sanitizeTokens } from '@/lib/design';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * FORTRESS DESIGN STUDIO (directive section 9).
 *
 * Brand tokens in the Setting table: colours, radius, logo and hero copy. Values
 * are validated on the way in, so a bad colour can never reach the layout. The
 * provider that applies them is wired on the other side of the boundary.
 */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.read');
    const tokens = await getDesignTokens();
    const perms = await permissionsFor(actor);
    return ok({
      canWrite: hasPermission({ ...actor, permissions: perms }, 'videos.moderate'),
      tokens,
      defaults: DEFAULT_TOKENS
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'videos.moderate');
    const body = await readJson<Record<string, unknown>>(req);
    const ip = clientIp(req);

    const tokens = sanitizeTokens(body.tokens ?? body);
    await setSetting(DESIGN_KEY as never, tokens as never, actor.id);
    await audit({
      actorId: actor.id,
      action: 'SETTINGS_UPDATE',
      targetType: 'design',
      targetId: DESIGN_KEY,
      metadata: { primary: tokens.primary, accent: tokens.accent, radius: tokens.radius },
      ip
    });
    return ok({ updated: true, tokens });
  } catch (e) {
    return handleError(e);
  }
}
