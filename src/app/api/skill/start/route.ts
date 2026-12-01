import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { startRun, SKILL_GAMES } from '@/lib/skill';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ game: z.enum(SKILL_GAMES) });

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`skill-start:${user.id}`, 40, 3600);
    const body = schema.parse(await readJson(req));
    return ok(await startRun(user.id, body.game));
  } catch (e) {
    return handleError(e);
  }
}
