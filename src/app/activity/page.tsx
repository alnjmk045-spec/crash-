import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { PageHero } from '@/components/PageHero';
import { ActivityTimeline } from '@/components/community/ActivityTimeline';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function ActivityPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/activity');

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      <PageHero
        kicker={lang === 'ar' ? 'نشاطي' : 'My Activity'}
        title={lang === 'ar' ? 'كل اللي عملته' : 'Everything you did'}
        sub={lang === 'ar' ? 'منشوراتك، تعليقاتك، ألعابك، إنجازاتك، ونقاطك في خط زمني واحد.' : 'Your posts, comments, games, achievements and points in one timeline.'}
        icon="🧭"
      />
      <ActivityTimeline lang={lang} />
    </div>
  );
}
