import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { creatorAnalytics } from '@/lib/creator';
import { PlaylistPicker } from '@/components/community/PlaylistPicker';
import { Empty } from '@/components/community/Empty';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/** Creator analytics: real rows only, with the window stated on screen. */
export default async function CreatorAnalyticsPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/studio/analytics');

  const data = await creatorAnalytics(me.id, 30);
  const max = Math.max(1, ...data.series.map((p) => p.value));

  return (
    <div className="mx-auto max-w-3xl space-y-5 py-6">
      <nav className="muted flex items-center gap-2 text-[11px]">
        <Link href="/studio" className="hover:text-gold-300">
          {lang === 'ar' ? 'الاستوديو' : 'Studio'}
        </Link>
        <span>/</span>
        <span>{lang === 'ar' ? 'التحليلات' : 'Analytics'}</span>
      </nav>

      <header>
        <p className="eyebrow">{lang === 'ar' ? 'المبدع' : 'Creator'}</p>
        <h1 className="display-lg mt-2 !text-2xl">{lang === 'ar' ? 'تحليلات المبدع' : 'Creator analytics'}</h1>
        <p className="lede mt-2 text-sm">
          {lang === 'ar' ? `آخر ${data.days} يوم، من بيانات حقيقية على فيديوهاتك.` : `Last ${data.days} days, from real data on your videos.`}
        </p>
      </header>

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { k: lang === 'ar' ? 'مشاهدات' : 'Views', v: data.totals.views, g: data.growth.views },
          { k: lang === 'ar' ? 'إعجابات' : 'Likes', v: data.totals.likes },
          { k: lang === 'ar' ? 'تعليقات' : 'Comments', v: data.totals.comments },
          { k: lang === 'ar' ? 'متابعين جدد' : 'New followers', v: data.totals.newFollowers, g: data.growth.followers }
        ].map((s) => (
          <div key={s.k} className="panel p-3">
            <dt className="muted text-[10px]">{s.k}</dt>
            <dd className="text-xl font-semibold text-gold-200">{s.v}</dd>
            {typeof s.g === 'number' ? (
              <dd className={`text-[10px] ${s.g >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>
                {s.g >= 0 ? '+' : ''}
                {s.g}% {lang === 'ar' ? 'عن الفترة السابقة' : 'vs previous'}
              </dd>
            ) : null}
          </div>
        ))}
      </dl>

      <section className="panel p-4">
        <h2 className="text-sm font-semibold text-white/85">{lang === 'ar' ? 'المشاهدات يوم بيوم' : 'Views per day'}</h2>
        {data.totals.views === 0 ? (
          <p className="muted mt-2 text-xs">{lang === 'ar' ? 'مفيش مشاهدات مسجلة في الفترة دي.' : 'No views recorded in this window.'}</p>
        ) : (
          <div className="mt-3 flex h-32 items-end gap-1">
            {data.series.map((p) => (
              <div key={p.day} className="flex-1 rounded-t bg-gold-500/60" style={{ height: `${Math.max(2, (p.value / max) * 100)}%` }} title={`${p.day}: ${p.value}`} />
            ))}
          </div>
        )}
        <p className="muted mt-2 text-[10px]">
          {data.series[0]?.day} → {data.series[data.series.length - 1]?.day}
        </p>
      </section>

      <section>
        <h2 className="text-sm font-semibold text-white/85">{lang === 'ar' ? 'أقوى الفيديوهات' : 'Top videos'}</h2>
        {data.topVideos.length === 0 ? (
          <div className="mt-3">
            <Empty title={lang === 'ar' ? 'مفيش فيديوهات منشورة بعد.' : 'No published videos yet.'} cta={lang === 'ar' ? 'ارفع فيديو' : 'Upload'} href="/upload" />
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {data.topVideos.map((v) => (
              <li key={v.id} className="panel flex flex-wrap items-center gap-3 p-3">
                <Link href={`/v/${v.id}`} className="min-w-0 flex-1 truncate text-sm text-white/90 hover:text-gold-300">
                  {v.title || v.caption}
                </Link>
                <span className="muted text-[10px]">
                  {v.viewCount} 👁 · {v.likeCount} ♥ · {v.commentCount} 💬
                </span>
                <PlaylistPicker videoId={v.id} lang={lang} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
