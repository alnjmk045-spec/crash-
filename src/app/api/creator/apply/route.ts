import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError, ApiError } from '@/lib/http';
import { notify } from '@/lib/notify';
import { alertAdmins } from '@/lib/admin-alerts';

export const runtime = 'nodejs';

/** Creator program application: requires 3 published videos and no open violation. */
export async function POST() {
  try {
    const user = await requireUser();
    await checkRateLimit(`creator-apply:${user.id}`, 5, 3600);
    const profile = await prisma.profile.findUnique({ where: { userId: user.id } });
    if (profile?.isCreator) throw new ApiError(409, 'أنت منضم بالفعل لبرنامج صناع المحتوى', 'ALREADY_CREATOR');

    const published = await prisma.video.count({ where: { authorId: user.id, status: 'PUBLISHED' } });
    if (published < 3) {
      throw new ApiError(422, 'تحتاج 3 فيديوهات منشورة على الأقل للتقديم', 'NOT_ELIGIBLE');
    }
    const openReports = await prisma.report.count({
      where: { targetType: 'USER', targetId: user.id, status: { in: ['OPEN', 'IN_REVIEW'] } }
    });
    if (openReports > 0) throw new ApiError(422, 'لديك بلاغات قيد المراجعة', 'UNDER_REVIEW');

    await prisma.profile.update({
      where: { userId: user.id },
      data: { isCreator: true, creatorSince: new Date() }
    });
    await notify({
      userId: user.id,
      type: 'SYSTEM',
      title: 'تم قبولك في برنامج صناع المحتوى',
      body: 'يمكنك الآن متابعة أرباحك من استوديو المبدع.',
      link: '/studio'
    });
    await alertAdmins({
      kind: 'CREATOR',
      title: `@${user.username} انضم لبرنامج صنّاع المحتوى`,
      body: `${published} فيديو منشور · يمكنه الآن تحقيق أرباح من الإعلانات`,
      link: '/admin/users',
      excludeUserIds: [user.id]
    });

    return ok({ isCreator: true });
  } catch (e) {
    return handleError(e);
  }
}
