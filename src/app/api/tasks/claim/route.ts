import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { claimTask } from '@/lib/tasks';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ taskId: z.string().min(1).max(64) });

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`task-claim:${user.id}`, 60, 3600);
    const { taskId } = schema.parse(await readJson(req));
    return ok(await claimTask(user.id, taskId));
  } catch (e) {
    return handleError(e);
  }
}
