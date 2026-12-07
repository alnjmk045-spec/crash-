import { z } from 'zod';
import { prisma } from '@/lib/db';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import { partnerForUser } from '@/lib/partners';
import { disputesFor, openDispute } from '@/lib/partner/commission';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const postSchema = z.object({
  action: z.literal('dispute'),
  entryId: z.string().trim().min(1),
  reason: z.string().trim().min(5).max(500)
});

/** A partner's own commission rows and their disputes. */
export async function GET() {
  try {
    const user = await requireUser();
    const partner = await partnerForUser(user.id);
    if (!partner) return ok({ items: [], disputes: [] });

    const [items, disputes] = await Promise.all([
      prisma.commissionEntry.findMany({
        where: { partnerId: partner.id },
        orderBy: { createdAt: 'desc' },
        take: 60
      }),
      disputesFor(partner.id)
    ]);

    return ok({
      items: items.map((r) => ({
        id: r.id,
        level: r.level,
        basisPoints: r.basisPoints,
        rateBps: r.rateBps,
        amountPoints: r.amountPoints,
        status: r.status,
        createdAt: r.createdAt
      })),
      disputes: disputes.map((d) => ({
        id: d.id,
        entryId: d.entryId,
        reason: d.reason,
        status: d.status,
        createdAt: d.createdAt,
        resolutionNote: d.resolutionNote,
        amountPoints: d.entry.amountPoints
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Opens a dispute on one of the caller's own commission rows. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const partner = await partnerForUser(user.id);
    if (!partner) throw new ApiError(403, 'مفيش حساب شريك.', 'NOT_PARTNER');
    const body = postSchema.parse(await readJson(req));
    const dispute = await openDispute({
      partnerId: partner.id,
      entryId: body.entryId,
      userId: user.id,
      reason: body.reason
    });
    return ok({ id: dispute.id, status: dispute.status }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
