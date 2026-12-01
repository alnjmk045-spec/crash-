import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { findPeer } from '@/lib/dm';
import { alertAdmins } from '@/lib/admin-alerts';
import { z } from 'zod';

export const runtime = 'nodejs';

const schema = z.object({
  reason: z.enum(['spam', 'harassment', 'scam', 'inappropriate', 'other']),
  details: z.string().trim().max(500).optional()
});

/** Reports a person from a chat. Moderators can then read that one conversation. */
export async function POST(req: Request, { params }: { params: { username: string } }) {
  try {
    const me = await requireUser();
    await checkRateLimit(`dm-report:${me.id}`, 10, 3600);
    const body = schema.parse(await readJson(req));
    const peer = await findPeer(params.username);
    if (peer.id === me.id) throw new ApiError(422, 'لا يمكنك الإبلاغ عن نفسك', 'DM_SELF');
    const dup = await prisma.report.findFirst({
      where: { reporterId: me.id, targetType: 'USER', targetId: peer.id, status: 'OPEN', reason: { startsWith: 'DM:' } },
      select: { id: true }
    });
    if (dup) return ok({ reported: true, duplicate: true });
    await prisma.report.create({
      data: { reporterId: me.id, targetType: 'USER', targetId: peer.id, reason: `DM:${body.reason}`, details: body.details ?? null }
    });
    await alertAdmins({
      kind: 'REPORT',
      title: `بلاغ عن محادثة: @${peer.username}`,
      body: `السبب: ${body.reason}`,
      link: '/admin/messages',
      excludeUserIds: [me.id]
    });
    return ok({ reported: true }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
