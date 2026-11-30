import Link from 'next/link';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { decorateForViewer, videoInclude, visibilityWhere } from '@/lib/videos';
import { getSettings } from '@/lib/settings';
import { VideoCard, type FeedVideo } from '@/components/VideoCard';
import { AdSlot } from '@/components/AdSlot';
import { AdSenseUnit } from '@/components/AdSense';
import { AdsterraNativeBanner } from '@/components/Adsterra';
import { fmt } from '@/lib/utils';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  const settings = await getSettings().catch(() => null);

  const [trending, latest, games, usersCount, videosCount, creatorsCount, campaignsCount] = await Promise.all([
    prisma.video.findMany({
      where: visibilityWhere(me?.id),
      include: videoInclude,
      orderBy: [{ viewCount: 'desc' }, { likeCount: 'desc' }],
      take: 8
    }),
    prisma.video.findMany({
      where: visibilityWhere(me?.id),
      include: videoInclude,
      orderBy: { publishedAt: 'desc' },
      take: 8
    }),
    prisma.game.findMany({ where: { active: true }, orderBy: { createdAt: 'asc' }, take: 6 }),
    prisma.user.count(),
    prisma.video.count({ where: { status: 'PUBLISHED' } }),
    prisma.profile.count({ where: { isCreator: true } }),
    prisma.campaign.count({ where: { status: 'ACTIVE' } })
  ]);

  const [trendingView, latestView] = await Promise.all([
    decorateForViewer(trending, me?.id),
    decorateForViewer(latest, me?.id)
  ]);

  const copy = {
    ar: {
      heroBadge: 'الإصدار 3.0 — أسود وذهبي',
      heroTitle: 'قلعتك الرقمية للترفيه والمحتوى والإعلانات',
      heroSub:
        'فيديوهات قصيرة، ألعاب ذكاء وتحديات، نقاط ومكافآت، واستوديو للمبدعين — كل ذلك في منصة واحدة آمنة وسريعة.',
      explore: 'استكشف شورتس',
      join: 'انضم الآن',
      upload: 'ارفع فيديو',
      trending: 'الرائج الآن',
      latest: 'أحدث الفيديوهات',
      games: 'ألعاب وتحديات',
      campaigns: 'حملات إعلانية نشطة',
      viewAll: 'عرض الكل',
      empty: 'لا توجد فيديوهات بعد — كن أول من ينشر!',
      users: 'مستخدم',
      videos: 'فيديو',
      creators: 'مبدع',
      activeCampaigns: 'حملة نشطة',
      playGame: 'العب',
      points: 'نقاط',
      noGames: 'لا توجد ألعاب متاحة حاليًا'
    },
    en: {
      heroBadge: 'Version 3.0 — Black & Gold',
      heroTitle: 'Your digital fortress for entertainment, content and ads',
      heroSub:
        'Short videos, brain games and challenges, points and rewards, and a creator studio — all in one fast, secure platform.',
      explore: 'Explore Shorts',
      join: 'Join now',
      upload: 'Upload video',
      trending: 'Trending now',
      latest: 'Latest videos',
      games: 'Games & challenges',
      campaigns: 'Active campaigns',
      viewAll: 'View all',
      empty: 'No videos yet — be the first to publish!',
      users: 'Users',
      videos: 'Videos',
      creators: 'Creators',
      activeCampaigns: 'Active campaigns',
      playGame: 'Play',
      points: 'pts',
      noGames: 'No games available right now'
    }
  }[lang];

  return (
    <div className="space-y-10">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-gold-500/25 bg-ink-fade p-6 sm:p-10">
        <div className="pointer-events-none absolute -end-20 -top-24 h-72 w-72 rounded-full bg-gold-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -start-10 h-56 w-56 rounded-full bg-gold-500/10 blur-3xl" />
        <div className="relative max-w-2xl">
          <span className="chip-gold">{copy.heroBadge}</span>
          <h1 className="mt-4 font-display text-3xl font-black leading-tight text-white sm:text-5xl">
            {copy.heroTitle.split(' ').slice(0, 3).join(' ')}{' '}
            <span className="gold-text">{copy.heroTitle.split(' ').slice(3).join(' ')}</span>
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/60 sm:text-base">{copy.heroSub}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/shorts" className="btn-gold">
              {copy.explore}
            </Link>
            {me ? (
              <Link href="/upload" className="btn-ghost">
                {copy.upload}
              </Link>
            ) : (
              <Link href="/register" className="btn-ghost">
                {copy.join}
              </Link>
            )}
          </div>
        </div>

        <div className="relative mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            [fmt(usersCount), copy.users],
            [fmt(videosCount), copy.videos],
            [fmt(creatorsCount), copy.creators],
            [fmt(campaignsCount), copy.activeCampaigns]
          ].map(([v, l]) => (
            <div key={l} className="rounded-xl border border-white/[0.06] bg-ink-900/60 px-4 py-3">
              <p className="font-display text-xl font-bold text-gold-300">{v}</p>
              <p className="text-[11px] text-white/45">{l}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Trending */}
      <Section title={copy.trending} href="/shorts?sort=trending" cta={copy.viewAll}>
        {trendingView.length === 0 ? (
          <Empty text={copy.empty} />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {(trendingView as unknown as FeedVideo[]).map((v) => (
              <VideoCard key={v.id} video={v} lang={lang} />
            ))}
          </div>
        )}
      </Section>

      {/* Games */}
      <section>
        <SectionHeader title={copy.games} href="/games" cta={copy.viewAll} />
        {games.length === 0 ? (
          <Empty text={copy.noGames} />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {games.map((g) => (
              <Link
                key={g.id}
                href={`/games/${g.slug}`}
                className="group rounded-2xl border border-white/[0.06] bg-ink-850/70 p-4 transition hover:border-gold-500/35 hover:shadow-card"
              >
                <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-gold-500/12 text-gold-300">
                  <GameIcon type={g.type} />
                </div>
                <p className="line-clamp-1 text-sm font-semibold text-white">
                  {lang === 'ar' ? g.titleAr : g.titleEn}
                </p>
                <p className="mt-1 text-[11px] text-white/40">
                  {g.pointsReward} {copy.points}
                </p>
                <span className="mt-2 inline-block text-[11px] font-semibold text-gold-400 opacity-0 transition group-hover:opacity-100">
                  {copy.playGame} →
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Latest + Ad */}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Section title={copy.latest} href="/shorts?sort=latest" cta={copy.viewAll}>
          {latestView.length === 0 ? (
            <Empty text={copy.empty} />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {(latestView as unknown as FeedVideo[]).map((v) => (
                <VideoCard key={v.id} video={v} lang={lang} />
              ))}
            </div>
          )}
        </Section>

        <aside className="space-y-4">
          {settings?.adsEnabled && <AdSlot placement="BANNER" />}
          <AdSenseUnit format="rectangle" />
          <AdsterraNativeBanner className="mt-4" />
          <div className="panel p-5">
            <h3 className="font-display text-base font-bold text-white">
              {lang === 'ar' ? 'نقاط ومكافآت' : 'Points & rewards'}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-white/50">
              {lang === 'ar'
                ? 'اجمع النقاط من التفاعل والتحديات والألعاب. النقاط مكافآت داخلية وليست أموالًا ولا تُصرف نقديًا.'
                : 'Earn points from engagement, challenges and games. Points are in-app rewards — not money, and not cashable.'}
            </p>
            <Link href="/wallet" className="btn-ghost mt-4 w-full text-xs">
              {lang === 'ar' ? 'افتح المحفظة' : 'Open wallet'}
            </Link>
          </div>
          <div className="panel p-5">
            <h3 className="font-display text-base font-bold text-white">
              {lang === 'ar' ? 'للمعلنين' : 'For advertisers'}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-white/50">
              {lang === 'ar'
                ? 'أنشئ حملاتك، اختر أماكن الظهور، وتابع الظهور والنقرات والوصول المؤهل.'
                : 'Launch campaigns, choose placements, and track impressions, clicks and qualified reach.'}
            </p>
            <Link href="/ads" className="btn-gold mt-4 w-full text-xs">
              {lang === 'ar' ? 'إدارة الحملات' : 'Manage campaigns'}
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

function SectionHeader({ title, href, cta }: { title: string; href: string; cta: string }) {
  return (
    <div className="mb-3 flex items-end justify-between">
      <h2 className="heading">{title}</h2>
      <Link href={href} className="text-xs font-semibold text-gold-400 hover:text-gold-200">
        {cta} →
      </Link>
    </div>
  );
}

function Section({
  title,
  href,
  cta,
  children
}: {
  title: string;
  href: string;
  cta: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <SectionHeader title={title} href={href} cta={cta} />
      {children}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-white/10 bg-ink-850/40 px-6 py-12 text-center text-sm text-white/40">
      {text}
    </div>
  );
}

function GameIcon({ type }: { type: string }) {
  const paths: Record<string, string> = {
    QUIZ: 'M9 9a3 3 0 1 1 5 2.2c-.8.6-1.5 1.1-1.5 2.3M12 17h.01',
    MEMORY: 'M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z',
    REACTION: 'M13 2 4 14h6l-1 8 9-12h-6l1-8Z',
    TRIVIA: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 13h.01M9.5 9a2.5 2.5 0 1 1 4 2c-.9.7-1.5 1.2-1.5 2.5',
    PUZZLE: 'M10 3h4v3a2 2 0 1 0 4 0V3h3v7h-3a2 2 0 1 0 0 4h3v7h-7v-3a2 2 0 1 0-4 0v3H3v-7h3a2 2 0 1 0 0-4H3V3h7Z',
    DAILY_CHALLENGE: 'M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1M7.7 16.3l-2.1 2.1'
  };
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[type] || paths.QUIZ} />
    </svg>
  );
}
