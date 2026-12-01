import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const subscribeSchema = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({
    p256dh: z.string().min(10).max(300),
    auth: z.string().min(5).max(100)
  })
});

/** Stores (or refreshes) this browser's push endpoint for the logged-in user. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`notifications-subscribe:${user.id}`, 20, 3600);
    const body = subscribeSchema.parse(await readJson(req));
    const userAgent = req.headers.get('user-agent')?.slice(0, 300) ?? null;

    const sub = await prisma.pushSubscription.upsert({
      where: { endpoint: body.endpoint },
      create: {
        userId: user.id,
        endpoint: body.endpoint,
        p256dh: body.keys.p256dh,
        auth: body.keys.auth,
        userAgent
      },
      update: {
        userId: user.id,
        p256dh: body.keys.p256dh,
        auth: body.keys.auth,
        userAgent,
        lastUsedAt: new Date()
      }
    });

    return ok({ subscribed: true, id: sub.id });
  } catch (e) {
    return handleError(e);
  }
}

/** Removes this browser's endpoint (user turned notifications off). */
export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    const body = z.object({ endpoint: z.string().max(1000) }).parse(await readJson(req));
    const existing = await prisma.pushSubscription.findUnique({ where: { endpoint: body.endpoint } });
    if (!existing) throw new ApiError(404, 'الاشتراك غير موجود', 'NOT_FOUND');
    if (existing.userId !== user.id) throw new ApiError(403, 'غير مصرّح', 'FORBIDDEN');
    await prisma.pushSubscription.delete({ where: { endpoint: body.endpoint } });
    return ok({ subscribed: false });
  } catch (e) {
    return handleError(e);
  }
}

/** How many devices this user has registered (for the settings UI). */
export async function GET() {
  try {
    const user = await requireUser();
    const count = await prisma.pushSubscription.count({ where: { userId: user.id } });
    return ok({ devices: count });
  } catch (e) {
    return handleError(e);
  }
}
