import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { getOrCreateSeed } from '@/lib/casino';
import { getChipBalance } from '@/lib/chips';
import { getSettings } from '@/lib/settings';
import { gameBySlug } from '@/lib/v5/games';
import { GameBoard } from '@/components/casino/GameBoard';
import { LiveChipsLine } from '@/components/v5/LiveChipsLine';
import { boardArt } from '@/lib/v5/art';
import { V5_GAMES } from '@/lib/v5/games';
import { DenseGrid, SectionHead } from '@/components/v5/Dense';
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


  return (
    <div className="-mx-2.5 -mt-2.5 flex min-h-[calc(100dvh-96px-60px)] flex-col">
      {/* The shell header above already shows the game and the way back to the
          lobby; a second title row here slides under the pinned bar and peeks out
          above it. Only the payout line stays. */}
      <LiveChipsLine chips={chips} rtp={game.rtp} lang={lang} />

      <div className="relative min-h-0 flex-1 overflow-y-auto px-3 pb-16 pt-2">
        {/* The board sits on the game's own scene, not on a black panel: the
            render runs behind the top of the stage and fades into the shell. */}
        {boardArt(game.slug) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={boardArt(game.slug) as string}
            alt=""
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-[320px] w-full scale-105 object-cover opacity-95 [mask-image:linear-gradient(180deg,#000_0%,#000_62%,transparent_100%)]"
          />
        ) : null}
        <div className="relative">
          <GameBoard game={game} lang={lang} chips={chips} seedHash={seed.serverSeedHash} clientSeed={seed.clientSeed} />
        </div>
        <p className="mt-3 text-center text-[10px] text-white/30">
          {ar ? 'نقاط ترفيهية للعب فقط · لا قيمة نقدية · +18' : 'Entertainment points only · no cash value · 18+'}
        </p>
        {/* Room below the board so its own stake bar never sits on top of the
            board's primary action while the member scrolls. Frame only. */}
        <div aria-hidden className="h-6" />
        <section className="mt-2">
          <SectionHead title={ar ? 'ألعاب تانية' : 'More games'} href="/v5/play" />
          <DenseGrid
            games={V5_GAMES.filter((g) => g.slug !== game.slug).slice(0, 8)}
            lang={lang}
          />
        </section>
        <div aria-hidden className="h-24" />
      </div>
    </div>
  );
}
