import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ok, handleError, readJson, clientIp, ApiError } from '@/lib/http';
import { requirePermission, DEPARTMENTS, PERMISSIONS, dualApprovalOk } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { notify } from '@/lib/notify';
import { transitionEarning, canTransition, isPayoutsEnabled, consumePayable } from '@/lib/earnings';
import { awardPoints } from '@/lib/points';
import { setSetting } from '@/lib/settings';
import { hashPassword } from '@/lib/auth';
import { staffCreateSchema } from '@/lib/validation';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: { path: string[] } };

/* ------------------------------- READ ------------------------------- */
export async function GET(req: Request, { params }: Ctx) {
  try {
    const actor = await requireStaff();
    const [resource, id] = params.path;
    const url = new URL(req.url);

    switch (resource) {
      case 'stats': {
        await requirePermission(actor, 'users.read');
        const [users, creators, videos, pendingReports, activeCampaigns, earnings, sessions, tickets] = await Promise.all([
          prisma.user.count(),
          prisma.profile.count({ where: { isCreator: true } }),
          prisma.video.count({ where: { status: 'PUBLISHED' } }),
          prisma.report.count({ where: { status: 'OPEN' } }),
          prisma.campaign.count({ where: { status: 'ACTIVE' } }),
          prisma.earningsLedger.aggregate({ where: { status: { in: ['PENDING', 'VERIFIED', 'APPROVED', 'PAYABLE'] } }, _sum: { amountCents: true } }),
          prisma.gameSession.count(),
          prisma.supportTicket.count({ where: { status: 'OPEN' } })
        ]);
        return ok({
          users,
          creators,
          videos,
          pendingReports,
          activeCampaigns,
          pendingEarningsCents: earnings._sum.amountCents ?? 0,
          gameSessions: sessions,
          openTickets: tickets
        });
      }
      case 'users': {
        await requirePermission(actor, 'users.read');
        const q = (url.searchParams.get('q') || '').trim();
        const items = await prisma.user.findMany({
          where: q
            ? { OR: [{ email: { contains: q, mode: 'insensitive' } }, { username: { contains: q, mode: 'insensitive' } }] }
            : {},
          orderBy: { createdAt: 'desc' },
          take: 50,
          select: {
            id: true, email: true, username: true, role: true, status: true, isRoot: true,
            verified: true, verifiedAt: true,
            pointsBalance: true, createdAt: true, lastLoginAt: true,
            profile: { select: { displayName: true, isCreator: true } },
            _count: { select: { videos: true, followsTo: true } }
          }
        });
        return ok({ items });
      }
      case 'videos': {
        await requirePermission(actor, 'videos.read');
        const status = url.searchParams.get('status');
        const items = await prisma.video.findMany({
          where: status ? { status: status as never } : { status: { not: 'DELETED' } },
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: { author: { select: { username: true } } }
        });
        return ok({ items });
      }
      case 'reports': {
        await requirePermission(actor, 'reports.read');
        const items = await prisma.report.findMany({
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: { reporter: { select: { username: true } }, video: { select: { caption: true, status: true } } }
        });
        return ok({ items });
      }
      case 'campaigns': {
        await requirePermission(actor, 'ads.read');
        const items = await prisma.campaign.findMany({
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: { advertiser: { select: { companyName: true, verified: true } }, owner: { select: { username: true } }, creatives: true }
        });
        return ok({ items });
      }
      case 'earnings': {
        await requirePermission(actor, 'earnings.read');
        const items = await prisma.earningsLedger.findMany({
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: { user: { select: { username: true } }, campaign: { select: { name: true } } }
        });
        return ok({ items });
      }
      case 'payouts': {
        await requirePermission(actor, 'payouts.review');
        const items = await prisma.payout.findMany({
          orderBy: { requestedAt: 'desc' },
          take: 50,
          include: { user: { select: { username: true } } }
        });
        return ok({ items });
      }
      case 'staff': {
        await requirePermission(actor, 'staff.manage');
        const items = await prisma.staffMember.findMany({
          include: { user: { select: { id: true, username: true, email: true, status: true, profile: true } } }
        });
        return ok({ items, departments: DEPARTMENTS, permissions: PERMISSIONS });
      }
      case 'audit': {
        await requirePermission(actor, 'audit.read');
        const items = await prisma.auditLog.findMany({
          orderBy: { createdAt: 'desc' },
          take: 100,
          include: { actor: { select: { username: true } } }
        });
        return ok({ items });
      }
      case 'settings': {
        await requirePermission(actor, 'settings.read');
        const rows = await prisma.setting.findMany();
        return ok({ items: rows });
      }
      case 'balance': {
        await requirePermission(actor, 'users.read');
        const [recentPoints, recentCash] = await Promise.all([
          prisma.pointsLedger.findMany({
            where: { reason: 'ADMIN_ADJUSTMENT' },
            orderBy: { createdAt: 'desc' },
            take: 25,
            include: { user: { select: { username: true, profile: { select: { displayName: true } } } } }
          }),
          prisma.earningsLedger.findMany({
            where: { refType: 'admin_credit' },
            orderBy: { createdAt: 'desc' },
            take: 25,
            include: { user: { select: { username: true, profile: { select: { displayName: true } } } } }
          })
        ]);
        return ok({ recentPoints, recentCash });
      }
      case 'tickets': {
        await requirePermission(actor, 'support.read');
        const items = await prisma.supportTicket.findMany({
          orderBy: { updatedAt: 'desc' },
          take: 50,
          include: { user: { select: { username: true } }, _count: { select: { messages: true } } }
        });
        return ok({ items });
      }
      default:
        throw new ApiError(404, 'مسار إداري غير معروف', 'NOT_FOUND');
    }
  } catch (e) {
    return handleError(e);
  }
}

