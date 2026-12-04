import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Opt in/out of the one evening "you have a daily bonus" nudge. */
export async function POST(req: Request) {
  try {
    const me = await requireUser();
    const body = (await readJson(req)) as { enabled?: boolean };
    if (typeof body?.enabled !== 'boolean') return ok({ enabled: me.dailyReminder });
    await prisma.user.update({ where: { id: me.id }, data: { dailyReminder: body.enabled } });
    return ok({ enabled: body.enabled });
  } catch (e) {
    return handleError(e);
  }
}
