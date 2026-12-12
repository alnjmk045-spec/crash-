import { prisma } from '@/lib/db';
import { audit } from '@/lib/audit';
import { notify } from '@/lib/notify';
import { getSettings } from './settings';
import { awardPoints, POINTS_RULES } from '@/lib/points';
import { announceVideo } from '@/lib/autopilot';
import { ApiError } from '@/lib/http';

/**
 * Single-item admin operations, in one place.
 *
 * Every one of these used to live inline in the admin API switch. Bulk actions
 * need to run the same operation per item, and a second copy of the moderation
 * logic is how a bulk approve silently stops awarding the publish reward or
 * stops notifying the author. So the operation lives here, the single-item
 * route and the bulk route both call it, and neither owns its own version.
 *
 * Each function writes exactly one audit row per item. A bulk run of ten users
 * therefore leaves ten audit rows, not one row saying "10 users" - the trail has
 * to answer "who suspended *this* account" for any single account.
 */

export type OpContext = { actorId: string; ip?: string | null };

export async function setUserStatus(ctx: OpContext, id: string, status: 'ACTIVE' | 'SUSPENDED' | 'BANNED') {
  const target = await prisma.user.findUnique({ where: { id }, select: { isRoot: true } });
  if (!target) throw new ApiError(404, 'المستخدم غير موجود', 'NOT_FOUND');
  if (target.isRoot) throw new ApiError(403, 'لا يمكن تعديل حساب المالك', 'ROOT_PROTECTED');
  await prisma.user.update({ where: { id }, data: { status } });
  await audit({
    actorId: ctx.actorId,
    action: 'USER_SUSPEND',
    targetType: 'user',
    targetId: id,
    metadata: { status },
    ip: ctx.ip ?? undefined
  });
  return { id, status };
}

export async function setUserVerified(ctx: OpContext, id: string, verified: boolean, note?: string | null) {
  const target = await prisma.user.findUnique({ where: { id }, select: { username: true } });
  if (!target) throw new ApiError(404, 'المستخدم غير موجود', 'NOT_FOUND');
  await prisma.user.update({
    where: { id },
    data: {
      verified,
      verifiedAt: verified ? new Date() : null,
      verificationNote: note ? note.slice(0, 300) : null
    }
  });
  await notify({
    userId: id,
    type: 'SYSTEM',
    title: verified ? 'تم توثيق حسابك ✅' : 'تم إلغاء توثيق حسابك',
    body: verified ? 'الشارة الزرقاء ظاهرة الآن جنب اسمك.' : 'تم إزالة شارة التوثيق من حسابك.',
    link: `/u/${target.username}`
  });
  await audit({
    actorId: ctx.actorId,
    action: verified ? 'USER_VERIFY' : 'USER_UNVERIFY',
    targetType: 'user',
    targetId: id,
    metadata: { verified },
    ip: ctx.ip ?? undefined
  });
  return { id, verified };
}

export async function moderateVideo(
  ctx: OpContext,
  id: string,
  status: 'DRAFT' | 'PUBLISHED' | 'BLOCKED' | 'REJECTED',
  note?: string | null
) {
  const before = await prisma.video.findUnique({ where: { id }, select: { status: true, publishedAt: true } });
  if (!before) throw new ApiError(404, 'الفيديو غير موجود', 'NOT_FOUND');

  const video = await prisma.video.update({
    where: { id },
    data: {
      status,
      moderationNote: note ? note.slice(0, 500) : undefined,
      // Publishing a draft is what makes it live: it needs its date, and the
      // author earns the publish reward exactly once, here.
      publishedAt: status === 'PUBLISHED' ? before.publishedAt ?? new Date() : before.publishedAt
    }
  });

  if (status === 'PUBLISHED' && before.status !== 'PUBLISHED') {
    // The amount is the owner's setting, not a constant: a moderator approval is
    // pay for work, so it lands in the redeemable points balance like every
    // other earning. 0 turns the payment off without touching this code.
    const settings = await getSettings();
    const approvedPoints = Math.max(0, Math.trunc(settings.videoApprovalPoints));
    if (approvedPoints > 0) {
      await awardPoints({
        userId: video.authorId,
        amount: approvedPoints,
        reason: 'VIDEO_PUBLISHED',
        refType: 'video',
        refId: video.id,
        idempotencyKey: `video-published:${video.id}`
      }).catch(() => null);
    }
    await announceVideo(video.id).catch(() => null);
  }

  await notify({
    userId: video.authorId,
    type: 'VIDEO_STATUS',
    title:
      status === 'PUBLISHED'
        ? 'تم نشر البوست بتاعك'
        : status === 'DRAFT'
          ? 'البوست رجع لقائمة المراجعة'
          : 'تحديث حالة البوست',
    body: note ?? undefined,
    link: status === 'PUBLISHED' ? `/v/${video.id}` : '/studio'
  });

  await audit({
    actorId: ctx.actorId,
    action: 'VIDEO_MODERATE',
    targetType: 'video',
    targetId: id,
    metadata: { status, note: note ?? null },
    ip: ctx.ip ?? undefined
  });

  return { id, status };
}

export async function resolveReport(
  ctx: OpContext,
  id: string,
  status: 'IN_REVIEW' | 'RESOLVED' | 'REJECTED',
  resolution?: string | null
) {
  const before = await prisma.report.findUnique({ where: { id }, select: { id: true } });
  if (!before) throw new ApiError(404, 'البلاغ غير موجود', 'NOT_FOUND');
  await prisma.report.update({
    where: { id },
    data: { status, resolution: resolution ? resolution.slice(0, 500) : undefined, reviewedBy: ctx.actorId }
  });
  await audit({
    actorId: ctx.actorId,
    action: 'REPORT_RESOLVE',
    targetType: 'report',
    targetId: id,
    metadata: { status },
    ip: ctx.ip ?? undefined
  });
  return { id, status };
}

export async function assignTicket(ctx: OpContext, id: string, assigneeId: string | null) {
  const ticket = await prisma.supportTicket.findUnique({ where: { id }, select: { id: true } });
  if (!ticket) throw new ApiError(404, 'التذكرة غير موجودة', 'NOT_FOUND');
  if (assigneeId) {
    const assignee = await prisma.user.findUnique({ where: { id: assigneeId }, select: { id: true } });
    if (!assignee) throw new ApiError(422, 'الموظف غير موجود', 'ASSIGNEE_NOT_FOUND');
  }
  await prisma.supportTicket.update({ where: { id }, data: { assigneeId } });
  await audit({
    actorId: ctx.actorId,
    action: 'TICKET_TRANSFER',
    targetType: 'supportTicket',
    targetId: id,
    metadata: { assigneeId },
    ip: ctx.ip ?? undefined
  });
  return { id, assigneeId };
}
