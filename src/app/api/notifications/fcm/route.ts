import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError, readJson } from '@/lib/http';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ token: z.string().min(20).max(4096) });

/** Registers this Android device's FCM token for the logged-in user. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`fcm-register:${user.id}`, 30, 3600);
    const { token } = schema.parse(await readJson(req));
    await prisma.fcmToken.upsert({
      where: { token },
      create: { userId: user.id, token },
      update: { userId: user.id, lastUsedAt: new Date() }
    });
    return ok({ registered: true });
  } catch (e) {
    return handleError(e);
  }
}

/** Unregisters a token (logout). */
export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    const { token } = schema.parse(await readJson(req));
    await prisma.fcmToken.deleteMany({ where: { token, userId: user.id } });
    return ok({ removed: true });
  } catch (e) {
    return handleError(e);
  }
}
