import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { ok, handleError, readJson } from '@/lib/http';
import { getOrCreateSeed, rotateSeed, setClientSeed, sha256 } from '@/lib/casino';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  action: z.enum(['rotate', 'client']),
  clientSeed: z.string().max(64).optional()
});

export async function GET() {
  try {
    const user = await requireUser();
    const seed = await getOrCreateSeed(user.id);
    return ok({
      serverSeedHash: seed.serverSeedHash,
      clientSeed: seed.clientSeed,
      nonce: seed.nonce,
      previousSeed: seed.previousSeed,
      previousHash: seed.previousHash,
      rotatedAt: seed.rotatedAt
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`casino-seed:${user.id}`, 10, 3600);
    const body = schema.parse(await readJson(req));
    if (body.action === 'rotate') {
      const seed = await rotateSeed(user.id);
      return ok({
        serverSeed: seed.serverSeed,
        serverSeedHash: seed.serverSeedHash,
        previousSeed: seed.previousSeed,
        previousHash: seed.previousHash,
        clientSeed: seed.clientSeed,
        nonce: seed.nonce
      });
    }
    const seed = await setClientSeed(user.id, body.clientSeed ?? '');
    return ok({ clientSeed: seed.clientSeed, serverSeedHash: seed.serverSeedHash, nonce: seed.nonce });
  } catch (e) {
    return handleError(e);
  }
}

/** Public verification helper: hash(serverSeed) must equal serverSeedHash. */
export async function PUT(req: Request) {
  try {
    const { serverSeed } = (await readJson(req)) as { serverSeed?: string };
    return ok({ hash: sha256(String(serverSeed ?? '')) });
  } catch (e) {
    return handleError(e);
  }
}
