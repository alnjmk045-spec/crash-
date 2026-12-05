import { z } from 'zod';
import { ok, handleError, readJson } from '@/lib/http';
import { loadConversationFor, oracleActor } from '@/lib/oracle/guard';
import { addFeedback } from '@/lib/oracle/conversations';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  rating: z.number().int().min(1).max(5),
  note: z.string().trim().max(500).optional().nullable(),
  messageId: z.string().trim().max(64).optional().nullable()
});

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const actor = await oracleActor();
    const { conversation } = await loadConversationFor(actor, params.id);
    const body = schema.parse(await readJson(req));

    const saved = await addFeedback({
      conversationId: conversation.id,
      rating: body.rating,
      note: body.note ?? null,
      userId: actor.user.id,
      messageId: body.messageId ?? null
    });

    return ok({ feedback: saved });
  } catch (e) {
    return handleError(e);
  }
}
