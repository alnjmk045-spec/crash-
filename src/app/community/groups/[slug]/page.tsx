import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getSpaceBySlug, listPosts, serializePost, likedPostIds, canPostInSpace, canModerateSpace } from '@/lib/community';
import { PostCard } from '@/components/community/PostCard';
import { PostComposer } from '@/components/community/PostComposer';
import { JoinButton } from '@/components/community/JoinButton';
import { Empty } from '@/components/community/Empty';
import { TrackView } from '@/components/community/TrackView';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function GroupPage({ params }: { params: { slug: string } }) {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  const space = await getSpaceBySlug(params.slug, me?.id ?? null);
  if (!space || space.kind !== 'GROUP') notFound();

  const [{ posts }, members] = await Promise.all([
    listPosts({ viewerId: me?.id ?? null, spaceId: space.id, take: 20 }),
    prisma.spaceMember.findMany({
      where: { spaceId: space.id },
      orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
      take: 8,
      include: { user: { select: { username: true, profile: { select: { displayName: true, avatarUrl: true } } } } }
    })
  ]);
  const liked = await likedPostIds(me?.id, posts.map((p) => p.id));
  const isMember = Boolean(space.viewerRole);
  const canPost = canPostInSpace({ visibility: space.visibility, isMember, viewerId: me?.id });
  const canModerate = canModerateSpace({ viewerId: me?.id, ownerId: space.ownerId, memberRole: space.viewerRole });

  return (
    <div className="mx-auto max-w-3xl space-y-5 py-6">
      {me ? <TrackView kind="space" targetId={space.id} title={space.name} href={`/community/groups/${space.slug}`} /> : null}

      <header className="panel p-5">
        <div className="flex flex-wrap items-start gap-4">
          <span className="text-4xl" aria-hidden="true">
            {space.icon}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="display-lg !text-2xl">{space.name}</h1>
            {space.description ? <p className="mt-1 text-sm text-white/70">{space.description}</p> : null}
            <p className="muted mt-1 text-[11px]">
              {space.memberCount} {lang === 'ar' ? 'عضو' : 'members'} · {space.postCount} {lang === 'ar' ? 'منشور' : 'posts'} ·{' '}
              {space.visibility === 'RESTRICTED' ? (lang === 'ar' ? 'للأعضاء فقط' : 'members only') : lang === 'ar' ? 'عام' : 'public'}
            </p>
          </div>
          <JoinButton slug={space.slug} initialJoined={isMember} initialCount={space.memberCount} signedIn={Boolean(me)} lang={lang} isOwner={me?.id === space.ownerId} />
        </div>

        {members.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/5 pt-3">
            <span className="muted text-[11px]">{lang === 'ar' ? 'الأعضاء:' : 'Members:'}</span>
            {members.map((m) => (
              <Link key={m.user.username} href={`/u/${m.user.username}`} className="chip text-[10px]">
                {m.user.profile?.displayName || m.user.username}
                {m.role === 'OWNER' ? ' · owner' : m.role === 'MODERATOR' ? ' · mod' : ''}
              </Link>
            ))}
          </div>
        ) : null}
        {canModerate ? <p className="muted mt-2 text-[10px]">{lang === 'ar' ? 'أنت تقدر تحذف أي منشور في المجموعة.' : 'You can remove any post in this group.'}</p> : null}
      </header>

      {canPost ? (
        <PostComposer spaces={[{ id: space.id, name: space.name, kind: space.kind }]} defaultSpaceId={space.id} lang={lang} placeholder={lang === 'ar' ? `اكتب في ${space.name}…` : `Post in ${space.name}…`} />
      ) : (
        <div className="panel flex flex-wrap items-center gap-3 p-4">
          <p className="text-sm text-white/70">
            {me ? (lang === 'ar' ? 'انضم للمجموعة عشان تنشر فيها.' : 'Join the group to post in it.') : lang === 'ar' ? 'سجّل الدخول عشان تنشر.' : 'Sign in to post.'}
          </p>
        </div>
      )}

      {posts.length === 0 ? (
        <Empty title={lang === 'ar' ? 'مفيش منشورات في المجموعة دي بعد.' : 'No posts in this group yet.'} hint={canPost ? (lang === 'ar' ? 'ابدأ أول موضوع.' : 'Start the first post.') : undefined} />
      ) : (
        <div className="space-y-3">
          {posts.map((p) => (
            <PostCard key={p.id} post={serializePost(p, liked.has(p.id))} signedIn={Boolean(me)} lang={lang} />
          ))}
        </div>
      )}
    </div>
  );
}
