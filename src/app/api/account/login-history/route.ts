import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The signed-in user's recent sign-in attempts (successes and failures). */
export async function GET() {
  try {
    const user = await requireUser();
    const events = await prisma.loginEvent.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 15,
      select: { id: true, ok: true, userAgent: true, ipMasked: true, country: true, createdAt: true }
    });
    return ok({ events });
  } catch (e) {
    return handleError(e);
  }
}
