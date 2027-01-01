'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Logo } from './Logo';
import { Assistant } from '@/components/Assistant';
import { PushSetup } from './PushSetup';
import { ChannelPrompt } from './ChannelPrompt';
import { Avatar } from './Avatar';
import { CommandPalette, type PaletteItem } from './v4/CommandPalette';
import { NotificationDrawer } from './v4/NotificationDrawer';
import { api, fmt } from '@/lib/client';
import { cn } from '@/lib/utils';
import { isArabicOnlySurface } from '@/lib/i18n/arabic-surfaces';
import { points as fmtPoints } from '@/lib/format/money';
import type { Lang } from '@/lib/i18n';
import { LEADERBOARD_ENABLED, SPORTS_ENABLED, COMMUNITY_NAV_ENABLED, isHiddenPath } from '@/lib/feature-flags';
import { isPlayBlockedPath, PLAY_POINTS_NOTE_AR, PLAY_POINTS_NOTE_EN, type AppVariant } from '@/lib/app-variant';

type Me = {
  user: {
    id: string;
    username: string;
    role: string;
    isRoot: boolean;
    pointsBalance: number;
    profile: { displayName: string; avatarUrl: string | null; isCreator: boolean } | null;
    permissions: string[];
    channels?: { telegram: boolean; push: boolean } | null;
  } | null;
};

type NavItem = { href: string; key: keyof typeof labels.ar; icon: string };

