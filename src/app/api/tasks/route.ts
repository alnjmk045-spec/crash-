import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { listTasksFor } from '@/lib/tasks';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    return ok({ tasks: await listTasksFor(user.id) });
  } catch (e) {
    return handleError(e);
  }
}
