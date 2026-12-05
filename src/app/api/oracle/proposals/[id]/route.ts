import { z } from 'zod';
import { ok, handleError, readJson } from '@/lib/http';
import { oracleActor, requireOracleStaff } from '@/lib/oracle/guard';
import { decideProposal } from '@/lib/oracle/proposals';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  note: z.string().trim().max(500).optional().nullable()
});

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const actor = await oracleActor();
    await requireOracleStaff(actor);
    const body = schema.parse(await readJson(req));

    const proposal = await decideProposal({
      id: params.id,
      decision: body.decision,
      actor: { id: actor.user.id, isRoot: Boolean(actor.user.isRoot), role: actor.user.role },
      note: body.note ?? null
    });

    return ok({
      proposal,
      message: 'اتسجل القرار باسمك. الاقتراح نفسه مش بينفّذ أي حاجة — التنفيذ بيتم في صفحته الأصلية.'
    });
  } catch (e) {
    return handleError(e);
  }
}
