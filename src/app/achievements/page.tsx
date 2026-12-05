import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { achievementCatalog } from '@/lib/achievement-center';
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
        <ul className="grid gap-2 sm:grid-cols-2">
          {achievements.map((a) => (
            <li key={a.code} className={`panel p-4 ${a.unlocked ? 'border-gold-500/40' : ''}`}>
              <div className="flex items-start gap-3">
                <span className="text-2xl" aria-hidden="true">
                  {a.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white/90">{lang === 'ar' ? a.titleAr : a.titleEn}</p>
                  <p className="muted mt-0.5 text-[11px]">{a.description}</p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gold-500" style={{ width: `${a.percent}%` }} />
                  </div>
                  <p className="muted mt-1 text-[10px]">
                    {a.current}/{a.target}
                    {a.points > 0 ? ` · ${a.points} ${lang === 'ar' ? 'نقطة' : 'points'}` : ''}
                    {a.unlocked ? ` · ✓ ${lang === 'ar' ? 'مفتوح' : 'unlocked'}` : ''}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="muted text-[11px]">
        {lang === 'ar' ? 'شوف نشاطك كامل من ' : 'See the full history in '}
        <Link href="/activity" className="text-gold-300">
          {lang === 'ar' ? 'نشاطي' : 'My Activity'}
        </Link>
        .
      </p>
    </div>
  );
}
