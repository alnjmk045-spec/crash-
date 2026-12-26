import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { getOrCreateSeed } from '@/lib/casino';
import { getChipBalance } from '@/lib/chips';
import { getSettings } from '@/lib/settings';
import { gameBySlug } from '@/lib/v5/games';
import { PLAY } from '@/lib/v5/balance';
import { GameBoard } from '@/components/casino/GameBoard';
import { points } from '@/lib/format/money';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/**
 * A game inside the v5 shell.
 *
 * The board is the same component the old casino page renders: same rules, same
 * server settlement, same chips. Only the frame is new, so the product does not
 * change around the member when he taps a game.
 */
export default async function V5Game({ params }: { params: { slug: string } }) {
  const game = gameBySlug(params.slug);
  if (!game) notFound();

  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect(`/login?next=/v5/casino/${params.slug}`);

  const settings = await getSettings().catch(() => null);
  if (settings?.casinoEnabled === false) redirect('/v5/play');
  if (settings?.gamesEnabled === false) redirect('/v5/play');

  const [seed, chips] = await Promise.all([getOrCreateSeed(me.id), getChipBalance(me.id)]);

  // Boards whose own stake bar covers their primary action when it pins to the
  // bottom of the screen. On those the bar sits in the flow instead. Everywhere
  // else it stays pinned, where it is the only place the stake is set.
  const STATIC_BAR = new Set(['plinko', 'mines']);

  return (
    <div className={`${STATIC_BAR.has(game.slug) ? 'v5-game--static-bar' : ''} -mx-4 -mt-4 flex h-[calc(100dvh-51px-65px)] flex-col`}>
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-2">
        <Link href="/v5/play" className="flex items-center gap-1 text-[11px] font-bold text-white/60">
          <span aria-hidden>←</span> {ar ? 'كل الألعاب' : 'All games'}
        </Link>
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-lg">{game.icon}</span>
          <div className="min-w-0">
            <p className="truncate text-sm font-black leading-tight">{ar ? game.titleAr : game.titleEn}</p>
            <p className="text-[9px] leading-tight text-white/40">
              {ar ? PLAY.ar : PLAY.en} {points(chips, lang)} · {ar ? 'عائد اللاعب' : 'RTP'} {game.rtp}
            </p>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-16 pt-2">
        <GameBoard game={game} lang={lang} chips={chips} seedHash={seed.serverSeedHash} clientSeed={seed.clientSeed} />
        <p className="mt-3 text-center text-[10px] text-white/30">
          {ar ? 'نقاط ترفيهية للعب فقط · لا قيمة نقدية · +18' : 'Entertainment points only · no cash value · 18+'}
        </p>
        {/* Room below the board so its own stake bar never sits on top of the
            board's primary action while the member scrolls. Frame only. */}
        <div aria-hidden className="h-40" />
      </div>
    </div>
  );
}
