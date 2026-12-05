import { z } from 'zod';
import { ok, handleError, readJson } from '@/lib/http';
import { loadConversationFor, oracleActor } from '@/lib/oracle/guard';
import { setConversationStatus } from '@/lib/oracle/conversations';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const actor = await oracleActor();
    const { conversation, messages } = await loadConversationFor(actor, params.id);
    return ok({ conversation, messages });
  } catch (e) {
    return handleError(e);
  }
}

const patchSchema = z.object({ status: z.enum(['OPEN', 'CLOSED']) });

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const actor = await oracleActor();
    const { conversation } = await loadConversationFor(actor, params.id);
    const body = patchSchema.parse(await readJson(req));
    const updated = await setConversationStatus(conversation.id, body.status);
    return ok({ conversation: updated });
  } catch (e) {
    return handleError(e);
  }
}
