import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@/lib/db';
import { publicConfig } from '@/lib/games';
import { pointsToEgp, POINTS_PER_EGP } from '@/lib/points';
import { GamePlayer } from '@/components/GamePlayer';
import { ArcadePlayer } from '@/components/ArcadePlayer';
import { isEngine, type EngineName } from '@/lib/arcade';
import { ensureGames } from '@/lib/games/ensure';
import { ARCADE_GAMES_ENABLED } from '@/lib/feature-flags';

export const dynamic = 'force-dynamic';

export default async function GamePage({ params }: { params: { slug: string } }) {
  // A direct link to a game the catalogue has not written yet must not 404.
  await ensureGames().catch(() => null);
  const game = await prisma.game.findUnique({ where: { slug: params.slug } });
  if (!game || !game.active) notFound();
  if (!ARCADE_GAMES_ENABLED && game.type === 'ARCADE') notFound();
  if (game.type.startsWith('CASINO_')) redirect(`/casino/${game.slug}`);

  const cfg = publicConfig(game);
  // A game whose config names a real engine is an arcade game, whatever row type it was written with.
  const arcade = isEngine(cfg.engine);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link href="/games" className="text-xs text-gold-400 hover:text-gold-200">
            ← كل الألعاب
          </Link>
          <h1 className="mt-1 heading">{game.titleAr}</h1>
          <p className="muted mt-1">{game.description}</p>
        </div>
        <span className="chip-gold shrink-0">+{game.pointsReward} ★</span>
      </div>

      {arcade ? (
        <ArcadePlayer
          game={{
            slug: game.slug,
            titleAr: game.titleAr,
            titleEn: game.titleEn,
            pointsReward: game.pointsReward,
            engine: cfg.engine as EngineName,
            maxScore: cfg.maxScore ?? 1000,
            hintAr: cfg.hintAr ?? 'الأسهم / WASD للحركة · مسافة للقفز أو الضرب',
            hintEn: cfg.hintEn ?? 'Arrows / WASD to move · Space to jump or fire'
          }}
        />
      ) : (
        <GamePlayer
          game={{
            slug: game.slug,
            titleAr: game.titleAr,
            titleEn: game.titleEn,
            type: game.type,
            pointsReward: game.pointsReward,
            config: cfg
          }}
        />
      )}

      <div className="panel mx-auto max-w-md p-4 text-center">
        <p className="text-xs font-semibold text-gold-200">
          مكافأة الجولة: +{game.pointsReward} نقطة ≈ {pointsToEgp(game.pointsReward)} جنيه
        </p>
        <p className="mt-1.5 text-[11px] leading-relaxed text-white/45">
          كل {POINTS_PER_EGP} نقطة = 1 جنيه. اجمع نقاطك من الألعاب والمشاهدة، وحوّلها لرصيد قابل
          للسحب من المحفظة.
        </p>
        <p className="mt-2 text-[10px] text-white/25">
          النتائج تُحقَّق على الخادم · حد أقصى 150 نقطة يوميًا من الألعاب
        </p>
      </div>
    </div>
  );
}
