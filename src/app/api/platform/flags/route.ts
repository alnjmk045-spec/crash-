import { ok, handleError } from '@/lib/http';
import { getSettings } from '@/lib/settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Public feature flags the shell needs before it renders navigation.
 * Deliberately tiny: no secrets, no admin-only data.
 */
export async function GET() {
  try {
    const s = await getSettings().catch(() => null);
    // Fail closed when settings cannot be read: do not advertise optional
    // monetized/game modules using optimistic defaults during a DB outage.
    return ok({
      casinoEnabled: s?.casinoEnabled ?? false,
      gamesEnabled: s?.gamesEnabled ?? false,
      adsEnabled: s?.adsEnabled ?? false,
      maintenanceMode: s?.maintenanceMode ?? true
    });
  } catch (e) {
    return handleError(e);
  }
}
