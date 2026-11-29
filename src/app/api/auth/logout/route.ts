import { clearSessionCookie, getCurrentUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { audit } from '@/lib/audit';

export const runtime = 'nodejs';

export async function POST() {
  try {
    const user = await getCurrentUser();
    clearSessionCookie();
    if (user) await audit({ actorId: user.id, action: 'LOGOUT', targetType: 'user', targetId: user.id });
    return ok({ loggedOut: true });
  } catch (e) {
    return handleError(e);
  }
}
