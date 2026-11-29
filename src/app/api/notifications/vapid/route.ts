import { ok, handleError } from '@/lib/http';
import { getVapid } from '@/lib/push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Public half of the VAPID pair — safe to expose, required by the browser. */
export async function GET() {
  try {
    const { publicKey } = await getVapid();
    return ok({ publicKey });
  } catch (e) {
    return handleError(e);
  }
}
