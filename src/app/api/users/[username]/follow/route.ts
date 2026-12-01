import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError, ApiError } from '@/lib/http';
import { notify } from '@/lib/notify';
import { isPrismaUniqueError } from '@/lib/points';

export const runtime = 'nodejs';

type Params = { params: { username: string } };

export async function POST(_req: Request, { params }: Params) {
  try {
    const me = await requireUser();
    await checkRateLimit(`users-username-follow:${me.id}`, 60, 60);
    const target = await prisma.user.findUnique({
      where: { username: params.username },
      select: { id: true, status: true }
    });
    if (!target || target.status !== 'ACTIVE') throw new ApiError(404, 'المستخدم غير موجود', 'NOT_FOUND');
    if (target.id === me.id) throw new ApiError(422, 'لا يمكنك متابعة نفسك', 'SELF_FOLLOW');

    const existing = await prisma.follow.findUnique({
      where: { followerId_followingId: { followerId: me.id, followingId: target.id } }
    });
    if (existing) {
      await prisma.follow.delete({ where: { id: existing.id } });
      return ok({ following: false });
    }
    try {
      await prisma.follow.create({ data: { followerId: me.id, followingId: target.id } });
    } catch (e) {
      if (isPrismaUniqueError(e)) return ok({ following: true, duplicate: true });
      throw e;
    }
    await notify({
      userId: target.id,
      type: 'FOLLOW',
      title: `بدأ ${me.username} بمتابعتك`,
      link: `/u/${me.username}`
    });
    return ok({ following: true });
  } catch (e) {
    return handleError(e);
  }
}
