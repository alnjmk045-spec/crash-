import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    const [items, unread] = await Promise.all([
      prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
      prisma.notification.count({ where: { userId: user.id, read: false } })
    ]);
    return ok({ items, unread });
  } catch (e) {
    return handleError(e);
  }
}

const markSchema = z.object({ ids: z.array(z.string()).optional(), all: z.boolean().optional() });

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = markSchema.parse(await readJson(req));
    await prisma.notification.updateMany({
      where: { userId: user.id, ...(body.all ? {} : { id: { in: body.ids ?? [] } }) },
      data: { read: true }
    });
    return ok({ marked: true });
  } catch (e) {
    return handleError(e);
  }
}
