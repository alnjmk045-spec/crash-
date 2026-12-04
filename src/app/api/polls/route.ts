import { getCurrentUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { listPolls, pollReward } from '@/lib/polls';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const me = await getCurrentUser().catch(() => null);
    const [polls, reward] = await Promise.all([listPolls(me?.id ?? null), pollReward()]);
    return ok({ polls, reward });
  } catch (e) {
    return handleError(e);
  }
}
