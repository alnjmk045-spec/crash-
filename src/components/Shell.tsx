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
import { LEADERBOARD_ENABLED, SPORTS_ENABLED } from '@/lib/feature-flags';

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

/** Primary navigation — the spine of the product (spec §1). */
const NAV: NavItem[] = [
  { href: '/', key: 'home', icon: 'M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9Z' },
  { href: '/offers', key: 'offers', icon: 'M20.59 13.41 12 22 2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82ZM7 7h.01' },
  // Sports is disabled per the owner's decision (see lib/feature-flags).
  ...(SPORTS_ENABLED
    ? ([{ href: '/sports', key: 'sports', icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0 0v-4m0-4a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-8-3h4m8 0h4M4 17h4m8 0h4' }] as NavItem[])
    : []),
  { href: '/casino', key: 'casino', icon: 'M12 3 4 7v5c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V7l-8-4Zm0 5.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Z' },
  { href: '/shorts', key: 'videos', icon: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm4 4v8l6-4-6-4Z' },
  { href: '/rewards', key: 'rewards', icon: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' },
  { href: '/messages', key: 'chat', icon: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Zm-12-1h6m-6 3h4' },
  { href: '/account', key: 'account', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0' }
];

/** Secondary quick-action rail — the "many buttons" layer under the header. */
const QUICK: NavItem[] = [
  { href: '/download', key: 'download', icon: 'M12 3v12m0 0 4-4m-4 4-4-4M5 21h14' },
  { href: '/rewards', key: 'rewards', icon: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' },
  { href: '/vip', key: 'vip', icon: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9L12 3Z' },
  { href: '/invite', key: 'invite', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm13 14v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8' },
  // Leaderboards are disabled per the owner's decision (see lib/feature-flags).
  ...(LEADERBOARD_ENABLED
    ? ([{ href: '/leaderboard', key: 'leaderboard', icon: 'M8 21h8m-4-4v4M6 3h12v5a6 6 0 0 1-12 0V3Zm12 2h3a3 3 0 0 1-3 3M6 5H3a3 3 0 0 0 3 3' }] as NavItem[])
    : []),
  { href: '/contest', key: 'contest', icon: 'M8 21h8m-4-4v4M6 3h12v5a6 6 0 0 1-12 0V3Zm12 2h3a3 3 0 0 1-3 3M6 5H3a3 3 0 0 0 3 3' },
  { href: '/studio', key: 'studio', icon: 'M4 6h16v12H4V6Zm0 4h16M9 14h6' },
  { href: '/support', key: 'support', icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4h.01M9.5 9a2.5 2.5 0 1 1 4 2c-.9.7-1.5 1.2-1.5 2.5' },
  { href: '/settings', key: 'settings', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7.5 7.5 0 0 0-2-1.2L14.6 3h-4l-.4 2.4a7.5 7.5 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5a7.4 7.4 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1a7.5 7.5 0 0 0 2 1.2l.4 2.4h4l.4-2.4a7.5 7.5 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z' }
];

/** Mobile bottom bar — exactly the six destinations from the spec. */
const MOBILE: NavItem[] = [
  { href: '/', key: 'home', icon: 'M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9Z' },
  { href: '/offers', key: 'offers', icon: 'M20.59 13.41 12 22 2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82ZM7 7h.01' },
  ...(SPORTS_ENABLED
    ? ([{ href: '/sports', key: 'sports', icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0 0v-4m0-4a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-8-3h4m8 0h4M4 17h4m8 0h4' }] as NavItem[])
    : []),
  { href: '/casino', key: 'casino', icon: 'M12 3 4 7v5c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V7l-8-4Zm0 5.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Z' },
  { href: '/shorts', key: 'videos', icon: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm4 4v8l6-4-6-4Z' },
  { href: '/rewards', key: 'rewards', icon: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' },
  { href: '/messages', key: 'chat', icon: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Zm-12-1h6m-6 3h4' },
  { href: '/account', key: 'account', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0' }
];

const COLLAPSE_KEY = 'fortress_sidebar_collapsed';

/** Casino game pages (/casino/<slug>) render full-screen, without the site chrome. */
export function Shell({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const path = usePathname();
  if (/^\/casino\/[^/]+\/?$/.test(path ?? '')) return <>{children}</>;
  return <SiteShell lang={lang}>{children}</SiteShell>;
}

function SiteShell({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<Me['user']>(null);
  const [ready, setReady] = useState(false);
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState('');
  const [collapsed, setCollapsed] = useState(false);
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
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === '1');
    } catch {
      /* private mode */
    }
  }, []);

  useEffect(() => {
    api<{ casinoEnabled: boolean; gamesEnabled: boolean }>('/api/platform/flags')
      .then((r) => setFlags(r))
      .catch(() => setFlags({ casinoEnabled: false, gamesEnabled: true }));
  }, []);

  const [unread, setUnread] = useState({ notifs: 0, chat: 0 });
  const signedIn = Boolean(me);

  // Presence heartbeat: keeps the account's live "online now" status fresh
  // (used for support-desk notifications and the staff roster).
  useEffect(() => {
    if (!signedIn) return;
    const beat = () => {
      api('/api/presence', { method: 'POST' }).catch(() => null);
    };
    beat();
    const timer = setInterval(beat, 60_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') beat();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [signedIn]);
  useEffect(() => {
    if (!signedIn) {
      setUnread({ notifs: 0, chat: 0 });
      return;
    }
    let alive = true;
    const load = async () => {
      try {
        const [n, m] = await Promise.all([
          api<{ unread: number }>('/api/notifications').catch(() => ({ unread: 0 })),
          api<{ totalUnread: number }>('/api/messages').catch(() => ({ totalUnread: 0 }))
        ]);
        if (alive) setUnread({ notifs: n.unread ?? 0, chat: m.totalUnread ?? 0 });
      } catch {
        /* offline */
      }
    };
    void load();
    const t = window.setInterval(() => void load(), 20000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [signedIn, pathname]);

  // Android app: hand this device's FCM token to the server so native push reaches the closed app.
  useEffect(() => {
    if (!signedIn) return;
    const bridge = (window as unknown as { FortressApp?: { getPushToken?: () => string } }).FortressApp;
    if (!bridge?.getPushToken) return;
    let tries = 0;
    const send = () => {
      let tok = '';
      try {
        tok = bridge.getPushToken?.() ?? '';
      } catch {
        tok = '';
      }
      if (tok.length >= 20) {
        void api('/api/notifications/fcm', { method: 'POST', json: { token: tok } }).catch(() => null);
        return true;
      }
      return false;
    };
    if (send()) return;
    const t = window.setInterval(() => {
      tries += 1;
      if (send() || tries > 10) window.clearInterval(t);
    }, 3000);
    return () => window.clearInterval(t);
  }, [signedIn]);

  function toggleSidebar() {
    setCollapsed((v) => {
      const next = !v;
      try {
        window.localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  }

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

  const visible = (n: NavItem) => (n.key === 'casino' ? casinoOn : true);
  const nav = NAV.filter(visible);
  const quick = QUICK;
  const mobile = MOBILE.filter(visible);

  const isStaff = me && (me.role === 'STAFF' || me.role === 'ADMIN' || me.role === 'ROOT_ADMIN' || me.isRoot);
  const displayName = me?.profile?.displayName || me?.username || '';

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  return (
    <div className="min-h-screen">
      {/* ── Desktop collapsible sidebar ─────────────────────────────────── */}
      <aside
        className={cn(
          'fixed inset-y-0 start-0 z-50 hidden flex-col border-e border-white/[0.07] bg-ink-950/95 backdrop-blur-xl transition-[width] duration-200 lg:flex',
          collapsed ? 'w-20' : 'w-64'
        )}
        aria-label={t.menu}
      >
        <div className={cn('flex h-16 items-center border-b border-white/[0.06] px-4', collapsed && 'justify-center px-0')}>
          {collapsed ? (
            <Link href="/" aria-label="FORTRESS" className="grid h-9 w-9 place-items-center rounded-xl bg-gold-500/15 text-sm font-black text-gold-300">
              F
            </Link>
          ) : (
            <Logo />
          )}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {nav.map((n) => {
            const active = isActive(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                title={t[n.key]}
                className={cn(
                  'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                  active
                    ? 'bg-gold-500/12 text-gold-200 shadow-[inset_0_0_0_1px_rgba(212,175,55,0.28)]'
                    : 'text-white/60 hover:bg-white/[0.04] hover:text-white',
                  collapsed && 'justify-center px-0'
                )}
              >
                <Icon path={n.icon} className={cn('h-5 w-5 shrink-0', active ? 'text-gold-300' : 'text-white/45 group-hover:text-gold-300')} />
                {!collapsed && <span className="truncate">{t[n.key]}</span>}
                {(n.key as string) === 'chat' && unread.chat > 0 && <span className="ms-auto grid h-5 min-w-5 place-items-center rounded-full bg-gold-400 px-1 text-[10px] font-black text-black">{unread.chat > 99 ? '99+' : unread.chat}</span>}
              </Link>
            );
          })}

          <div className="my-3 h-px bg-white/[0.06]" />

          {!collapsed && (
            <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white/25">{t.quick}</p>
          )}
          {quick.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              title={t[n.key]}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] text-white/55 transition hover:bg-white/[0.04] hover:text-gold-200',
                collapsed && 'justify-center px-0'
              )}
            >
              <Icon path={n.icon} className="h-4 w-4 shrink-0 text-gold-500/70" />
              {!collapsed && <span className="truncate">{t[n.key]}</span>}
            </Link>
          ))}

          {isStaff && (
            <>
              <div className="my-3 h-px bg-white/[0.06]" />
              <Link
                href="/admin"
                title={t.admin}
                className={cn(
                  'flex items-center gap-3 rounded-xl border border-gold-500/30 bg-gold-500/[0.08] px-3 py-2 text-[13px] font-bold text-gold-200 transition hover:bg-gold-500/15',
                  collapsed && 'justify-center px-0'
                )}
              >
                <span className="text-sm">⚙</span>
                {!collapsed && <span className="truncate">{t.admin}</span>}
              </Link>
            </>
          )}
        </nav>

        <div className="border-t border-white/[0.06] p-3">
          <button
            onClick={toggleSidebar}
            className={cn(
              'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[12px] font-semibold text-white/45 transition hover:bg-white/[0.04] hover:text-gold-200',
              collapsed && 'justify-center px-0'
            )}
            aria-expanded={!collapsed}
            title={collapsed ? t.expand : t.collapse}
          >
            <svg viewBox="0 0 24 24" className={cn('h-4 w-4 transition-transform', collapsed && 'rotate-180')} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 6l-6 6 6 6" />
            </svg>
            {!collapsed && <span>{t.collapse}</span>}
          </button>
        </div>
      </aside>

      <div className={cn('transition-[padding] duration-200', collapsed ? 'lg:ps-20' : 'lg:ps-64')}>
        {/* ── Announcement rail ────────────────────────────────────────── */}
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

        {/* ── Header ───────────────────────────────────────────────────── */}
        <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-ink-950/85 backdrop-blur-2xl">
          <div className="container-fx flex h-16 items-center gap-3">
            <div className="lg:hidden">
              <Logo />
            </div>

            <nav className="mx-2 hidden items-center gap-1 lg:flex">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} className={cn('nav-pill', isActive(n.href) && 'nav-pill-active')}>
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
                <Link href="/notifications" aria-label={t.notifications} className="relative grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-white/80 transition hover:border-gold-500/40">
                  <Icon path={ICON.bell} className="h-5 w-5" />
                  {unread.notifs > 0 && (
                    <span className="absolute -end-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-gold-400 px-1 text-[10px] font-black text-black">{unread.notifs > 99 ? '99+' : unread.notifs}</span>
                  )}
                </Link>
              )}

              {me && (
                <div className="relative">
                  <button
                    onClick={() => setMenu((v) => !v)}
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-1 pe-2 transition hover:border-gold-500/40"
                    aria-haspopup="menu"
                    aria-expanded={menu}
                  >
                    <Avatar src={me.profile?.avatarUrl} name={displayName} size={30} />
                    <span className="hidden text-xs font-semibold text-gold-200 sm:block">{fmt(me.pointsBalance)} ★</span>
                  </button>
                  {menu && (
                    <div className="absolute end-0 mt-2 w-64 animate-fade-up overflow-hidden rounded-2xl border border-gold-500/20 bg-ink-850 shadow-card">
                      <div className="border-b border-white/[0.06] bg-gold-500/[0.04] px-4 py-3">
                        <p className="truncate text-sm font-semibold text-white">{displayName}</p>
                        <p className="truncate text-xs text-white/40">@{me.username}</p>
                        <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-gold-500/12 px-2 py-0.5 text-[10px] font-bold text-gold-300">
                          {fmt(me.pointsBalance)} ★ {t.points}
                        </p>
                      </div>
                      <div className="max-h-[62vh] overflow-y-auto py-1">
                        <MenuLink href={`/u/${me.username}`} icon={ICON.user}>{t.profile}</MenuLink>
                        <MenuLink href="/wallet" icon={ICON.wallet}>{t.wallet}</MenuLink>
                        <MenuLink href="/account/transactions" icon={ICON.history}>{t.transactions}</MenuLink>
                        <MenuLink href="/vip" icon={ICON.crown}>{t.vip}</MenuLink>
                        <MenuLink href="/notifications" icon={ICON.bell}>{t.notifications}</MenuLink>
                        <MenuLink href="/settings" icon={ICON.gear}>{t.settings}</MenuLink>
                        <MenuLink href="/account/security" icon={ICON.shield}>{t.security}</MenuLink>
                        <MenuLink href="/contact" icon={ICON.mail}>{t.contact}</MenuLink>
                        <MenuLink href="/support" icon={ICON.headset}>{t.liveSupport}</MenuLink>
                        <MenuLink href="/terms" icon={ICON.doc}>{t.terms}</MenuLink>
                        <MenuLink href="/privacy" icon={ICON.lock}>{t.privacy}</MenuLink>
                        {isStaff && <MenuLink href="/admin" icon={ICON.gear}>{t.admin}</MenuLink>}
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
              <span className="me-1 hidden shrink-0 text-[10px] font-bold uppercase tracking-[0.2em] text-white/25 lg:block">{t.quick}</span>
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
      </div>

      {!pathname.startsWith('/shorts') && <Assistant />}

      {me && <PushSetup />}

      {/* Mobile bottom nav — 6 slots */}
      <nav className="fixed inset-x-3 bottom-3 z-40 lg:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="fx-tab-bar mx-auto max-w-lg bg-ink-950/90">
          {mobile.map((n) => {
            const active = isActive(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={cn(
                  'relative flex flex-1 flex-col items-center gap-1 rounded-2xl py-2 text-[10px] font-bold transition',
                  active ? 'bg-gold-500/15 text-gold-200 shadow-[inset_0_0_0_1px_rgba(212,175,55,0.35)]' : 'text-white/50 active:scale-95'
                )}
              >
                <span className="relative">
                  <Icon path={n.icon} className="h-5 w-5" />
                  {(n.key as string) === 'chat' && unread.chat > 0 && <span className="absolute -end-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-gold-400 px-1 text-[9px] font-black text-black">{unread.chat > 99 ? '99+' : unread.chat}</span>}
                </span>
                {t[n.key]}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

const ICON = {
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0',
  wallet: 'M3 7h18v12H3V7Zm0 0 3-3h12l3 3M16 13h2',
  history: 'M12 8v5l3 2M3.5 12a8.5 8.5 0 1 0 2.6-6.1M3 4v4h4',
  crown: 'M4 18h16M4 18 3 7l5 4 4-6 4 6 5-4-1 11',
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7.5 7.5 0 0 0-2-1.2L14.6 3h-4l-.4 2.4a7.5 7.5 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5a7.4 7.4 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1a7.5 7.5 0 0 0 2 1.2l.4 2.4h4l.4-2.4a7.5 7.5 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z',
  shield: 'M12 3 4 7v5c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V7l-8-4Zm-3 9 2 2 4-4',
  mail: 'M3 6h18v12H3V6Zm0 0 9 7 9-7',
  headset: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14a2 2 0 0 0 2 2h1v-5H6a2 2 0 0 0-2 2Zm16 0a2 2 0 0 1-2 2h-1v-5h1a2 2 0 0 1 2 2Zm-3 4a3 3 0 0 1-3 3h-2',
  doc: 'M6 3h8l4 4v14H6V3Zm8 0v4h4M9 12h6M9 16h6',
  lock: 'M6 11h12v9H6v-9Zm3 0V8a3 3 0 0 1 6 0v3'
} as const;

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
  { href: '/offers', ar: 'العروض', en: 'Offers' },
  ...(SPORTS_ENABLED ? [{ href: '/sports', ar: 'الرياضة', en: 'Sports' }] : []),
  { href: '/casino', ar: 'الكازينو', en: 'Casino' },
  { href: '/games', ar: 'الألعاب', en: 'Games' },
  { href: '/rewards', ar: 'المكافآت', en: 'Rewards' },
  { href: '/tasks', ar: 'المهام', en: 'Tasks' },
  { href: '/wallet', ar: 'المحفظة', en: 'Wallet' },
  { href: '/vip', ar: 'VIP', en: 'VIP' },
  { href: '/premium', ar: 'الباقات', en: 'Plans' },
  { href: '/invite', ar: 'ادعُ أصدقاءك', en: 'Invite' },
  { href: '/download', ar: 'تحميل التطبيق', en: 'Download app' },
  { href: '/support', ar: 'الدعم', en: 'Support' }
]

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
                ? 'فورترس V3.0 — منظومة ترفيه ومكافآت عالمية: فيديو، رياضة، ألعاب، نقاط، ومحفظة بأربعة أرصدة منفصلة. أسود وذهبي.'
                : 'FORTRESS V3.0 — a global entertainment and rewards ecosystem: video, sports, games, points, and a wallet with four separate balances. Black and gold.'}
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
            ? 'الرياضة والكازينو والألعاب تعمل بأرصدة تجريبية ونقاط فقط — لا راهن بمال حقيقي ولا شراء للنقاط. السحب النقدي معطّل حتى اكتمال الترخيص وKYC/AML. اللعب متاح لمن بلغ 18 سنة فقط.'
            : 'Sports, casino and games run on demo balances and points only — no real-money wagering and no buying points. Cash withdrawals are disabled until licensing and KYC/AML are complete. Play is for users aged 18+ only.'}
        </p>
      </div>
    </footer>
  );
}

function MenuLink({ href, children, icon }: { href: string; children: React.ReactNode; icon?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-white/75 transition hover:bg-white/[0.04] hover:text-gold-200">
      {icon && <Icon path={icon} className="h-4 w-4 text-gold-500/70" />}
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
    sports: 'الرياضة',
    shorts: 'شورتس',
    videos: 'فيديو',
    games: 'الألعاب',
    casino: 'الكازينو',
    wallet: 'المحفظة',
    rewards: 'المكافآت',
    offers: 'العروض',
    account: 'حسابي',
    chat: 'الرسائل',
    vip: 'مستويات VIP',
    leaderboard: 'المتصدرون',
    contest: 'المسابقات',
    premium: 'الباقات',
    invite: 'ادعُ أصدقاءك',
    ads: 'الإعلانات',
    download: 'تحميل التطبيق',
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
    menu: 'القائمة',
    collapse: 'طيّ القائمة',
    expand: 'توسيع القائمة',
    transactions: 'سجل المعاملات',
    security: 'الأمان',
    contact: 'اتصل بنا',
    liveSupport: 'الدعم المباشر',
    terms: 'الشروط والأحكام',
    privacy: 'الخصوصية',
    searchPlaceholder: 'ابحث عن فيديو أو مستخدم…',
    rail: 'منظومة ترفيه ومكافآت عالمية — فيديو، رياضة، ألعاب، نقاط، ومحفظة آمنة.'
  },
  en: {
    home: 'Home',
    sports: 'Sports',
    shorts: 'Shorts',
    videos: 'Videos',
    games: 'Games',
    casino: 'Casino',
    wallet: 'Wallet',
    rewards: 'Rewards',
    offers: 'Offers',
    account: 'Account',
    chat: 'Chat',
    vip: 'VIP',
    leaderboard: 'Leaderboard',
    contest: 'Contests',
    premium: 'Plans',
    invite: 'Invite',
    ads: 'Ads',
    download: 'Get app',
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
    menu: 'Menu',
    collapse: 'Collapse',
    expand: 'Expand',
    transactions: 'Transaction history',
    security: 'Security',
    contact: 'Contact us',
    liveSupport: 'Live support',
    terms: 'Terms',
    privacy: 'Privacy',
    searchPlaceholder: 'Search videos or users…',
    rail: 'A global entertainment & rewards ecosystem — video, sports, games, points, and a secure wallet.'
  }
} as const;
