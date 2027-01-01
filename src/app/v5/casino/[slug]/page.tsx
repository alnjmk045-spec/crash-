import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { getOrCreateSeed } from '@/lib/casino';
import { getChipBalance } from '@/lib/chips';
import { getSettings } from '@/lib/settings';
import { gameBySlug, V5_GAMES } from '@/lib/v5/games';
import { GameBoard } from '@/components/casino/GameBoard';
import { GameArt } from '@/components/games/Art';
import { LiveChipsLine } from '@/components/v5/LiveChipsLine';
import { boardArt, tileArt } from '@/lib/v5/art';
import { DenseGrid, SectionHead } from '@/components/v5/Dense';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/**
 * A game inside the v5 shell.
 *
 * The board is the same component the old casino page renders: same rules, same
 * server settlement, same chips. Only the frame is new, so the product does not
 * change around the member when he taps a game.
 *
 * The frame follows the reference's shape: a breadcrumb that names the game, a
 * card carrying the game's own art, its return and the balance, the board on
 * the same card material, and a row of other games under it. The board keeps
 * its own material, re-tinted to the reference's palette by `.v5-board` in
 * v5.css, so nothing gold is left sitting in a blue page.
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
  const name = ar ? game.titleAr : game.titleEn;
  const rules = ar ? game.rulesAr : game.rulesEn;
  const art = tileArt(game.slug);

  return (
    <div className="space-y-2.5">
      <nav className="flex items-center gap-1 overflow-hidden text-[11px] text-white/55">
        <Link href="/v5" className="shrink-0 hover:text-white">
          {ar ? 'الرئيسية' : 'Home'}
        </Link>
        <span className="text-white/25">/</span>
        <Link href="/v5/play" className="shrink-0 hover:text-white">
          {ar ? 'الألعاب' : 'Games'}
        </Link>
        <span className="text-white/25">/</span>
        <span className="truncate text-white">{name}</span>
      </nav>

      {/* The game's own row: its art, its name, its return, the balance. */}
      <div className="flex items-center gap-2 rounded-lg bg-[#283858] p-2">
        <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-md bg-[#1b3350]">
          {art ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={art} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <GameArt slug={game.slug} className="absolute inset-0 h-full w-full object-cover" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-bold leading-tight text-white">{name}</p>
          <p className="mt-0.5 truncate text-[10px] leading-tight text-white/55">
            {ar ? `عائد اللاعب ${game.rtp}` : `RTP ${game.rtp}`}
            <span className="mx-1 text-white/25">·</span>
            {ar ? 'بالنقاط الترفيهية فقط' : 'Play points only'}
          </p>
        </div>
        <LiveChipsLine chips={chips} lang={lang} />
      </div>

      <div className="v5-board relative overflow-hidden rounded-lg bg-[#283858] p-2">
        {boardArt(game.slug) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={boardArt(game.slug) as string}
            alt=""
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-[280px] w-full object-cover opacity-30 [mask-image:linear-gradient(180deg,#000_0%,transparent_100%)]"
          />
        ) : null}
        <div className="relative">
          <GameBoard game={game} lang={lang} chips={chips} seedHash={seed.serverSeedHash} clientSeed={seed.clientSeed} />
        </div>
      </div>

      {rules.length > 0 ? (
        <section className="rounded-lg bg-[#283858] p-2.5">
          <p className="text-[13px] font-bold text-white">{ar ? 'إزاي تلعب' : 'How to play'}</p>
          <ul className="mt-1.5 space-y-1">
            {rules.slice(0, 4).map((rule, i) => (
              <li key={i} className="flex gap-1.5 text-[11px] leading-relaxed text-white/70">
                <span className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-[#7eac2f]" />
                <span>{rule}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="pt-0.5 text-center text-[10px] text-white/35">
        {ar ? 'نقاط ترفيهية للعب فقط · لا قيمة نقدية · +18' : 'Entertainment points only · no cash value · 18+'}
      </p>

      <section className="pt-1">
        <SectionHead title={ar ? 'ألعاب تانية' : 'More games'} href="/v5/play" />
        <DenseGrid games={V5_GAMES.filter((g) => g.slug !== game.slug).slice(0, 6)} lang={lang} />
      </section>

      <div aria-hidden className="h-4" />
    </div>
  );
}
