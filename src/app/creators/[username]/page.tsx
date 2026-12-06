import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { listPlaylists } from '@/lib/creator';
import { isFavorited } from '@/lib/library';
import { Avatar } from '@/components/Avatar';
import { FollowButton } from '@/components/FollowButton';
import { FavoriteButton } from '@/components/community/FavoriteButton';
import { TrackView } from '@/components/community/TrackView';
import { Empty } from '@/components/community/Empty';
import { timeAgo } from '@/lib/utils';
import { isSeedAccount } from '@/lib/seed-accounts';
import { PUBLIC_AUTHOR, isPublicAuthor } from '@/lib/videos';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/** A creator channel: profile, published videos, public playlists and follow. */
export default async function CreatorChannelPage({ params }: { params: { username: string } }) {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);

  const user = await prisma.user.findUnique({
    where: { username: params.username },
    include: { profile: true, _count: { select: { followsTo: true, followsFrom: true } } }
  });
  if (!user) notFound();
  // Seeded demo accounts are fixtures, not people: no public channel page.
  if (isSeedAccount(user)) notFound();
  // The owner, staff and the owner's own test sign-ups have no public channel.
  if (!isPublicAuthor(user) && me?.id !== user.id) notFound();

  const [videos, playlists, isFollowing, videoAgg, saved, followRow] = await Promise.all([
    prisma.video.findMany({
      where: { authorId: user.id, status: 'PUBLISHED', visibility: 'PUBLIC', author: PUBLIC_AUTHOR },
      orderBy: { publishedAt: 'desc' },
      take: 12,
      select: { id: true, title: true, caption: true, thumbnailUrl: true, viewCount: true, likeCount: true, publishedAt: true, createdAt: true, durationSec: true }
    }),
    listPlaylists(user.id, me?.id ?? null),
    me ? prisma.follow.findUnique({ where: { followerId_followingId: { followerId: me.id, followingId: user.id } } }) : null,
    prisma.video.aggregate({ where: { authorId: user.id, status: 'PUBLISHED' }, _sum: { viewCount: true, likeCount: true }, _count: true }),
    me ? isFavorited(me.id, 'creator', user.id) : false,
    prisma.follow.count({ where: { followingId: user.id } })
  ]);
  const followers = followRow;

  const displayName = user.profile?.displayName || user.username;

  return (
    <div className="mx-auto max-w-3xl space-y-5 py-6">
      {me ? <TrackView kind="creator" targetId={user.id} title={displayName} href={`/creators/${user.username}`} /> : null}

      <header className="panel overflow-hidden">
        {user.profile?.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.profile.bannerUrl} alt="" className="h-32 w-full object-cover opacity-80" />
        ) : (
          <div className="h-20 w-full bg-gradient-to-r from-gold-500/20 via-ink-800 to-ink-900" />
        )}
        <div className="flex flex-wrap items-end gap-4 p-5">
          <Avatar src={user.profile?.avatarUrl} name={displayName} size={64} frame={user.equippedFrame} />
          <div className="min-w-0 flex-1">
            <h1 className="display-lg !text-2xl">
              {displayName}
              {user.verified ? <span className="text-gold-300"> ✓</span> : null}
            </h1>
            <p className="muted text-[11px]">
              @{user.username}
              {user.profile?.isCreator ? ` · ${lang === 'ar' ? 'مبدع' : 'creator'}` : ''}
              {user.profile?.creatorSince ? ` · ${lang === 'ar' ? 'من' : 'since'} ${new Date(user.profile.creatorSince).getFullYear()}` : ''}
            </p>
            {user.profile?.bio ? <p className="mt-2 text-sm text-white/70">{user.profile.bio}</p> : null}
          </div>
          <div className="flex items-center gap-2">
            <FavoriteButton kind="creator" targetId={user.id} title={displayName} href={`/creators/${user.username}`} initial={saved} signedIn={Boolean(me)} />
            <FollowButton username={user.username} initialFollowing={Boolean(isFollowing)} initialFollowers={followers} isMe={me?.id === user.id} />
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-3 border-t border-white/5 p-4 text-center sm:grid-cols-4">
          {[
            { k: lang === 'ar' ? 'فيديوهات' : 'Videos', v: videoAgg._count },
            { k: lang === 'ar' ? 'مشاهدات' : 'Views', v: videoAgg._sum.viewCount || 0 },
            { k: lang === 'ar' ? 'إعجابات' : 'Likes', v: videoAgg._sum.likeCount || 0 },
            { k: lang === 'ar' ? 'متابعين' : 'Followers', v: followers }
          ].map((s) => (
            <div key={s.k}>
              <dt className="muted text-[10px]">{s.k}</dt>
              <dd className="text-lg font-semibold text-gold-200">{s.v}</dd>
            </div>
          ))}
        </dl>
      </header>

      <section>
        <h2 className="text-sm font-semibold text-white/80">{lang === 'ar' ? 'أحدث الفيديوهات' : 'Latest videos'}</h2>
        {videos.length === 0 ? (
          <div className="mt-3">
            <Empty title={lang === 'ar' ? 'مفيش فيديوهات منشورة.' : 'No published videos yet.'} />
          </div>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {videos.map((v) => (
              <li key={v.id}>
                <Link href={`/v/${v.id}`} className="panel block overflow-hidden hover:border-gold-500/40">
                  {v.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={v.thumbnailUrl} alt="" className="h-32 w-full object-cover" loading="lazy" />
                  ) : (
                    <div className="h-32 w-full bg-ink-800" />
                  )}
                  <div className="p-3">
                    <p className="line-clamp-2 text-sm text-white/90">{v.title || v.caption}</p>
                    <p className="muted mt-1 text-[10px]">
                      {v.viewCount} 👁 · {timeAgo(v.publishedAt || v.createdAt, lang)}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-sm font-semibold text-white/80">{lang === 'ar' ? 'قوائم التشغيل' : 'Playlists'}</h2>
        {playlists.length === 0 ? (
          <p className="muted mt-2 text-xs">{lang === 'ar' ? 'مفيش قوائم تشغيل عامة.' : 'No public playlists.'}</p>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {playlists.map((p) => (
              <li key={p.id}>
                <Link href={`/playlists/${p.id}`} className="panel block p-3 hover:border-gold-500/40">
                  <p className="truncate text-sm text-white/90">{p.title}</p>
                  <p className="muted text-[10px]">
                    {p.itemCount} {lang === 'ar' ? 'فيديو' : 'videos'} · {p.visibility}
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
