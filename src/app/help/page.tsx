import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { searchArticles, categoryCounts, HELP_CATEGORIES } from '@/lib/help';
import { PageHero } from '@/components/PageHero';
import { HelpSearch } from '@/components/community/HelpSearch';
import { Empty } from '@/components/community/Empty';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function HelpCenterPage({ searchParams }: { searchParams: { q?: string; category?: string } }) {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  const q = (searchParams.q || '').trim();
  const category = searchParams.category;

  const [articles, counts] = await Promise.all([searchArticles({ q, category, take: 20 }), categoryCounts()]);
  const countMap = new Map(counts.map((c) => [c.category, c.count]));

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-6">
      <PageHero
        kicker={lang === 'ar' ? 'مركز المساعدة' : 'Help Center'}
        title={lang === 'ar' ? 'مساعدة' : 'Help'}
        sub={lang === 'ar' ? 'مقالات مكتوبة عن المنصة نفسها. لو مش لاقي إجابتك، افتح تذكرة دعم.' : 'Articles about how the platform works. If nothing answers it, open a support ticket.'}
        icon="🎧"
      >
        <Link href="/support" className="btn-outline text-sm">
          {lang === 'ar' ? 'تذكرة دعم' : 'Support ticket'}
        </Link>
      </PageHero>

      <HelpSearch lang={lang} initialQuery={q} />

      <section>
        <h2 className="text-sm font-semibold text-white/80">{lang === 'ar' ? 'الأقسام' : 'Categories'}</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/help" className={`chip ${!category ? 'chip-gold' : ''}`}>
            {lang === 'ar' ? 'الكل' : 'All'}
          </Link>
          {HELP_CATEGORIES.map((c) => (
            <Link key={c.key} href={`/help?category=${c.key}`} className={`chip ${category === c.key ? 'chip-gold' : ''}`}>
              <span aria-hidden="true">{c.icon}</span> {lang === 'ar' ? c.ar : c.en}
              <span className="muted ml-1 text-[10px]">{countMap.get(c.key) || 0}</span>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold text-white/80">
          {q ? (lang === 'ar' ? `نتائج البحث عن "${q}"` : `Results for "${q}"`) : lang === 'ar' ? 'الأكثر قراءة' : 'Most read'}
        </h2>
        {articles.length === 0 ? (
          <div className="mt-3">
            <Empty
              title={lang === 'ar' ? 'مفيش مقالات مطابقة.' : 'No matching articles.'}
              hint={lang === 'ar' ? 'لو ده أول مرة، فريق الدعم بيرد على التذاكر.' : 'Our team answers tickets if this is urgent.'}
              cta={lang === 'ar' ? 'تذكرة دعم' : 'Open a ticket'}
              href="/support"
            />
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {articles.map((a) => (
              <li key={a.id}>
                <Link href={`/help/${a.slug}`} className="panel block p-3 hover:border-gold-500/40">
                  <p className="text-sm text-white/90">{lang === 'ar' ? a.titleAr : a.titleEn}</p>
                  <p className="muted mt-1 text-[11px]">
                    {a.category} · {a.views} {lang === 'ar' ? 'قراءة' : 'views'} · 👍 {a.helpful}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {me ? (
        <p className="muted text-[11px]">
          {lang === 'ar' ? 'فريق المحتوى بيكتب المقالات من ' : 'Staff write articles from '}
          <Link href="/admin/help" className="text-gold-300">
            /admin/help
          </Link>
          .
        </p>
      ) : null}
    </div>
  );
}
