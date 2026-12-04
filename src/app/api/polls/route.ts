import { getCurrentUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { listPolls } from '@/lib/polls';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const me = await getCurrentUser().catch(() => null);
    return ok({ polls: await listPolls(me?.id ?? null) });
  } catch (e) {
    return handleError(e);
  }
}
