import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { handleError, ok } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';
import { storageConfigured } from '@/lib/storage';
import { emailConfigured } from '@/lib/email';
import { loadAiConfig } from '@/lib/aiConfig';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type ServiceState = 'ok' | 'warn' | 'down' | 'manual';

/**
 * FORTRESS STATUS (directive section 9): the state of every service the
 * platform depends on. Each light comes from a real check performed on this
 * request — nothing is a hardcoded green.
 */
export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.read');

    const now = new Date();
    let dbOk = true;
    let dbMs = 0;
    try {
      const t0 = Date.now();
      await prisma.$queryRaw`SELECT 1`;
      dbMs = Date.now() - t0;
    } catch {
      dbOk = false;
    }

    const ai = await loadAiConfig().catch(() => null);
    const [activeMaintenance, upcoming, payouts, tickets, drafts, reports, verifications, pushSubs] = await Promise.all([
      prisma.maintenanceWindow.findMany({ where: { startsAt: { lte: now }, endsAt: { gte: now } }, orderBy: { endsAt: 'asc' } }),
      prisma.maintenanceWindow.findMany({ where: { startsAt: { gt: now } }, orderBy: { startsAt: 'asc' }, take: 5 }),
      prisma.payout.count({ where: { status: { in: ['REQUESTED', 'APPROVED', 'PROCESSING'] } } }),
      prisma.supportTicket.count({ where: { status: 'OPEN' } }),
      prisma.video.count({ where: { status: 'DRAFT' } }),
      prisma.report.count({ where: { status: 'OPEN' } }),
      prisma.verificationRequest.count({ where: { status: 'PENDING' } }),
      prisma.pushSubscription.count()
    ]);

    const services: { key: string; label: string; status: ServiceState; detail: string; href?: string }[] = [
      {
        key: 'database',
        label: 'قاعدة البيانات',
        status: dbOk ? (dbMs > 500 ? 'warn' : 'ok') : 'down',
        detail: dbOk ? `استعلام اختباري في ${dbMs}ms` : 'الاستعلام الاختباري فشل',
        href: '/admin/database'
      },
      {
        key: 'storage',
        label: 'تخزين الوسائط',
        status: storageConfigured() ? 'ok' : 'warn',
        detail: storageConfigured() ? 'مفاتيح التخزين موجودة' : 'مفيش مفاتيح تخزين — الرفع متوقف',
        href: '/admin/media'
      },
      {
        key: 'email',
        label: 'البريد',
        status: emailConfigured() ? 'ok' : 'warn',
        detail: emailConfigured() ? 'مزوّد البريد متظبط' : 'مفيش مزوّد بريد — رسائل الاستعادة مش هتتبعت',
        href: '/admin/integrations'
      },
      {
        key: 'ai',
        label: 'الذكاء الاصطناعي',
        status: ai && ai.source !== 'none' ? 'ok' : 'warn',
        detail: ai && ai.source !== 'none' ? `${ai.label} · ${ai.model} · المصدر: ${ai.source === 'database' ? 'قاعدة البيانات' : 'متغيّرات البيئة'}` : 'مفيش مفتاح — أدوات الذكاء الاصطناعي معطّلة',
        href: '/admin/ai'
      },
      {
        key: 'push',
        label: 'إشعارات المتصفح',
        status: process.env.VAPID_PUBLIC_KEY || pushSubs > 0 ? 'ok' : 'warn',
        detail: pushSubs > 0 ? `${pushSubs} جهاز مشترك` : process.env.VAPID_PUBLIC_KEY ? 'مفاتيح موجودة، مفيش أجهزة مشتركة' : 'مفيش مفاتيح ولا أجهزة مشتركة',
        href: '/admin/notifications'
      },
      {
        key: 'payments',
        label: 'المدفوعات',
        status: 'manual',
        detail: 'السحب بيتم يدوي بمراجعة بشرية — مفيش بوابة دفع آلية في المنصة',
        href: '/admin/withdrawals'
      }
    ];

    return ok({
      checkedAt: now.toISOString(),
      services,
      maintenance: {
        active: activeMaintenance.map((w) => ({ id: w.id, scope: w.scope, note: w.note, endsAt: w.endsAt.toISOString() })),
        upcoming: upcoming.map((w) => ({ id: w.id, scope: w.scope, note: w.note, startsAt: w.startsAt.toISOString(), endsAt: w.endsAt.toISOString() }))
      },
      queues: { payouts, tickets, drafts, reports, verifications }
    });
  } catch (e) {
    return handleError(e);
  }
}
