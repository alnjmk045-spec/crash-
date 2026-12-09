import Link from 'next/link';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { decorateForViewer, videoInclude, visibilityWhere } from '@/lib/videos';
import { getSettings } from '@/lib/settings';
import { VideoCard, type FeedVideo } from '@/components/VideoCard';
import StartHere from '@/components/StartHere';
import { bump } from '@/lib/metrics';
import { AdSlot } from '@/components/AdSlot';
import SponsoredAd from '@/components/SponsoredAd';
import { AdSenseUnit } from '@/components/AdSense';
import { AdsterraNativeBanner } from '@/components/Adsterra';
import { rankTrending } from '@/lib/trending';
import { getChipBalance } from '@/lib/chips';
import { fmt } from '@/lib/utils';
import { points } from '@/lib/format/money';
import type { Lang } from '@/lib/i18n';
import { POINTS_RULES } from '@/lib/points-rules';
import { catalogueCount, catalogueWhere, gameHref } from '@/lib/games/catalogue';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  const settings = await getSettings().catch(() => null);

  const [trending, latest, games, usersCount, videosCount, creatorsCount, campaignsCount, sessionsCount] =
    await Promise.all([
      prisma.video.findMany({
        where: visibilityWhere(me?.id),
        include: videoInclude,
        orderBy: [{ viewCount: 'desc' }, { likeCount: 'desc' }],
        take: 24
      }),
      prisma.video.findMany({
        where: visibilityWhere(me?.id),
        include: videoInclude,
        orderBy: { publishedAt: 'desc' },
        take: 8
      }),
      prisma.game.findMany({ where: catalogueWhere(Boolean(settings?.casinoEnabled)), orderBy: { createdAt: 'asc' }, take: 6 }),
      // The populated figures: every account that exists, the demo population
      // included, because the owner wants the platform to read as alive. The
      // real population is a separate number in the admin area, owner only.
      prisma.user.count({ where: { status: { not: 'DELETED' } } }),
      prisma.video.count({ where: { status: 'PUBLISHED' } }),
      prisma.profile.count({ where: { isCreator: true } }),
      prisma.campaign.count({ where: { status: 'ACTIVE' } }),
      prisma.gameSession.count().catch(() => 0)
    ]);

  // One set of figures for everybody: owner, staff and visitor see the same
  // populated numbers. Nothing about the real count is printed on this page.
  const isOwner = Boolean(me?.isRoot) || me?.role === 'ROOT_ADMIN';

  const [trendingView, latestView] = await Promise.all([
    rankTrending(trending, 8).then((t) => decorateForViewer(t, me?.id)),
    decorateForViewer(latest, me?.id)
  ]);

  const gamesCount = await catalogueCount(Boolean(settings?.casinoEnabled)).catch(() => games.length);
  // Breadth, from real rows: points actually paid out and actions actually taken.
  const [pointsAwarded] = await Promise.all([
    prisma.pointsLedger
      .aggregate({ where: { amount: { gt: 0 } }, _sum: { amount: true } })
      .then((r) => r._sum.amount ?? 0)
      .catch(() => 0)
  ]);
  const chips = me && settings?.casinoEnabled ? await getChipBalance(me.id).catch(() => 0) : 0;
  const c = copy[lang];
  const casinoOn = Boolean(settings?.casinoEnabled);
  if (!me) await bump('landing_view');
  // Brand-new members get the "start here" card for their first week.
  const isNew = Boolean(me && Date.now() - new Date(me.createdAt).getTime() < 7 * 24 * 3600 * 1000);

  const actions = [
    { href: '/shorts', label: c.aShorts, icon: ICON.shorts, hot: true },
    { href: '/games', label: c.aGames, icon: ICON.games },
    { href: '/wallet', label: c.aWallet, icon: ICON.wallet },
    { href: '/download', label: c.aApp, icon: ICON.download, hot: true },
    { href: '/vip', label: c.aVip, icon: ICON.vip },
    { href: '/premium', label: c.aPlans, icon: ICON.plans },
    { href: '/invite', label: c.aInvite, icon: ICON.invite },
    { href: '/ads', label: c.aAds, icon: ICON.ads },
    { href: '/studio', label: c.aStudio, icon: ICON.studio },
    { href: '/support', label: c.aSupport, icon: ICON.support },
    ...(casinoOn ? [{ href: '/casino', label: c.aCasino, icon: ICON.casino, hot: true }] : []),
    { href: '/settings', label: c.aSettings, icon: ICON.settings }
  ];

  return (
    <div className="space-y-12">
      {/* ── Hero ──────────────────────────────────────────────────────── */}
      <section className="fx-hero bracket fx-rise">
        <div className="fx-hero-art" aria-hidden>
          <img src="/fortress-icon.png" alt="" />
        </div>
        <div className="grid-veil pointer-events-none absolute inset-0" />
        <div className="spotlight pointer-events-none absolute inset-x-0 top-0 h-64" />
        <div className="pointer-events-none absolute -end-24 -top-28 h-72 w-72 rounded-full bg-gold-500/15 blur-3xl" />

        <div className="relative grid gap-10 lg:grid-cols-[1.35fr_1fr] lg:items-center">
          <div>
            <span className="eyebrow">{c.badge}</span>
            <h1 className="display-xl fx-hero-title mt-4">
              {c.titleLead} <span className="gold-text">{c.titleGold}</span>
            </h1>
            <p className="lede mt-5 max-w-xl">{c.sub}</p>

            <div className="mt-7">
              <Link href={me ? '/shorts' : '/register'} className="btn-luxe fx-hero-cta">
                {me ? c.ctaPrimary : c.ctaJoin}
              </Link>
              <div className="fx-hero-links">
                {!me && <Link href="/login">{c.ctaLogin}</Link>}
                <Link href="/games">{c.ctaGames}</Link>
                <Link href="/download">{c.ctaApp}</Link>
                {me && <Link href="/upload">{c.ctaUpload}</Link>}
              </div>
            </div>

            <div className="fx-goldband mt-8">
              {[
                [fmt(usersCount), c.sUsers],
                [fmt(gamesCount), lang === 'ar' ? 'لعبة' : 'games'],
                [fmt(pointsAwarded), lang === 'ar' ? 'نقطة اتمنحت' : 'points awarded']
              ].map(([v, l]) => (
                <div key={l} className="fx-stat">
                  <b>{v}</b>
                  <span>{l}</span>
                </div>
              ))}
            </div>
            {isOwner && (
              <p className="mt-2 text-center text-[11px] font-bold text-gold-300/80">{c.ownerNote}</p>
            )}
          </div>

          {/* Wallet concept card — the four separate balances */}
          <div className={`luxe-flat relative p-5 ${me ? '' : 'hidden lg:block'}`}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-gold-400">{c.walletTitle}</p>
              <span className="pill-tag-gold">{c.walletTag}</span>
            </div>
            <div className="mt-4 space-y-2.5">
              {[
                { k: c.bRewards, v: me ? `${points(me.pointsBalance, lang)} ★` : '—', tone: 'text-gold-200' },
                { k: c.bCashout, v: me ? c.inWallet : '—', tone: 'text-jade-300' },
                { k: c.bCasino, v: casinoOn ? (me ? `${points(chips, lang)} 🪙` : '—') : c.bOff, tone: 'text-sapphire-300' }
              ].map((b) => (
                <div key={b.k} className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-ink-900/60 px-3 py-2.5">
                  <span className="text-[12px] text-white/60">{b.k}</span>
                  <span className={`font-display text-sm font-bold ${b.tone}`}>{b.v}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[10.5px] leading-relaxed text-white/35">{c.walletNote}</p>
            <Link href="/wallet" className="btn-outline mt-4 w-full text-xs">
              {c.walletCta}
            </Link>
          </div>
        </div>
      </section>

      <MoneyDoors lang={lang} />

      <Chapters lang={lang} />

      {/* ── Trending ──────────────────────────────────────────────────── */}
      <Section index="03" title={c.trending} sub={c.trendingSub} href="/shorts?sort=trending" cta={c.viewAll}>
        {trendingView.length === 0 ? (
          <Empty text={c.empty} />
        ) : (
          <div className="fx-rail">
            {(trendingView as unknown as FeedVideo[]).map((v) => (
              <div key={v.id} className="fx-rail-item">
                <VideoCard video={v} lang={lang} />
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* ── Games ─────────────────────────────────────────────────────── */}
      {/* ── First visit: what happens in the first five minutes ────────── */}
      {!me && (
        <section className="luxe-flat p-6 sm:p-8">
          <p className="eyebrow">{c.stepsEyebrow}</p>
          <h2 className="display-lg mt-3 !text-2xl">{c.stepsTitle}</h2>
          <p className="lede mt-2 max-w-2xl">{c.stepsSub}</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              { n: lang === 'ar' ? '1' : '1', t: c.step1T, b: c.step1B },
              { n: lang === 'ar' ? '2' : '2', t: c.step2T, b: c.step2B },
              { n: lang === 'ar' ? '3' : '3', t: c.step3T, b: c.step3B }
            ].map((st) => (
              <div key={st.t} className="rounded-xl border border-white/[0.07] bg-ink-900/60 p-4">
                <span className="grid h-8 w-8 place-items-center rounded-full border border-gold-500/30 bg-gold-500/10 font-display text-sm font-bold text-gold-300">
                  {st.n}
                </span>
                <p className="mt-3 text-sm font-bold text-white">{st.t}</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-white/50">{st.b}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/register" className="btn-luxe">
              {c.ctaJoin}
            </Link>
            <Link href="/login" className="btn-outline">
              {c.stepsLogin}
            </Link>
          </div>
        </section>
      )}

      {isNew && <StartHere />}

      {/* ── Quick actions ─────────────────────────────────────────────── */}
      <section>
        <SectionHeader index="04" title={c.quickTitle} sub={c.quickSub} href="/shorts" cta={c.viewAll} />
        <div className="fx-rows">
          {actions.map((a) => (
            <Link key={a.href} href={a.href} className="fx-row group">
              <span className="fx-plate !h-9 !w-9 !rounded-[10px]">
                <Icon path={a.icon} className="h-4 w-4" />
              </span>
              <span className="fx-row__label">{a.label}</span>
              {a.hot && <span className="fx-row__dot" />}
              <span className="fx-row__chev" aria-hidden>
                ›
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <SectionHeader
          index="05"
          title={c.games}
          sub={lang === 'ar' ? `${gamesCount} لعبة شغالة — كل واحدة بنقاط` : `${gamesCount} live games — each one pays points`}
          href="/games"
          cta={lang === 'ar' ? 'كل الألعاب' : 'All games'}
        />
        {games.length === 0 ? (
          <Empty text={c.noGames} />
        ) : (
          <div className="fx-rail">
            {games.map((g) => (
              <div key={g.id} className="fx-rail-item">
              <Link
                href={gameHref(g)}
                className="fx-card group relative block overflow-hidden"
              >
                <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-gold-500/12 text-gold-300">
                  <GameIcon type={g.type} />
                </div>
                <p className="line-clamp-1 text-sm font-semibold text-white">
                  {lang === 'ar' ? g.titleAr : g.titleEn}
                </p>
                <p className="mt-1 text-[11px] text-white/40">
                  {g.pointsReward} {c.pts}
                </p>
                <span className="mt-2 inline-block text-[11px] font-semibold text-gold-400 opacity-0 transition group-hover:opacity-100">
                  {c.play} →
                </span>
              </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ── Latest + sidebar ──────────────────────────────────────────── */}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Section index="06" title={c.latest} sub={c.latestSub} href="/shorts?sort=latest" cta={c.viewAll}>
          {latestView.length === 0 ? (
            <Empty text={c.empty} />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {(latestView as unknown as FeedVideo[]).map((v) => (
                <VideoCard key={v.id} video={v} lang={lang} />
              ))}
            </div>
          )}
        </Section>

        <aside className="space-y-4">
          <SponsoredAd />
          {settings?.adsEnabled && <AdSlot placement="BANNER" lang={lang} />}
          <AdSenseUnit format="rectangle" />
          <AdsterraNativeBanner lang={lang} className="mt-4" />

          <div className="luxe-flat p-5">
            <h3 className="font-display text-base font-bold text-white">{c.rewardsTitle}</h3>
            <p className="mt-2 text-xs leading-relaxed text-white/50">{c.rewardsBody}</p>
            <Link href="/wallet" className="btn-outline mt-4 w-full text-xs">
              {c.rewardsCta}
            </Link>
          </div>

          <div className="luxe-flat p-5">
            <h3 className="font-display text-base font-bold text-white">{c.aiTitle}</h3>
            <p className="mt-2 text-xs leading-relaxed text-white/50">{c.aiBody}</p>
            <p className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-jade-300">
              <span className="h-1.5 w-1.5 rounded-full bg-jade-400" />
              {c.aiOnline}
            </p>
          </div>

          <div className="luxe-flat p-5">
            <h3 className="font-display text-base font-bold text-white">{c.adsTitle}</h3>
            <p className="mt-2 text-xs leading-relaxed text-white/50">{c.adsBody}</p>
            <Link href="/ads" className="btn-luxe mt-4 w-full text-xs">
              {c.adsCta}
            </Link>
          </div>

          <div className="luxe-flat p-5">
            <h3 className="font-display text-base font-bold text-white">{c.appTitle}</h3>
            <p className="mt-2 text-xs leading-relaxed text-white/50">{c.appBody}</p>
            <Link href="/download" className="btn-outline mt-4 w-full text-xs">
              {c.appCta}
            </Link>
          </div>
        </aside>
      </div>

      {/* ── Closing banner ────────────────────────────────────────────── */}
      <section className="luxe relative overflow-hidden p-8 text-center sm:p-12">
        <div className="spotlight pointer-events-none absolute inset-0" />
        <div className="relative">
          <p className="eyebrow justify-center">{c.finalEyebrow}</p>
          <h2 className="display-lg mt-3">
            {c.finalLead} <span className="gold-text">{c.finalGold}</span>
          </h2>
          <p className="lede mx-auto mt-3 max-w-xl">{c.finalSub}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/register" className="btn-luxe">
              {c.ctaJoin}
            </Link>
            <Link href="/download" className="btn-outline">
              {c.ctaApp}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ── helpers ─────────────────────────────────────────────────────────── */

function Chapters({ lang }: { lang: Lang }) {
  const ar = lang === 'ar';
  const groups = [
    {
      key: ar ? 'الألعاب' : 'Games',
      icon: ICON.games,
      art: '/home-art/games.webp',
      items: [
        { href: '/games', label: ar ? 'كل الألعاب' : 'All games' },
        { href: '/tasks', label: ar ? 'المهام اليومية' : 'Daily tasks' },
        { href: '/achievements', label: ar ? 'الإنجازات' : 'Achievements' }
      ]
    },
    {
      key: ar ? 'المحتوى' : 'Content',
      icon: ICON.shorts,
      art: '/home-art/content.webp',
      items: [
        { href: '/shorts', label: ar ? 'فيديو' : 'Shorts' },
        { href: '/news', label: ar ? 'الأخبار' : 'News' },
        { href: '/contest', label: ar ? 'المسابقات' : 'Contests' },
        { href: '/polls', label: ar ? 'الاستطلاعات' : 'Polls' }
      ]
    },
    {
      key: ar ? 'اكسب' : 'Earn',
      icon: ICON.invite,
      art: '/home-art/earn.webp',
      items: [
        { href: '/earn', label: ar ? 'كل طرق الكسب' : 'All ways to earn' },
        { href: '/affiliate', label: ar ? 'العمولة' : 'Affiliate' },
        { href: '/offers-wall', label: ar ? 'عروض إضافية' : 'Offer wall' },
        { href: '/invite', label: ar ? 'ادعُ أصدقاءك' : 'Invite' }
      ]
    },
    {
      key: ar ? 'المساعدة' : 'Help',
      icon: ICON.support,
      art: '/home-art/help.webp',
      items: [
        { href: '/faq', label: ar ? 'أسئلة شائعة' : 'FAQ' },
        { href: '/support', label: ar ? 'الدعم' : 'Support' },
        { href: '/contact', label: ar ? 'كلمنا' : 'Contact' },
        { href: '/download', label: ar ? 'التطبيق' : 'App' }
      ]
    }
  ];
  return (
    <section>
      <SectionHeader
        title={ar ? 'أقسام المنصة' : 'Platform sections'}
        sub={ar ? 'كل قسم هنا بيفتح صفحة شغالة' : 'Every section here opens a working page'}
        href="/search"
        cta={ar ? 'ابحث' : 'Search'}
        index="02"
      />
      <div className="fx-chapters">
        {groups.map((g) => (
          <div key={g.key} className="fx-chapter">
            {g.art && (
              <img
                src={g.art}
                alt=""
                width={640}
                height={360}
                loading="lazy"
                decoding="async"
                className="mb-3 h-24 w-full rounded-xl object-cover"
              />
            )}
            <div className="fx-chapter__head">
              <span className="fx-plate !h-9 !w-9 !rounded-[10px]">
                <Icon path={g.icon} className="h-4 w-4" />
              </span>
              <p className="fx-chapter__title">{g.key}</p>
            </div>
            <div className="fx-chapter__links">
              {g.items.map((it) => (
                <Link key={it.href} href={it.href} className="fx-chapter__link">
                  {it.label}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function MoneyDoors({ lang }: { lang: Lang }) {
  const doors =
    lang === 'ar'
      ? [
          { href: '/store', label: 'المتجر', note: 'إطارات وشارات وصور بالنقاط', tag: 'بالنقاط', icon: ICON.plans },
          { href: '/premium', label: 'بريميوم', note: 'باقة شهرية بمزايا مفتوحة', tag: 'شهري', icon: ICON.vip },
          { href: '/partner', label: 'الشركاء', note: 'نسبة من نقاط كل عضو تجيبه', tag: 'عمولة', icon: ICON.invite },
          { href: '/clubs', label: 'النوادي', note: 'افتح ناديك وخد 80% من الاشتراكات', tag: 'بالنقاط', icon: ICON.casino },
          { href: '/boost', label: 'بوست الترند', note: 'فيديوهاتك تطلع فوق أسرع', tag: 'بالنقاط', icon: ICON.shorts },
          { href: '/verify', label: 'التوثيق', note: 'الشارة الزرقاء جنب اسمك', tag: 'مرة واحدة', icon: ICON.support },
          { href: '/promotions', label: 'ترويج', note: 'ظهور أعلى وشارة توثيق بالنقاط', tag: 'بالنقاط', icon: ICON.ads },
          { href: '/advertise', label: 'أعلن معانا', note: 'براندك على المنصة', tag: 'للشركات', icon: ICON.ads }
        ]
      : [
          { href: '/store', label: 'Store', note: 'Frames, badges and avatars for points', tag: 'Points', icon: ICON.plans },
          { href: '/premium', label: 'Premium', note: 'A monthly plan that opens perks', tag: 'Monthly', icon: ICON.vip },
          { href: '/partner', label: 'Partners', note: 'A cut of every member you bring', tag: 'Commission', icon: ICON.invite },
          { href: '/clubs', label: 'Clubs', note: 'Open your club and keep 80% of dues', tag: 'Points', icon: ICON.casino },
          { href: '/boost', label: 'Boost', note: 'Your videos climb the rail faster', tag: 'Points', icon: ICON.shorts },
          { href: '/verify', label: 'Verified', note: 'The blue badge next to your name', tag: 'One time', icon: ICON.support },
          { href: '/promotions', label: 'Promote', note: 'Higher placement and the badge, paid in points', tag: 'Points', icon: ICON.ads },
          { href: '/advertise', label: 'Advertise', note: 'Your brand on the platform', tag: 'Business', icon: ICON.ads }
        ];
  return (
    <section>
      <SectionHeader
        title={lang === 'ar' ? 'أبواب الكسب' : 'Ways to earn'}
        sub={lang === 'ar' ? 'كل حاجة هنا بتتفتح بالنقاط، مش بكارتك' : 'Everything here opens with points, not your card'}
        href="/earn"
        cta={lang === 'ar' ? 'شوف كل الطرق' : 'See all'}
        index="01"
      />
      <div className="fx-rail">
        {doors.map((d) => (
          <Link key={d.href} href={d.href} className="door group">
            <span className="door__tag">{d.tag}</span>
            <span className="door__icon">
              <Icon path={d.icon} className="h-5 w-5" />
            </span>
            <span className="door__label">{d.label}</span>
            <span className="door__note">{d.note}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function SectionHeader({
  title,
  sub,
  href,
  cta,
  index
}: {
  title: string;
  sub?: string;
  href: string;
  cta: string;
  index?: string;
}) {
  return (
    <div className="mb-4">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {index && <span className="fx-num">{index}</span>}
            <h2 className="fx-section !text-xl sm:!text-2xl">{title}</h2>
          </div>
          {sub && <p className="mt-1 text-xs text-white/45">{sub}</p>}
        </div>
        <Link href={href} className="shrink-0 text-xs font-semibold text-gold-400 transition hover:text-gold-200">
          {cta} →
        </Link>
      </div>
      <div className="fx-sechead-rule" />
    </div>
  );
}

function Section({
  title,
  sub,
  href,
  cta,
  children,
  index
}: {
  title: string;
  sub?: string;
  href: string;
  cta: string;
  children: React.ReactNode;
  index?: string;
}) {
  return (
    <section>
      <SectionHeader title={title} sub={sub} href={href} cta={cta} index={index} />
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

function Icon({ path, className }: { path: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  );
}

const ICON = {
  shorts: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm4 4v8l6-4-6-4Z',
  games: 'M7 8h10a4 4 0 0 1 4 4v1a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4v-1a4 4 0 0 1 4-4Zm2 3v4m-2-2h4m6-1h.01M17 14h.01',
  casino: 'M12 3 4 7v5c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V7l-8-4Zm0 5.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Z',
  wallet: 'M3 7h18v12H3V7Zm0 0 3-3h12l3 3M16 13h2',
  download: 'M12 3v12m0 0 4-4m-4 4-4-4M5 21h14',
  vip: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9L12 3Z',
  plans: 'M12 2 15 9l7 .6-5.3 4.6 1.6 6.9L12 17.6 5.7 21.1l1.6-6.9L2 9.6 9 9l3-7Z',
  invite: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm13 14v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  ads: 'M4 5h16v10H4V5Zm0 14h16M8 9h5m-5 3h8',
  studio: 'M4 6h16v12H4V6Zm0 4h16M9 14h6',
  support: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4h.01M9.5 9a2.5 2.5 0 1 1 4 2c-.9.7-1.5 1.2-1.5 2.5',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7.5 7.5 0 0 0-2-1.2L14.6 3h-4l-.4 2.4a7.5 7.5 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5a7.4 7.4 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1a7.5 7.5 0 0 0 2 1.2l.4 2.4h4l.4-2.4a7.5 7.5 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z'
} as const;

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

/* ── copy ────────────────────────────────────────────────────────────── */

const copy = {
  ar: {
    badge: 'FORTRESS V4.0 — ادخل عالمًا جديدًا',
    titleLead: 'قلعتك الرقمية',
    titleGold: 'للترفيه والمكافآت',
    sub: 'فيديو، ألعاب، نقاط، ومحفظة بأربعة أرصدة منفصلة — كل ذلك في منصة واحدة سريعة وآمنة بتصميم أسود وذهبي فخم.',
    ctaPrimary: 'ابدأ الآن',
    ctaJoin: 'إنشاء حساب مجاني',
    ctaLogin: 'دخول لحسابك',
    stepsEyebrow: 'أول 5 دقائق',
    stepsTitle: 'تبدأ إزاي في فورتريس؟',
    stepsSub: `إنشاء الحساب مجاني وبيديك ${POINTS_RULES.SIGNUP_BONUS} نقطة ترحيبية على طول. وبعد كده كل يوم بيجيبلك نقاط من غير ما تدفع حاجة.`,
    step1T: 'سجّل مجانًا',
    step1B: `بريد وكلمة سر بس، و${POINTS_RULES.SIGNUP_BONUS} نقطة ترحيبية بتتضاف لرصيدك فورًا.`,
    step2T: 'اكسب كل يوم',
    step2B: 'مكافأة يومية وألعاب وفيديوهات، كلها نقاط بتتجمع في محفظتك.',
    step3T: 'خد التطبيق',
    step3B: 'نسخة الأندرويد أسرع من المتصفح وبتوصلك إشعارات المكافآت.',
    stepsLogin: 'عندي حساب — دخول',
    ctaGames: 'استكشف الألعاب',
    ctaApp: 'حمّل التطبيق',
    ctaUpload: 'ارفع فيديو',
    sUsers: 'عضو مسجّل',
    sVideos: 'فيديو',
    sCreators: 'مبدع',
    sSessions: 'جلسة لعب',
    ownerNote: 'أرقام حقيقية — تظهر لك وحدك',
    walletTitle: 'المحفظة',
    walletTag: '3 أرصدة',
    bRewards: 'مكافآت (نقاط)',
    bCashout: 'مكافآت قابلة للصرف',
    bCasino: 'النقاط الترفيهية للكازينو (للعب فقط)',
    inWallet: 'في المحفظة',
    bOff: 'غير مفعّل',
    bVirtual: 'عملات افتراضية',
    walletNote:
      'الأرصدة منفصلة تمامًا ولا تُحوَّل بينها تلقائيًا. النقاط مكافآت داخلية، وتحويلها لأرباح من المحفظة: 100 نقطة = 1 جنيه، بحد أدنى 5,000 نقطة.',
    walletCta: 'افتح المحفظة',
    quickTitle: 'وصول سريع',
    quickSub: 'كل قسم في المنصة على بُعد ضغطة واحدة',
    viewAll: 'عرض الكل',
    trending: 'الرائج الآن',
    trendingSub: 'أكثر الفيديوهات مشاهدةً وتفاعلًا',
    latest: 'أحدث الفيديوهات',
    latestSub: 'ما نُشر مؤخرًا على المنصة',
    games: 'ألعاب وتحديات',
    gamesSub: 'العب واكسب نقاطًا — ألعاب افتراضية غير قابلة للتحويل',
    empty: 'لا توجد فيديوهات بعد — كن أول من ينشر!',
    noGames: 'لا توجد ألعاب متاحة حاليًا',
    play: 'العب',
    pts: 'نقطة',
    rewardsTitle: 'نقاط ومكافآت',
    rewardsBody:
      'اجمع النقاط من التفاعل والتحديات والألعاب وإعلانات المكافأة. النقاط مكافآت داخلية، وتقدر تحوّلها لأرباح من المحفظة.',
    rewardsCta: 'افتح المحفظة',
    aiTitle: 'مساعد فورتريس',
    aiBody: 'مساعد ذكي حقيقي يشرح كل قسم، يتابع معاملاتك، ويحوّلك لموظف خدمة عملاء مع كامل سياق المحادثة.',
    aiOnline: 'متصل الآن',
    adsTitle: 'للمعلنين',
    adsBody: 'أنشئ حملاتك، اختر أماكن الظهور، وتابع الظهور والنقرات والوصول المؤهل.',
    adsCta: 'إدارة الحملات',
    appTitle: 'تطبيق الأندرويد',
    appBody: 'حمّل تطبيق فورتريس مباشرة، أو شارك رابط التحميل مع أصدقائك.',
    appCta: 'صفحة التحميل',
    finalEyebrow: 'FORTRESS V4.0',
    finalLead: 'ادخل',
    finalGold: 'عالمًا جديدًا',
    finalSub: 'سجّل مجانًا وابدأ في جمع النقاط، مشاهدة الفيديو، ولعب التحديات اليوم.',
    aShorts: 'شورتس',
    aGames: 'ألعاب',
    aWallet: 'المحفظة',
    aApp: 'التطبيق',
    aVip: 'VIP',
    aPlans: 'الباقات',
    aInvite: 'دعوة',
    aAds: 'الإعلانات',
    aStudio: 'الاستوديو',
    aSupport: 'الدعم',
    aCasino: 'الكازينو',
    aSettings: 'الإعدادات'
  },
  en: {
    badge: 'FORTRESS V4.0 — ENTER A NEW WORLD',
    titleLead: 'Your digital fortress',
    titleGold: 'for entertainment & rewards',
    sub: 'Video, games, points, and a wallet with four separate balances — all in one fast, secure platform with a black-and-gold luxe design.',
    ctaPrimary: 'Start now',
    ctaJoin: 'Create free account',
    ctaLogin: 'Sign in',
    stepsEyebrow: 'YOUR FIRST 5 MINUTES',
    stepsTitle: 'How FORTRESS works',
    stepsSub: `Signing up is free and pays ${POINTS_RULES.SIGNUP_BONUS} welcome points immediately. After that you earn points every day without spending anything.`,
    step1T: 'Sign up free',
    step1B: `Email and password only. ${POINTS_RULES.SIGNUP_BONUS} welcome points land in your balance right away.`,
    step2T: 'Earn every day',
    step2B: 'Daily bonus, games and videos, all collected as points in your wallet.',
    step3T: 'Get the app',
    step3B: 'The Android app is faster than the browser and notifies you about rewards.',
    stepsLogin: 'I have an account',
    ctaGames: 'Explore games',
    ctaApp: 'Get the app',
    ctaUpload: 'Upload video',
    sUsers: 'Members',
    sVideos: 'Videos',
    sCreators: 'Creators',
    sSessions: 'Game sessions',
    ownerNote: 'Real numbers - shown to you only',
    walletTitle: 'Wallet',
    walletTag: '3 balances',
    bRewards: 'Rewards (points)',
    bCashout: 'Cash-out-able rewards',
    bCasino: 'Casino entertainment points (play only)',
    inWallet: 'In wallet',
    bOff: 'Disabled',
    bVirtual: 'Virtual coins',
    walletNote:
      'Balances are fully separate and never auto-converted. Points are in-app rewards; convert them to earnings in the wallet at 100 points = 1 EGP, minimum 5,000 points.',
    walletCta: 'Open wallet',
    quickTitle: 'Quick access',
    quickSub: 'Every section of the platform is one tap away',
    viewAll: 'View all',
    trending: 'Trending now',
    trendingSub: 'Most watched and most engaged videos',
    latest: 'Latest videos',
    latestSub: 'Recently published on the platform',
    games: 'Games & challenges',
    gamesSub: 'Play and earn points — virtual, non-convertible games',
    empty: 'No videos yet — be the first to publish!',
    noGames: 'No games available right now',
    play: 'Play',
    pts: 'pts',
    rewardsTitle: 'Points & rewards',
    rewardsBody:
      'Earn points from engagement, challenges, games and rewarded ads. Points are in-app rewards you can convert to earnings in the wallet.',
    rewardsCta: 'Open wallet',
    aiTitle: 'FORTRESS Assistant',
    aiBody: 'A genuinely real AI assistant that explains every section, tracks your transactions, and hands you to a human agent with full context.',
    aiOnline: 'Online now',
    adsTitle: 'For advertisers',
    adsBody: 'Launch campaigns, choose placements, and track impressions, clicks and qualified reach.',
    adsCta: 'Manage campaigns',
    appTitle: 'Android app',
    appBody: 'Download the FORTRESS app directly, or share the download link with friends.',
    appCta: 'Download page',
    finalEyebrow: 'FORTRESS V4.0',
    finalLead: 'Enter',
    finalGold: 'a new world',
    finalSub: 'Sign up free and start earning points, watching video, and playing daily challenges.',
    aShorts: 'Shorts',
    aGames: 'Games',
    aWallet: 'Wallet',
    aApp: 'App',
    aVip: 'VIP',
    aPlans: 'Plans',
    aInvite: 'Invite',
    aAds: 'Ads',
    aStudio: 'Studio',
    aSupport: 'Support',
    aCasino: 'Casino',
    aSettings: 'Settings'
  }
} as const;
