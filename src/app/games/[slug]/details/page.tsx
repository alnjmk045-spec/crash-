import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { isCasinoType } from '@/lib/games/library';
import { favouriteSlugs } from '@/lib/games/data';
import { aggregate, howItWorks, myBest, toDetail } from '@/lib/games/game-page';
import { FavoriteButton } from '@/components/games/FavoriteButton';
import { LibraryNav } from '@/components/games/LibraryNav';

export const dynamic = 'force-dynamic';

export default async function GameDetailsPage({ params }: { params: { slug: string } }) {
  const game = await prisma.game.findUnique({ where: { slug: params.slug } });
  if (!game || !game.active || isCasinoType(game.type)) notFound();

  const me = await getCurrentUser().catch(() => null);
  const [rows, favs] = await Promise.all([
    prisma.gameSession
      .findMany({
        where: { gameId: game.id },
        select: { status: true, score: true, maxScore: true, durationMs: true, userId: true },
        orderBy: { startedAt: 'desc' },
        take: 5000
      })
      .catch(() => []),
    me ? favouriteSlugs(me.id) : Promise.resolve([] as string[])
  ]);

  const d = toDetail(game);
  const info = howItWorks(game.type, game.config as never, game.pointsReward);
  const stats = aggregate(rows);
  const best = me ? myBest(rows, me.id) : null;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <LibraryNav active="/games" />
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="heading">{d.icon} {d.titleAr}</h1>
          <p className="muted mt-1 text-sm">{d.description}</p>
        </div>
        <FavoriteButton slug={d.slug} initial={favs.includes(d.slug)} signedIn={!!me} />
      </header>

      <Link href={`/games/${d.slug}`} className="btn-gold inline-block px-6 py-2">العب الآن</Link>

      <section className="panel space-y-2 p-4">
        <h2 className="font-display text-lg font-bold text-white">كيف تُحسب النتيجة</h2>
        <ul className="space-y-1 text-sm text-white/70">
          {info.scoring.map((l, i) => <li key={i}>• {l}</li>)}
          <li>• {info.verification}</li>
        </ul>
      </section>

      <section className="panel p-4">
        <h2 className="font-display text-lg font-bold text-white">إحصاءات اللعبة</h2>
        {stats.rounds === 0 ? (
          <p className="muted mt-2 text-sm">لم يلعب أحد هذه اللعبة بعد.</p>
        ) : (
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><dt className="text-white/40">جولات منتهية</dt><dd className="font-bold text-gold-300">{stats.finished}</dd></div>
            <div><dt className="text-white/40">لاعبون</dt><dd className="font-bold text-gold-300">{stats.players}</dd></div>
            <div><dt className="text-white/40">متوسط النتيجة</dt><dd className="font-bold text-gold-300">{stats.avgScore}</dd></div>
            <div><dt className="text-white/40">متوسط الزمن</dt><dd className="font-bold text-gold-300">{stats.avgDurationSec} ث</dd></div>
          </dl>
        )}
        {me && <p className="mt-3 text-xs text-white/50">{best === null ? 'لم تنهِ جولة هنا بعد.' : `أفضل نتيجة لك: ${best}`}</p>}
        <p className="mt-3 text-[11px] text-white/35">الأرقام من جولات انتهت وتحقّق منها الخادم. لا تظهر أسماء لاعبين.</p>
      </section>
    </div>
  );
}
