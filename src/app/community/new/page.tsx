import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { listSpaces } from '@/lib/community';
import { PostComposer } from '@/components/community/PostComposer';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function NewPostPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/community/new');
  const mine = await listSpaces({ viewerId: me.id, mine: true, take: 50 });

  return (
    <div className="mx-auto max-w-2xl space-y-4 py-6">
      <h1 className="display-lg !text-2xl">{lang === 'ar' ? 'منشور جديد' : 'New post'}</h1>
      <PostComposer spaces={mine.map((s) => ({ id: s.id, name: s.name, kind: s.kind }))} lang={lang} />
      <p className="muted text-[11px]">
        {lang === 'ar' ? 'المنشورات العامة بتظهر لكل الأعضاء. اكتب بلغتك، والإشارة بـ @ بتوصّل تنبيه.' : 'Public posts appear to all members. Use @ to mention someone.'}
      </p>
    </div>
  );
}
