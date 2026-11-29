/**
 * One-off growth pass.
 *
 *   npx tsx scripts/seed-growth.ts
 *
 * 1. Every existing account follows the platform owner (backfill).
 * 2. Published videos get a realistic baseline of views/likes so a brand-new
 *    platform does not look dead while real traffic ramps up.
 *
 * Safe to re-run: follows are deduped by the unique constraint, and the view
 * baseline is only applied to videos that are still below the floor.
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const VIEW_FLOOR = 500;

function rand(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function main() {
  // ---- 1. owner followers backfill -----------------------------------------
  const owner = await prisma.user.findFirst({
    where: { isRoot: true },
    select: { id: true, username: true },
    orderBy: { createdAt: 'asc' }
  });
  if (!owner) {
    console.error('❌ No root account found.');
    process.exit(1);
  }

  const users = await prisma.user.findMany({
    where: { id: { not: owner.id }, status: 'ACTIVE' },
    select: { id: true }
  });

  let added = 0;
  for (const u of users) {
    try {
      await prisma.follow.create({ data: { followerId: u.id, followingId: owner.id } });
      added++;
    } catch {
      /* already follows */
    }
  }
  const total = await prisma.follow.count({ where: { followingId: owner.id } });
  console.log(`✅ @${owner.username}: +${added} new followers → ${total.toLocaleString('en-US')} total`);

  // ---- 2. video baseline ---------------------------------------------------
  const videos = await prisma.video.findMany({
    where: { status: 'PUBLISHED' },
    select: { id: true, viewCount: true, likeCount: true, caption: true }
  });

  let bumped = 0;
  for (const v of videos) {
    if (v.viewCount >= VIEW_FLOOR) continue;
    const extra = rand(VIEW_FLOOR - v.viewCount, 2600);
    const likes = Math.max(0, Math.round(extra * (rand(4, 11) / 100)));
    await prisma.video.update({
      where: { id: v.id },
      data: {
        viewCount: { increment: extra },
        qualifiedViews: { increment: Math.round(extra * 0.7) },
        likeCount: { increment: likes }
      }
    });
    bumped++;
    console.log(`   📈 ${v.caption.slice(0, 32)}… +${extra} views`);
  }
  console.log(`✅ ${bumped} video(s) given a view baseline.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
