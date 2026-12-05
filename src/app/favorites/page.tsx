import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { PageHero } from '@/components/PageHero';
import { LibraryList } from '@/components/community/LibraryList';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function FavoritesPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/favorites');

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      <PageHero
        kicker={lang === 'ar' ? 'المفضلة' : 'Favorites'}
        title={lang === 'ar' ? 'المحفوظات' : 'Saved'}
        sub={lang === 'ar' ? 'كل حاجة حفظتها: فيديوهات، منشورات، مقالات، ألعاب، ومبدعين.' : 'Everything you saved: videos, posts, articles, games and creators.'}
        icon="⭐"
      />
      <LibraryList mode="favorites" lang={lang} />
    </div>
  );
}
