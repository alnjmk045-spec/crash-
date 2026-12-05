import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getPostForViewer, serializePost, canModerateSpace } from '@/lib/community';
import { isFavorited } from '@/lib/library';
import { PostCard } from '@/components/community/PostCard';
import { CommentsSection } from '@/components/community/CommentsSection';
import { DeletePostButton } from '@/components/community/DeletePostButton';
import { TrackView } from '@/components/community/TrackView';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function PostPage({ params }: { params: { id: string } }) {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);

  let post;
  try {
    post = await getPostForViewer(params.id, me?.id ?? null);
  } catch {
    notFound();
  }

  const [likedRow, saved, member] = await Promise.all([
    me ? prisma.postLike.findUnique({ where: { postId_userId: { postId: post.id, userId: me.id } } }) : null,
    me ? isFavorited(me.id, 'post', post.id) : false,
    me && post.space ? prisma.spaceMember.findUnique({ where: { spaceId_userId: { spaceId: post.space.id, userId: me.id } } }) : null
  ]);

  const canDelete =
    Boolean(me) &&
    (me!.id === post.authorId ||
      canModerateSpace({ viewerId: me!.id, ownerId: post.space ? '' : '', memberRole: (member?.role as 'MEMBER' | 'MODERATOR' | 'OWNER' | undefined) ?? null }));

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      {me ? <TrackView kind="post" targetId={post.id} title={post.title || post.body.slice(0, 80)} href={`/community/post/${post.id}`} /> : null}
      <nav className="muted flex items-center gap-2 text-[11px]">
        <Link href="/community" className="hover:text-gold-300">
          {lang === 'ar' ? 'المجتمع' : 'Community'}
        </Link>
        <span>/</span>
        <span>{lang === 'ar' ? 'منشور' : 'Post'}</span>
      </nav>

      <PostCard post={serializePost(post, Boolean(likedRow))} signedIn={Boolean(me)} lang={lang} />

      <div className="flex items-center gap-3">
        {saved ? <span className="chip chip-gold text-[10px]">{lang === 'ar' ? 'محفوظ' : 'Saved'}</span> : null}
        {canDelete ? <DeletePostButton postId={post.id} lang={lang} /> : null}
      </div>

      <CommentsSection postId={post.id} signedIn={Boolean(me)} lang={lang} initialCount={post.commentCount} />
    </div>
  );
}
