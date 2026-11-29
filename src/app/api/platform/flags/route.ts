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
    return ok({
      casinoEnabled: s?.casinoEnabled ?? false,
      gamesEnabled: s?.gamesEnabled ?? true,
      adsEnabled: s?.adsEnabled ?? true,
      maintenanceMode: s?.maintenanceMode ?? false
    });
  } catch (e) {
    return handleError(e);
  }
}
