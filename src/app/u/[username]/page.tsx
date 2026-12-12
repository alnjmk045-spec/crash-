import { notFound } from 'next/navigation';
import { AdSlot } from '@/components/AdSlot';
import { AdsterraNativeBanner } from '@/components/Adsterra';
import { AdSenseUnit } from '@/components/AdSense';
import Link from 'next/link';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { decorateForViewer, videoInclude, PUBLIC_AUTHOR } from '@/lib/videos';
import { Avatar } from '@/components/Avatar';
import { FollowButton } from '@/components/FollowButton';
import { UserBadges } from '@/components/UserBadges';
import { titleByCode } from '@/lib/titles';
import { VideoCard, type FeedVideo } from '@/components/VideoCard';
import { fmt } from '@/lib/utils';
import { vipProgress } from '@/lib/levels';
import { cookies } from 'next/headers';
import type { Lang } from '@/lib/i18n';
import { flagOf, countryName } from '@/lib/countries';
import { PageHero } from '@/components/PageHero';

/** Full numbers on this screen: a balance is never rounded and never abbreviated. */
const full = (n: number) => n.toLocaleString('en-US');

export const dynamic = 'force-dynamic';

export default async function ProfilePage({ params }: { params: { username: string } }) {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);

  const user = await prisma.user.findUnique({
    where: { username: params.username },
    include: { profile: true }
  });
  if (!user) notFound();
  // Neither does a deactivated account. A test sign-up we retired is gone for
  // everyone holding the link, not just missing from the sitemap.
  if (user.status !== 'ACTIVE') notFound();

  const isMe = me?.id === user.id;
  // A member can make their profile private; only they see it then.
  if (!isMe && user.profile && user.profile.profileVisible === false) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 py-10">
        <PageHero
          kicker={lang === 'ar' ? 'حساب خاص' : 'Private account'}
          title={lang === 'ar' ? 'الحساب ده خاص' : 'This account is private'}
          sub={
            lang === 'ar'
              ? 'صاحب الحساب قافل الملف الشخصي. مش هيظهر أي محتوى هنا لحد ما يفتحه من إعدادات الخصوصية.'
              : 'The owner closed their profile. Nothing is shown here until they open it from their privacy settings.'
          }
          icon="🔒"
        />
      </div>
    );
  }
  // The owner of the account can close the followers list to everyone else.
  const followersVisible = isMe || (user.profile?.followersVisible ?? true);
  const visibility = isMe ? {} : { visibility: 'PUBLIC' as const, author: PUBLIC_AUTHOR };

  const [videos, followers, following, videoAgg, isFollowing, likesReceived, achievements] = await Promise.all([
    prisma.video.findMany({
      where: { authorId: user.id, status: 'PUBLISHED', ...visibility },
      include: videoInclude,
      orderBy: { publishedAt: 'desc' },
      take: 24
    }),
    prisma.follow.count({ where: { followingId: user.id } }),
    prisma.follow.count({ where: { followerId: user.id } }),
    prisma.video.aggregate({
      where: { authorId: user.id, status: 'PUBLISHED' },
      _sum: { viewCount: true, likeCount: true },
      _count: true
    }),
    me ? prisma.follow.findUnique({ where: { followerId_followingId: { followerId: me.id, followingId: user.id } } }) : null,
    prisma.video.aggregate({ where: { authorId: user.id, status: 'PUBLISHED' }, _sum: { likeCount: true } }),
    prisma.userAchievement.findMany({
      where: { userId: user.id },
      include: { achievement: true },
      orderBy: { unlockedAt: 'desc' },
      take: 12
    })
  ]);

  const decorated = (await decorateForViewer(videos, me?.id)) as unknown as FeedVideo[];
  const displayName = user.profile?.displayName || user.username;
  // A title bought in the store shows next to the name. A code that no longer
  // exists renders nothing rather than an empty chip.
  const equippedTitle = titleByCode(user.equippedTitle);
  const vip = vipProgress(user.pointsBalance);

  return (
    <div className="space-y-6">
      <section className="fx-edge fx-rise overflow-hidden rounded-3xl">
        <div className="relative h-36 bg-ink-fade sm:h-48" style={{ backgroundImage: 'radial-gradient(120% 140% at 50% 0%, rgba(212,175,55,.28), transparent 60%), linear-gradient(180deg,#1a1a1f,#0a0a0c)' }}>
          {user.profile?.bannerUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.profile.bannerUrl} alt="" className="h-full w-full object-cover opacity-70" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-ink-850 to-transparent" />
        </div>
        <div className="relative px-5 pb-5">
          <div className="-mt-10 flex flex-wrap items-end justify-between gap-3">
            <div className="flex items-end gap-3">
              <Avatar src={user.profile?.avatarUrl} name={displayName} size={88} frame={user.equippedFrame} className="border-2 border-gold-400/70 shadow-[0_0_28px_rgba(212,175,55,.35)]" />
              <div className="pb-1">
                <h1 className="flex flex-wrap items-center gap-1.5 font-display text-xl font-bold text-white sm:text-2xl">
                  {displayName}
                  {equippedTitle && (
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold leading-relaxed ${equippedTitle.chip}`}
                      title={lang === 'ar' ? equippedTitle.nameAr : equippedTitle.nameEn}
                    >
                      {lang === 'ar' ? equippedTitle.nameAr : equippedTitle.nameEn}
                    </span>
                  )}
                  <UserBadges user={user} size={20} />
                  {vip.level > 0 && (
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-black"
                      style={{ background: `${vip.tier?.color}22`, color: vip.tier?.color, border: `1px solid ${vip.tier?.color}55` }}
                    >
                      VIP {vip.level}
                    </span>
                  )}
                </h1>
                <p className="flex flex-wrap items-center gap-2 text-xs text-white/45">
                  <span>@{user.username}</span>
                  {user.profile?.country ? (
                    <span
                      className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-white/60"
                      title={countryName(user.profile.country, lang)}
                    >
                      <span className="text-sm leading-none">{flagOf(user.profile.country)}</span>
                      {countryName(user.profile.country, lang)}
                    </span>
                  ) : null}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 pb-1">
              {user.profile?.isCreator && <span className="chip-gold">Creator</span>}
              {isMe ? (
                <Link href="/settings" className="btn-ghost">
                  تعديل الملف
                </Link>
              ) : (
                <>
                  <FollowButton
                    username={user.username}
                    initialFollowing={Boolean(isFollowing)}
                    initialFollowers={followers}
                    isMe={false}
                  />
                  {me && user.profile?.dmEnabled !== false && (
                    <Link href={`/messages?u=${user.username}`} className="btn-ghost">
                      {lang === 'ar' ? 'مراسلة' : 'Message'}
                    </Link>
                  )}
                </>
              )}
            </div>
          </div>

          {user.profile?.bio && <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/65">{user.profile.bio}</p>}

          {achievements.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {achievements.map((a) => (
                <span
                  key={a.id}
                  title={a.achievement.description}
                  className="inline-flex items-center gap-1 rounded-full border border-gold-500/25 bg-gold-500/10 px-2 py-0.5 text-[11px] text-gold-200"
                >
                  <span aria-hidden>{a.achievement.icon}</span>
                  {a.achievement.titleAr}
                </span>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2 text-center">
            <Stat value={full(videoAgg._count)} label={lang === 'ar' ? 'فيديو' : 'Videos'} />
            <Stat
              value={full(followers)}
              label={lang === 'ar' ? 'متابع' : 'Followers'}
              href={followersVisible ? `/u/${user.username}/followers` : undefined}
            />
            <Stat
              value={full(following)}
              label={lang === 'ar' ? 'يتابع' : 'Following'}
              href={`/u/${user.username}/following`}
            />
            <Stat value={full(videoAgg._sum.viewCount || 0)} label={lang === 'ar' ? 'مشاهدة' : 'Views'} />
            <Stat value={full(likesReceived._sum.likeCount || 0)} label={lang === 'ar' ? 'إعجاب' : 'Likes'} />
            {isMe && (
              <Stat value={`${full(user.pointsBalance)} ★`} label={lang === 'ar' ? 'نقاط' : 'Points'} />
            )}
          </div>

          <div className="mt-4 rounded-2xl border border-white/[0.06] bg-ink-900/60 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-bold" style={{ color: vip.tier?.color ?? 'rgba(255,255,255,0.5)' }}>
                {vip.level > 0
                  ? `${lang === 'ar' ? vip.tier?.name : vip.tier?.nameEn} · ×${vip.multiplier} نقاط`
                  : lang === 'ar'
                    ? 'لم تصل لأي مستوى VIP بعد'
                    : 'No VIP level yet'}
              </span>
              <Link href="/vip" className="text-gold-300 hover:text-gold-200">
                {lang === 'ar' ? 'كل المستويات →' : 'All levels →'}
              </Link>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full"
                style={{ width: `${vip.percent}%`, background: vip.tier?.color ?? '#e8b64c' }}
              />
            </div>
            <p className="mt-1.5 text-[10px] text-white/40">
              {vip.isMax
                ? lang === 'ar'
                  ? 'وصلت لأعلى مستوى — مبروك 🔥'
                  : 'Top level reached 🔥'
                : lang === 'ar'
                  ? `باقي ${full(vip.remaining)} نقطة لمستوى VIP ${vip.level + 1}`
                  : `${full(vip.remaining)} points to VIP ${vip.level + 1}`}
            </p>
          </div>
        </div>
      </section>

      <section>
        <h2 className="fx-kicker mb-3"><span aria-hidden="true">▶</span>{lang === 'ar' ? 'الفيديوهات' : 'Videos'}</h2>
        {decorated.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center text-sm text-white/40">
            {isMe ? (
              <Link href="/upload" className="btn-gold">
                ارفع أول فيديو
              </Link>
            ) : (
              'لا توجد فيديوهات عامة بعد.'
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {decorated.map((v) => (
              <VideoCard key={v.id} video={v} lang={lang} />
            ))}
          </div>
        )}
      </section>

      <section className="mx-auto max-w-md">
        <AdSlot placement="CREATOR" />
        <AdSenseUnit format="auto" className="mt-4" />
        <AdsterraNativeBanner className="mt-4" />
      </section>
    </div>
  );
}

function Stat({ value, label, href }: { value: string; label: string; href?: string }) {
  const inner = (
    <>
      <p className="font-display text-base font-black text-gold-300">{value}</p>
      <p className="text-[10px] text-white/40">{label}</p>
    </>
  );
  const base = 'fx-stat min-w-[4.5rem] px-3 py-2';
  if (href) {
    return (
      <Link href={href} className={`${base} transition hover:border-gold-500/40 hover:bg-white/[0.04]`}>
        {inner}
      </Link>
    );
  }
  return <div className={base}>{inner}</div>;
}
