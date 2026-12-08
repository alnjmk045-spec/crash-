import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getCurrentUser, requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { audit } from '@/lib/audit';
import { getEntitlements } from '@/lib/entitlements';
import { partnerChain, partnerForUser, partnerStats, stopParticipation } from '@/lib/partners';
import { latestApplicationFor, submitApplication } from '@/lib/partner/applications';
import { acceptAgreement, agentPowersFor, networkWithStats } from '@/lib/partner/agents';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const applySchema = z.object({
  note: z.string().trim().max(300).optional().or(z.literal('')),
  parentCode: z.string().trim().max(40).optional().or(z.literal('')),
  // The version the page displayed. The server refuses anything else and
  // stamps its own copy, so a recorded acceptance always matches the text.
  termsVersion: z.string().trim().min(1).max(40),
  agreed: z.literal(true)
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
      const application = await latestApplicationFor(user.id);
      const inFlight = Boolean(application && (application.status === 'SUBMITTED' || application.status === 'UNDER_REVIEW'));
      return ok({
        partner: null,
        entitlements,
        // A member with an application in the queue sees its state instead of the form.
        canApply: !inFlight,
        application: application
          ? {
              id: application.id,
              status: application.status,
              note: application.note,
              parentCode: application.parentCode,
              termsVersion: application.termsVersion,
              decisionNote: application.decisionNote,
              createdAt: application.createdAt,
              reviewedAt: application.reviewedAt
            }
          : null,
        signedIn: true
      });
    }

    const [stats, commissions, chain, downline, network, powers] = await Promise.all([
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
      }),
      networkWithStats(partner.id),
      agentPowersFor(partner.id)
    ]);

    return ok({
      partner,
      entitlements,
      canApply: false,
      signedIn: true,
      stats,
      commissions,
      depthAbove: Math.max(0, chain.length - 1),
      network,
      powers,
      needsAgreement: Boolean(powers && !powers.acceptedAgreement),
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

const acceptSchema = z.object({
  action: z.literal('acceptAgreement'),
  agreed: z.literal(true)
});

/**
 * Applies to the partner program, or accepts the agreement on an account that
 * was created beneath another partner. Approval is a staff action either way.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const raw = await readJson(req);

    if (raw && typeof raw === 'object' && (raw as { action?: string }).action === 'acceptAgreement') {
      acceptSchema.parse(raw);
      const row = await acceptAgreement({ userId: user.id, ip: req.headers.get('x-forwarded-for') });
      await audit({
        actorId: user.id,
        action: 'PARTNER_REVIEW',
        targetType: 'partner_agreement',
        targetId: row.id,
        metadata: { event: 'agreement_accept' }
      });
      return ok({ accepted: true });
    }

    // Clause 9: a partner may stop their own participation at any time.
    if (raw && typeof raw === 'object' && (raw as { action?: string }).action === 'stopParticipation') {
      const row = await stopParticipation({ userId: user.id });
      await audit({
        actorId: user.id,
        action: 'PARTNER_REVIEW',
        targetType: 'partner',
        targetId: row.id,
        metadata: { event: 'self_withdraw' }
      });
      return ok({ status: row.status, withdrawnAt: row.withdrawnAt });
    }

    await checkRateLimit(`partner-apply:${user.id}`, 5, 24 * 60 * 60);
    const body = applySchema.parse(raw);
    // The application is written first; the Partner row is created when the
    // partner desk approves it (see /api/admin/partners action=review).
    const application = await submitApplication(user.id, {
      note: body.note || undefined,
      parentCode: body.parentCode || undefined,
      termsVersion: body.termsVersion
    });
    return ok(
      {
        application: {
          id: application.id,
          status: application.status,
          termsVersion: application.termsVersion,
          createdAt: application.createdAt
        }
      },
      { status: 201 }
    );
  } catch (e) {
    return handleError(e);
  }
}
