import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { LEADERBOARD_ENABLED } from '@/lib/feature-flags';
import { eligibleGames, sessionsBySlug, windowOf } from '@/lib/games/tournaments-data';
import { badgesFor, rankStandings, recentWeeks, MIN_ENTRANTS_FOR_PLACES } from '@/lib/games/tournaments';
import { LibraryNav } from '@/components/games/LibraryNav';

export const dynamic = 'force-dynamic';

const KIND_AR = { WINNER: 'بطل الأسبوع', PODIUM: 'منصة التتويج', PARTICIPANT: 'مشارك' } as const;
const day = (d: Date) => d.toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'long' });

export default async function TournamentsPage() {
  const me = await getCurrentUser().catch(() => null);
  const weeks = recentWeeks(8);
  const { from, to } = windowOf(weeks);
  const [games, bySlug] = await Promise.all([eligibleGames(), sessionsBySlug(from, to)]);
  const current = weeks[0]!;
  const badges = me ? badgesFor(me.id, bySlug, weeks) : [];
  const titleOf = new Map(games.map((g) => [g.slug, g.titleAr]));

  return (
    <div className="space-y-5">
      <h1 className="heading">بطولات الأسبوع</h1>
      <LibraryNav active="/games/tournaments" />
      <p className="muted text-sm">
        لكل لعبة مهارة بطولة أسبوعية من {day(current.start)} إلى {day(new Date(current.end.getTime() - 1))}. أفضل نتيجة محقّقة لك هي التي تُحسب.
        المكافأة وسام فقط، بدون جوائز أو نقاط.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        {games.map((g) => {
          const standings = rankStandings(bySlug.get(g.slug) ?? [], current);
          const mine = me ? standings.find((s) => s.userId === me.id) : undefined;
          return (
            <div key={g.slug} className="panel p-4">
              <div className="flex items-center justify-between gap-3">
                <Link href={`/games/${g.slug}`} className="font-display font-bold text-white hover:text-gold-200">
                  {g.icon} {g.titleAr}
                </Link>
                <span className="text-[11px] text-white/50">{standings.length} مشارك</span>
              </div>
              <p className="mt-2 text-xs text-gold-300">
                {mine
                  ? standings.length >= MIN_ENTRANTS_FOR_PLACES
                    ? `ترتيبك ${mine.rank} · أفضل نتيجة ${mine.best}`
                    : `أفضل نتيجة لك ${mine.best} · الترتيب يظهر عند ${MIN_ENTRANTS_FOR_PLACES} مشاركين على الأقل`
                  : me ? 'العب جولة لتدخل البطولة.' : 'سجّل الدخول وادخل البطولة بلعب جولة.'}
              </p>
              {LEADERBOARD_ENABLED && standings.length >= MIN_ENTRANTS_FOR_PLACES && (
                <ol className="mt-2 space-y-1 text-xs text-white/60">
                  {standings.slice(0, 5).map((s) => (
                    <li key={s.userId}>{s.rank}. {s.best}</li>
                  ))}
                </ol>
              )}
            </div>
          );
        })}
      </div>
      {games.length === 0 && <p className="muted text-sm">لا توجد ألعاب مهارة نشطة حاليًا.</p>}

      {me && (
        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-white">أوسمتي</h2>
          {badges.length === 0 ? (
            <p className="muted text-sm">لم تحصل على أوسمة بعد. تُمنح الأوسمة بعد انتهاء أسبوع البطولة.</p>
          ) : (
            <ul className="space-y-2">
              {badges.map((b, i) => (
                <li key={i} className="panel flex items-center justify-between px-4 py-2 text-xs">
                  <span className="text-white">{titleOf.get(b.gameSlug) ?? b.gameSlug}</span>
                  <span className="text-white/40">أسبوع {day(b.weekStart)}</span>
                  <span className="text-gold-300">
                    {b.kind === 'PARTICIPANT' && b.of < MIN_ENTRANTS_FOR_PLACES ? KIND_AR.PARTICIPANT : `${KIND_AR[b.kind]} · المركز ${b.rank} من ${b.of}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
