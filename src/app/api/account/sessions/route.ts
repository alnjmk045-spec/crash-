import { cookies } from 'next/headers';
import { requireUser, SESSION_COOKIE } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { listSessions, revokeAllOtherSessions } from '@/lib/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    const token = cookies().get(SESSION_COOKIE)?.value;
    return ok({ sessions: await listSessions(user.id, token) });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST() {
  try {
    const user = await requireUser();
    const token = cookies().get(SESSION_COOKIE)?.value;
    return ok(await revokeAllOtherSessions(user.id, token));
  } catch (e) {
    return handleError(e);
  }
}
