import { prisma } from '@/lib/db';
import { ok, handleError } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const select = {
  id: true,
  titleAr: true,
  titleEn: true,
  description: true,
  perkAr: true,
  imageUrl: true,
  linkUrl: true,
  linkLabelAr: true,
  linkLabelEn: true,
  startsAt: true,
  endsAt: true
} as const;

export async function GET() {
  try {
    const now = new Date();
    const soon = new Date(now.getTime() + 7 * 24 * 3600_000);
    const [live, upcoming] = await Promise.all([
      prisma.offer.findMany({
        where: { active: true, startsAt: { lte: now }, endsAt: { gt: now } },
        orderBy: { endsAt: 'asc' },
        select
      }),
      prisma.offer.findMany({
        where: { active: true, startsAt: { gt: now, lte: soon } },
        orderBy: { startsAt: 'asc' },
        take: 10,
        select
      })
    ]);
    return ok({ live, upcoming, serverTime: now.toISOString() });
  } catch (e) {
    return handleError(e);
  }
}
