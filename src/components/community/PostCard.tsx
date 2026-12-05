import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { timeAgo } from '@/lib/utils';
import { LikeButton } from './LikeButton';
import { FavoriteButton } from './FavoriteButton';
import type { serializePost } from '@/lib/community';

type Post = ReturnType<typeof serializePost>;

/** One post in a feed. Server-rendered; the like and save buttons are client. */
export function PostCard({ post, signedIn, lang = 'ar', compact = false }: { post: Post; signedIn: boolean; lang?: 'ar' | 'en'; compact?: boolean }) {
  return (
    <article className="panel p-4">
      <header className="flex items-start gap-3">
        <Link href={`/u/${post.author.username}`}>
          <Avatar src={post.author.avatarUrl} name={post.author.displayName} size={36} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white/90">
            <Link href={`/u/${post.author.username}`} className="hover:text-gold-300">
              {post.author.displayName}
            </Link>
            {post.author.verified ? <span className="text-gold-300"> ✓</span> : null}
            {post.author.isCreator ? <span className="chip ml-2 !px-2 !py-0.5 text-[10px]">{lang === 'ar' ? 'مبدع' : 'Creator'}</span> : null}
          </p>
          <p className="muted text-[11px]">
            {timeAgo(post.createdAt, lang)}
            {post.space ? (
              <>
                {' · '}
                <Link href={post.space.kind === 'FORUM' ? `/community/forums/${post.space.slug}` : `/community/groups/${post.space.slug}`} className="hover:text-gold-300">
                  {post.space.icon} {post.space.name}
                </Link>
              </>
            ) : null}
          </p>
        </div>
      </header>

      <div className="mt-3">
        {post.title ? (
          <Link href={`/community/post/${post.id}`} className="block text-base font-semibold text-white/95 hover:text-gold-200">
            {post.title}
          </Link>
        ) : null}
        <p className={`mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-white/85 ${compact ? 'line-clamp-4' : ''}`}>{post.body}</p>
        {post.mediaUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.mediaUrl} alt="" className="mt-3 max-h-80 w-full rounded-xl object-cover" loading="lazy" />
        ) : null}
      </div>

      <footer className="mt-3 flex items-center gap-2">
        <LikeButton postId={post.id} initialLiked={post.liked} initialCount={post.likeCount} signedIn={signedIn} lang={lang} />
        <Link href={`/community/post/${post.id}`} className="chip">
          💬 {post.commentCount}
        </Link>
        <FavoriteButton
          kind="post"
          targetId={post.id}
          title={post.title || post.body.slice(0, 80)}
          href={`/community/post/${post.id}`}
          initial={false}
          signedIn={signedIn}
        />
        {post.status !== 'PUBLISHED' ? <span className="chip !text-[10px] text-red-300">{post.status}</span> : null}
      </footer>
    </article>
  );
}
