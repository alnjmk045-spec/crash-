import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { handleError } from '@/lib/http';
import { statsForPartners } from '@/lib/partner/agents';
import { csvRow } from '@/lib/partner/csv';
import { buildXlsx } from '@/lib/xlsx';
import { partnerReportHtml } from '@/lib/partner/report-html';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The partner report as CSV. One row per partner with the numbers the desk
 * asks for, and a header row in the same order every time.
 */
export async function GET(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'users.read');

    const partners = await prisma.partner.findMany({
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 2000,
      select: {
        id: true,
        code: true,
        level: true,
        status: true,
        createdAt: true,
        user: { select: { id: true, username: true, email: true } },
        parent: { select: { code: true } }
      }
    });
    const stats = await statsForPartners(partners.map((p) => p.id));

    // Active members per partner, so the file matches what the screens show.
    const partnerUserIds = partners.map((p) => p.user.id);
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const activeRows = await prisma.user.groupBy({
      by: ['referredById'],
      where: { referredById: { in: partnerUserIds }, lastActiveAt: { gte: since } },
      _count: { _all: true }
    });
    const activeBy = new Map(activeRows.map((r) => [r.referredById ?? '', r._count._all]));

    const lines = [
      csvRow(['code', 'username', 'email', 'level', 'status', 'parent', 'created_at', 'clicks', 'signups', 'active_members', 'pending_points', 'paid_points'])
    ];
    for (const p of partners) {
      const s = stats.get(p.id);
      lines.push(
        csvRow([
          p.code,
          p.user.username,
          p.user.email,
          p.level,
          p.status,
          p.parent?.code ?? '',
          p.createdAt.toISOString(),
          s?.clicks ?? 0,
          s?.signups ?? 0,
          activeBy.get(p.id) ?? 0,
          s?.pendingPoints ?? 0,
          s?.paidPoints ?? 0
        ])
      );
    }

    const stamp = new Date().toISOString().slice(0, 10);
    const format = new URL(req.url).searchParams.get('format');

    if (format === 'print') {
      const html = partnerReportHtml(
        partners.map((p) => {
          const s = stats.get(p.id);
          return {
            code: p.code,
            username: p.user.username,
            email: p.user.email,
            level: p.level,
            status: p.status,
            parent: p.parent?.code ?? '',
            createdAt: p.createdAt.toISOString(),
            clicks: s?.clicks ?? 0,
            signups: s?.signups ?? 0,
            activeMembers: activeBy.get(p.user.id) ?? 0,
            pendingPoints: s?.pendingPoints ?? 0,
            paidPoints: s?.paidPoints ?? 0
          };
        })
      );
      return new Response(html, {
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }
      });
    }

    if (format === 'xlsx') {
      // The same rows, with numbers as numbers so Excel can sum a column.
      const rows: (string | number)[][] = [
        ['code', 'username', 'email', 'level', 'status', 'parent', 'created_at', 'clicks', 'signups', 'active_members', 'pending_points', 'paid_points']
      ];
      for (const p of partners) {
        const s = stats.get(p.id);
        rows.push([
          p.code,
          p.user.username,
          p.user.email,
          p.level,
          p.status,
          p.parent?.code ?? '',
          p.createdAt.toISOString(),
          s?.clicks ?? 0,
          s?.signups ?? 0,
          activeBy.get(p.id) ?? 0,
          s?.pendingPoints ?? 0,
          s?.paidPoints ?? 0
        ]);
      }
      const file = buildXlsx('الشركاء', rows);
      return new Response(file, {
        headers: {
          'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'content-disposition': `attachment; filename="partners-${stamp}.xlsx"`,
          'cache-control': 'no-store'
        }
      });
    }

    const csv = '\uFEFF' + lines.join('\n') + '\n';
    return new Response(csv, {
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="partners-${stamp}.csv"`,
        'cache-control': 'no-store'
      }
    });
  } catch (e) {
    return handleError(e);
  }
}
