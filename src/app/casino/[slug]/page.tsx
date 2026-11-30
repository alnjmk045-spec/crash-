import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { CASINO_GAMES, CASINO_LIMITS, getOrCreateSeed } from '@/lib/casino';
import { getSettings } from '@/lib/settings';
import { CasinoClient } from '@/components/casino/CasinoClient';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function CasinoGamePage({ params }: { params: { slug: string } }) {
  const game = CASINO_GAMES.find((g) => g.slug === params.slug);
  if (!game) notFound();

  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect(`/login?next=/casino/${params.slug}`);

  const settings = await getSettings().catch(() => null);
  if (settings?.casinoEnabled === false) redirect('/games');
  if (settings?.gamesEnabled === false) redirect('/games');

  const seed = await getOrCreateSeed(me.id);

  return (
    <div className="casino-shell space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/casino" className="chip-btn">
          <span aria-hidden>←</span> {lang === 'ar' ? 'كل الألعاب' : 'All games'}
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-2xl">{game.icon}</span>
          <div>
            <h1 className="font-display text-xl font-black leading-tight text-white">
              {lang === 'ar' ? game.titleAr : game.titleEn}
            </h1>
            <p className="text-[11px] text-white/45">
              {lang === 'ar' ? game.taglineAr : game.taglineEn} · RTP {game.rtp}
            </p>
          </div>
        </div>
      </div>

      <CasinoClient
        game={game.kind}
        initialBalance={me.pointsBalance}
        limits={CASINO_LIMITS}
        seedHash={seed.serverSeedHash}
        clientSeed={seed.clientSeed}
      />
    </div>
  );
}
