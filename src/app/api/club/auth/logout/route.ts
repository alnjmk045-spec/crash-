import { handleError, ok } from '@/lib/http';
import { clearClubCookie, revokeCurrentClubSession } from '@/lib/club/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    await revokeCurrentClubSession();
    clearClubCookie();
    return ok({ signedOut: true });
  } catch (e) {
    return handleError(e);
  }
}
