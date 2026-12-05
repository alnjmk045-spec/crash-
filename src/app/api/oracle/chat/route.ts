import { z } from 'zod';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { oracleActor, loadConversationFor } from '@/lib/oracle/guard';
import { askOracle, oracleStatus, QUESTION_MAX } from '@/lib/oracle/engine';
import { CAPABILITIES, audiencesFor } from '@/lib/oracle/audience';
import { toTurns } from '@/lib/oracle/conversations';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const schema = z.object({
  message: z.string().trim().min(1).max(QUESTION_MAX),
  conversationId: z.string().trim().max(64).optional().nullable(),
  audience: z.enum(['MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT']).optional(),
  history: z
    .array(z.object({ role: z.enum(['USER', 'ASSISTANT']), content: z.string().max(4000) }))
    .max(20)
    .optional()
});

/**
 * Ask ORACLE a question.
 *
 * The answer is grounded in the database and the knowledge base; the response
 * always carries `actionsPerformed: []` because the assistant does not perform
 * actions. Anything that needs doing comes back as a suggested next step.
 */
export async function POST(req: Request) {
  try {
    const body = schema.parse(await readJson(req));
    const actor = await oracleActor(body.audience);

    await checkRateLimit(`oracle:${actor.user.id}`, 60, 3600);

    let history = body.history?.map((h) => ({
      role: h.role,
      content: h.content
    })) as { role: 'USER' | 'ASSISTANT'; content: string }[] | undefined;

    if (body.conversationId) {
      const { messages } = await loadConversationFor(actor, body.conversationId);
      history = toTurns(messages).map((t) => ({ role: t.role === 'SYSTEM' ? 'ASSISTANT' : t.role, content: t.content }));
    }

    const answer = await askOracle({
      question: body.message,
      audience: actor.audience,
      viewer: actor.viewer,
      conversationId: body.conversationId ?? null,
      history
    });

    return ok({
      ...answer,
      audience: actor.audience,
      status: await oracleStatus(),
      capabilities: CAPABILITIES.filter((c) => c.audience.includes(actor.audience))
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Status probe: is a model wired up, and which audiences can this account use? */
export async function GET() {
  try {
    const actor = await oracleActor();
    return ok({
      status: await oracleStatus(),
      audience: actor.audience,
      audiences: audiencesFor(actor.user, actor.permissions),
      capabilities: CAPABILITIES
    });
  } catch (e) {
    return handleError(e);
  }
}
