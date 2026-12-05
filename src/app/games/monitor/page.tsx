import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { tournamentEligible } from '@/lib/games/tournaments';
import { gameHealth } from '@/lib/games/monitor';

export const dynamic = 'force-dynamic';

const FLAG_AR = {
  MANY_MAX_SCORES: 'نسبة عالية من النتائج القصوى',
  HIGH_ABANDON_RATE: 'نسبة تخلٍّ عالية',
  NO_ROUNDS_7D: 'لا جولات في ٧ أيام'
} as const;

/** Staff-only board. Anyone else gets a 404, not a hint that it exists. */
export default async function GameMonitorPage() {
  const me = await getCurrentUser().catch(() => null);
  const isStaff = !!me && (me.role === 'STAFF' || me.role === 'ROOT_ADMIN' || me.isRoot);
  // Same 2FA rule as requireStaff: admin and staff accounts must have it on.
  const staff = isStaff && (me!.totpEnabled || process.env.ADMIN_2FA_REQUIRED === 'false');
  if (!staff) notFound();

  const since = new Date(Date.now() - 7 * 86_400_000);
  const [games, rows] = await Promise.all([
    prisma.game.findMany({ where: { active: true }, select: { slug: true, titleAr: true, type: true } }),
    prisma.gameSession.findMany({
      where: { startedAt: { gte: since } },
      select: { status: true, score: true, maxScore: true, durationMs: true, startedAt: true, game: { select: { slug: true } } },
      take: 50000
    })
  ]);
  const skill = games.filter((g) => tournamentEligible(g.type) || g.type === 'DAILY_CHALLENGE');
  const health = gameHealth(skill.map((g) => g.slug), rows.map((r) => ({ ...r, gameSlug: r.game.slug })));
  const title = new Map(skill.map((g) => [g.slug, g.titleAr]));
  const pct = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)}%`);

  return (
    <div className="space-y-4">
      <h1 className="heading">أداء الألعاب (آخر ٧ أيام)</h1>
      <p className="muted text-sm">من الجولات المسجلة فقط. الجولات التي رفضها الخادم لا تترك سجلًا فلا تظهر هنا.</p>
      <div className="overflow-x-auto">
        <table className="w-full text-start text-xs text-white/70">
          <thead className="text-white/40">
            <tr>
              <th className="p-2 text-start">اللعبة</th><th className="p-2">٢٤س</th><th className="p-2">٧أيام</th>
              <th className="p-2">منتهية</th><th className="p-2">تخلٍّ</th><th className="p-2">متوسط ث</th>
              <th className="p-2">P95 ث</th><th className="p-2">نتيجة قصوى</th><th className="p-2 text-start">تنبيهات</th>
            </tr>
          </thead>
          <tbody>
            {health.map((h) => (
              <tr key={h.slug} className="border-t border-white/5 text-center">
                <td className="p-2 text-start text-white">{title.get(h.slug)}</td>
                <td className="p-2">{h.rounds24h}</td><td className="p-2">{h.rounds7d}</td><td className="p-2">{h.finished7d}</td>
                <td className="p-2">{pct(h.abandonedShare)}</td><td className="p-2">{h.avgDurationSec}</td>
                <td className="p-2">{h.p95DurationSec}</td><td className="p-2">{pct(h.maxScoreShare)}</td>
                <td className="p-2 text-start text-gold-300">{h.flags.map((f) => FLAG_AR[f]).join('، ') || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
