import { z } from 'zod';
import { ok, handleError, readJson } from '@/lib/http';
import { loadConversationFor, oracleActor } from '@/lib/oracle/guard';
import { handOffConversation } from '@/lib/oracle/handoff';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ note: z.string().trim().max(300).optional().nullable() });

/**
 * Open a real support ticket from this conversation. Explicit, idempotent, and
 * always attributed to the signed-in person who clicked it.
 */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const actor = await oracleActor();
    const { conversation } = await loadConversationFor(actor, params.id);
    const body = schema.parse(await readJson(req).catch(() => ({})));

    const result = await handOffConversation({
      conversationId: conversation.id,
      actor: { id: actor.user.id, username: actor.user.username },
      note: body.note ?? null
    });

    return ok({
      ...result,
      message: result.alreadyOpen
        ? 'المحادثة كانت محوّلة بالفعل — نفس التذكرة.'
        : 'اتفتحت تذكرة حقيقية وفيها نص المحادثة كامل. المساعد لم ينفّذ أي إجراء على الحساب.'
    });
  } catch (e) {
    return handleError(e);
  }
}
