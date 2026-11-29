import { notFound } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@/lib/db';
import { publicConfig } from '@/lib/games';
import { GamePlayer } from '@/components/GamePlayer';

export const dynamic = 'force-dynamic';

export default async function GamePage({ params }: { params: { slug: string } }) {
  const game = await prisma.game.findUnique({ where: { slug: params.slug } });
  if (!game || !game.active) notFound();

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

      <p className="text-center text-[11px] text-white/30">
        النتائج تُحسب على الخادم · حد أقصى 150 نقطة يوميًا من الألعاب · النقاط ليست أموالًا
      </p>
    </div>
  );
}
