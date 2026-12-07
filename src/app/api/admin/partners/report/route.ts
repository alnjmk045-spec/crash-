import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { handleError } from '@/lib/http';
import { statsForPartners } from '@/lib/partner/agents';
import { csvRow } from '@/lib/partner/csv';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The partner report as CSV. One row per partner with the numbers the desk
 * asks for, and a header row in the same order every time.
 */
export async function GET() {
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
        user: { select: { username: true, email: true } },
        parent: { select: { code: true } }
      }
    });
    const stats = await statsForPartners(partners.map((p) => p.id));

    const lines = [
      csvRow(['code', 'username', 'email', 'level', 'status', 'parent', 'created_at', 'clicks', 'signups', 'pending_points', 'paid_points'])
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
          s?.pendingPoints ?? 0,
          s?.paidPoints ?? 0
        ])
      );
    }

    const csv = '\uFEFF' + lines.join('\n') + '\n';
    const stamp = new Date().toISOString().slice(0, 10);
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
