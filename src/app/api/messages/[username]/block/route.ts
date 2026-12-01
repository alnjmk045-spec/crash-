import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { findPeer } from '@/lib/dm';
import { z } from 'zod';

export const runtime = 'nodejs';

const schema = z.object({ block: z.boolean() });

export async function POST(req: Request, { params }: { params: { username: string } }) {
  try {
    const me = await requireUser();
    await checkRateLimit(`dm-block:${me.id}`, 30, 3600);
    const { block } = schema.parse(await readJson(req));
    const peer = await findPeer(params.username);
    if (peer.id === me.id) throw new ApiError(422, 'لا يمكنك حظر نفسك', 'DM_SELF');
    if (block) {
      await prisma.userBlock.upsert({
        where: { blockerId_blockedId: { blockerId: me.id, blockedId: peer.id } },
        create: { blockerId: me.id, blockedId: peer.id },
        update: {}
      });
    } else {
      await prisma.userBlock.deleteMany({ where: { blockerId: me.id, blockedId: peer.id } });
    }
    return ok({ blocked: block });
  } catch (e) {
    return handleError(e);
  }
}
