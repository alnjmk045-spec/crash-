import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { handleError, ok } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Insight = {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  /** The rule that produced this insight, stated as a sentence. */
  rule: string;
  measured: string;
  recommendation: string;
  href: string;
};

const DAY = 24 * 3600_000;

/**
 * FORTRESS INTELLIGENCE (directive section 9).
 *
 * Every insight is a stated rule over data read on this request: the rule is
 * printed on the card, so anyone can check the logic and argue with it. If a
 * rule cannot be written as one sentence, it does not belong here.
 */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.read');

    const now = Date.now();
    const weekAgo = new Date(now - 7 * DAY);
    const twoWeeksAgo = new Date(now - 14 * DAY);
    const dayAgo = new Date(now - DAY);
    const twoDaysAgo = new Date(now - 2 * DAY);

    const [
      signupsThisWeek,
      signupsLastWeek,
      uploadsThisWeek,
      uploadsLastWeek,
      openTicketsOld,
      waitingPayouts,
      oldestPayout,
      pendingUploadsOld,
      openReports,
      staffWithout2fa
    ] = await Promise.all([
      prisma.user.count({ where: { createdAt: { gte: weekAgo } } }),
      prisma.user.count({ where: { createdAt: { gte: twoWeeksAgo, lt: weekAgo } } }),
      prisma.video.count({ where: { createdAt: { gte: weekAgo }, status: { not: 'DELETED' } } }),
      prisma.video.count({ where: { createdAt: { gte: twoWeeksAgo, lt: weekAgo }, status: { not: 'DELETED' } } }),
      prisma.supportTicket.count({ where: { status: 'OPEN', createdAt: { lt: dayAgo } } }),
      prisma.payout.count({ where: { status: { in: ['REQUESTED', 'APPROVED', 'PROCESSING'] } } }),
      prisma.payout.findFirst({ where: { status: { in: ['REQUESTED', 'APPROVED', 'PROCESSING'] } }, orderBy: { requestedAt: 'asc' }, select: { requestedAt: true } }),
      prisma.video.count({ where: { status: 'DRAFT', createdAt: { lt: twoDaysAgo } } }),
      prisma.report.count({ where: { status: 'OPEN' } }),
      prisma.staffMember.count({ where: { active: true, user: { totpEnabled: false } } })
    ]);

    const insights: Insight[] = [];

    if (signupsLastWeek >= 10 && signupsThisWeek < signupsLastWeek * 0.75) {
      const drop = Math.round((1 - signupsThisWeek / signupsLastWeek) * 100);
      insights.push({
        id: 'signups-drop',
        severity: drop >= 50 ? 'critical' : 'warning',
        title: 'التسجيلات نزلت عن الأسبوع اللي فات',
        rule: 'لو تسجيلات آخر 7 أيام أقل من 75٪ من الـ 7 أيام اللي قبلها (وبإجمالي 10 على الأقل قبل كده)، تظهر الإشارة.',
        measured: `${signupsThisWeek} مقابل ${signupsLastWeek} (نزول ${drop}٪)`,
        recommendation: 'راجع مصادر الزيارات والحملات الشغالة، وشوف لو فيه خطأ في التسجيل نفسه من صفحة المستخدمين.',
        href: '/admin/users'
      });
    }

    if (openTicketsOld > 5) {
      insights.push({
        id: 'ticket-backlog',
        severity: openTicketsOld > 20 ? 'critical' : 'warning',
        title: 'تذاكر دعم قديمة من غير رد',
        rule: 'لو فيه أكتر من 5 تذاكر مفتوحة أقدم من 24 ساعة، تظهر الإشارة.',
        measured: `${openTicketsOld} تذكرة مفتوحة أقدم من 24 ساعة`,
        recommendation: 'وزّعها من صندوق الموافقات أو صفحة التذاكر، وابدأ بالأقدم.',
        href: '/admin/tickets'
      });
    }

    if (waitingPayouts > 0 && oldestPayout && oldestPayout.requestedAt.getTime() < now - DAY) {
      const hours = Math.floor((now - oldestPayout.requestedAt.getTime()) / 3600_000);
      insights.push({
        id: 'payout-wait',
        severity: hours > 72 ? 'critical' : 'warning',
        title: 'طلبات صرف مستنية أطول من يوم',
        rule: 'لو فيه طلب صرف معلّق وأقدم طلب عدّى 24 ساعة، تظهر الإشارة.',
        measured: `${waitingPayouts} طلب معلّق، أقدمهم ${hours} ساعة`,
        recommendation: 'راجع الطلبات من صفحة الصرف؛ كل طلب محتاج مراجعة بشرية قبل التنفيذ.',
        href: '/admin/withdrawals'
      });
    }

    if (pendingUploadsOld > 0) {
      insights.push({
        id: 'moderation-backlog',
        severity: pendingUploadsOld > 20 ? 'warning' : 'info',
        title: 'بوستات مستنية مراجعة أكتر من 48 ساعة',
        rule: 'لو فيه بوستات في حالة مسودة أقدم من 48 ساعة، تظهر الإشارة.',
        measured: `${pendingUploadsOld} بوست مستني`,
        recommendation: 'افتح صفحة مراجعة المحتوى وابدأ بالأقدم، لأن النشر بيتأخر على صاحبه.',
        href: '/admin/moderation'
      });
    }

    if (openReports > 20) {
      insights.push({
        id: 'reports-backlog',
        severity: 'warning',
        title: 'بلاغات مفتوحة كتير',
        rule: 'لو البلاغات المفتوحة عدّت 20، تظهر الإشارة.',
        measured: `${openReports} بلاغ مفتوح`,
        recommendation: 'راجع البلاغات من صفحة البلاغات؛ البلاغ القديم بيخلي المحتوى المخالف شغال.',
        href: '/admin/reports'
      });
    }

    if (staffWithout2fa > 0) {
      insights.push({
        id: 'staff-2fa',
        severity: 'critical',
        title: 'حسابات إدارية من غير مصادقة ثنائية',
        rule: 'أي حساب موظف نشط من غير 2FA يظهر هنا.',
        measured: `${staffWithout2fa} حساب`,
        recommendation: 'اطلب من صاحب الحساب يفعّل 2FA من صفحة الأمان؛ الحساب الإداري من غيرها ثغرة.',
        href: '/admin/roles'
      });
    }

    if (uploadsLastWeek >= 10 && uploadsThisWeek < uploadsLastWeek * 0.6) {
      insights.push({
        id: 'uploads-drop',
        severity: 'info',
        title: 'نشر المحتوى نزل',
        rule: 'لو بوستات آخر 7 أيام أقل من 60٪ من الأسبوع اللي قبله (وبإجمالي 10 على الأقل)، تظهر الإشارة.',
        measured: `${uploadsThisWeek} مقابل ${uploadsLastWeek}`,
        recommendation: 'راجع طابور المراجعة الأول، وشوف لو فيه مشكلة في الرفع من صفحة الوسائط.',
        href: '/admin/media'
      });
    }

    const order = { critical: 0, warning: 1, info: 2 } as const;
    insights.sort((a, b) => order[a.severity] - order[b.severity]);

    return ok({
      generatedAt: new Date().toISOString(),
      insights,
      checked: 7,
      measurements: {
        signupsThisWeek,
        signupsLastWeek,
        uploadsThisWeek,
        uploadsLastWeek,
        openTicketsOld,
        waitingPayouts,
        pendingUploadsOld,
        openReports,
        staffWithout2fa
      }
    });
  } catch (e) {
    return handleError(e);
  }
}
