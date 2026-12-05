import { requireStaff } from '@/lib/auth';
import { permissionsFor, requirePermission } from '@/lib/rbac';
import { handleError } from '@/lib/http';
import { collectScreen } from '@/lib/command/collect';
import { parseRange } from '@/lib/command/range';
import { isFlagEnabled } from '@/lib/command/flags';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Server-Sent Events feed for the COMMAND CENTER.
 *
 * Vercel serverless functions cannot hold a WebSocket, so the live channel is
 * SSE: the server pushes a fresh snapshot every TICK_MS and closes after
 * MAX_STREAM_MS, and the browser's EventSource reconnects on its own. That
 * keeps the function inside its execution budget without the client noticing.
 */
const TICK_MS = 5_000;
const MAX_STREAM_MS = 45_000;

export async function GET(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');

    if (!(await isFlagEnabled('command.sse'))) {
      return new Response(JSON.stringify({ ok: false, error: { message: 'البث المباشر متوقف من مفاتيح الميزات', code: 'SSE_DISABLED' } }), {
        status: 409,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
      });
    }

    const permissions = await permissionsFor(actor);
    const isRoot = Boolean(actor.isRoot || actor.role === 'ROOT_ADMIN');
    const range = parseRange(new URL(req.url).searchParams.get('range'));
    const encoder = new TextEncoder();
    const startedAt = Date.now();

    const stream = new ReadableStream({
      async start(controller) {
        let closed = false;
        const close = () => {
          if (closed) return;
          closed = true;
          try {
            controller.close();
          } catch {
            /* already closed */
          }
        };
        const send = (event: string, data: unknown) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
          } catch {
            close();
          }
        };

        // Self-scheduling instead of setInterval: a slow aggregation must never
        // stack a second tick on top of the first.
        const loop = async () => {
          if (closed) return;
          if (Date.now() - startedAt > MAX_STREAM_MS) {
            send('bye', { reason: 'reconnect' });
            close();
            return;
          }
          try {
            const overview = await collectScreen('overview', { range, now: new Date(), permissions, isRoot, timeoutMs: TICK_MS * 2 });
            send('snapshot', { at: new Date().toISOString(), overview });
          } catch (e) {
            send('error', { message: e instanceof Error ? e.message : 'stream error' });
          }
          if (closed) return;
          setTimeout(loop, TICK_MS);
        };

        req.signal.addEventListener('abort', close);
        await loop();
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no'
      }
    });
  } catch (e) {
    return handleError(e);
  }
}
