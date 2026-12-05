import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ApiError } from '@/lib/http';

/** Shared guard for the per-round endpoints: the caller's own live session for this game. */
export async function ownLiveSession(token: unknown, slug: string, type: 'MEMORY' | 'REACTION') {
  const user = await requireUser();
  if (typeof token !== 'string' || token.length < 10 || token.length > 100) {
    throw new ApiError(404, 'جلسة اللعبة غير موجودة', 'SESSION_NOT_FOUND');
  }
  const session = await prisma.gameSession.findUnique({ where: { token }, include: { game: true } });
  if (!session || session.userId !== user.id || session.game.slug !== slug || session.game.type !== type) {
    throw new ApiError(404, 'جلسة اللعبة غير موجودة', 'SESSION_NOT_FOUND');
  }
  if (session.status !== 'STARTED' || session.expiresAt < new Date()) {
    throw new ApiError(422, 'انتهت صلاحية جلسة اللعبة', 'SESSION_EXPIRED');
  }
  return { user, session };
}

export function gameSecret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error('AUTH_SECRET must be set to at least 32 characters');
  return s;
}