/* ------------------------------- WRITE ------------------------------- */
const bodySchema = z.record(z.unknown());

export async function POST(req: Request, { params }: Ctx) {
  try {
    const actor = await requireStaff();
    const ip = clientIp(req);
    const [resource, id, action] = params.path;
    const body = bodySchema.parse(await readJson(req));

    switch (resource) {
      case 'users': {
        await requirePermission(actor, 'users.write');
        if (!id) throw new ApiError(422, 'معرّف المستخدم مطلوب', 'MISSING_ID');
        const target = await prisma.user.findUnique({ where: { id } });
        if (!target) throw new ApiError(404, 'المستخدم غير موجود', 'NOT_FOUND');

        // Grant or revoke the blue check directly from the users table.
        if (typeof body.verified === 'boolean') {
          const verified = body.verified;
          await prisma.user.update({
            where: { id },
            data: {
              verified,
              verifiedAt: verified ? new Date() : null,
              verificationNote: typeof body.note === 'string' ? body.note.slice(0, 300) : null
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
            actorId: actor.id,
            action: verified ? 'USER_VERIFY' : 'USER_UNVERIFY',
            targetType: 'user',
            targetId: id,
            metadata: { verified },
            ip
          });
          return ok({ updated: true, verified });
        }

        const status = z.enum(['ACTIVE', 'SUSPENDED', 'BANNED']).parse(body.status);
        if (target.isRoot) throw new ApiError(403, 'لا يمكن تعديل حساب المالك', 'ROOT_PROTECTED');
        await prisma.user.update({ where: { id }, data: { status } });
        await audit({ actorId: actor.id, action: 'USER_SUSPEND', targetType: 'user', targetId: id, metadata: { status }, ip });
        return ok({ updated: true });
      }
      case 'videos': {
        await requirePermission(actor, 'videos.moderate');
        if (!id) throw new ApiError(422, 'معرّف الفيديو مطلوب', 'MISSING_ID');
        const status = z.enum(['PUBLISHED', 'BLOCKED', 'REJECTED']).parse(body.status);
        const note = typeof body.note === 'string' ? body.note.slice(0, 500) : undefined;
        const video = await prisma.video.update({ where: { id }, data: { status, moderationNote: note } });
        await notify({
          userId: video.authorId,
          type: 'VIDEO_STATUS',
          title: status === 'PUBLISHED' ? 'تم نشر فيديوك' : 'تحديث حالة فيديو',
          body: note,
          link: `/shorts?v=${video.id}`
        });
        await audit({ actorId: actor.id, action: 'VIDEO_MODERATE', targetType: 'video', targetId: id, metadata: { status, note }, ip });
        return ok({ updated: true });
      }
      case 'reports': {
        await requirePermission(actor, 'reports.resolve');
        if (!id) throw new ApiError(422, 'معرّف البلاغ مطلوب', 'MISSING_ID');
        const status = z.enum(['IN_REVIEW', 'RESOLVED', 'REJECTED']).parse(body.status);
        const resolution = typeof body.resolution === 'string' ? body.resolution.slice(0, 500) : undefined;
        await prisma.report.update({ where: { id }, data: { status, resolution, reviewedBy: actor.id } });
        await audit({ actorId: actor.id, action: 'REPORT_RESOLVE', targetType: 'report', targetId: id, metadata: { status }, ip });
        return ok({ updated: true });
      }
      case 'campaigns': {
        await requirePermission(actor, 'ads.review');
        if (!id) throw new ApiError(422, 'معرّف الحملة مطلوب', 'MISSING_ID');
        const status = z.enum(['ACTIVE', 'PAUSED', 'REJECTED', 'PENDING_REVIEW']).parse(body.status);
        const note = typeof body.note === 'string' ? body.note.slice(0, 500) : undefined;
        const campaign = await prisma.campaign.update({ where: { id }, data: { status, reviewNote: note } });
        await notify({
          userId: campaign.ownerId,
          type: 'CAMPAIGN',
          title: status === 'ACTIVE' ? 'تم اعتماد حملتك الإعلانية' : 'تحديث حالة الحملة',
          body: note,
          link: '/ads'
        });
        await audit({ actorId: actor.id, action: 'CAMPAIGN_REVIEW', targetType: 'campaign', targetId: id, metadata: { status, note }, ip });
        return ok({ updated: true });
      }
      case 'earnings': {
        await requirePermission(actor, 'earnings.review');
        if (!id) throw new ApiError(422, 'معرّف القيد مطلوب', 'MISSING_ID');
        const to = z.enum(['VERIFIED', 'APPROVED', 'PAYABLE', 'PAID', 'REJECTED']).parse(body.status);
        const entry = await prisma.earningsLedger.findUnique({ where: { id } });
        if (!entry) throw new ApiError(404, 'القيد غير موجود', 'NOT_FOUND');
        if (!canTransition(entry.status, to)) throw new ApiError(409, 'انتقال حالة غير مسموح', 'BAD_TRANSITION');

        // Sensitive money states require a second, different approver.
        if (to === 'PAYABLE' || to === 'PAID') {
          const approverId = typeof body.approverId === 'string' ? body.approverId : null;
          // The root owner runs the platform alone, so they may confirm alone.
          // Any other staff member still needs a second, different approver.
          if (!actor.isRoot && !dualApprovalOk(actor.id, approverId)) {
            throw new ApiError(403, 'هذه العملية تتطلب موافقة مزدوجة من موظف آخر', 'DUAL_APPROVAL_REQUIRED');
          }
        }
        await transitionEarning(id, to, { actorId: actor.id, note: typeof body.note === 'string' ? body.note : undefined });
        await notify({
          userId: entry.userId,
          type: 'EARNINGS',
          title: `تحديث حالة أرباحك: ${to}`,
          link: '/wallet'
        });
        await audit({ actorId: actor.id, action: 'EARNINGS_UPDATE', targetType: 'earnings', targetId: id, metadata: { to }, ip });
        return ok({ updated: true });
      }
      case 'payouts': {
        await requirePermission(actor, 'payouts.review');
        if (!id) throw new ApiError(422, 'معرّف الطلب مطلوب', 'MISSING_ID');
        if (!isPayoutsEnabled()) throw new ApiError(403, 'الصرف النقدي معطّل', 'PAYOUTS_DISABLED');
        const status = z.enum(['APPROVED', 'PROCESSING', 'PAID', 'REJECTED']).parse(body.status);
        if (status === 'PAID') {
          const approverId = typeof body.approverId === 'string' ? body.approverId : null;
          // The root owner runs the platform alone, so they may confirm alone.
          // Any other staff member still needs a second, different approver.
          if (!actor.isRoot && !dualApprovalOk(actor.id, approverId)) {
            throw new ApiError(403, 'تأكيد الدفع يتطلب موافقة مزدوجة', 'DUAL_APPROVAL_REQUIRED');
          }
        }
        await prisma.payout.update({
          where: { id },
          data: { status, reviewedAt: new Date(), paidAt: status === 'PAID' ? new Date() : null }
        });
        // Money left the platform: burn the matching PAYABLE ledger entries so
        // the same earnings can never be requested again.
        if (status === 'PAID') {
          const payout = await prisma.payout.findUnique({ where: { id }, select: { userId: true, amountCents: true } });
          if (payout) await consumePayable(payout.userId, payout.amountCents, actor.id);
        }
        // The requester must always know where their money stands.
        const reviewed = await prisma.payout.findUnique({
          where: { id },
          select: { userId: true, amountCents: true }
        });
        if (reviewed) {
          const STATUS_AR: Record<string, string> = {
            APPROVED: 'تمت الموافقة على طلب السحب',
            PROCESSING: 'طلب السحب قيد التنفيذ',
            PAID: 'تم تحويل أرباحك',
            REJECTED: 'تم رفض طلب السحب'
          };
          await notify({
            userId: reviewed.userId,
            type: 'EARNINGS',
            title: STATUS_AR[status] ?? `حالة طلب السحب: ${status}`,
            body: `المبلغ: ${(reviewed.amountCents / 100).toFixed(2)} ج.م`,
            link: '/wallet'
          }).catch(() => null);
        }
        await audit({ actorId: actor.id, action: 'PAYOUT_REVIEW', targetType: 'payout', targetId: id, metadata: { status }, ip });
        return ok({ updated: true });
      }
      case 'staff': {
        await requirePermission(actor, 'staff.manage');
        if (id) {
          const active = z.boolean().parse(body.active);
          const permissions = z.array(z.string()).optional().parse(body.permissions);
          await prisma.staffMember.update({ where: { id }, data: { active, ...(permissions ? { permissions } : {}) } });
          await audit({ actorId: actor.id, action: 'STAFF_UPDATE', targetType: 'staff', targetId: id, metadata: { active }, ip });
          return ok({ updated: true });
        }
        const input = staffCreateSchema.parse(body);
        const dept = DEPARTMENTS[input.department];
        if (!dept) throw new ApiError(422, 'قسم غير معروف', 'BAD_DEPARTMENT');
        const exists = await prisma.user.findFirst({ where: { OR: [{ email: input.email }, { username: input.username }] } });
        if (exists) throw new ApiError(409, 'البريد أو اسم المستخدم مستخدم', 'ALREADY_EXISTS');
        const created = await prisma.user.create({
          data: {
            email: input.email.toLowerCase(),
            username: input.username,
            passwordHash: await hashPassword(input.password),
            role: 'STAFF',
            profile: { create: { displayName: input.displayName } },
            staff: {
              create: { department: input.department, title: input.title, permissions: dept.permissions }
            }
          },
          include: { staff: true }
        });
        await audit({ actorId: actor.id, action: 'STAFF_UPDATE', targetType: 'staff', targetId: created.id, metadata: { department: input.department }, ip });
        return ok({ staff: created.staff }, { status: 201 });
      }
      case 'settings': {
        await requirePermission(actor, 'settings.write');
        const key = z.string().min(2).max(50).parse(body.key);
        await setSetting(key as never, body.value, actor.id);
        await audit({ actorId: actor.id, action: 'SETTINGS_UPDATE', targetType: 'setting', targetId: key, metadata: { value: body.value as never }, ip });
        return ok({ updated: true });
      }
      case 'points': {
        await requirePermission(actor, 'users.write');
        const userId = z.string().cuid().parse(body.userId);
        const amount = z.number().int().min(-10000).max(10000).parse(body.amount);
        const note = typeof body.note === 'string' ? body.note.slice(0, 300) : 'تعديل إداري';
        await awardPoints({ userId, amount, reason: 'ADMIN_ADJUSTMENT', note, idempotencyKey: `admin:${actor.id}:${Date.now()}` });
        await audit({ actorId: actor.id, action: 'POINTS_ADJUST', targetType: 'user', targetId: userId, metadata: { amount, note }, ip });
        return ok({ updated: true });
      }
      case 'balance': {
        await requirePermission(actor, 'users.write');
        const kind = z.enum(['points', 'cash']).parse(body.kind);
        const amount = z.number().positive().max(1_000_000).parse(body.amount);
        const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 300) : 'إضافة رصيد من الإدارة';

        // Resolve the target by id, username, or email so the admin can type either.
        const rawTarget = z.string().min(1).parse(body.target);
        const target = await prisma.user.findFirst({
          where: {
            OR: [{ id: rawTarget }, { username: rawTarget.replace(/^@/, '') }, { email: rawTarget }]
          },
          select: { id: true, username: true, pointsBalance: true }
        });
        if (!target) throw new ApiError(404, 'المستخدم غير موجود — راجع الآيدي أو اليوزر', 'NOT_FOUND');

        if (kind === 'points') {
          const pts = Math.round(amount);
          if (pts < 1) throw new ApiError(422, 'عدد النقاط لازم يكون 1 على الأقل', 'BAD_AMOUNT');
          await awardPoints({
            userId: target.id,
            amount: pts,
            reason: 'ADMIN_ADJUSTMENT',
            note,
            idempotencyKey: `admin-credit:${actor.id}:${Date.now()}`
          });
          await notify({
            userId: target.id,
            type: 'SYSTEM',
            title: 'تمت إضافة نقاط لرصيدك 🎁',
            body: `أضافت الإدارة ${pts.toLocaleString('en-US')} نقطة لرصيدك. ${note}`,
            link: '/wallet'
          });
          await audit({
            actorId: actor.id,
            action: 'BALANCE_CREDIT',
            targetType: 'user',
            targetId: target.id,
            metadata: { kind, points: pts, note },
            ip
          });
          return ok({ updated: true, kind, points: pts, username: target.username });
        }

        // Cash credit lands straight in the earnings ledger as PAYABLE (EGP).
        const egpCents = Math.round(amount * 100);
        if (egpCents < 100) throw new ApiError(422, 'أقل مبلغ 1 جنيه', 'BAD_AMOUNT');
        const entry = await prisma.earningsLedger.create({
          data: {
            userId: target.id,
            amountCents: egpCents,
            currency: 'EGP',
            reason: 'ADJUSTMENT',
            status: 'PAYABLE',
            refType: 'admin_credit',
            note,
            idempotencyKey: `admin-cash:${actor.id}:${Date.now()}`
          }
        });
        await notify({
          userId: target.id,
          type: 'EARNINGS',
          title: 'تمت إضافة رصيد مالي 💰',
          body: `أضافت الإدارة ${amount.toLocaleString('en-US')} جنيه لأرباحك القابلة للسحب. ${note}`,
          link: '/wallet'
        });
        await audit({
          actorId: actor.id,
          action: 'BALANCE_CREDIT',
          targetType: 'user',
          targetId: target.id,
          metadata: { kind, egp: amount, note },
          ip
        });
        return ok({ updated: true, kind, egp: amount, entryId: entry.id, username: target.username });
      }
      case 'notifications': {
        await requirePermission(actor, 'notifications.send');
        const title = z.string().min(2).max(120).parse(body.title);
        const text = typeof body.body === 'string' ? body.body.slice(0, 500) : undefined;
        const userId = typeof body.userId === 'string' ? body.userId : null;
        if (userId) {
          await notify({ userId, type: 'SYSTEM', title, body: text });
          return ok({ sent: 1 });
        }
        const users = await prisma.user.findMany({ where: { status: 'ACTIVE' }, select: { id: true }, take: 5000 });
        await prisma.notification.createMany({
          data: users.map((u) => ({ userId: u.id, type: 'SYSTEM' as const, title, body: text }))
        });
        await audit({ actorId: actor.id, action: 'SETTINGS_UPDATE', targetType: 'broadcast', metadata: { title }, ip });
        return ok({ sent: users.length });
      }
      default:
        throw new ApiError(404, 'مسار إداري غير معروف', 'NOT_FOUND');
    }
  } catch (e) {
    return handleError(e);
  }
}
