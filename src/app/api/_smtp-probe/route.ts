import { connect } from 'node:net';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Temporary probe: does this deployment's runtime get out to an SMTP port at all?
 *
 * A mailer built on SMTP is worth nothing if the platform blocks 587/465 on
 * outbound connections, and that cannot be checked from outside. This opens a
 * socket, reads the server's greeting, and closes. No credentials, no message.
 */
function banner(host: string, port: number, timeoutMs = 8000): Promise<{ port: number; ok: boolean; line?: string; error?: string }> {
  return new Promise((resolve) => {
    const socket = connect({ host, port });
    let done = false;
    const finish = (v: { port: number; ok: boolean; line?: string; error?: string }) => {
      if (done) return;
      done = true;
      socket.destroy();
      resolve(v);
    };
    socket.setTimeout(timeoutMs);
    socket.once('data', (buf) => finish({ port, ok: true, line: buf.toString('utf8').slice(0, 120).trim() }));
    socket.once('timeout', () => finish({ port, ok: false, error: 'timeout' }));
    socket.once('error', (e) => finish({ port, ok: false, error: e.message }));
  });
}

export async function GET() {
  const results = await Promise.all([banner('smtp.gmail.com', 587), banner('smtp.gmail.com', 465)]);
  return Response.json({ host: 'smtp.gmail.com', results });
}
