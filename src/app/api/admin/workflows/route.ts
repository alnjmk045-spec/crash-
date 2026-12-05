import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { handleError, ok } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';
import { hasPermission, permissionsFor } from '@/lib/rbac';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * FORTRESS WORKFLOW (directive section 9): one approvals inbox.
 *
 * Every pending approval that exists in the platform today, in one queue, and
 * each row states what happens if it is approved — an approvals queue that
 * hides the consequence is how someone approves the wrong thing at 2am.
 * Decisions are made on the owning page; this page never decides for you.
 */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.read');

    const [balance, payouts, verifications, campaigns, videos] = await Promise.all([
      prisma.balanceRequest.findMany({
        where: { status: 'PENDING' },
        orderBy: { createdAt: 'asc' },
        take: 100
      }),
      prisma.payout.findMany({
        where: { status: { in: ['REQUESTED', 'APPROVED', 'PROCESSING'] } },
        orderBy: { requestedAt: 'asc' },
        take: 100,
        include: { user: { select: { username: true } } }
      }),
      prisma.verificationRequest.findMany({
        where: { status: 'PENDING' },
        orderBy: { createdAt: 'asc' },
        take: 100,
        include: { user: { select: { username: true } } }
      }),
      prisma.campaign.findMany({
        where: { status: 'PENDING_REVIEW' },
        orderBy: { createdAt: 'asc' },
        take: 100,
        include: { owner: { select: { username: true } } }
      }),
      prisma.video.findMany({
        where: { status: 'DRAFT' },
        orderBy: { createdAt: 'asc' },
        take: 100,
        include: { author: { select: { username: true } } }
      })
    ]);

    // BalanceRequest stores ids only; resolve the two usernames in one query.
    const balanceUserIds = [...new Set(balance.flatMap((b) => [b.requesterId, b.targetUserId]))];
    const balanceUsers = balanceUserIds.length
      ? await prisma.user.findMany({ where: { id: { in: balanceUserIds } }, select: { id: true, username: true } })
      : [];
    const nameOf = new Map(balanceUsers.map((u) => [u.id, u.username]));

    const now = Date.now();
    const age = (d: Date) => Math.floor((now - d.getTime()) / 3600_000);
    const perms = await permissionsFor(actor);
    const holds = (p: string) => hasPermission({ ...actor, permissions: perms }, p as never);
    const canPayouts = holds('payouts.review');
    const isRoot = Boolean(actor.isRoot || actor.role === 'ROOT_ADMIN');

    type Item = {
      id: string;
      type: string;
      title: string;
      who: string;
      ageHours: number;
      amount: string | null;
      consequence: string;
      permission: string;
      canDecide: boolean;
      href: string;
    };

    const items: Item[] = [
      // Balance requests are money: root only, the same rule the decision already follows.
      ...(isRoot ? balance.map((b) => ({
        id: b.id,
        type: 'طلب رصيد',
        title: `${b.kind === 'POINTS' ? 'نقاط' : b.kind === 'CASH' ? 'رصيد مالي' : 'مكافأة'}: ${b.amount.toLocaleString('en-US')}`,
        who: `${nameOf.get(b.requesterId) ?? b.requesterId} → ${nameOf.get(b.targetUserId) ?? b.targetUserId}`,
        ageHours: age(b.createdAt),
        amount: null,
        consequence:
          b.kind === 'POINTS'
            ? 'لو اتوافق: النقاط تتضاف لرصيد المستخدم المستهدف فورًا وبيوصله إشعار.'
            : 'لو اتوافق: المبلغ يتسجل في سجل الأرباح كقابل للسحب وبيوصله إشعار.',
        permission: 'المالك فقط (اعتماد مزدوج)',
        canDecide: Boolean(actor.isRoot || actor.role === 'ROOT_ADMIN'),
        href: '/admin/balance-requests'
      })) : []),
      // Payout amounts belong to payouts.review; without it the row is not sent at all.
      ...(canPayouts ? payouts.map((p) => ({
        id: p.id,
        type: 'طلب صرف',
        title: `${(p.amountCents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })} ${p.currency}`,
        who: p.user.username,
        ageHours: age(p.requestedAt),
        amount: `${(p.amountCents / 100).toFixed(2)} ${p.currency}`,
        consequence: 'لو اتوافق: الطلب يمشي لمرحلة الدفع اليدوي، ويتم خصم المبلغ من رصيد المستخدم عند التنفيذ.',
        permission: 'payouts.review',
        canDecide: holds('payouts.review'),
        href: '/admin/withdrawals'
      })) : []),
      ...verifications.map((v) => ({
        id: v.id,
        type: 'توثيق حساب',
        title: v.reason.slice(0, 80),
        who: v.user.username,
        ageHours: age(v.createdAt),
        amount: null,
        consequence: 'لو اتوافق: الحساب ياخد العلامة الزرقاء وبتظهر جنب اسمه في كل مكان.',
        permission: 'users.write',
        canDecide: holds('users.write'),
        href: '/admin/verifications'
      })),
      ...campaigns.map((c) => ({
        id: c.id,
        type: 'مراجعة حملة',
        title: c.name,
        who: c.owner.username,
        ageHours: age(c.createdAt),
        amount: c.budgetCents ? (c.budgetCents / 100).toFixed(2) : null,
        consequence: 'لو اتوافق: الحملة تتحول لنشطة وتبدأ تظهر للمستخدمين وتستهلك ميزانيتها.',
        permission: 'ads.review',
        canDecide: holds('ads.review'),
        href: '/admin/campaigns'
      })),
      ...videos.map((v) => ({
        id: v.id,
        type: 'نشر بوست',
        title: v.title || v.caption.slice(0, 60),
        who: v.author.username,
        ageHours: age(v.createdAt),
        amount: null,
        consequence: 'لو اتوافق: البوست ينشر للعامة، وصاحبه ياخد نقاط النشر مرة واحدة.',
        permission: 'videos.moderate',
        canDecide: holds('videos.moderate'),
        href: '/admin/moderation'
      }))
    ].sort((a, b) => b.ageHours - a.ageHours);

    const byType = items.reduce<Record<string, number>>((acc, i) => {
      acc[i.type] = (acc[i.type] ?? 0) + 1;
      return acc;
    }, {});

    return ok({
      items,
      byType: Object.entries(byType).map(([type, count]) => ({ type, count })),
      totals: { pending: items.length, decidable: items.filter((i) => i.canDecide).length, oldestHours: items[0]?.ageHours ?? 0 }
    });
  } catch (e) {
    return handleError(e);
  }
}
