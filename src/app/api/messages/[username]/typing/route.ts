import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { assertCanMessage, findPeer, setTyping, typingScope } from '@/lib/dm';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(_req: Request, { params }: { params: { username: string } }) {
  try {
    const me = await requireUser();
    await checkRateLimit(`dm-typing:${me.id}`, 60, 60);
    const peer = await findPeer(params.username);
    await assertCanMessage(me, peer);
    await setTyping(typingScope(me.id, peer.id), me.id);
    return ok({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
