import Link from 'next/link';
import { cookies } from 'next/headers';
import { V5_GAMES, V5_GAME_COUNT, V5_GROUPS, groupOf } from '@/lib/v5/games';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default function V5Play() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-black">{ar ? 'الألعاب' : 'Games'}</h1>
        <p className="mt-1 text-[11px] text-white/45">
          {ar
            ? `${V5_GAME_COUNT} لعبة، وكل واحدة فيهم بتفتح وبتحسب نتيجتها على السيرفر.`
            : `${V5_GAME_COUNT} games, each one opens and settles its result on the server.`}
        </p>
      </header>

      {V5_GROUPS.map((group) => {
        const games = V5_GAMES.filter((g) => groupOf(g) === group.key);
        if (!games.length) return null;
        return (
          <section key={group.key}>
            <h2 className="mb-2 text-sm font-bold text-white/80">{ar ? group.ar : group.en}</h2>
            <ul className="space-y-2">
              {games.map((g) => (
                <li key={g.slug}>
                  <Link
                    href={`/v5/casino/${g.slug}`}
                    className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3"
                  >
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/[0.06] text-2xl">{g.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{ar ? g.titleAr : g.titleEn}</span>
                      <span className="block truncate text-[10px] text-white/40">{ar ? g.taglineAr : g.taglineEn}</span>
                    </span>
                    <span className="shrink-0 text-[10px] text-gold-300/80">{ar ? 'عائد' : 'RTP'} {g.rtp}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
