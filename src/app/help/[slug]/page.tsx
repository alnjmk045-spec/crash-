import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { getArticleBySlug, categoryLabel } from '@/lib/help';
import { HelpFeedback } from '@/components/community/HelpFeedback';
import { FavoriteButton } from '@/components/community/FavoriteButton';
import { TrackView } from '@/components/community/TrackView';
import { isFavorited } from '@/lib/library';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function HelpArticlePage({ params }: { params: { slug: string } }) {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  const article = await getArticleBySlug(params.slug);
  if (!article) notFound();

  const saved = me ? await isFavorited(me.id, 'article', article.id) : false;
  const title = lang === 'ar' ? article.titleAr : article.titleEn;
  const body = lang === 'ar' ? article.bodyAr : article.bodyEn;

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      {me ? <TrackView kind="article" targetId={article.id} title={title} href={`/help/${article.slug}`} /> : null}
      <nav className="muted flex items-center gap-2 text-[11px]">
        <Link href="/help" className="hover:text-gold-300">
          {lang === 'ar' ? 'مركز المساعدة' : 'Help Center'}
        </Link>
        <span>/</span>
        <Link href={`/help?category=${article.category}`} className="hover:text-gold-300">
          {categoryLabel(article.category, lang)}
        </Link>
      </nav>

      <article className="panel p-5">
        <h1 className="display-lg !text-2xl">{title}</h1>
        <p className="muted mt-1 text-[11px]">
          {article.views} {lang === 'ar' ? 'قراءة' : 'views'} · {lang === 'ar' ? 'آخر تحديث' : 'updated'}{' '}
          {new Date(article.updatedAt).toISOString().slice(0, 10)}
        </p>
        <div className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-white/85">{body}</div>
        {article.tags.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-1">
            {article.tags.map((t) => (
              <Link key={t} href={`/help?q=${encodeURIComponent(t)}`} className="chip text-[10px]">
                #{t}
              </Link>
            ))}
          </div>
        ) : null}
      </article>

      <div className="flex items-center gap-2">
        <FavoriteButton kind="article" targetId={article.id} title={title} href={`/help/${article.slug}`} initial={saved} signedIn={Boolean(me)} />
        <span className="muted text-[11px]">{lang === 'ar' ? 'حفظ المقال' : 'Save this article'}</span>
      </div>

      <HelpFeedback slug={article.slug} signedIn={Boolean(me)} lang={lang} initialHelpful={article.helpful} />

      <p className="muted text-[11px]">
        {lang === 'ar' ? 'محتاج مساعدة بشرية؟ ' : 'Need a human? '}
        <Link href="/support" className="text-gold-300">
          {lang === 'ar' ? 'افتح تذكرة دعم' : 'Open a support ticket'}
        </Link>
      </p>
    </div>
  );
}
