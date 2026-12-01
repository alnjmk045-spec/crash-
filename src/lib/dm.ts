import { prisma } from './db';
import { ApiError } from './http';

export const DM_MAX_LEN = 1000;
export const TYPING_TTL_MS = 6000;

export function typingScope(a: string, b: string) {
  return a < b ? `dm:${a}:${b}` : `dm:${b}:${a}`;
}

export async function setTyping(scope: string, userId: string) {
  const expiresAt = new Date(Date.now() + TYPING_TTL_MS);
  await prisma.chatTyping.upsert({
    where: { scope_userId: { scope, userId } },
    create: { scope, userId, expiresAt },
    update: { expiresAt }
  });
}

export async function isTyping(scope: string, userId: string): Promise<boolean> {
  const row = await prisma.chatTyping.findUnique({ where: { scope_userId: { scope, userId } } });
  return Boolean(row && row.expiresAt.getTime() > Date.now());
}

export async function findPeer(username: string) {
  const peer = await prisma.user.findUnique({
    where: { username },
    select: { id: true, username: true, status: true, profile: { select: { displayName: true, avatarUrl: true, dmEnabled: true } } }
  });
  if (!peer) throw new ApiError(404, 'المستخدم غير موجود', 'NOT_FOUND');
  return peer;
}

export async function isBlockedEitherWay(a: string, b: string): Promise<boolean> {
  const n = await prisma.userBlock.count({
    where: { OR: [{ blockerId: a, blockedId: b }, { blockerId: b, blockedId: a }] }
  });
  return n > 0;
}

/**
 * Both sides must be active accounts, neither may have blocked the other, and the
 * recipient must have chat turned on. The error never says which rule failed, so a
 * blocked user cannot tell they were blocked.
 */
export async function assertCanMessage(
  me: { id: string; status: string },
  peer: { id: string; status: string; profile: { dmEnabled: boolean } | null }
) {
  const denied = new ApiError(403, 'لا يمكن مراسلة هذا المستخدم', 'DM_NOT_ALLOWED');
  if (me.id === peer.id) throw new ApiError(422, 'لا يمكنك مراسلة نفسك', 'DM_SELF');
  if (me.status !== 'ACTIVE' || peer.status !== 'ACTIVE') throw denied;
  if (peer.profile && peer.profile.dmEnabled === false) throw denied;
  if (await isBlockedEitherWay(me.id, peer.id)) throw denied;
}
