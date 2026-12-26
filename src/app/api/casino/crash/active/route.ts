import { requireUser } from '@/lib/auth';
import { handleError, ok } from '@/lib/http';
import { getActiveCrashRound, readCrashRound } from '@/lib/casino/crash-live';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    const active = await getActiveCrashRound(user.id);
    if (!active) return ok({ status: 'none' });
    const state = await readCrashRound(user.id, active.betId);\n    return ok(state.status === 'active' ? active : state);
  } catch (error) {
    return handleError(error);
  }
}
