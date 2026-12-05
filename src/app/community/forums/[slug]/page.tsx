import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { getSpaceBySlug, listPosts, serializePost, likedPostIds, canPostInSpace } from '@/lib/community';
import { PostComposer } from '@/components/community/PostComposer';
import { JoinButton } from '@/components/community/JoinButton';
import { Empty } from '@/components/community/Empty';
import { TrackView } from '@/components/community/TrackView';
import { timeAgo } from '@/lib/utils';
import { Avatar } from '@/components/Avatar';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function ForumPage({ params }: { params: { slug: string } }) {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  const space = await getSpaceBySlug(params.slug, me?.id ?? null);
  if (!space || space.kind !== 'FORUM') notFound();

  const { posts } = await listPosts({ viewerId: me?.id ?? null, spaceId: space.id, take: 30 });
  const liked = await likedPostIds(me?.id, posts.map((p) => p.id));
  const isMember = Boolean(space.viewerRole);
  const canPost = canPostInSpace({ visibility: space.visibility, isMember, viewerId: me?.id });

  return (
    <div className="mx-auto max-w-3xl space-y-5 py-6">
      {me ? <TrackView kind="space" targetId={space.id} title={space.name} href={`/community/forums/${space.slug}`} /> : null}

      <header className="panel p-5">
        <div className="flex flex-wrap items-start gap-4">
          <span className="text-4xl" aria-hidden="true">
            {space.icon}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="display-lg !text-2xl">{space.name}</h1>
            {space.description ? <p className="mt-1 text-sm text-white/70">{space.description}</p> : null}
            <p className="muted mt-1 text-[11px]">
              {space.postCount} {lang === 'ar' ? 'موضوع' : 'threads'} · {space.memberCount} {lang === 'ar' ? 'عضو' : 'members'}
            </p>
          </div>
          <JoinButton slug={space.slug} initialJoined={isMember} initialCount={space.memberCount} signedIn={Boolean(me)} lang={lang} isOwner={me?.id === space.ownerId} />
        </div>
      </header>

      {canPost ? (
        <PostComposer spaces={[{ id: space.id, name: space.name, kind: space.kind }]} defaultSpaceId={space.id} requireTitle lang={lang} placeholder={lang === 'ar' ? 'اكتب الموضوع…' : 'Write the thread…'} />
      ) : null}

      {posts.length === 0 ? (
        <Empty title={lang === 'ar' ? 'مفيش مواضيع لسه.' : 'No threads yet.'} hint={canPost ? (lang === 'ar' ? 'افتح أول موضوع.' : 'Open the first thread.') : undefined} />
      ) : (
        <ul className="space-y-2">
          {posts.map((p) => {
            const s = serializePost(p, liked.has(p.id));
            return (
              <li key={p.id}>
                <Link href={`/community/post/${p.id}`} className="panel block p-4 hover:border-gold-500/40">
                  <p className="text-sm font-semibold text-white/95">{p.title || p.body.slice(0, 80)}</p>
                  <p className="muted mt-1 line-clamp-2 text-[11px]">{p.body}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <Avatar src={s.author.avatarUrl} name={s.author.displayName} size={20} />
                    <span className="muted text-[10px]">
                      {s.author.displayName} · {timeAgo(p.createdAt, lang)} · 💬 {p.commentCount} · ♥ {p.likeCount}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
