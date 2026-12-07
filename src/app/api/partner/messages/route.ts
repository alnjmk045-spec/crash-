import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { markRead, sendFromPartner, threadFor } from '@/lib/partner/messages';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const sendSchema = z.object({ body: z.string().trim().min(1).max(1200) });

/** My thread with the partner desk. Reading it marks the desk's replies read. */
export async function GET() {
  try {
    const user = await requireUser();
    const partner = await prisma.partner.findUnique({ where: { userId: user.id }, select: { id: true } });
    if (!partner) return ok({ messages: [], partner: null });
    const messages = await threadFor(partner.id);
    await markRead(partner.id, 'PARTNER');
    return ok({ messages, partner: { id: partner.id } });
  } catch (e) {
    return handleError(e);
  }
}

/** Sends a message to the desk. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const partner = await prisma.partner.findUnique({ where: { userId: user.id }, select: { id: true } });
    if (!partner) throw new ApiError(403, 'لازم تكون شريك.', 'NOT_A_PARTNER');
    await checkRateLimit(`partner-msg:${user.id}`, 20, 60 * 60);
    const body = sendSchema.parse(await readJson(req));
    const row = await sendFromPartner({ partnerId: partner.id, userId: user.id, body: body.body });
    return ok({ id: row.id, createdAt: row.createdAt }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
