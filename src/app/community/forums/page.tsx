import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { listSpaces } from '@/lib/community';
import { PageHero } from '@/components/PageHero';
import { Empty } from '@/components/community/Empty';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function ForumsPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  const spaces = await listSpaces({ kind: 'FORUM', viewerId: me?.id ?? null, take: 40 });

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-6">
      <PageHero
        kicker={lang === 'ar' ? 'منتديات' : 'Forums'}
        title={lang === 'ar' ? 'المنتديات' : 'Forums'}
        sub={lang === 'ar' ? 'مواضيع منظمة، كل موضوع له عنوان وردود.' : 'Organised discussions: every thread has a title and replies.'}
        icon="💬"
      >
        {me ? (
          <Link href="/community/forums/new" className="btn-gold text-sm">
            {lang === 'ar' ? 'أنشئ منتدى' : 'Create a forum'}
          </Link>
        ) : (
          <Link href="/login" className="btn-gold text-sm">
            {lang === 'ar' ? 'سجّل الدخول' : 'Sign in'}
          </Link>
        )}
      </PageHero>

      {spaces.length === 0 ? (
        <Empty
          title={lang === 'ar' ? 'مفيش منتديات لسه.' : 'No forums yet.'}
          hint={lang === 'ar' ? 'أنشئ أول منتدى.' : 'Create the first forum.'}
          cta={me ? (lang === 'ar' ? 'أنشئ منتدى' : 'Create a forum') : undefined}
          href={me ? '/community/forums/new' : undefined}
        />
      ) : (
        <ul className="space-y-2">
          {spaces.map((s) => (
            <li key={s.id}>
              <Link href={`/community/forums/${s.slug}`} className="panel block p-4 hover:border-gold-500/40">
                <p className="text-sm text-white/90">
                  {s.icon} {s.name}
                </p>
                {s.description ? <p className="muted mt-1 text-[11px]">{s.description}</p> : null}
                <p className="muted mt-1 text-[10px]">
                  {s.postCount} {lang === 'ar' ? 'موضوع' : 'threads'} · {s.memberCount} {lang === 'ar' ? 'عضو' : 'members'}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
