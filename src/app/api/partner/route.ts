import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getCurrentUser, requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { getEntitlements } from '@/lib/entitlements';
import { applyAsPartner, partnerChain, partnerForUser, partnerStats } from '@/lib/partners';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const applySchema = z.object({
  note: z.string().trim().max(300).optional().or(z.literal('')),
  parentCode: z.string().trim().max(40).optional().or(z.literal(''))
});

/**
 * My partner account: status, link, numbers and the last commissions.
 * Anonymous visitors get the same shape with partner:null so the page can show
 * the pitch and a sign-in button instead of an error.
 */
export async function GET() {
  try {
    const user = await getCurrentUser().catch(() => null);
    if (!user) return ok({ partner: null, entitlements: null, canApply: false, signedIn: false });

    const partner = await partnerForUser(user.id);
    const entitlements = await getEntitlements(user.id);

    if (!partner) {
      return ok({ partner: null, entitlements, canApply: true, signedIn: true });
    }

    const [stats, commissions, chain, downline] = await Promise.all([
      partnerStats(partner.id),
      prisma.commissionEntry.findMany({
        where: { partnerId: partner.id },
        orderBy: { createdAt: 'desc' },
        take: 30
      }),
      partnerChain(partner.id),
      prisma.partner.findMany({
        where: { parentId: partner.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: { user: { select: { username: true } } }
      })
    ]);

    return ok({
      partner,
      entitlements,
      canApply: false,
      signedIn: true,
      stats,
      commissions,
      depthAbove: Math.max(0, chain.length - 1),
      downline: downline.map((d) => ({
        id: d.id,
        username: d.user.username,
        level: d.level,
        status: d.status,
        createdAt: d.createdAt
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Applies to the partner program. Approval is a staff action. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`partner-apply:${user.id}`, 5, 24 * 60 * 60);
    const body = applySchema.parse(await readJson(req));
    const partner = await applyAsPartner(user.id, {
      note: body.note || undefined,
      parentCode: body.parentCode || undefined
    });
    return ok({ partner: { id: partner.id, code: partner.code, status: partner.status, level: partner.level } }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
