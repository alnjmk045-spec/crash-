import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { CreateSpaceForm } from '@/components/community/CreateSpaceForm';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function NewForumPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/community/forums/new');

  return (
    <div className="mx-auto max-w-2xl space-y-4 py-6">
      <h1 className="display-lg !text-2xl">{lang === 'ar' ? 'منتدى جديد' : 'New forum'}</h1>
      <CreateSpaceForm kind="FORUM" lang={lang} />
    </div>
  );
}
