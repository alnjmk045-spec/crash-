import { ok, handleError, readJson, clientIp } from '@/lib/http';
import { checkRateLimit, ipKey } from '@/lib/rate-limit';
import { confirmVerification } from '@/lib/email-verify';
import { z } from 'zod';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    await checkRateLimit(`verify-confirm:${ipKey(clientIp(req))}`, 20, 3600);
    const { token } = z.object({ token: z.string().min(20).max(200) }).parse(await readJson(req));
    const r = await confirmVerification(token);
    return ok({ verified: true, username: r.username });
  } catch (e) {
    return handleError(e);
  }
}
