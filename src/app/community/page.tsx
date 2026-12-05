import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { listPosts, listSpaces, serializePost, likedPostIds, FEED_TABS, type FeedTab } from '@/lib/community';
import { PageHero } from '@/components/PageHero';
import { PostCard } from '@/components/community/PostCard';
import { PostComposer } from '@/components/community/PostComposer';
import { Empty } from '@/components/community/Empty';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function CommunityPage({ searchParams }: { searchParams: { tab?: string } }) {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  const tabRaw = searchParams.tab || 'latest';
  const tab: FeedTab = (FEED_TABS as readonly string[]).includes(tabRaw) ? (tabRaw as FeedTab) : 'latest';

  const [{ posts }, groups, forums, mine] = await Promise.all([
    listPosts({ viewerId: me?.id ?? null, tab, take: 20 }),
    listSpaces({ kind: 'GROUP', viewerId: me?.id ?? null, take: 6 }),
    listSpaces({ kind: 'FORUM', viewerId: me?.id ?? null, take: 6 }),
    me ? listSpaces({ viewerId: me.id, mine: true, take: 50 }) : Promise.resolve([])
  ]);
  const liked = await likedPostIds(me?.id, posts.map((p) => p.id));

  const tabs: { key: FeedTab; ar: string; en: string }[] = [
    { key: 'latest', ar: 'الأحدث', en: 'Latest' },
    { key: 'following', ar: 'بتتابعهم', en: 'Following' },
    { key: 'hot', ar: 'الرائج', en: 'Hot' }
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-6">
      <PageHero
        kicker={lang === 'ar' ? 'المجتمع' : 'Community'}
        title={lang === 'ar' ? 'مجتمع فورتريس' : 'FORTRESS Community'}
        sub={
          lang === 'ar'
            ? 'منشورات، مجموعات، ومنتديات. كل حاجة بتتكتب هنا حقيقية وبتتحفظ في حسابك.'
            : 'Posts, groups and forums. Everything written here is real and saved to your account.'
        }
        icon="👥"
      />

      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {tabs.map((t) => (
          <Link key={t.key} href={`/community?tab=${t.key}`} className={`chip whitespace-nowrap ${tab === t.key ? 'chip-gold' : ''}`}>
            {lang === 'ar' ? t.ar : t.en}
          </Link>
        ))}
        <Link href="/community/groups" className="chip whitespace-nowrap">
          {lang === 'ar' ? 'المجموعات' : 'Groups'}
        </Link>
        <Link href="/community/forums" className="chip whitespace-nowrap">
          {lang === 'ar' ? 'المنتديات' : 'Forums'}
        </Link>
      </div>

      {me ? (
        <PostComposer spaces={mine.map((s) => ({ id: s.id, name: s.name, kind: s.kind }))} lang={lang} />
      ) : (
        <div className="panel flex flex-wrap items-center gap-3 p-4">
          <p className="text-sm text-white/70">{lang === 'ar' ? 'سجّل الدخول عشان تنشر وتعلّق.' : 'Sign in to post and comment.'}</p>
          <Link href="/login" className="btn-gold ml-auto text-sm">
            {lang === 'ar' ? 'تسجيل الدخول' : 'Sign in'}
          </Link>
        </div>
      )}

      {tab === 'following' && posts.length === 0 ? (
        <Empty
          title={lang === 'ar' ? 'مفيش منشورات من اللي بتتابعهم.' : 'No posts from people you follow yet.'}
          hint={lang === 'ar' ? 'تابع مبدعين من صفحة المبدعين عشان تشوف منشوراتهم هنا.' : 'Follow creators to see their posts here.'}
          cta={lang === 'ar' ? 'المبدعين' : 'Creators'}
          href="/creators"
        />
      ) : posts.length === 0 ? (
        <Empty
          title={lang === 'ar' ? 'مفيش منشورات لسه.' : 'No posts yet.'}
          hint={lang === 'ar' ? 'كن أول واحد يكتب حاجة.' : 'Be the first to write something.'}
        />
      ) : (
        <div className="space-y-3">
          {posts.map((p) => (
            <PostCard key={p.id} post={serializePost(p, liked.has(p.id))} signedIn={Boolean(me)} lang={lang} />
          ))}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="panel p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white/85">{lang === 'ar' ? 'مجموعات' : 'Groups'}</h2>
            <Link href="/community/groups" className="muted text-[11px] hover:text-gold-300">
              {lang === 'ar' ? 'الكل' : 'All'}
            </Link>
          </div>
          <ul className="mt-3 space-y-2">
            {groups.length === 0 ? <li className="muted text-xs">{lang === 'ar' ? 'مفيش مجموعات بعد.' : 'No groups yet.'}</li> : null}
            {groups.map((g) => (
              <li key={g.id}>
                <Link href={`/community/groups/${g.slug}`} className="flex items-center gap-2 text-sm text-white/85 hover:text-gold-300">
                  <span aria-hidden="true">{g.icon}</span>
                  <span className="truncate">{g.name}</span>
                  <span className="muted ml-auto text-[10px]">{g.memberCount}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="panel p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white/85">{lang === 'ar' ? 'منتديات' : 'Forums'}</h2>
            <Link href="/community/forums" className="muted text-[11px] hover:text-gold-300">
              {lang === 'ar' ? 'الكل' : 'All'}
            </Link>
          </div>
          <ul className="mt-3 space-y-2">
            {forums.length === 0 ? <li className="muted text-xs">{lang === 'ar' ? 'مفيش منتديات بعد.' : 'No forums yet.'}</li> : null}
            {forums.map((f) => (
              <li key={f.id}>
                <Link href={`/community/forums/${f.slug}`} className="flex items-center gap-2 text-sm text-white/85 hover:text-gold-300">
                  <span aria-hidden="true">{f.icon}</span>
                  <span className="truncate">{f.name}</span>
                  <span className="muted ml-auto text-[10px]">{f.postCount}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
