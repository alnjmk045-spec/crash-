import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { handleError, ok, readJson } from '@/lib/http';
import { sanitizeOrder } from '@/lib/command/screens';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Per-admin screen order for the COMMAND CENTER rail. */
export async function GET() {
  try {
    const actor = await requireStaff();
    const row = await prisma.commandLayout.findUnique({ where: { userId: actor.id } });
    return ok({ order: row?.order ?? [] });
  } catch (e) {
    return handleError(e);
  }
}

const schema = z.object({ order: z.array(z.string()).max(40) });

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    const body = schema.parse(await readJson(req));
    const order = sanitizeOrder(body.order);
    const row = await prisma.commandLayout.upsert({
      where: { userId: actor.id },
      create: { userId: actor.id, order },
      update: { order }
    });
    return ok({ order: row.order });
  } catch (e) {
    return handleError(e);
  }
}
