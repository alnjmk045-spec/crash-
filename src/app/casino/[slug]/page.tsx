import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { CASINO_LIMITS, getOrCreateSeed } from '@/lib/casino';
import { getChipBalance } from '@/lib/chips';
import { getSettings } from '@/lib/settings';
import { findGame } from '@/lib/games/registry';
import { CasinoClient } from '@/components/casino/CasinoClient';
import ThemedSlotClient from '@/components/casino/ThemedSlotClient';
import { OriginalsClient } from '@/components/casino/OriginalsClient';
import LiveCrashClient from '@/components/casino/LiveCrashClient';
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
    <div className="casino-fullscreen fixed inset-0 z-[60] overflow-y-auto">
     <div className="relative mx-auto flex min-h-full w-full max-w-none flex-col gap-3 px-3 pb-8 pt-2 sm:gap-4 sm:px-6 sm:pt-3">
      <div className="sticky top-0 z-10 -mx-3 flex flex-wrap items-center justify-between gap-2 border-b border-gold-500/20 bg-black/70 px-3 py-1.5 backdrop-blur-xl sm:-mx-6 sm:gap-3 sm:px-6 sm:py-2">
        <Link href="/casino" className="chip-btn">
          <span aria-hidden>←</span> {lang === 'ar' ? 'كل الألعاب' : 'All games'}
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-2xl">{game.icon}</span>
          <div>
            <h1 className="font-display text-base font-black leading-tight text-white sm:text-xl">
              {lang === 'ar' ? game.titleAr : game.titleEn}
            </h1>
            <p className="hidden text-[11px] text-white/45 sm:block">
              {lang === 'ar' ? game.taglineAr : game.taglineEn} · {lang === 'ar' ? 'عائد اللاعب' : 'Player RTP'} {game.rtp}
            </p>
          </div>
        </div>
      </div>

      {game.slug === 'crash' ? (
        <LiveCrashClient initialBalance={chips} minBet={CASINO_LIMITS.minBet} maxBet={CASINO_LIMITS.maxBet} lang={lang} />
      ) : game.casinoKind === 'OLYMPUS' || game.casinoKind === 'CRYSTAL' ? (
        <ThemedSlotClient
          kind={game.casinoKind}
          initialBalance={chips}
          limits={CASINO_LIMITS}
          seedHash={seed.serverSeedHash}
          clientSeed={seed.clientSeed}
          lang={lang}
        />
      ) : isClassic ? (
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
      <p className="text-center text-[11px] text-white/35">
        {lang === 'ar' ? 'نقاط ترفيهية للعب فقط · لا قيمة نقدية · +18' : 'Entertainment points only · no cash value · 18+'}
      </p>
     </div>
    </div>
  );
}