/** Primary navigation — the spine of the product (spec §1). */
const NAV: NavItem[] = [
  { href: '/', key: 'home', icon: 'M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9Z' },
  { href: '/earn', key: 'earn', icon: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' },
  { href: '/rewards', key: 'rewards', icon: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9L12 3Z' },
  { href: '/promotions', key: 'promotions', icon: 'M3 11v2a1 1 0 0 0 1 1h2l4 4V6L6 10H4a1 1 0 0 0-1 1Zm12-5a6 6 0 0 1 0 12' },
  { href: '/casino', key: 'casino', icon: 'M12 3 4 7v5c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V7l-8-4Zm0 5.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Z' },
  { href: '/shorts', key: 'videos', icon: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm4 4v8l6-4-6-4Z' },
  { href: '/account', key: 'account', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0' }
];

/** Secondary quick-action rail — the "many buttons" layer under the header. */
const QUICK: NavItem[] = [
  { href: '/download', key: 'download', icon: 'M12 3v12m0 0 4-4m-4 4-4-4M5 21h14' },
  { href: '/offers', key: 'offers', icon: 'M20.59 13.41 12 22 2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82ZM7 7h.01' },
  { href: '/offers-wall', key: 'offerwall', icon: 'M3 11v2a1 1 0 0 0 1 1h2l4 4V6L6 10H4a1 1 0 0 0-1 1Zm12-5a6 6 0 0 1 0 12M17 4a10 10 0 0 1 0 16' },
  { href: '/messages', key: 'chat', icon: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Zm-12-1h6m-6 3h4' },
  { href: '/vip', key: 'vip', icon: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9L12 3Z' },
  { href: '/invite', key: 'invite', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm13 14v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8' },
  { href: '/upload', key: 'upload', icon: 'M12 5v14M5 12h14' },
  { href: '/studio', key: 'studio', icon: 'M4 6h16v12H4V6Zm0 4h16M9 14h6' },
  { href: '/support', key: 'support', icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4h.01M9.5 9a2.5 2.5 0 1 1 4 2c-.9.7-1.5 1.2-1.5 2.5' },
  { href: '/settings', key: 'settings', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7.5 7.5 0 0 0-2-1.2L14.6 3h-4l-.4 2.4a7.5 7.5 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5a7.4 7.4 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1a7.5 7.5 0 0 0 2 1.2l.4 2.4h4l.4-2.4a7.5 7.5 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z' }
];

/**
 * Mobile bottom bar: five destinations, and every one of them is a door a
 * member actually walks through. Rewards folds into Earn, and the Play hub and
 * the Wallet were previously reachable only by typing the URL.
 */
const MOBILE: NavItem[] = [
  { href: '/', key: 'home', icon: 'M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9Z' },
  { href: '/earn', key: 'earn', icon: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' },
  { href: '/play', key: 'play', icon: 'M7 12h4m-2-2v4m6-1h.01M17 9h.01M6 5h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z' },
  { href: '/wallet', key: 'wallet', icon: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm0 3h18M16 14h2' },
  { href: '/account', key: 'account', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0' }
];

/**
 * Community destinations (V4 §3/§4 surfaces). Written here, but only rendered
 * when COMMUNITY_NAV_ENABLED is on — i.e. in the release that actually ships
 * these routes. A rail link to a 404 is worse than no link.
 */
const COMMUNITY: NavItem[] = [
  { href: '/community', key: 'community', icon: 'M17 20v-2a4 4 0 0 0-3-3.9M9 20v-2a4 4 0 0 1 3-3.9M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7-1a2.5 2.5 0 1 0 0-5M4 9a2.5 2.5 0 1 1 0-5' },
  { href: '/creators', key: 'creators', icon: 'M15 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm12 10v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8' },
  { href: '/achievements', key: 'achievements', icon: 'M8 4h8v5a4 4 0 0 1-8 0V4Zm0 1H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 3v4m-3 0h6' },
  { href: '/activity', key: 'activity', icon: 'M3 12h4l2 6 4-14 2 8h6' },
  { href: '/analytics', key: 'analytics', icon: 'M4 20V10m5 10V4m5 16v-7m5 7V7' },
  { href: '/favorites', key: 'favorites', icon: 'M12 4.5 14.6 10l6 .9-4.3 4.2 1 5.9-5.3-2.8-5.3 2.8 1-5.9L3.4 10.9l6-.9L12 4.5Z' },
  { href: '/recently-viewed', key: 'recentlyViewed', icon: 'M12 8v5l3 2M3.5 12a8.5 8.5 0 1 0 2.6-6.1M3 4v4h4' },
  { href: '/help', key: 'help', icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4h.01M9.5 9a2.5 2.5 0 1 1 4 2c-.9.7-1.5 1.2-1.5 2.5' }
];

const COLLAPSE_KEY = 'fortress_sidebar_collapsed';

/**
 * Casino game pages (/casino/<slug>) render full-screen, without the site chrome.
 * The whole /club space is a separate product with its own header, its own
 * navigation and its own session, so it never inherits the platform shell.
 */
export function Shell({
  lang,
  variant = 'web',
  children
}: {
  lang: Lang;
  variant?: AppVariant;
  children: React.ReactNode;
}) {
  const path = usePathname();
  if (/^\/casino\/[^/]+\/?$/.test(path ?? '')) return <>{children}</>;
  // The v5 member surface brings its own shell: it is the rebuild, and it must
  // not inherit the chrome it is replacing.
  if (/^\/v5(\/|$)/.test(path ?? '')) return <>{children}</>;
  // Sign-in wears the same shell as the floor it leads into. It is the first
  // screen anyone sees, and it was still the gold chrome (Kareem, 1 Jan).
  if (/^\/login\/?$/.test(path ?? '')) return <>{children}</>;
  if (/^\/club(\/|$)/.test(path ?? '')) return <>{children}</>;
  // The admin panel brings its own header, its own drawer and its own alerts.
  // The member header, the quick rail and the bottom bar above it are not just
  // noise on a staff screen: on a 390 phone they took the top half of every
  // page, so the panel opened below a member nav that does not apply to staff.
  if (/^\/admin(\/|$)/.test(path ?? '')) return <>{children}</>;
  return <SiteShell cookieLang={lang} variant={variant}>{children}</SiteShell>;
}

function SiteShell({
  cookieLang,
  variant = 'web',
  children
}: {
  cookieLang: Lang;
  variant?: AppVariant;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  /// One language per screen: on a page that only has Arabic, the chrome around
  /// it is Arabic too, whatever the cookie says. A page that really has both
  /// keeps following the reader's choice.
  const arabicSurface = isArabicOnlySurface(pathname);
  const lang: Lang = arabicSurface ? 'ar' : cookieLang;
  const router = useRouter();
  const [me, setMe] = useState<Me['user']>(null);
  const [ready, setReady] = useState(false);
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [flags, setFlags] = useState<{ casinoEnabled: boolean; gamesEnabled: boolean } | null>(null);

  // V4 shell surfaces
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);

  const t = labels[lang];

  // The document itself carries the language and direction of the screen, so a
  // screen never mixes an Arabic page into an ltr document.
  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    api<Me>('/api/auth/me')
      .then((r) => setMe(r.user))
      .catch(() => setMe(null))
      .finally(() => setReady(true));
  }, [pathname]);

  useEffect(() => {
    setMenu(false);
    setNavOpen(false);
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

  // ⌘K / Ctrl+K opens the global search shell from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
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

  // The Play build has no casino, no club, no APK download and no money pages.
  // Their links are dropped here so the app never shows a door that the
  // server-side gate in middleware would answer with a 404.
  const play = variant === 'play';
  // A route that is deliberately hidden (see HIDDEN_ROUTES) answers 404, so a
  // link to it is a dead link: the member taps it and lands on a 404 page.
  const linkAllowed = (href: string) => !(play && isPlayBlockedPath(href)) && !isHiddenPath(href);
  const visible = (n: NavItem) => (n.key === 'casino' ? casinoOn && !play : linkAllowed(n.href));
  const nav = NAV.filter(visible);
  const quick = QUICK.filter((n) => linkAllowed(n.href));
  const mobile = MOBILE.filter(visible);
  // Community entries stay hidden until their routes exist (see feature-flags).
  const community = COMMUNITY_NAV_ENABLED ? COMMUNITY : [];

  const isStaff = me && (me.role === 'STAFF' || me.role === 'ADMIN' || me.role === 'ROOT_ADMIN' || me.isRoot);
  const displayName = me?.profile?.displayName || me?.username || '';

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  const current = [...nav, ...quick].find((n) => isActive(n.href));
  const pageTitle = current ? t[current.key] : 'FORTRESS';

  // Global search targets: every destination this person can actually open.
  const paletteItems = useMemo(() => {
    const primary = lang === 'ar' ? 'المنصة' : 'Platform';
    const shortcuts = lang === 'ar' ? 'وصول سريع' : 'Shortcuts';
    const extras: PaletteItem[] = [
      { href: '/search', label: lang === 'ar' ? 'بحث في المستخدمين والفيديوهات' : 'Search people and videos', group: shortcuts, icon: ICON.history },
      { href: '/wallet', label: t.wallet, group: primary, icon: ICON.wallet },
      { href: '/notifications', label: t.notifications, group: shortcuts, icon: ICON.bell },
      { href: '/account/security', label: t.security, group: shortcuts, icon: ICON.shield },
      { href: '/account/transactions', label: t.transactions, group: shortcuts, icon: ICON.history },
      { href: '/premium', label: t.premium, group: shortcuts, icon: ICON.crown },
      { href: '/advertise', label: lang === 'ar' ? 'أعلن معانا' : 'Advertise with us', group: shortcuts, icon: ICON.crown },
      { href: '/store', label: lang === 'ar' ? 'المتجر' : 'Store', group: shortcuts, icon: ICON.crown },
      { href: '/partner', label: lang === 'ar' ? 'برنامج الشركاء' : 'Partner program', group: shortcuts, icon: ICON.crown },
      { href: '/clubs', label: lang === 'ar' ? 'النوادي' : 'Clubs', group: shortcuts, icon: ICON.crown },
      { href: '/verify', label: lang === 'ar' ? 'التوثيق' : 'Get verified', group: shortcuts, icon: ICON.crown },
      { href: '/boost', label: lang === 'ar' ? 'بوست الترند' : 'Boost', group: shortcuts, icon: ICON.crown },
      { href: '/affiliate', label: lang === 'ar' ? 'برنامج العمولة' : 'Affiliate', group: shortcuts, icon: ICON.crown },
      { href: '/news', label: lang === 'ar' ? 'الأخبار' : 'News', group: primary, icon: ICON.bell },
      { href: '/achievements', label: lang === 'ar' ? 'الإنجازات' : 'Achievements', group: primary, icon: ICON.crown },
      { href: '/tasks', label: lang === 'ar' ? 'المهام اليومية' : 'Daily tasks', group: primary, icon: ICON.crown },
      { href: '/faq', label: lang === 'ar' ? 'أسئلة شائعة' : 'FAQ', group: shortcuts, icon: ICON.doc },
      { href: '/contact', label: lang === 'ar' ? 'كلمنا' : 'Contact', group: shortcuts, icon: ICON.mail },
      { href: '/contest', label: t.contest, group: shortcuts, icon: ICON.crown },
      ...(isStaff ? [{ href: '/admin', label: t.admin, group: shortcuts, icon: ICON.gear }] : [])
    ];
    const all: PaletteItem[] = [
      ...nav.map((n) => ({ href: n.href, label: t[n.key], group: primary, icon: n.icon })),
      ...quick.map((n) => ({ href: n.href, label: t[n.key], group: shortcuts, icon: n.icon })),
      ...community.map((n) => ({ href: n.href, label: t[n.key], group: t.communityGroup, icon: n.icon })),
      ...extras
    ];
    const seen = new Set<string>();
    return all.filter((item) => linkAllowed(item.href)).filter((item) => {
      if (seen.has(item.href)) return false;
      seen.add(item.href);
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, casinoOn, isStaff, t, play]);

  return (
    <div className="relative min-h-screen">
      {/* ── Ambient light field ─────────────────────────────────────────── */}
      <div className="v4-ambient" aria-hidden="true">
        <span className="v4-aurora v4-aurora--a" />
        <span className="v4-aurora v4-aurora--b" />
        <span className="v4-grid" />
        <span className="v4-vignette" />
      </div>

      <div className="relative z-10">
        {/* ── Desktop command rail ──────────────────────────────────────── */}
        <aside className="v4-rail hidden lg:flex" data-collapsed={collapsed} aria-label={t.menu}>
          <div className={cn('v4-rail-brand', collapsed && 'justify-center !px-0')}>
            {collapsed ? (
              <Link
                href="/"
                aria-label="FORTRESS"
                className="grid h-10 w-10 place-items-center rounded-xl border border-gold-500/40 bg-gold-500/10 text-sm font-black text-gold-200"
              >
                F
              </Link>
            ) : (
              <Logo />
            )}
          </div>

          <div className="v4-rail-scroll">
            <RailGroup label={t.primary} collapsed={collapsed} items={nav} t={t} isActive={isActive} unread={unread} />
            <RailGroup label={t.quick} collapsed={collapsed} items={quick} t={t} isActive={isActive} unread={unread} />
            {community.length > 0 && (
              <RailGroup label={t.communityGroup} collapsed={collapsed} items={community} t={t} isActive={isActive} unread={unread} />
            )}
          </div>

          <div className="v4-rail-foot space-y-1.5">
            {isStaff && (
              <Link
                href="/admin"
                title={t.admin}
                className={cn(
                  'v4-rail-item !border !border-gold-500/30 !bg-gold-500/[0.08] !text-gold-200',
                  collapsed && 'justify-center !px-0'
                )}
              >
                <span className="v4-rail-item__icon !border-gold-500/40 !bg-gold-500/10 !text-gold-200">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d={ICON.gear} />
                  </svg>
                </span>
                {!collapsed && <span className="truncate">{t.admin}</span>}
              </Link>
            )}

            {me && !collapsed && (
              <Link
                href={`/u/${me.username}`}
                className="flex items-center gap-2.5 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-2.5 py-2 transition hover:border-gold-500/35"
              >
                <Avatar src={me.profile?.avatarUrl} name={displayName} size={30} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-semibold text-white">{displayName}</span>
                  <span className="v4-num block truncate text-[10.5px] text-gold-300">
                    {fmtPoints(me.pointsBalance, lang)} ★
                  </span>
                </span>
              </Link>
            )}

            <button
              onClick={toggleSidebar}
              className={cn(
                'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[11.5px] font-semibold text-white/35 transition hover:bg-white/[0.04] hover:text-gold-200',
                collapsed && 'justify-center px-0'
              )}
              aria-expanded={!collapsed}
              title={collapsed ? t.expand : t.collapse}
            >
              <svg
                viewBox="0 0 24 24"
                className={cn('h-4 w-4 transition-transform', collapsed && 'rotate-180')}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M15 6l-6 6 6 6" />
              </svg>
              {!collapsed && <span>{t.collapse}</span>}
            </button>
          </div>
        </aside>

        <div className={cn('transition-[padding] duration-300', collapsed ? 'lg:ps-[84px]' : 'lg:ps-[268px]')}>
          {/* ── Command bar ─────────────────────────────────────────────── */}
          <header className="v4-cmdbar">
            <div className="flex h-full items-center gap-1.5 px-3 sm:gap-2 sm:px-5">
              <button
                onClick={() => setNavOpen(true)}
                className="v4-iconbtn lg:hidden"
                aria-label={t.menu}
                aria-expanded={navOpen}
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              </button>

              <div className="lg:hidden">
                <Logo compact />
              </div>

              <div className="ms-1 hidden min-w-0 lg:block">
                <p className="truncate text-[15px] font-bold text-white">{pageTitle}</p>
                <p className="hidden truncate text-[10px] font-semibold uppercase tracking-[0.24em] text-white/25 xl:block">
                  FORTRESS · V4
                </p>
              </div>

              <div className="ms-auto hidden w-full max-w-sm md:block lg:mx-6">
                <button onClick={() => setPaletteOpen(true)} className="v4-searchbtn" aria-label={t.searchPlaceholder}>
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" />
                  </svg>
                  <span className="min-w-0 flex-1 truncate text-start">{t.searchPlaceholder}</span>
                  <span className="v4-kbd hidden lg:inline-flex">⌘K</span>
                </button>
              </div>

              <div className={cn('flex items-center gap-1 sm:gap-1.5', 'ms-auto md:ms-0')}>
                <button onClick={() => setPaletteOpen(true)} className="v4-iconbtn md:hidden" aria-label={t.searchPlaceholder}>
                  <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" />
                  </svg>
                </button>

                <button
                  onClick={switchLang}
                  className="v4-iconbtn !w-auto px-2.5 text-[11px] font-extrabold sm:px-3"
                  title={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
                  aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
                >
                  {/* The single Arabic letter ع read as a euro sign at this size. */}
                  {lang === 'ar' ? 'EN' : 'AR'}
                </button>

                {me && (
                  <button
                    onClick={() => setNotifOpen(true)}
                    className="v4-iconbtn relative"
                    aria-label={t.notifications}
                    aria-haspopup="dialog"
                  >
                    <Icon path={ICON.bell} className="h-4.5 w-4.5" />
                    {unread.notifs > 0 && (
                      <span className="absolute -end-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-gradient-to-b from-gold-100 to-gold-500 px-1 text-[10px] font-black text-black shadow-[0_0_14px_rgba(212,175,55,0.7)]">
                        {unread.notifs > 99 ? '99+' : unread.notifs}
                      </span>
                    )}
                  </button>
                )}

                {ready && !me && (
                  <div className="flex items-center gap-2">
                    <Link
                      href="/login"
                      className="whitespace-nowrap text-xs font-semibold text-white/60 transition hover:text-gold-200"
                    >
                      {t.login}
                    </Link>
                    <Link href="/register" className="v4-btn v4-btn--gold !px-3.5 !py-2 !text-xs">
                      <span className="sm:hidden">{t.joinShort}</span>
                      <span className="hidden sm:inline">{t.join}</span>
                    </Link>
                  </div>
                )}

                {me && (
                  <div className="relative">
                    <button
                      onClick={() => setMenu((v) => !v)}
                      className="flex items-center gap-2 rounded-[13px] border border-white/10 bg-white/[0.03] p-1 pe-2 transition hover:border-gold-500/40"
                      aria-haspopup="menu"
                      aria-expanded={menu}
                    >
                      <Avatar src={me.profile?.avatarUrl} name={displayName} size={28} />
                      <span className="v4-num hidden text-[11px] font-bold text-gold-200 sm:block">{fmtPoints(me.pointsBalance, lang)} ★</span>
                    </button>
                    {menu && (
                      <div className="absolute end-0 mt-2 w-64 animate-fade-up overflow-hidden rounded-2xl border border-gold-500/25 bg-ink-900/95 shadow-card backdrop-blur-xl">
                        <div className="border-b border-white/[0.06] bg-gold-500/[0.04] px-4 py-3">
                          <p className="truncate text-sm font-semibold text-white">{displayName}</p>
                          <p className="truncate text-xs text-white/40">@{me.username}</p>
                          <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-gold-500/12 px-2 py-0.5 text-[10px] font-bold text-gold-300">
                            {fmtPoints(me.pointsBalance, lang)} ★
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
          </header>

          <main className="container-fx fx-main py-6">
            {me && <PushSetup />}
            {me && (
              <ChannelPrompt
                lang={lang}
                telegram={Boolean(me.channels?.telegram)}
                push={Boolean(me.channels?.push)}
              />
            )}
            {/* A page that renders Arabic declares it here, so an English shell
                cannot force its headings into a left-to-right layout. */}
            <div lang={arabicSurface ? 'ar' : undefined} dir={arabicSurface ? 'rtl' : undefined}>
              {children}
            </div>
          </main>

          <Footer lang={lang} play={play} compact={pathname !== '/' && !MARKETING_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'))} />
        </div>
      </div>

      {!pathname.startsWith('/shorts') && <Assistant />}

      {/* ── Mobile bottom bar ───────────────────────────────────────────── */}
      {/* The bar floats over the page, so the last strip of content passes
          under it while scrolling. A scrim makes that read as a fade rather
          than as content sliced off at the bar's edge. */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-36 bg-gradient-to-t from-ink-950 from-45% via-ink-950/80 to-transparent lg:hidden" />
      <nav className="fixed inset-x-3 bottom-3 z-40 lg:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="v4-mobilebar mx-auto flex max-w-lg items-stretch px-1">
          {mobile.map((n) => {
            const active = isActive(n.href);
            return (
              <Link key={n.href} href={n.href} className="v4-mobilebar__item" data-active={active}>
                <span className="relative">
                  <Icon path={n.icon} className="h-5 w-5" />
                  {(n.key as string) === 'chat' && unread.chat > 0 && (
                    <span className="absolute -end-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-gold-400 px-1 text-[9px] font-black text-black">
                      {unread.chat > 99 ? '99+' : unread.chat}
                    </span>
                  )}
                </span>
                {t[n.key]}
              </Link>
            );
          })}
          {(
            <button
              type="button"
              className="v4-mobilebar__item"
              onClick={() => window.dispatchEvent(new Event('fortress:assistant'))}
            >
              <span className="relative">
                <Icon
                  path="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Zm-12-1h6m-6 3h4"
                  className="h-5 w-5"
                />
              </span>
              {lang === 'ar' ? 'المساعد' : 'Assistant'}
            </button>
          )}
        </div>
      </nav>

      {/* ── Mobile navigation sheet ─────────────────────────────────────── */}
      {navOpen && (
        <div className="fixed inset-0 z-[85] lg:hidden">
          <div className="v4-scrim !z-0" onClick={() => setNavOpen(false)} role="presentation" />
          <div className="absolute inset-y-0 start-0 flex w-[86%] max-w-xs flex-col border-e border-gold-500/20 bg-[#05050a]/98 backdrop-blur-2xl">
            <div className="flex h-16 items-center justify-between border-b border-white/[0.07] px-4">
              <Logo />
              <button onClick={() => setNavOpen(false)} className="v4-iconbtn !h-9 !w-9" aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}>
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              <RailGroup label={t.primary} collapsed={false} items={nav} t={t} isActive={isActive} unread={unread} />
              <RailGroup label={t.quick} collapsed={false} items={quick} t={t} isActive={isActive} unread={unread} />
              {community.length > 0 && (
                <RailGroup label={t.communityGroup} collapsed={false} items={community} t={t} isActive={isActive} unread={unread} />
              )}
              {isStaff && (
                <Link href="/admin" className="v4-rail-item mt-2 !border !border-gold-500/30 !bg-gold-500/[0.08] !text-gold-200">
                  <span className="v4-rail-item__icon !border-gold-500/40 !bg-gold-500/10 !text-gold-200">
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d={ICON.gear} />
                    </svg>
                  </span>
                  <span className="truncate">{t.admin}</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} items={paletteItems} lang={lang} />

      <NotificationDrawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        lang={lang}
        onUnread={(n) => setUnread((prev) => ({ ...prev, notifs: n }))}
      />
    </div>
  );
}

/** One group of rail destinations; shared by the desktop rail and mobile sheet. */
function RailGroup({
  label,
  collapsed,
  items,
  t,
  isActive,
  unread
}: {
  label: string;
  collapsed: boolean;
  items: NavItem[];
  t: (typeof labels)['ar'] | (typeof labels)['en'];
  isActive: (href: string) => boolean;
  unread: { notifs: number; chat: number };
}) {
  return (
    <div className="mb-1">
      {!collapsed ? <p className="v4-rail-label">{label}</p> : <div className="mx-2 my-2 h-px bg-white/[0.06]" />}
      <div className="space-y-0.5">
        {items.map((n) => {
          const active = isActive(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              title={t[n.key]}
              className={cn('v4-rail-item', collapsed && 'justify-center !px-0')}
              data-active={active}
            >
              <span className="v4-rail-item__icon">
                <Icon path={n.icon} className="h-4 w-4" />
              </span>
              {!collapsed && <span className="min-w-0 flex-1 truncate">{t[n.key]}</span>}
              {!collapsed && (n.key as string) === 'chat' && unread.chat > 0 && (
                <span className="v4-num grid h-5 min-w-5 place-items-center rounded-full bg-gold-400 px-1 text-[10px] font-black text-black">
                  {unread.chat > 99 ? '99+' : unread.chat}
                </span>
              )}
            </Link>
          );
        })}
      </div>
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
  { href: '/earn', ar: 'اكسب نقاط', en: 'Earn' },
  { href: '/tasks', ar: 'المهام اليومية', en: 'Daily tasks' },
  { href: '/rewards', ar: 'المكافآت', en: 'Rewards' },
  { href: '/promotions', ar: 'ترويج', en: 'Promote' },
  { href: '/games', ar: 'الألعاب', en: 'Games' },
  { href: '/shorts', ar: 'شورتس', en: 'Shorts' },
  { href: '/casino', ar: 'الكازينو', en: 'Casino' },
  { href: '/club', ar: 'كازينو FORTRESS CLUB', en: 'FORTRESS CLUB' },
  ...(SPORTS_ENABLED ? [{ href: '/sports', ar: 'الرياضة', en: 'Sports' }] : []),
  { href: '/offers', ar: 'العروض', en: 'Offers' },
  { href: '/contest', ar: 'المسابقات', en: 'Contests' },
  { href: '/polls', ar: 'الاستطلاعات', en: 'Polls' },
  { href: '/wallet', ar: 'المحفظة', en: 'Wallet' },
  { href: '/vip', ar: 'VIP', en: 'VIP' },
  { href: '/premium', ar: 'الباقات', en: 'Plans' },
  { href: '/store', ar: 'المتجر', en: 'Store' },
  { href: '/partner', ar: 'الشركاء', en: 'Partners' },
  { href: '/clubs', ar: 'النوادي', en: 'Clubs' },
  { href: '/advertise', ar: 'أعلن معانا', en: 'Advertise' },
  { href: '/invite', ar: 'ادعُ أصدقاءك', en: 'Invite' },
  { href: '/support', ar: 'الدعم', en: 'Support' },
  { href: '/faq', ar: 'أسئلة شائعة', en: 'FAQ' },
  { href: '/contact', ar: 'كلمنا', en: 'Contact' },
  { href: '/news', ar: 'الأخبار', en: 'News' },
  { href: '/achievements', ar: 'الإنجازات', en: 'Achievements' },
  { href: '/tasks', ar: 'المهام اليومية', en: 'Daily tasks' },
  { href: '/affiliate', ar: 'برنامج العمولة', en: 'Affiliate' },
  { href: '/boost', ar: 'بوست الترند', en: 'Boost' }
];

/// The shopfront. Only these pages carry the full sitemap footer; every other
/// route is part of the app and gets the compact one, so a member never scrolls
/// a 15-link EXPLORE list under their own wallet or task list.
const MARKETING_PREFIXES = [
  '/about',
  '/contact',
  '/faq',
  '/news',
  '/privacy',
  '/terms',
  '/disclaimer',
  '/copyright',
  '/download',
  '/help',
  '/support',
  '/advertise',
  '/partner',
  '/affiliate',
  '/invite',
  '/news'
];

function Footer({ lang, compact = false, play = false }: { lang: Lang; compact?: boolean; play?: boolean }) {
  const year = new Date().getFullYear();
  return (
    <footer className={`fx-footer${compact ? ' fx-footer--compact' : ''} relative mt-8 overflow-hidden border-t border-gold-500/15`}>
      <div className="pointer-events-none absolute -top-24 start-1/4 h-56 w-56 rounded-full bg-gold-500/[0.07] blur-3xl" />
      <div className="container-fx relative py-10">
        {compact ? (
          <div className="flex flex-col gap-3 text-[11px] text-white/35">
            <p className="text-white/50">© {year} FORTRESS. {lang === 'ar' ? 'جميع الحقوق محفوظة.' : 'All rights reserved.'}</p>
            <p className="text-[10px] leading-relaxed text-white/25">
              {lang === 'ar'
                ? play
                  ? PLAY_POINTS_NOTE_AR
                  : 'الرياضة والكازينو والألعاب تعمل بنقاط ترفيهية. لا راهن بمال حقيقي.'
                : play
                  ? PLAY_POINTS_NOTE_EN
                  : 'Sports, casino and games run on entertainment points. No real-money wagering.'}
            </p>
            <p className="flex flex-wrap gap-x-3 gap-y-1 text-white/30">
              <Link href="/terms" className="transition hover:text-gold-300">{lang === 'ar' ? 'الشروط' : 'Terms'}</Link>
              <Link href="/privacy" className="transition hover:text-gold-300">{lang === 'ar' ? 'الخصوصية' : 'Privacy'}</Link>
              <Link href="/support" className="transition hover:text-gold-300">{lang === 'ar' ? 'الدعم' : 'Support'}</Link>
            </p>
          </div>
        ) : (
        <div className="grid gap-8 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-sm text-xs leading-relaxed text-white/45">
              {lang === 'ar'
                ? 'فورتريس، منظومة ترفيه ومكافآت عالمية: فيديو، رياضة، ألعاب، نقاط، ومحفظة بأربعة أرصدة منفصلة. أسود وذهبي.'
                : 'FORTRESS: a global entertainment and rewards ecosystem: video, sports, games, points, and a wallet with four separate balances. Black and gold.'}
            </p>
            {!play && (
              <Link href="/download" className="btn-luxe mt-5 inline-flex h-10 text-xs">
                {lang === 'ar' ? 'حمّل تطبيق الأندرويد' : 'Get the Android app'}
              </Link>
            )}
          </div>

          <div>
            <p className="eyebrow mb-3">{lang === 'ar' ? 'استكشف' : 'Explore'}</p>
            <ul className="space-y-2 text-xs text-white/55">
              {FOOTER_LINKS.filter((l) => !(play && isPlayBlockedPath(l.href))).map((l) => (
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
        )}

        <div className={compact ? 'hidden' : 'hairline my-7'} />

        <div className={compact ? 'hidden' : 'flex flex-col gap-3 text-[11px] text-white/35 sm:flex-row sm:items-center sm:justify-between'}>
          <p>
            © {year} FORTRESS. {lang === 'ar' ? 'جميع الحقوق محفوظة.' : 'All rights reserved.'}
          </p>
          <p className="text-white/25">
            {lang === 'ar'
              ? 'العلامة التجارية والتصميم والكود مملوكة لـ FORTRESS. يُمنع النسخ أو إعادة التوزيع.'
              : 'Brand, design and code are owned by FORTRESS. Copying or redistribution is prohibited.'}
          </p>
        </div>
        <p className={compact ? 'hidden' : 'mt-3 text-[10px] leading-relaxed text-white/20'}>
          {lang === 'ar'
            ? play
              ? `${PLAY_POINTS_NOTE_AR} اللعب متاح لمن بلغ 18 سنة فقط.`
              : 'الرياضة والكازينو والألعاب تعمل بنقاط ترفيهية. لا راهن بمال حقيقي. السحب النقدي متوقف حتى تفعيل وضع التشغيل الحقيقي والتحقق من الهوية. اللعب متاح لمن بلغ 18 سنة فقط.'
            : play
              ? `${PLAY_POINTS_NOTE_EN} Play is for users aged 18+ only.`
              : 'Sports, casino and games run on entertainment points. No real-money wagering. Cash withdrawals are paused until live mode is enabled and identity verification is complete. Play is for users aged 18+ only.'}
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
    earn: 'اكسب',
    play: 'العب',
    store: 'المتجر',
    offers: 'العروض',
    offerwall: 'عروض إضافية',
    account: 'حسابي',
    chat: 'الرسائل',
    vip: 'مستويات VIP',
    leaderboard: 'المتصدرون',
    contest: 'المسابقات',
    premium: 'الباقات',
    promotions: 'ترويج',
    invite: 'ادعُ أصدقاءك',
    ads: 'الإعلانات',
    download: 'تحميل التطبيق',
    studio: 'الاستوديو',
    upload: 'ارفع فيديو',
    settings: 'الإعدادات',
    support: 'الدعم',
    admin: 'الإدارة',
    profile: 'حسابي',
    login: 'دخول',
    join: 'إنشاء حساب',
    joinShort: 'انضم',
    logout: 'خروج',
    points: 'نقطة',
    notifications: 'الإشعارات',
    getApp: 'تطبيق الأندرويد',
    quick: 'وصول سريع',
    primary: 'المنصة',
    communityGroup: 'المجتمع',
    community: 'المجتمع',
    creators: 'المبدعون',
    achievements: 'الإنجازات',
    activity: 'نشاطي',
    analytics: 'تحليلاتي',
    favorites: 'المفضلة',
    recentlyViewed: 'شوهد مؤخراً',
    help: 'مركز المساعدة',
    menu: 'القائمة',
    collapse: 'طيّ القائمة',
    expand: 'توسيع القائمة',
    transactions: 'سجل المعاملات',
    security: 'الأمان',
    contact: 'اتصل بنا',
    liveSupport: 'الدعم المباشر',
    terms: 'الشروط والأحكام',
    privacy: 'الخصوصية',
    searchPlaceholder: 'ابحث في المنصة…',
    rail: 'منظومة ترفيه ومكافآت عالمية: فيديو، رياضة، ألعاب، نقاط، ومحفظة آمنة.'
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
    earn: 'Earn',
    play: 'Play',
    store: 'Store',
    offers: 'Offers',
    offerwall: 'Offer wall',
    account: 'Account',
    chat: 'Chat',
    vip: 'VIP',
    leaderboard: 'Leaderboard',
    contest: 'Contests',
    premium: 'Plans',
    promotions: 'Promote',
    invite: 'Invite',
    ads: 'Ads',
    download: 'Get app',
    studio: 'Studio',
    upload: 'Upload',
    settings: 'Settings',
    support: 'Support',
    admin: 'Admin',
    profile: 'Profile',
    login: 'Sign in',
    join: 'Join',
    joinShort: 'Join',
    logout: 'Sign out',
    points: 'pts',
    notifications: 'Notifications',
    getApp: 'Android app',
    quick: 'Shortcuts',
    primary: 'Platform',
    communityGroup: 'Community',
    community: 'Community',
    creators: 'Creators',
    achievements: 'Achievements',
    activity: 'My activity',
    analytics: 'My analytics',
    favorites: 'Favourites',
    recentlyViewed: 'Recently viewed',
    help: 'Help centre',
    menu: 'Menu',
    collapse: 'Collapse',
    expand: 'Expand',
    transactions: 'Transaction history',
    security: 'Security',
    contact: 'Contact us',
    liveSupport: 'Live support',
    terms: 'Terms',
    privacy: 'Privacy',
    searchPlaceholder: 'Search the platform…',
    rail: 'A global entertainment & rewards ecosystem: video, sports, games, points, and a secure wallet.'
  }
} as const;
