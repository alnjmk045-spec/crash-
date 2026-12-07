import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, readJson } from '@/lib/http';
import { markRead, sendFromDesk, threadFor, unreadByPartner } from '@/lib/partner/messages';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Every partner with an unread count, plus one thread when asked for. */
export async function GET(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'users.read');
    const url = new URL(req.url);
    const partnerId = url.searchParams.get('partnerId');

    const partners = await prisma.partner.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: { id: true, code: true, status: true, user: { select: { username: true } } }
    });
    const unread = await unreadByPartner(partners.map((p) => p.id));

    let messages: Awaited<ReturnType<typeof threadFor>> = [];
    if (partnerId) {
      messages = await threadFor(partnerId);
      await markRead(partnerId, 'DESK');
    }

    return ok({
      threads: partners.map((p) => ({
        id: p.id,
        code: p.code,
        username: p.user.username,
        status: p.status,
        unread: unread.get(p.id) ?? 0
      })),
      messages
    });
  } catch (e) {
    return handleError(e);
  }
}

/** The desk replies in a partner's thread. */
export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'users.write');
    const body = z
      .object({ partnerId: z.string().trim().min(1), body: z.string().trim().min(1).max(1200) })
      .parse(await readJson(req));
    const row = await sendFromDesk({ partnerId: body.partnerId, actorId: actor.id, body: body.body });
    return ok({ id: row.id, createdAt: row.createdAt }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
