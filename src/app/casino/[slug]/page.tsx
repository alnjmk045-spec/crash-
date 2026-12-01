import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { CASINO_LIMITS, getOrCreateSeed } from '@/lib/casino';
import { getChipBalance } from '@/lib/chips';
import { getSettings } from '@/lib/settings';
import { findGame } from '@/lib/games/registry';
import { CasinoClient } from '@/components/casino/CasinoClient';
import { OriginalsClient } from '@/components/casino/OriginalsClient';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/** Games that already have a bespoke board inside CasinoClient. */
const CLASSIC_BOARDS = new Set(['slots', 'european-roulette', 'blackjack', 'crash', 'plinko', 'dice']);

export default async function CasinoGamePage({ params }: { params: { slug: string } }) {
  const game = findGame(params.slug);
  if (!game || game.mode !== 'casino') notFound();

  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect(`/login?next=/casino/${params.slug}`);

  const settings = await getSettings().catch(() => null);
  if (settings?.casinoEnabled === false) redirect('/games');
  if (settings?.gamesEnabled === false) redirect('/games');

  const seed = await getOrCreateSeed(me.id);
  const chips = await getChipBalance(me.id);
  const isClassic = CLASSIC_BOARDS.has(game.slug);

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

      {isClassic ? (
        <CasinoClient
          game={game.casinoKind ?? 'SLOTS'}
          initialBalance={chips}
          limits={CASINO_LIMITS}
          seedHash={seed.serverSeedHash}
          clientSeed={seed.clientSeed}
          lang={lang}
        />
      ) : (
        <OriginalsClient
          game={game}
          initialBalance={chips}
          limits={CASINO_LIMITS}
          seedHash={seed.serverSeedHash}
          clientSeed={seed.clientSeed}
          lang={lang}
        />
      )}
    </div>
  );
}
