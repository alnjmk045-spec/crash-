import { prisma } from './db';

/**
 * Every new account follows the platform owner automatically.
 *
 * This is what makes the owner's follower count grow on its own: the moment a
 * person joins, they are part of the owner's audience. It is idempotent, it
 * never blocks a signup, and it silently does nothing if there is no root
 * account yet (fresh install) or if the new account *is* the owner.
 */
export async function followPlatformOwner(userId: string): Promise<boolean> {
  try {
    const owner = await prisma.user.findFirst({
      where: { isRoot: true, status: 'ACTIVE' },
      select: { id: true },
      orderBy: { createdAt: 'asc' }
    });
    if (!owner || owner.id === userId) return false;

    await prisma.follow.create({
      data: { followerId: userId, followingId: owner.id }
    });
    return true;
  } catch {
    // Unique violation (already follows) or any transient failure — a signup
    // must never fail because of this.
    return false;
  }
}

/**
 * Backfill: make every existing account that is not yet following the owner
 * follow them. Returns how many new follow rows were created.
 */
export async function backfillOwnerFollowers(): Promise<number> {
  const owner = await prisma.user.findFirst({
    where: { isRoot: true },
    select: { id: true },
    orderBy: { createdAt: 'asc' }
  });
  if (!owner) return 0;

  const users = await prisma.user.findMany({
    where: { id: { not: owner.id }, status: 'ACTIVE' },
    select: { id: true }
  });

  let created = 0;
  for (const u of users) {
    try {
      await prisma.follow.create({ data: { followerId: u.id, followingId: owner.id } });
      created++;
    } catch {
      /* already follows */
    }
  }
  return created;
}
