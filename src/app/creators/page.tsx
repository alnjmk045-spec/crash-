import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { PageHero } from '@/components/PageHero';
import { Avatar } from '@/components/Avatar';
import { Empty } from '@/components/community/Empty';
import { PUBLIC_AUTHOR } from '@/lib/videos';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function CreatorsPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);

  const profiles = await prisma.profile.findMany({
    // Demo creators are shown on purpose: the directory should look alive.
    // Money and exports are where demo accounts are excluded, not display.
    where: { isCreator: true, user: PUBLIC_AUTHOR },
    take: 60,
    include: { user: { select: { id: true, username: true, verified: true, equippedFrame: true, _count: { select: { videos: true } } } } }
  });

  const ids = profiles.map((p) => p.userId);
  const followerRows = ids.length
    ? await prisma.follow.groupBy({
        by: ['followingId'],
        // Seeded accounts following someone are not an audience.
        where: { followingId: { in: ids }, follower: { seeded: false } },
        _count: { _all: true }
      })
    : [];
  const followerMap = new Map(followerRows.map((r) => [r.followingId, r._count._all]));

  const creators = profiles
    .map((p) => ({
      userId: p.userId,
      username: p.user.username,
      displayName: p.displayName || p.user.username,
      avatarUrl: p.avatarUrl,
      bio: p.bio,
      verified: p.user.verified,
      videos: p.user._count.videos,
      followers: followerMap.get(p.userId) || 0
    }))
    .sort((a, b) => b.followers - a.followers || b.videos - a.videos);

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-6">
      <PageHero
        kicker={lang === 'ar' ? 'صناع المحتوى' : 'Creators'}
        title={lang === 'ar' ? 'قنوات المبدعين' : 'Creator channels'}
        sub={lang === 'ar' ? 'تابع مبدعين، شوف قنواتهم وقوائم التشغيل بتاعتهم.' : 'Follow creators and browse their channels and playlists.'}
        icon="🎬"
      />

      {creators.length === 0 ? (
        <Empty
          title={lang === 'ar' ? 'مفيش مبدعين معتمدين لسه.' : 'No creator channels yet.'}
          hint={lang === 'ar' ? 'التقديم على برنامج المبدعين من الاستوديو.' : 'Apply from the creator studio.'}
          cta={me ? (lang === 'ar' ? 'استوديو المبدع' : 'Creator studio') : undefined}
          href={me ? '/studio' : undefined}
        />
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {creators.map((c) => (
            <li key={c.userId}>
              <Link href={`/creators/${c.username}`} className="panel flex items-center gap-3 p-3 hover:border-gold-500/40">
                <Avatar src={c.avatarUrl} name={c.displayName} size={40} />
                <div className="min-w-0">
                  <p className="truncate text-sm text-white/90">
                    {c.displayName}
                    {c.verified ? <span className="text-gold-300"> ✓</span> : null}
                  </p>
                  <p className="muted text-[11px]">
                    {c.followers} {lang === 'ar' ? 'متابع' : 'followers'} · {c.videos} {lang === 'ar' ? 'فيديو' : 'videos'}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
