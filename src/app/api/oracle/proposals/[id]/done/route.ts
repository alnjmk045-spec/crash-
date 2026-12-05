import { z } from 'zod';
import { ok, handleError, readJson } from '@/lib/http';
import { oracleActor, requireOracleStaff } from '@/lib/oracle/guard';
import { markProposalDone } from '@/lib/oracle/proposals';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  note: z.string().trim().min(5).max(500),
  reference: z.string().trim().max(120).optional().nullable()
});

/**
 * Record that the real change now exists. This is the only way a proposal can
 * read as done, and for money proposals the referenced row is checked first.
 */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const actor = await oracleActor();
    await requireOracleStaff(actor);
    const body = schema.parse(await readJson(req));

    const result = await markProposalDone({
      id: params.id,
      actor: { id: actor.user.id, isRoot: Boolean(actor.user.isRoot), role: actor.user.role },
      note: body.note,
      reference: body.reference ?? null
    });

    return ok({
      proposal: result,
      message: result.verifiedAgainst
        ? `اتسجل التنفيذ بعد التأكد من ${result.verifiedAgainst}.`
        : 'اتسجل التنفيذ بمرجعك. المساعد نفسه لم ينفّذ أي حاجة.'
    });
  } catch (e) {
    return handleError(e);
  }
}
