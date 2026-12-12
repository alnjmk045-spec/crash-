import Link from 'next/link';
import { Ratio } from '@/components/Ratio';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { achievementCatalog } from '@/lib/achievement-center';
import { EMPTY_ROUTES_HIDDEN } from '@/lib/feature-flags';
import { PageHero } from '@/components/PageHero';
import { Empty } from '@/components/community/Empty';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function AchievementsPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/achievements');

  const { achievements, summary } = await achievementCatalog(me.id);

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-6">
      <PageHero
        kicker={lang === 'ar' ? 'مركز الإنجازات' : 'Achievement Center'}
        title={lang === 'ar' ? 'إنجازاتك' : 'Your achievements'}
        sub={
          lang === 'ar'
            ? `${summary.unlocked} من ${summary.total} إنجاز مفتوح. التقدم بيتحسب من نشاطك الحقيقي على المنصة.`
            : `${summary.unlocked} of ${summary.total} unlocked. Progress is computed from your real activity.`
        }
        icon="🏆"
      />

      {achievements.length === 0 ? (
        <Empty title={lang === 'ar' ? 'مفيش إنجازات معرّفة في النظام.' : 'No achievements are defined yet.'} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {achievements.map((a, i) => (
            <li
              key={a.code}
              className={`overflow-hidden rounded-2xl border bg-ink-850/70 ${
                a.unlocked ? 'border-gold-500/40 shadow-[0_24px_70px_-50px_rgba(232,182,76,0.7)]' : 'border-white/[0.07]'
              }`}
            >
              <div className="relative h-24 overflow-hidden bg-ink-900">
                <img
                  src={`/ach-art/${a.code}.webp`}
                  alt={lang === 'ar' ? a.titleAr : a.titleEn}
                  width={640}
                  height={360}
                  loading={i < 4 ? 'eager' : 'lazy'}
                  decoding="async"
                  className={`h-full w-full object-cover ${a.unlocked ? '' : 'opacity-40 grayscale'}`}
                />
                {a.unlocked && (
                  <span className="absolute end-2 top-2 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300 backdrop-blur">
                    {lang === 'ar' ? 'مفتوح ✓' : 'Unlocked ✓'}
                  </span>
                )}
              </div>
              <div className="space-y-1.5 p-3">
                <p className="text-sm font-semibold text-white/90">{lang === 'ar' ? a.titleAr : a.titleEn}</p>
                <p className="muted text-[11px] leading-relaxed">{a.description}</p>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-gold-500" style={{ width: `${a.percent}%` }} />
                </div>
                <p className="muted text-[10px]">
                  <Ratio a={a.current} b={a.target} />
                  {a.points > 0 ? ` · ${a.points} ${lang === 'ar' ? 'نقطة' : 'points'}` : ''}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* /activity is hidden until it has content, so no link points at it. */}
      {!EMPTY_ROUTES_HIDDEN && (
        <p className="muted text-[11px]">
          {lang === 'ar' ? 'شوف نشاطك كامل من ' : 'See the full history in '}
          <Link href="/activity" className="text-gold-300">
            {lang === 'ar' ? 'نشاطي' : 'My Activity'}
          </Link>
          .
        </p>
      )}
    </div>
  );
}
