import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { votePoll } from '@/lib/polls';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ choice: z.number().int().min(0).max(5) });

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const me = await requireUser();
    await checkRateLimit(`poll-vote:${me.id}`, 60, 3600);
    const { choice } = schema.parse(await readJson(req));
    return ok(await votePoll(me.id, params.id, choice));
  } catch (e) {
    return handleError(e);
  }
}
