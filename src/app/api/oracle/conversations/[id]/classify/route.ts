import { ok, handleError } from '@/lib/http';
import { loadConversationFor, oracleActor, requireOracleStaff } from '@/lib/oracle/guard';
import { classifyTurns, recordAnalysis } from '@/lib/oracle/analyse';
import { toTurns } from '@/lib/oracle/conversations';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Classify a conversation as a complaint: category, severity, and why. */
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try {
    const actor = await oracleActor();
    await requireOracleStaff(actor, 'support.read');
    const { conversation, messages } = await loadConversationFor(actor, params.id);

    const result = classifyTurns(toTurns(messages));

    await recordAnalysis({
      kind: 'COMPLAINT_CLASSIFICATION',
      title: `تصنيف: ${conversation.title}`,
      subjectId: conversation.id,
      payload: result,
      createdBy: actor.user.id
    }).catch(() => null);

    return ok({ classification: result });
  } catch (e) {
    return handleError(e);
  }
}
