import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { PageHero } from '@/components/PageHero';
import { LibraryList } from '@/components/community/LibraryList';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function RecentlyViewedPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/recently-viewed');

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      <PageHero
        kicker={lang === 'ar' ? 'آخر ما شاهدت' : 'Recently viewed'}
        title={lang === 'ar' ? 'رجعت لآخر حاجة؟' : 'Pick up where you left off'}
        sub={lang === 'ar' ? 'آخر الصفحات اللي فتحتها على المنصة. السجل ده خاص بيك وبتقدر تمسحه.' : 'The last pages you opened. This list is private and you can clear it.'}
        icon="🕘"
      />
      <LibraryList mode="history" lang={lang} />
    </div>
  );
}
