import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { audit } from '@/lib/audit';
import { agentPowersFor, createSubAgent, networkFor, setChildStatus } from '@/lib/partner/agents';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const LEVELS = ['DIRECTOR', 'MANAGER', 'AGENT', 'MASTER_AGENT', 'SENIOR_AGENT', 'SUB_AGENT'] as const;

const createSchema = z.object({
  action: z.literal('create'),
  username: z.string().trim().min(3).max(40),
  level: z.enum(LEVELS),
  note: z.string().trim().max(300).optional().or(z.literal(''))
});

const statusSchema = z.object({
  action: z.literal('status'),
  id: z.string().trim().min(1),
  status: z.enum(['SUSPENDED', 'ACTIVE']),
  reason: z.string().trim().max(200).optional().or(z.literal(''))
});

const bodySchema = z.discriminatedUnion('action', [createSchema, statusSchema]);

/** My network and what I may do with it. */
export async function GET() {
  try {
    const user = await requireUser();
    const partner = await prisma.partner.findUnique({
      where: { userId: user.id },
      select: { id: true }
    });
    if (!partner) return ok({ network: [], powers: null });

    const [network, powers] = await Promise.all([networkFor(partner.id), agentPowersFor(partner.id)]);
    return ok({ network, powers });
  } catch (e) {
    return handleError(e);
  }
}

/** Creates a sub-agent (lands as APPLIED) or suspends/reactivates a direct child. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = bodySchema.parse(await readJson(req));

    if (body.action === 'create') {
      await checkRateLimit(`partner-agent-create:${user.id}`, 10, 24 * 60 * 60);
      const result = await createSubAgent({
        actorUserId: user.id,
        username: body.username,
        level: body.level,
        note: body.note || undefined
      });
      await audit({
        actorId: user.id,
        action: 'PARTNER_REVIEW',
        targetType: 'partner',
        targetId: result.partner.id,
        metadata: { event: 'agent_create', username: result.username, level: result.partner.level, status: result.partner.status }
      });
      return ok(
        {
          partner: {
            id: result.partner.id,
            code: result.partner.code,
            level: result.partner.level,
            status: result.partner.status
          },
          username: result.username
        },
        { status: 201 }
      );
    }

    const row = await setChildStatus({
      actorUserId: user.id,
      childId: body.id,
      status: body.status,
      reason: body.reason || undefined
    });
    await audit({
      actorId: user.id,
      action: 'PARTNER_REVIEW',
      targetType: 'partner',
      targetId: row.id,
      metadata: { event: 'agent_status', status: row.status }
    });
    return ok({ id: row.id, status: row.status });
  } catch (e) {
    return handleError(e);
  }
}
