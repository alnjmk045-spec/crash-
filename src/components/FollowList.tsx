import Link from 'next/link';
import { prisma } from '@/lib/db';
import { Avatar } from '@/components/Avatar';
import { UserBadges } from '@/components/UserBadges';
import { getCurrentUser } from '@/lib/auth';
import { fmt } from '@/lib/utils';

type Mode = 'followers' | 'following';

/**
 * Shared list used by both /u/[username]/followers and /u/[username]/following.
 * Renders people as tappable rows so a visitor can hop between profiles.
 */
export async function FollowList({ username, mode }: { username: string; mode: Mode }) {
  const user = await prisma.user.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      verified: true,
      isRoot: true,
      role: true,
      profile: { select: { displayName: true, avatarUrl: true, followersVisible: true } }
    }
  });
  if (!user) return null;

  // A closed followers list is only visible to the account owner.
  if (mode === 'followers' && user.profile?.followersVisible === false) {
    const viewer = await getCurrentUser().catch(() => null);
    if (viewer?.id !== user.id) {
      return (
        <main className="container-fx mx-auto max-w-2xl py-8">
          <div className="rounded-2xl border border-dashed border-white/10 px-6 py-16 text-center">
            <p className="text-3xl">🔒</p>
            <p className="mt-3 text-sm text-white/60">قائمة المتابعين مغلقة لهذا الحساب.</p>
            <Link href={`/u/${user.username}`} className="btn-ghost mt-4 inline-flex text-xs">
              رجوع للملف
            </Link>
          </div>
        </main>
      );
    }
  }

  const rows = await prisma.follow.findMany({
    where: mode === 'followers' ? { followingId: user.id } : { followerId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 200,
    include: {
      follower: {
        select: {
          id: true, username: true, verified: true, isRoot: true, role: true,
          profile: { select: { displayName: true, avatarUrl: true, bio: true } }
        }
      },
      following: {
        select: {
          id: true, username: true, verified: true, isRoot: true, role: true,
          profile: { select: { displayName: true, avatarUrl: true, bio: true } }
        }
      }
    }
  });

  const people = rows.map((r) => (mode === 'followers' ? r.follower : r.following));
  const ownerName = user.profile?.displayName || user.username;
  const title = mode === 'followers' ? 'المتابعين' : 'يتابع';
  const empty =
    mode === 'followers'
      ? 'مفيش متابعين لسه — شارك صفحتك عشان الناس تلاقيك.'
      : 'الحساب ده مش بيتابع حد لسه.';

  return (
    <main className="container-fx mx-auto max-w-2xl py-8">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h1 className="heading text-xl sm:text-2xl">
            {title} <span className="text-white/35">· {fmt(people.length)}</span>
          </h1>
          <p className="muted mt-1 text-xs">
            <Link href={`/u/${user.username}`} className="hover:text-gold-300">
              @{user.username}
            </Link>{' '}
            — {ownerName}
          </p>
        </div>
        <Link href={`/u/${user.username}`} className="btn-ghost text-xs">
          رجوع للملف
        </Link>
      </div>

      <div className="mb-4 flex gap-2">
        <Link
          href={`/u/${user.username}/followers`}
          className={`btn-ghost flex-1 text-xs ${mode === 'followers' ? 'border-gold-500/60 text-gold-200' : ''}`}
        >
          المتابعين
        </Link>
        <Link
          href={`/u/${user.username}/following`}
          className={`btn-ghost flex-1 text-xs ${mode === 'following' ? 'border-gold-500/60 text-gold-200' : ''}`}
        >
          يتابع
        </Link>
      </div>

      {people.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 px-6 py-14 text-center text-sm text-white/40">
          {empty}
        </div>
      ) : (
        <ul className="panel divide-y divide-white/[0.06] overflow-hidden">
          {people.map((p) => {
            const name = p.profile?.displayName || p.username;
            return (
              <li key={p.id}>
                <Link href={`/u/${p.username}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-white/[0.03]">
                  <Avatar src={p.profile?.avatarUrl} name={name} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 truncate text-sm font-semibold text-white">
                      {name}
                      <UserBadges user={p} size={13} />
                    </span>
                    <span className="block truncate text-xs text-white/40">@{p.username}</span>
                    {p.profile?.bio && (
                      <span className="mt-0.5 block truncate text-[11px] text-white/30">{p.profile.bio}</span>
                    )}
                  </span>
                  <span className="text-xs text-gold-300/80">عرض</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
