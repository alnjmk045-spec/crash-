import { z } from 'zod';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { oracleActor, requireOracleStaff } from '@/lib/oracle/guard';
import { createProposal, isProposalKind, listProposals, PROPOSAL_KINDS } from '@/lib/oracle/proposals';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  kind: z.enum(PROPOSAL_KINDS),
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().min(10).max(4000),
  payload: z.record(z.unknown()).default({})
});

export async function GET(req: Request) {
  try {
    const actor = await oracleActor();
    await requireOracleStaff(actor);
    const url = new URL(req.url);
    const status = url.searchParams.get('status') || undefined;
    return ok({ proposals: await listProposals({ status }) });
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Record what the assistant recommends. This creates a pending proposal only:
 * it changes nothing on the platform until a human decides it elsewhere.
 */
export async function POST(req: Request) {
  try {
    const actor = await oracleActor();
    await requireOracleStaff(actor);
    const body = schema.parse(await readJson(req));
    if (!isProposalKind(body.kind)) throw new ApiError(400, 'نوع اقتراح غير معروف', 'ORACLE_PROPOSAL_KIND');

    const proposal = await createProposal({
      kind: body.kind,
      title: body.title,
      summary: body.summary,
      payload: body.payload,
      proposedBy: actor.user.id
    });

    return ok(
      {
        proposal,
        message: 'اتسجل اقتراح بانتظار موافقة الإدارة العليا. مفيش أي تغيير اتنفّذ على المنصة.'
      },
      { status: 201 }
    );
  } catch (e) {
    return handleError(e);
  }
}
