import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { listSpaces } from '@/lib/community';
import { PageHero } from '@/components/PageHero';
import { Empty } from '@/components/community/Empty';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function GroupsPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  const [spaces, mine] = await Promise.all([
    listSpaces({ kind: 'GROUP', viewerId: me?.id ?? null, take: 40 }),
    me ? listSpaces({ viewerId: me.id, mine: true, kind: 'GROUP', take: 40 }) : Promise.resolve([])
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-6">
      <PageHero
        kicker={lang === 'ar' ? 'مجموعات' : 'Groups'}
        title={lang === 'ar' ? 'المجموعات' : 'Groups'}
        sub={lang === 'ar' ? 'مجموعات بمواضيع مشتركة. انضم، واكتب في فيد المجموعة.' : 'Groups around shared interests. Join and post in the group feed.'}
        icon="👥"
      >
        {me ? (
          <Link href="/community/groups/new" className="btn-gold text-sm">
            {lang === 'ar' ? 'أنشئ مجموعة' : 'Create a group'}
          </Link>
        ) : (
          <Link href="/login" className="btn-gold text-sm">
            {lang === 'ar' ? 'سجّل الدخول' : 'Sign in'}
          </Link>
        )}
      </PageHero>

      {mine.length > 0 ? (
        <section>
          <h2 className="text-sm font-semibold text-white/80">{lang === 'ar' ? 'مجموعاتك' : 'Your groups'}</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {mine.map((s) => (
              <li key={s.id}>
                <Link href={`/community/groups/${s.slug}`} className="panel block p-3 hover:border-gold-500/40">
                  <p className="truncate text-sm text-white/90">
                    {s.icon} {s.name}
                  </p>
                  <p className="muted text-[11px]">
                    {s.memberCount} {lang === 'ar' ? 'عضو' : 'members'}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <h2 className="text-sm font-semibold text-white/80">{lang === 'ar' ? 'كل المجموعات' : 'All groups'}</h2>
        {spaces.length === 0 ? (
          <div className="mt-3">
            <Empty
              title={lang === 'ar' ? 'مفيش مجموعات لسه.' : 'No groups yet.'}
              hint={lang === 'ar' ? 'اعمل أول مجموعة وابدأ.' : 'Create the first group.'}
              cta={me ? (lang === 'ar' ? 'أنشئ مجموعة' : 'Create a group') : undefined}
              href={me ? '/community/groups/new' : undefined}
            />
          </div>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {spaces.map((s) => (
              <li key={s.id}>
                <Link href={`/community/groups/${s.slug}`} className="panel block p-3 hover:border-gold-500/40">
                  <p className="truncate text-sm text-white/90">
                    {s.icon} {s.name}
                  </p>
                  {s.description ? <p className="muted mt-1 line-clamp-2 text-[11px]">{s.description}</p> : null}
                  <p className="muted mt-1 text-[10px]">
                    {s.memberCount} {lang === 'ar' ? 'عضو' : 'members'} · {s.postCount} {lang === 'ar' ? 'منشور' : 'posts'}
                    {s.visibility === 'RESTRICTED' ? ` · ${lang === 'ar' ? 'للأعضاء' : 'members only'}` : ''}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
