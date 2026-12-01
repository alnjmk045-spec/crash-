import { getChipBalance } from '@/lib/chips';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { CASINO_LIMITS, getOrCreateSeed } from '@/lib/casino';
import { getCatalogGame, CATEGORY_META } from '@/lib/casinoCatalog';
import { getSettings } from '@/lib/settings';
import { CasinoClient } from '@/components/casino/CasinoClient';
import GameArt from '@/components/casino/GameArt';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function CasinoGamePage({ params }: { params: { slug: string } }) {
  const game = getCatalogGame(params.slug);
  if (!game) notFound();

  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect(`/login?next=/casino/${params.slug}`);

  const settings = await getSettings().catch(() => null);
  if (settings?.casinoEnabled === false) redirect('/games');
  if (settings?.gamesEnabled === false) redirect('/games');

  const seed = await getOrCreateSeed(me.id);
  const cat = CATEGORY_META[game.category];

  return (
    <div className="casino-shell space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/casino" className="chip-btn">
          <span aria-hidden>←</span> {lang === 'ar' ? 'كل الألعاب' : 'All games'}
        </Link>
        <div className="flex items-center gap-3">
          <div className="h-14 w-14 overflow-hidden rounded-xl border border-white/10">
            <GameArt game={game} className="h-full w-full" />
          </div>
          <div>
            <h1 className="font-display text-xl font-black leading-tight text-white">
              {lang === 'ar' ? game.nameAr : game.nameEn}
            </h1>
            <p className="text-[11px] text-white/45">
              {game.provider} · {lang === 'ar' ? cat.ar : cat.en} · RTP {game.rtp} ·{' '}
              {game.volatility === 'high' ? (lang === 'ar' ? 'تقلب عالي' : 'High volatility') : game.volatility === 'low' ? (lang === 'ar' ? 'تقلب منخفض' : 'Low volatility') : (lang === 'ar' ? 'تقلب متوسط' : 'Medium volatility')}
            </p>
          </div>
        </div>
      </div>

      <CasinoClient
        game={game}
        initialBalance={await getChipBalance(me.id)}
        limits={CASINO_LIMITS}
        seedHash={seed.serverSeedHash}
        clientSeed={seed.clientSeed}
        lang={lang}
      />
    </div>
  );
}
