import { handleError, ok } from '@/lib/http';
import { clearAgentCookie, revokeCurrentAgentSession } from '@/lib/club/agent-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    await revokeCurrentAgentSession();
    clearAgentCookie();
    return ok({ signedOut: true });
  } catch (e) {
    return handleError(e);
  }
}
