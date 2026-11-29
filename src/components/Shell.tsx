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

const NAV = [
  { href: '/', key: 'home', icon: 'M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9Z' },
  { href: '/shorts', key: 'shorts', icon: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm4 4v8l6-4-6-4Z' },
  { href: '/games', key: 'games', icon: 'M7 8h10a4 4 0 0 1 4 4v1a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4v-1a4 4 0 0 1 4-4Zm2 3v4m-2-2h4m6-1h.01M17 14h.01' },
  { href: '/casino', key: 'casino', icon: 'M12 3 4 7v5c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V7l-8-4Zm0 5.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Z' },
  { href: '/wallet', key: 'wallet', icon: 'M3 7h18v12H3V7Zm0 0 3-3h12l3 3M16 13h2' },
  { href: '/vip', key: 'vip', icon: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9L12 3Z' },
  { href: '/ads', key: 'ads', icon: 'M4 5h16v10H4V5Zm0 14h16M8 9h5m-5 3h8' }
] as const;

const MOBILE = NAV.slice(0, 4);

export function Shell({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<Me['user']>(null);
  const [ready, setReady] = useState(false);
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState('');
  const [flags, setFlags] = useState<{ casinoEnabled: boolean } | null>(null);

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
    api<{ casinoEnabled: boolean }>('/api/platform/flags')
      .then((r) => setFlags(r))
      .catch(() => setFlags({ casinoEnabled: false }));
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

  // Hide the points casino until an admin re-enables it (AdSense policy).
  const nav = flags?.casinoEnabled ? NAV : NAV.filter((n) => n.key !== 'casino');
  const mobile = flags?.casinoEnabled ? MOBILE : MOBILE.filter((n) => n.key !== 'casino');

  const isStaff = me && (me.role === 'STAFF' || me.role === 'ROOT_ADMIN' || me.isRoot);
  const displayName = me?.profile?.displayName || me?.username || '';

  return (
    <div className="min-h-screen">
      {/* Top bar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-950/80 backdrop-blur-xl">
        <div className="container-fx flex h-16 items-center gap-3">
          <Logo />

          <nav className="mx-2 hidden items-center gap-1 lg:flex">
            {nav.map((n) => {
              const active = n.href === '/' ? pathname === '/' : pathname.startsWith(n.href);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  className={cn(
                    'rounded-lg px-3 py-2 text-sm font-medium transition',
                    active ? 'bg-gold-500/15 text-gold-200' : 'text-white/60 hover:text-white'
                  )}
                >
                  {labels[lang][n.key]}
                </Link>
              );
            })}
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
                placeholder={lang === 'ar' ? 'ابحث عن فيديو أو مستخدم…' : 'Search videos or users…'}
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
            <button onClick={switchLang} className="btn-ghost h-10 px-3 text-xs" title="language">
              {lang === 'ar' ? 'EN' : 'ع'}
            </button>

            {me && (
              <Link href="/notifications" className="relative grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-white/70 hover:text-gold-200" aria-label="notifications">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.7 21a2 2 0 0 1-3.4 0" />
                </svg>
              </Link>
            )}

            {ready && !me && (
              <div className="flex items-center gap-2">
                <Link href="/login" className="btn-ghost hidden h-10 sm:inline-flex">
                  {lang === 'ar' ? 'دخول' : 'Sign in'}
                </Link>
                <Link href="/register" className="btn-gold h-10">
                  {lang === 'ar' ? 'إنشاء حساب' : 'Join'}
                </Link>
              </div>
            )}

            {me && (
              <div className="relative">
                <button
                  onClick={() => setMenu((v) => !v)}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-1 pe-2 hover:border-gold-500/40"
                >
                  <Avatar src={me.profile?.avatarUrl} name={displayName} size={30} />
                  <span className="hidden text-xs font-semibold text-gold-200 sm:block">
                    {fmt(me.pointsBalance)} ★
                  </span>
                </button>
                {menu && (
                  <div className="absolute end-0 mt-2 w-56 animate-fade-up overflow-hidden rounded-xl border border-white/10 bg-ink-850 shadow-card">
                    <div className="border-b border-white/[0.06] px-4 py-3">
                      <p className="truncate text-sm font-semibold text-white">{displayName}</p>
                      <p className="truncate text-xs text-white/40">@{me.username}</p>
                    </div>
                    <MenuLink href={`/u/${me.username}`}>{labels[lang].profile}</MenuLink>
                    <MenuLink href="/studio">{labels[lang].studio}</MenuLink>
                    <MenuLink href="/wallet">{labels[lang].wallet}</MenuLink>
                    <MenuLink href="/premium">{labels[lang].premium}</MenuLink>
                    <MenuLink href="/invite">{labels[lang].invite}</MenuLink>
                    <MenuLink href="/settings">{labels[lang].settings}</MenuLink>
                    <MenuLink href="/support">{labels[lang].support}</MenuLink>
                    {isStaff && <MenuLink href="/admin">{labels[lang].admin}</MenuLink>}
                    <button onClick={logout} className="block w-full px-4 py-2.5 text-start text-sm text-red-300 hover:bg-white/[0.04]">
                      {labels[lang].logout}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="container-fx py-6 pb-24 lg:pb-10">{children}</main>

      <Footer lang={lang} />

      {/* Platform AI — available on every page except the immersive shorts feed */}
      {!pathname.startsWith('/shorts') && <Assistant />}

      {me && <PushSetup />}

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.06] bg-ink-950/95 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-md items-stretch justify-between px-2">
          {mobile.map((n) => {
            const active = n.href === '/' ? pathname === '/' : pathname.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={cn(
                  'flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition',
                  active ? 'text-gold-300' : 'text-white/45'
                )}
              >
                <Icon path={n.icon} className="h-5 w-5" />
                {labels[lang][n.key]}
              </Link>
            );
          })}
          <Link
            href={me ? `/u/${me.username}` : '/login'}
            className={cn(
              'flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition',
              pathname.startsWith('/u/') ? 'text-gold-300' : 'text-white/45'
            )}
          >
            <Icon path="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0" className="h-5 w-5" />
            {labels[lang].profile}
          </Link>
        </div>
      </nav>
    </div>
  );
}

const LEGAL_LINKS = [
  { href: '/about', ar: 'من نحن', en: 'About' },
  { href: '/contact', ar: 'اتصل بنا', en: 'Contact' },
  { href: '/privacy', ar: 'سياسة الخصوصية', en: 'Privacy Policy' },
  { href: '/terms', ar: 'الشروط والأحكام', en: 'Terms' },
  { href: '/disclaimer', ar: 'إخلاء المسؤولية', en: 'Disclaimer' }
] as const;

function Footer({ lang }: { lang: Lang }) {
  return (
    <footer className="mt-10 border-t border-white/[0.06] pb-24 lg:pb-8">
      <div className="container-fx py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/45">
            {LEGAL_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="transition hover:text-gold-300">
                {lang === 'ar' ? l.ar : l.en}
              </Link>
            ))}
          </div>
          <p className="text-xs text-white/35">
            {lang === 'ar'
              ? '© FORTRESS — منصة ترفيهية. جميع الحقوق محفوظة.'
              : '© FORTRESS — entertainment platform. All rights reserved.'}
          </p>
        </div>
      </div>
    </footer>
  );
}

function MenuLink({ href, children }: { href: string; children: React.ReactNode }) {  return (
    <Link href={href} className="block px-4 py-2.5 text-sm text-white/75 hover:bg-white/[0.04] hover:text-gold-200">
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
    premium: '⭐ الباقات',
    invite: 'ادعُ أصدقاءك',
    ads: 'الإعلانات',
    profile: 'حسابي',
    studio: 'الاستوديو',
    settings: 'الإعدادات',
    support: 'الدعم',
    admin: 'الإدارة',
    logout: 'خروج'
  },
  en: {
    home: 'Home',
    shorts: 'Shorts',
    games: 'Games',
    casino: 'Casino',
    wallet: 'Wallet',
    vip: 'VIP',
    premium: '⭐ Plans',
    invite: 'Invite friends',
    ads: 'Ads',
    profile: 'Profile',
    studio: 'Studio',
    settings: 'Settings',
    support: 'Support',
    admin: 'Admin',
    logout: 'Sign out'
  }
} as const;
