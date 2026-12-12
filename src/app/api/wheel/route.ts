import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { wheelState } from '@/lib/wheel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Today's wheel: the prizes in force, whether this member may spin, and the streak. */
export async function GET() {
  try {
    const user = await requireUser();
    return ok(await wheelState(user.id));
  } catch (e) {
    return handleError(e);
  }
}
