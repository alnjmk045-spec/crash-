import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { permissionsFor, isRootActor } from '@/lib/rbac';
import { ok, handleError, readJson, clientIp, ApiError } from '@/lib/http';
import { createBalanceRequest, decideBalanceRequest } from '@/lib/balance-requests';
import { checkRateLimit } from '@/lib/rate-limit';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** List: root and supervisors see all requests; other staff see their own. */
export async function GET() {
  try {
    const user = await requireStaff();
    const perms = await permissionsFor(user);
    const seeAll = isRootActor(user) || perms.includes('supervisor.read');
    const items = await prisma.balanceRequest.findMany({
      where: seeAll ? undefined : { requesterId: user.id },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 100
    });
    const ids = [...new Set(items.flatMap((i) => [i.requesterId, i.targetUserId, i.reviewerId].filter((x): x is string => Boolean(x))))];
    const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, username: true } });
    const name = new Map(users.map((u) => [u.id, u.username]));
    return ok({
      canApprove: isRootActor(user),
      items: items.map((i) => ({
        ...i,
        requester: name.get(i.requesterId) ?? '—',
        target: name.get(i.targetUserId) ?? '—',
        reviewer: i.reviewerId ? name.get(i.reviewerId) ?? '—' : null
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

const createSchema = z.object({
  target: z.string().min(1),
  kind: z.enum(['POINTS', 'CASH', 'REWARD']),
  amount: z.number().int(),
  note: z.string().min(3).max(300)
});

export async function POST(req: Request) {
  try {
    const user = await requireStaff();
    await checkRateLimit(`balreq-create:${user.id}`, 20, 3600);
    const perms = await permissionsFor(user);
    if (!isRootActor(user) && !perms.includes('balance.request') && !perms.includes('users.write')) {
      throw new ApiError(403, 'لا تملك صلاحية طلب رصيد', 'FORBIDDEN');
    }
    const b = createSchema.parse(await readJson(req));
    const raw = b.target.trim();
    const target = await prisma.user.findFirst({
      where: { OR: [{ id: raw }, { username: raw.replace(/^@/, '') }, { email: raw }] },
      select: { id: true }
    });
    if (!target) throw new ApiError(404, 'المستخدم غير موجود', 'NOT_FOUND');
    const r = await createBalanceRequest({ requesterId: user.id, targetUserId: target.id, kind: b.kind, amount: b.amount, note: b.note, ip: clientIp(req) });
    return ok({ request: r }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

const decideSchema = z.object({ id: z.string().min(1), approve: z.boolean(), note: z.string().max(300).optional() });

/** ROOT_ADMIN only. */
export async function PATCH(req: Request) {
  try {
    const user = await requireStaff();
    if (!isRootActor(user)) throw new ApiError(403, 'الموافقة للإدارة العليا فقط', 'FORBIDDEN');
    await checkRateLimit(`balreq-decide:${user.id}`, 60, 3600);
    const b = decideSchema.parse(await readJson(req));
    const res = await decideBalanceRequest({ id: b.id, reviewerId: user.id, approve: b.approve, reviewNote: b.note, ip: clientIp(req) });
    return ok(res);
  } catch (e) {
    return handleError(e);
  }
}
