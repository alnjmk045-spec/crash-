import { ok, handleError } from '@/lib/http';
import { loadConversationFor, oracleActor, requireOracleStaff } from '@/lib/oracle/guard';
import { summariseConversation } from '@/lib/oracle/summarise';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try {
    const actor = await oracleActor();
    await requireOracleStaff(actor, 'support.read');
    const { conversation } = await loadConversationFor(actor, params.id);
    const summary = await summariseConversation({ conversationId: conversation.id, createdBy: actor.user.id });
    return ok({ summary });
  } catch (e) {
    return handleError(e);
  }
}
