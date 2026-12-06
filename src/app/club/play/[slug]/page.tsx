import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { findClubGame } from '@/lib/club/catalog';
import { getClubAccount } from '@/lib/club/auth';
import { prisma } from '@/lib/db';
import { CLUB_MONEY } from '@/lib/club/money';
import { PlayClient } from '@/components/club/PlayClient';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const g = findClubGame(params.slug);
  return { title: g ? g.titleEn : 'Game' };
}

export default async function ClubPlayPage({ params }: { params: { slug: string } }) {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const g = findClubGame(params.slug);
  if (!g) notFound();

  const setting = await prisma.clubGameSetting.findUnique({ where: { slug: g.slug } }).catch(() => null);
  const account = await getClubAccount().catch(() => null);

  let balance = 0;
  // The club's own unit is the pound: the stake limits, the chip buttons and
  // the result line all read from this. A signed-in account's stored currency
  // still wins below, so a club account opened in another unit shows its own.
  let currency = 'EGP';
  let history: { id: string; stake: number; payout: number; multiplier: number; outcome: Record<string, unknown>; createdAt: string }[] = [];

  if (account) {
    const [wallet, rounds] = await Promise.all([
      prisma.clubWallet.findUnique({ where: { accountId: account.id } }),
      prisma.clubGameRound.findMany({
        where: { accountId: account.id, game: g.game, status: 'SETTLED' },
        orderBy: { createdAt: 'desc' },
        take: 20
      })
    ]);
    balance = wallet?.balance ?? 0;
    currency = wallet?.currency ?? account.currency;
    history = rounds.map((r) => ({
      id: r.id,
      stake: r.stake,
      payout: r.payout,
      multiplier: r.multiplier,
      outcome: (r.outcome ?? {}) as Record<string, unknown>,
      createdAt: r.createdAt.toISOString()
    }));
  }

  return (
    <PlayClient
      lang={lang}
      signedIn={Boolean(account)}
      balance={balance}
      currency={currency}
      history={history}
      game={{
        slug: g.slug,
        game: g.game,
        title: ar ? g.titleAr : g.titleEn,
        tagline: ar ? g.taglineAr : g.taglineEn,
        icon: g.icon,
        rtp: g.rtp,
        category: g.category,
        rules: ar ? g.rulesAr : g.rulesEn,
        minBet: setting?.minBet ?? CLUB_MONEY.MIN_BET,
        maxBet: setting?.maxBet ?? CLUB_MONEY.MAX_BET,
        enabled: setting?.enabled ?? true,
        demoEnabled: setting?.demoEnabled ?? true
      }}
    />
  );
}
