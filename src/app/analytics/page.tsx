import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { memberAnalytics } from '@/lib/analytics';
import { PageHero } from '@/components/PageHero';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

const REASON_LABEL: Record<string, string> = {
  TASK_REWARD: 'مهام', VIDEO_WATCHED: 'مشاهدة', SIGNUP_BONUS: 'تسجيل', DAILY_LOGIN: 'دخول يومي',
  VIDEO_PUBLISHED: 'نشر فيديو', VIDEO_LIKE_RECEIVED: 'إعجابات', COMMENT_RECEIVED: 'تعليقات',
  GAME_COMPLETED: 'ألعاب', GAME_ACHIEVEMENT: 'إنجازات', DAILY_CHALLENGE: 'تحدي يومي',
  REFERRAL: 'إحالات', REFERRAL_JOIN: 'انضمام بدعوة', AD_REWARDED: 'إعلانات', POLL_REWARD: 'تصويت', DAILY_BONUS: 'بونص يومي'
};

export default async function PersonalAnalyticsPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/analytics');

  const data = await memberAnalytics(me.id, 30);
  if (!data) redirect('/login?next=/analytics');
  const max = Math.max(1, ...data.series.map((p) => p.value));

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-6">
      <PageHero
        kicker={lang === 'ar' ? 'تحليلاتي' : 'Personal analytics'}
        title={lang === 'ar' ? 'أرقامك' : 'Your numbers'}
        sub={lang === 'ar' ? `آخر ${data.days} يوم على فورتريس.` : `Your last ${data.days} days on FORTRESS.`}
        icon="📊"
      />

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { k: lang === 'ar' ? 'نقاط مكتسبة' : 'Points earned', v: data.totals.earned, g: data.growth.earned },
          { k: lang === 'ar' ? 'دقائق مشاهدة' : 'Watch minutes', v: Math.round(data.totals.watchSeconds / 60) },
          { k: lang === 'ar' ? 'ألعاب' : 'Games', v: data.totals.gamesPlayed },
          { k: lang === 'ar' ? 'أيام متتالية' : 'Day streak', v: data.streakDays }
        ].map((s) => (
          <div key={s.k} className="panel p-3">
            <dt className="muted text-[10px]">{s.k}</dt>
            <dd className="text-xl font-semibold text-gold-200">{s.v}</dd>
            {typeof s.g === 'number' ? (
              <dd className={`text-[10px] ${s.g >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>
                {s.g >= 0 ? '+' : ''}
                {s.g}%
              </dd>
            ) : null}
          </div>
        ))}
      </dl>

      <section className="panel p-4">
        <h2 className="text-sm font-semibold text-white/85">{lang === 'ar' ? 'النقاط يوم بيوم' : 'Points per day'}</h2>
        {data.totals.earned === 0 ? (
          <p className="muted mt-2 text-xs">{lang === 'ar' ? 'مفيش نقاط في الفترة دي. ابدأ من صفحة المهام.' : 'No points in this window. Start from Tasks.'}</p>
        ) : (
          <div className="mt-3 flex h-32 items-end gap-1">
            {data.series.map((p) => (
              <div key={p.day} className="flex-1 rounded-t bg-gold-500/60" style={{ height: `${Math.max(2, (p.value / max) * 100)}%` }} title={`${p.day}: ${p.value}`} />
            ))}
          </div>
        )}
      </section>

      <section className="panel p-4">
        <h2 className="text-sm font-semibold text-white/85">{lang === 'ar' ? 'من فين جت النقاط' : 'Where the points came from'}</h2>
        {data.byReason.length === 0 ? (
          <p className="muted mt-2 text-xs">{lang === 'ar' ? 'مفيش مصادر في الفترة دي.' : 'No sources in this window.'}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {data.byReason.map((r) => (
              <li key={r.reason} className="flex items-center justify-between text-xs">
                <span className="text-white/80">{REASON_LABEL[r.reason] || r.reason}</span>
                <span className="text-gold-200">+{r.points}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { k: lang === 'ar' ? 'منشورات' : 'Posts', v: data.totals.posts },
          { k: lang === 'ar' ? 'تعليقات' : 'Comments', v: data.totals.comments },
          { k: lang === 'ar' ? 'إعجابات وزعتها' : 'Likes given', v: data.totals.likesGiven },
          { k: lang === 'ar' ? 'متابعين جدد' : 'New followers', v: data.totals.newFollowers }
        ].map((s) => (
          <div key={s.k} className="panel p-3 text-center">
            <p className="muted text-[10px]">{s.k}</p>
            <p className="text-lg font-semibold text-white/90">{s.v}</p>
          </div>
        ))}
      </section>

      <p className="muted text-[11px]">
        {lang === 'ar' ? 'التفاصيل الكاملة في ' : 'Full details in '}
        <Link href="/activity" className="text-gold-300">{lang === 'ar' ? 'نشاطي' : 'My Activity'}</Link>{' '}
        {lang === 'ar' ? 'و' : 'and'}{' '}
        <Link href="/account/transactions" className="text-gold-300">{lang === 'ar' ? 'سجل المعاملات' : 'transaction history'}</Link>.
      </p>
    </div>
  );
}
