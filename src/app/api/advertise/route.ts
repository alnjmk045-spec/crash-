import { prisma } from '@/lib/db';
import { ok, handleError, readJson, clientIp, fail } from '@/lib/http';
import { checkRateLimit, ipKey } from '@/lib/rate-limit';
import { adRequestSchema } from '@/lib/ad-requests';
import { alertAdmins } from '@/lib/admin-alerts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Public: a business asks to advertise. No account needed; payment is arranged with the owner. */
export async function POST(req: Request) {
  try {
    const ip = clientIp(req);
    await checkRateLimit(`advertise:${ipKey(ip)}`, 5, 3600);
    const body = adRequestSchema.parse(await readJson(req));
    const row = await prisma.adRequest.create({
      data: {
        business: body.business,
        contactName: body.contactName,
        contactPhone: body.contactPhone,
        contactEmail: body.contactEmail || null,
        title: body.title,
        body: body.body,
        imageUrl: body.imageUrl || null,
        linkUrl: body.linkUrl,
        budgetEgp: body.budgetEgp,
        days: body.days
      }
    });
    await alertAdmins({
      kind: 'CAMPAIGN',
      title: `طلب إعلان جديد: ${body.business}`,
      body: `${body.title} — ميزانية ${body.budgetEgp} جنيه / ${body.days} يوم`,
      link: '/admin/ad-requests',
      permission: 'ads.review'
    }).catch(() => null);
    return ok({ id: row.id, status: row.status }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

export async function GET() {
  return fail(405, 'غير متاح', 'METHOD_NOT_ALLOWED');
}
