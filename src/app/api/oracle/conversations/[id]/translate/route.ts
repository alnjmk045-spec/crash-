import { z } from 'zod';
import { ok, handleError, readJson } from '@/lib/http';
import { loadConversationFor, oracleActor, requireOracleStaff } from '@/lib/oracle/guard';
import { translateConversation, TRANSLATION_TARGETS } from '@/lib/oracle/translate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const schema = z.object({ target: z.enum(['en', 'ar']) });

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const actor = await oracleActor();
    await requireOracleStaff(actor, 'support.read');
    const body = schema.parse(await readJson(req));
    const { conversation } = await loadConversationFor(actor, params.id);
    const result = await translateConversation({
      conversationId: conversation.id,
      target: body.target,
      createdBy: actor.user.id
    });
    return ok({ ...result, targets: TRANSLATION_TARGETS });
  } catch (e) {
    return handleError(e);
  }
}
