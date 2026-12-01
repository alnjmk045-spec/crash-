import { getChipBalance } from '@/lib/chips';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getSettings } from '@/lib/settings';
import CasinoLobby from '@/components/casino/CasinoLobby';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Casino' };

export default async function CasinoLobbyPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  const settings = await getSettings().catch(() => null);

  if (settings?.casinoEnabled === false) redirect('/games');

  const dayStart = new Date(Date.now() - 24 * 3600 * 1000);
  const [recent, top] = me
    ? await Promise.all([
        prisma.casinoBet.findMany({
          where: { userId: me.id, status: 'SETTLED' },
          orderBy: { createdAt: 'desc' },
          take: 6,
          select: { id: true, game: true, betPoints: true, payoutPoints: true, multiplier: true }
        }),
        prisma.casinoBet.groupBy({
          by: ['userId'],
          where: { status: 'SETTLED', createdAt: { gte: dayStart } },
          _sum: { payoutPoints: true },
          orderBy: { _sum: { payoutPoints: 'desc' } },
          take: 5
        })
      ])
    : [[], []];

  const topUsers = await prisma.user.findMany({
    where: { id: { in: top.map((t) => t.userId) } },
    select: { id: true, username: true, profile: { select: { displayName: true } } }
  });
  const topMap = new Map(topUsers.map((u) => [u.id, u]));

  const enabled = settings?.gamesEnabled !== false;

  return (
    <CasinoLobby
      lang={lang}
      balance={me ? await getChipBalance(me.id) : null}
      enabled={enabled}
      recent={recent.map((r) => ({
        id: r.id,
        game: r.game,
        betPoints: r.betPoints,
        payoutPoints: r.payoutPoints,
        multiplier: r.multiplier
      }))}
      top={top.map((t) => ({
        id: t.userId,
        name: topMap.get(t.userId)?.profile?.displayName || topMap.get(t.userId)?.username || '—',
        points: t._sum.payoutPoints ?? 0
      }))}
    />
  );
}
