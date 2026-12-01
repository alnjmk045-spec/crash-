'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Logo } from './Logo';
import { Assistant } from '@/components/Assistant';
import { PushSetup } from './PushSetup';
import { Avatar } from './Avatar';
import { api, fmt } from '@/lib/client';
import { cn } from '@/lib/utils';
import type { Lang } from '@/lib/i18n';

type Me = {
  user: {
    id: string;
    username: string;
    role: string;
    isRoot: boolean;
    pointsBalance: number;
    profile: { displayName: string; avatarUrl: string | null; isCreator: boolean } | null;
    permissions: string[];
  } | null;
};

type NavItem = { href: string; key: keyof typeof labels.ar; icon: string };

/** Primary navigation — the spine of the product. */
const NAV: NavItem[] = [
  { href: '/', key: 'home', icon: 'M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9Z' },
  { href: '/shorts', key: 'shorts', icon: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm4 4v8l6-4-6-4Z' },
  { href: '/games', key: 'games', icon: 'M7 8h10a4 4 0 0 1 4 4v1a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4v-1a4 4 0 0 1 4-4Zm2 3v4m-2-2h4m6-1h.01M17 14h.01' },
  { href: '/casino', key: 'casino', icon: 'M12 3 4 7v5c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V7l-8-4Zm0 5.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Z' },
  { href: '/wallet', key: 'wallet', icon: 'M3 7h18v12H3V7Zm0 0 3-3h12l3 3M16 13h2' },
  { href: '/vip', key: 'vip', icon: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9L12 3Z' },
  { href: '/ads', key: 'ads', icon: 'M4 5h16v10H4V5Zm0 14h16M8 9h5m-5 3h8' }
];

/** Secondary quick-action rail — the "many buttons" layer under the header. */
const QUICK: NavItem[] = [
  { href: '/download', key: 'download', icon: 'M12 3v12m0 0 4-4m-4 4-4-4M5 21h14' },
  { href: '/wallet', key: 'rewards', icon: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' },
  { href: '/premium', key: 'premium', icon: 'M12 2 15 9l7 .6-5.3 4.6 1.6 6.9L12 17.6 5.7 21.1l1.6-6.9L2 9.6 9 9l3-7Z' },
  { href: '/invite', key: 'invite', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm13 14v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8' },
  { href: '/studio', key: 'studio', icon: 'M4 6h16v12H4V6Zm0 4h16M9 14h6' },
  { href: '/support', key: 'support', icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4h.01M9.5 9a2.5 2.5 0 1 1 4 2c-.9.7-1.5 1.2-1.5 2.5' },
  { href: '/settings', key: 'settings', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7.5 7.5 0 0 0-2-1.2L14.6 3h-4l-.4 2.4a7.5 7.5 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5a7.4 7.4 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1a7.5 7.5 0 0 0 2 1.2l.4 2.4h4l.4-2.4a7.5 7.5 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z' }
];

const MOBILE = NAV.slice(0, 4);

export function Shell({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<Me['user']>(null);
  const [ready, setReady] = useState(false);
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState('');
  const [flags, setFlags] = useState<{ casinoEnabled: boolean; gamesEnabled: boolean } | null>(null);

  const t = labels[lang];

  useEffect(() => {
    api<Me>('/api/auth/me')
      .then((r) => setMe(r.user))
      .catch(() => setMe(null))
      .finally(() => setReady(true));
  }, [pathname]);

  useEffect(() => {
    setMenu(false);
  }, [pathname]);

  useEffect(() => {
    api<{ casinoEnabled: boolean; gamesEnabled: boolean }>('/api/platform/flags')
      .then((r) => setFlags(r))
      .catch(() => setFlags({ casinoEnabled: false, gamesEnabled: true }));
  }, []);

  function switchLang() {
    const next = lang === 'ar' ? 'en' : 'ar';
    document.cookie = `fortress_lang=${next}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  async function logout() {
    await api('/api/auth/logout', { method: 'POST', json: {} }).catch(() => null);
    setMe(null);
    router.push('/login');
    router.refresh();
  }

  const casinoOn = Boolean(flags?.casinoEnabled);
  const gamesOn = flags?.gamesEnabled ?? true;

  const nav = NAV.filter((n) => (n.key === 'casino' ? casinoOn : n.key === 'games' ? gamesOn : true));
  const quick = QUICK;
  const mobile = MOBILE.filter((n) => (n.key === 'casino' ? casinoOn : n.key === 'games' ? gamesOn : true));

  const isStaff = me && (me.role === 'STAFF' || me.role === 'ADMIN' || me.role === 'ROOT_ADMIN' || me.isRoot);
  const displayName = me?.profile?.displayName || me?.username || '';

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  return (
    <div className="min-h-screen">
      {/* ── Announcement rail ─────────────────────────────────────────── */}
      <div className="hidden border-b border-gold-500/10 bg-ink-950 md:block">
        <div className="container-fx flex h-8 items-center justify-between text-[11px] text-white/45">
          <p className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-jade-400" />
            {t.rail}
          </p>
          <div className="flex items-center gap-4">
            <Link href="/download" className="font-semibold text-gold-400 transition hover:text-gold-200">
              {t.getApp} ↗
            </Link>
            <span className="text-white/20">|</span>
            <Link href="/support" className="transition hover:text-gold-200">
              {t.support}
            </Link>
          </div>
        </div>
      </div>

      {/* ── Header ────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-ink-950/85 backdrop-blur-2xl">
        <div className="container-fx flex h-16 items-center gap-3">
          <Logo />

          <nav className="mx-2 hidden items-center gap-1 lg:flex">
            {nav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={cn('nav-pill', isActive(n.href) && 'nav-pill-active')}
              >
                {t[n.key]}
              </Link>
            ))}
          </nav>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (q.trim().length >= 2) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
            }}
            className="ms-auto hidden max-w-xs flex-1 items-center md:flex"
          >
            <div className="relative w-full">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="input h-10 ps-9"
                aria-label="search"
              />
              <svg className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-white/40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </div>
          </form>

          <div className="ms-auto flex items-center gap-2 md:ms-0">
            <Link href="/download" className="btn-icon hidden sm:grid" title={t.getApp} aria-label={t.getApp}>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14" />
              </svg>
            </Link>

            <button onClick={switchLang} className="btn-ghost h-10 px-3 text-xs font-bold" title="language">
              {lang === 'ar' ? 'EN' : 'ع'}
            </button>

            {me && (
              <Link href="/notifications" className="btn-icon relative" aria-label={t.notifications}>
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.7 21a2 2 0 0 1-3.4 0" />
                </svg>
              </Link>
            )}

            {ready && !me && (
              <div className="flex items-center gap-2">
                <Link href="/login" className="btn-ghost hidden h-10 sm:inline-flex">
                  {t.login}
                </Link>
                <Link href="/register" className="btn-luxe h-10">
                  {t.join}
                </Link>
              </div>
            )}

            {me && (
              <div className="relative">
                <button
                  onClick={() => setMenu((v) => !v)}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-1 pe-2 transition hover:border-gold-500/40"
                >
                  <Avatar src={me.profile?.avatarUrl} name={displayName} size={30} />
                  <span className="hidden text-xs font-semibold text-gold-200 sm:block">
                    {fmt(me.pointsBalance)} ★
                  </span>
                </button>
                {menu && (
                  <div className="absolute end-0 mt-2 w-60 animate-fade-up overflow-hidden rounded-2xl border border-gold-500/20 bg-ink-850 shadow-card">
                    <div className="border-b border-white/[0.06] bg-gold-500/[0.04] px-4 py-3">
                      <p className="truncate text-sm font-semibold text-white">{displayName}</p>
                      <p className="truncate text-xs text-white/40">@{me.username}</p>
                      <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-gold-500/12 px-2 py-0.5 text-[10px] font-bold text-gold-300">
                        {fmt(me.pointsBalance)} ★ {t.points}
                      </p>
                    </div>
                    <div className="max-h-[60vh] overflow-y-auto py-1">
                      <MenuLink href={`/u/${me.username}`}>{t.profile}</MenuLink>
                      <MenuLink href="/studio">{t.studio}</MenuLink>
                      <MenuLink href="/wallet">{t.wallet}</MenuLink>
                      <MenuLink href="/premium">{t.premium}</MenuLink>
                      <MenuLink href="/invite">{t.invite}</MenuLink>
                      <MenuLink href="/download">{t.getApp}</MenuLink>
                      <MenuLink href="/settings">{t.settings}</MenuLink>
                      <MenuLink href="/support">{t.support}</MenuLink>
                      {isStaff && <MenuLink href="/admin">{t.admin}</MenuLink>}
                    </div>
                    <button onClick={logout} className="block w-full border-t border-white/[0.06] px-4 py-2.5 text-start text-sm text-red-300 hover:bg-white/[0.04]">
                      {t.logout}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Quick-action rail — the "many buttons" layer */}
        <div className="border-t border-white/[0.05] bg-ink-950/60">
          <div className="container-fx flex items-center gap-1.5 overflow-x-auto py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <span className="me-1 hidden shrink-0 text-[10px] font-bold uppercase tracking-[0.2em] text-white/25 lg:block">
              {t.quick}
            </span>
            {quick.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="group inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.07] bg-white/[0.02] px-3 py-1.5 text-[11.5px] font-medium text-white/65 transition hover:border-gold-500/40 hover:bg-gold-500/[0.08] hover:text-gold-200"
              >
                <Icon path={n.icon} className="h-3.5 w-3.5 text-gold-500/80 transition group-hover:text-gold-300" />
                {t[n.key]}
              </Link>
            ))}
            {isStaff && (
              <Link
                href="/admin"
                className="ms-auto hidden shrink-0 items-center gap-1.5 rounded-full border border-gold-500/40 bg-gold-500/10 px-3 py-1.5 text-[11.5px] font-bold text-gold-200 transition hover:bg-gold-500/20 lg:inline-flex"
              >
                ⚙ {t.admin}
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="container-fx py-6 pb-28 lg:pb-12">{children}</main>

      <Footer lang={lang} />

      {!pathname.startsWith('/shorts') && <Assistant />}

      {me && <PushSetup />}

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-gold-500/15 bg-ink-950/95 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-md items-stretch justify-between px-2">
          {mobile.map((n) => {
            const active = isActive(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={cn(
                  'relative flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition',
                  active ? 'text-gold-300' : 'text-white/45'
                )}
              >
                {active && <span className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-gold-400" />}
                <Icon path={n.icon} className="h-5 w-5" />
                {t[n.key]}
              </Link>
            );
          })}
          <Link
            href={me ? `/u/${me.username}` : '/login'}
            className={cn(
              'relative flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition',
              pathname.startsWith('/u/') ? 'text-gold-300' : 'text-white/45'
            )}
          >
            {pathname.startsWith('/u/') && <span className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-gold-400" />}
            <Icon path="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0" className="h-5 w-5" />
            {t.profile}
          </Link>
        </div>
      </nav>
    </div>
  );
}

const LEGAL_LINKS = [
  { href: '/about', ar: 'من نحن', en: 'About' },
  { href: '/contact', ar: 'اتصل بنا', en: 'Contact' },
  { href: '/privacy', ar: 'سياسة الخصوصية', en: 'Privacy' },
  { href: '/terms', ar: 'الشروط والأحكام', en: 'Terms' },
  { href: '/disclaimer', ar: 'إخلاء المسؤولية', en: 'Disclaimer' },
  { href: '/copyright', ar: 'حقوق النشر', en: 'Copyright' }
] as const;

const FOOTER_LINKS = [
  { href: '/shorts', ar: 'شورتس', en: 'Shorts' },
  { href: '/games', ar: 'الألعاب', en: 'Games' },
  { href: '/tasks', ar: 'المهام', en: 'Tasks' },
  { href: '/wallet', ar: 'المحفظة', en: 'Wallet' },
  { href: '/vip', ar: 'VIP', en: 'VIP' },
  { href: '/premium', ar: 'الباقات', en: 'Plans' },
  { href: '/invite', ar: 'ادعُ أصدقاءك', en: 'Invite' },
  { href: '/download', ar: 'تحميل التطبيق', en: 'Download app' },
  { href: '/support', ar: 'الدعم', en: 'Support' }
] as const;

function Footer({ lang }: { lang: Lang }) {
  const year = new Date().getFullYear();
  return (
    <footer className="relative mt-14 overflow-hidden border-t border-gold-500/15 pb-24 lg:pb-8">
      <div className="pointer-events-none absolute -top-24 start-1/4 h-56 w-56 rounded-full bg-gold-500/[0.07] blur-3xl" />
      <div className="container-fx relative py-10">
        <div className="grid gap-8 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-sm text-xs leading-relaxed text-white/45">
              {lang === 'ar'
                ? 'فورتريس V3.0 — منظومة ترفيه ومكافآت عالمية: فيديو، ألعاب، نقاط، ومحفظة بأربعة أرصدة منفصلة. أسود وذهبي.'
                : 'FORTRESS V3.0 — a global entertainment and rewards ecosystem: video, games, points, and a wallet with four separate balances. Black and gold.'}
            </p>
            <Link href="/download" className="btn-luxe mt-5 inline-flex h-10 text-xs">
              {lang === 'ar' ? 'حمّل تطبيق الأندرويد' : 'Get the Android app'}
            </Link>
          </div>

          <div>
            <p className="eyebrow mb-3">{lang === 'ar' ? 'استكشف' : 'Explore'}</p>
            <ul className="space-y-2 text-xs text-white/55">
              {FOOTER_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="transition hover:text-gold-300">
                    {lang === 'ar' ? l.ar : l.en}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="eyebrow mb-3">{lang === 'ar' ? 'قانوني' : 'Legal'}</p>
            <ul className="space-y-2 text-xs text-white/55">
              {LEGAL_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="transition hover:text-gold-300">
                    {lang === 'ar' ? l.ar : l.en}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="hairline my-7" />

        <div className="flex flex-col gap-3 text-[11px] text-white/35 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} FORTRESS — {lang === 'ar' ? 'جميع الحقوق محفوظة.' : 'All rights reserved.'}
          </p>
          <p className="text-white/25">
            {lang === 'ar'
              ? 'العلامة التجارية والتصميم والكود مملوكة لـ FORTRESS. يُمنع النسخ أو إعادة التوزيع.'
              : 'Brand, design and code are owned by FORTRESS. Copying or redistribution is prohibited.'}
          </p>
        </div>
        <p className="mt-3 text-[10px] leading-relaxed text-white/20">
          {lang === 'ar'
            ? 'الكازينو والألعاب تعمل بالنقاط فقط — لا رهان بمال حقيقي ولا شراء للنقاط. يمكن استبدال النقاط بأرباح قابلة للسحب من منصة FORTRESS (100 نقطة = 1 جنيه، بحد أدنى 5,000 نقطة). اللعب متاح لمن بلغ 18 سنة فقط.'
            : 'The casino and games run on points only — no real-money wagering and no buying points. Points can be exchanged for withdrawable earnings on the FORTRESS platform (100 points = 1 EGP, minimum 5,000 points). Play is for users aged 18+ only.'}
        </p>
      </div>
    </footer>
  );
}

function MenuLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="block px-4 py-2.5 text-sm text-white/75 transition hover:bg-white/[0.04] hover:text-gold-200">
      {children}
    </Link>
  );
}

function Icon({ path, className }: { path: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  );
}

const labels = {
  ar: {
    home: 'الرئيسية',
    shorts: 'شورتس',
    games: 'الألعاب',
    casino: 'الكازينو',
    wallet: 'المحفظة',
    vip: 'مستويات VIP',
    premium: 'الباقات',
    invite: 'ادعُ أصدقاءك',
    ads: 'الإعلانات',
    download: 'تحميل التطبيق',
    rewards: 'المكافآت',
    studio: 'الاستوديو',
    settings: 'الإعدادات',
    support: 'الدعم',
    admin: 'الإدارة',
    profile: 'حسابي',
    login: 'دخول',
    join: 'إنشاء حساب',
    logout: 'خروج',
    points: 'نقطة',
    notifications: 'الإشعارات',
    getApp: 'تطبيق الأندرويد',
    quick: 'وصول سريع',
    searchPlaceholder: 'ابحث عن فيديو أو مستخدم…',
    rail: 'منظومة ترفيه ومكافآت عالمية — فيديو، ألعاب، نقاط، ومحفظة آمنة.'
  },
  en: {
    home: 'Home',
    shorts: 'Shorts',
    games: 'Games',
    casino: 'Casino',
    wallet: 'Wallet',
    vip: 'VIP',
    premium: 'Plans',
    invite: 'Invite',
    ads: 'Ads',
    download: 'Get app',
    rewards: 'Rewards',
    studio: 'Studio',
    settings: 'Settings',
    support: 'Support',
    admin: 'Admin',
    profile: 'Profile',
    login: 'Sign in',
    join: 'Join',
    logout: 'Sign out',
    points: 'pts',
    notifications: 'Notifications',
    getApp: 'Android app',
    quick: 'Quick',
    searchPlaceholder: 'Search videos or users…',
    rail: 'A global entertainment & rewards ecosystem — video, games, points, and a secure wallet.'
  }
} as const;
