import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@/lib/db';
import { publicConfig } from '@/lib/games';
import { pointsToEgp, POINTS_PER_EGP } from '@/lib/points';
import { GamePlayer } from '@/components/GamePlayer';

export const dynamic = 'force-dynamic';

export default async function GamePage({ params }: { params: { slug: string } }) {
  const game = await prisma.game.findUnique({ where: { slug: params.slug } });
  if (!game || !game.active) notFound();
  if (game.type.startsWith('CASINO_')) redirect(`/casino/${game.slug}`);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/games" className="text-xs text-gold-400 hover:text-gold-200">
            ← كل الألعاب
          </Link>
          <h1 className="mt-1 heading">{game.titleAr}</h1>
          <p className="muted mt-1">{game.description}</p>
        </div>
        <span className="chip-gold shrink-0">+{game.pointsReward} ★</span>
      </div>

      <GamePlayer
        game={{
          slug: game.slug,
          titleAr: game.titleAr,
          titleEn: game.titleEn,
          type: game.type,
          pointsReward: game.pointsReward,
          config: publicConfig(game)
        }}
      />

      <div className="panel mx-auto max-w-md p-4 text-center">
        <p className="text-xs font-semibold text-gold-200">
          مكافأة الجولة: +{game.pointsReward} نقطة ≈ {pointsToEgp(game.pointsReward)} جنيه
        </p>
        <p className="mt-1.5 text-[11px] leading-relaxed text-white/45">
          كل {POINTS_PER_EGP} نقطة = 1 جنيه. اجمع نقاطك من الألعاب والمشاهدة،
          وحوّلها لرصيد قابل للسحب من المحفظة.
        </p>
        <p className="mt-2 text-[10px] text-white/25">
          النتائج تُحقَّق على الخادم · حد أقصى 150 نقطة يوميًا من الألعاب
        </p>
      </div>
    </div>
  );
}
