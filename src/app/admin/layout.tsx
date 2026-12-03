'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api, ApiClientError } from '@/lib/client';
import { NAV_GROUPS } from '@/components/admin/nav';

type Me = {
  user: {
    id: string;
    username: string;
    role: string;
    isRoot?: boolean;
    totpEnabled?: boolean;
    permissions?: string[];
    staff?: {
      shift: { days: number[]; startMin: number; endMin: number; active: boolean } | null;
      withinShift: boolean;
    } | null;
  } | null;
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [me, setMe] = useState<Me['user']>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alertCount, setAlertCount] = useState(0);
  const [drawer, setDrawer] = useState(false);
  const [showShift, setShowShift] = useState(false);
  const [tgLinked, setTgLinked] = useState<boolean | null>(null);
  const [tgBusy, setTgBusy] = useState(false);

  // Staff who have not linked Telegram get a one-tap banner: it opens the bot with a fresh link code.
  useEffect(() => {
    if (!me || me.role !== 'STAFF') return;
    api<{ linked: boolean }>('/api/telegram/link')
      .then((r) => setTgLinked(r.linked))
      .catch(() => null);
  }, [me]);

  async function linkTelegram() {
    setTgBusy(true);
    try {
      const r = await api<{ deepLink: string }>('/api/telegram/link', { method: 'POST' });
      window.open(r.deepLink, '_blank', 'noopener');
    } catch {
      /* ignore: the settings page has the manual flow */
    } finally {
      setTgBusy(false);
    }
  }

  // Owner decision, 2026-12-03: the first thing a staff member sees when they
  // open the panel is their shift window ("this is your time"). Shown once
  // per browser session so it doesn't nag on every navigation.
  useEffect(() => {
    if (!me?.staff?.shift?.active) return;
    try {
      if (sessionStorage.getItem('shiftWelcomed')) return;
      sessionStorage.setItem('shiftWelcomed', '1');
    } catch {
      /* storage blocked: show anyway */
    }
    setShowShift(true);
  }, [me]);

  useEffect(() => {
    api<Me>('/api/auth/me')
      .then((r) => setMe(r.user))
      .catch(() => setError('تعذّر التحقق من الصلاحيات'))
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (!me) return;
    const isStaff = me.role === 'STAFF' || me.role === 'ADMIN' || me.isRoot;
    if (!isStaff) return;
    let alive = true;
    const pull = () =>
      api<{ unread: number }>('/api/admin/alerts')
        .then((r) => alive && setAlertCount(r.unread))
        .catch(() => null);
    pull();
    // Poll so a new withdrawal request surfaces without a manual refresh.
    const timer = setInterval(pull, 60_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [me]);

  if (!ready) return <main className="container-fx py-16"><div className="skeleton h-40 w-full" /></main>;
  if (error) return <main className="container-fx py-16 text-center text-red-300">{error}</main>;
  if (!me) {
    return (
      <main className="container-fx py-16 text-center">
        <h1 className="heading text-2xl">مطلوب تسجيل الدخول</h1>
        <p className="muted mt-2 text-sm">هذه المنطقة مخصّصة للموظفين المصرّح لهم فقط.</p>
        <Link href="/login" className="btn btn-gold mt-6">تسجيل الدخول</Link>
      </main>
    );
  }

  const perms = me.permissions || [];
  const isStaff = me.role === 'STAFF' || me.role === 'ADMIN' || me.isRoot;
  const allowed = (p: string) => (p === 'dept' ? me.role === 'STAFF' && !perms.includes('support.read') : Boolean(me.isRoot) || perms.includes(p));

  if (!isStaff) {
    return (
      <main className="container-fx py-16 text-center">
        <h1 className="heading text-2xl">غير مصرّح</h1>
        <p className="muted mt-2 text-sm">لا تملك صلاحية الوصول إلى لوحة الإدارة.</p>
        <Link href="/" className="btn btn-ghost mt-6">العودة للرئيسية</Link>
      </main>
    );
  }

  if (!me.totpEnabled) {
    return (
      <main className="container-fx py-16 text-center">
        <h1 className="heading text-2xl">المصادقة الثنائية مطلوبة</h1>
        <p className="muted mt-2 text-sm">حسابات الإدارة لازم تفعّل المصادقة الثنائية (2FA) قبل دخول لوحة الإدارة.</p>
        <Link href="/account/security" className="btn btn-gold mt-6">تفعيل 2FA الآن</Link>
      </main>
    );
  }

  // Working hours: a staff account with an active shift can only use the
  // panel inside its scheduled window. Root and unscheduled staff pass.
  if (me.staff?.shift?.active && !me.staff.withinShift) {
    const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const sh = me.staff.shift;
    return (
      <main className="container-fx py-16 text-center">
        <h1 className="heading text-2xl">خارج مواعيد العمل</h1>
        <p className="muted mt-2 text-sm">
          حسابك مجدول للعمل من {fmt(sh.startMin)} إلى {fmt(sh.endMin)} (بتوقيت القاهرة). لوحة الإدارة والإشعارات متاحة خلال مواعيدك فقط.
        </p>
        <Link href="/" className="btn btn-ghost mt-6">العودة للرئيسية</Link>
      </main>
    );
  }

  const groups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((n) => allowed(n.perm)) })).filter((g) => g.items.length > 0);
  const flat = groups.flatMap((g) => g.items);
  const current = [...flat].sort((x, y) => y.href.length - x.href.length).find((n) => (n.href === '/admin' ? pathname === '/admin' : pathname === n.href || pathname.startsWith(`${n.href}/`)));

  const sidebar = (
    <nav aria-label="التنقل الإداري" className="space-y-4">
      {groups.map((g) => (
        <div key={g.title}>
          <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-gold-300/55">{g.title}</p>
          <ul className="space-y-0.5">
            {g.items.map((n) => {
              const active = current?.href === n.href;
              return (
                <li key={`${g.title}:${n.label}`}>
                  <Link
                    href={n.href}
                    onClick={() => setDrawer(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`group flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] transition ${
                      active ? 'bg-gold-500/15 text-gold-200 ring-1 ring-gold-500/30' : 'text-white/65 hover:bg-white/[0.05] hover:text-white'
                    }`}
                  >
                    <svg viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 ${active ? 'text-gold-300' : 'text-white/35 group-hover:text-gold-300'}`} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d={n.icon} />
                    </svg>
                    <span className="min-w-0 flex-1 truncate">{n.label}</span>
                    {n.href === '/admin/alerts' && alertCount > 0 && (
                      <span className="rounded-full bg-ruby-500 px-1.5 py-0.5 text-[10px] font-bold text-white">{alertCount > 99 ? '99+' : alertCount}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="container-fx py-4 sm:py-6">
      <header className="panel sticky top-2 z-30 mb-4 flex items-center gap-3 px-3 py-2.5 backdrop-blur-xl">
        <button type="button" className="btn btn-ghost h-9 w-9 shrink-0 !p-0 lg:hidden" aria-label="القائمة" aria-expanded={drawer} onClick={() => setDrawer(true)}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="heading truncate text-base sm:text-lg">{current?.label ?? 'لوحة إدارة FORTRESS'}</h1>
          <p className="muted truncate text-[11px]">FORTRESS · @{me.username} · {me.isRoot ? 'المالك (كل الصلاحيات)' : me.role}</p>
        </div>
        <Link href="/admin/alerts" className="btn btn-ghost relative h-9 w-9 shrink-0 !p-0" aria-label={`التنبيهات${alertCount ? ` (${alertCount})` : ''}`}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" /></svg>
          {alertCount > 0 && <span className="absolute -end-1 -top-1 rounded-full bg-ruby-500 px-1 text-[9px] font-bold text-white">{alertCount > 99 ? '99+' : alertCount}</span>}
        </Link>
        <Link href="/" className="btn btn-ghost h-9 shrink-0 px-3 text-xs">الموقع</Link>
      </header>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="القائمة">
          <button type="button" className="absolute inset-0 bg-black/70" aria-label="إغلاق" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 end-0 w-[82%] max-w-[320px] overflow-y-auto border-s border-gold-500/20 bg-ink-900 p-3 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="heading text-base">FORTRESS</span>
              <button type="button" className="btn btn-ghost h-8 w-8 !p-0" onClick={() => setDrawer(false)} aria-label="إغلاق">✕</button>
            </div>
            {sidebar}
          </div>
        </div>
      )}

      {showShift && me.staff?.shift?.active && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="مواعيد عملك">
          <button type="button" className="absolute inset-0 bg-black/80" aria-label="إغلاق" onClick={() => setShowShift(false)} />
          <div className="panel relative w-full max-w-sm border-gold-500/30 p-6 text-center shadow-2xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-gold-300/70">FORTRESS</p>
            <h2 className="heading mt-2 text-xl">مواعيد عملك</h2>
            <p className="mt-3 text-2xl font-bold text-gold-300" dir="ltr">
              {`${String(Math.floor(me.staff.shift.startMin / 60)).padStart(2, '0')}:${String(me.staff.shift.startMin % 60).padStart(2, '0')} - ${String(Math.floor(me.staff.shift.endMin / 60)).padStart(2, '0')}:${String(me.staff.shift.endMin % 60).padStart(2, '0')}`}
            </p>
            <p className="muted mt-2 text-sm">دي مواعيد شغلك بتوقيت القاهرة. لوحة الإدارة والإشعارات شغالة في الفترة دي بس.</p>
            <button type="button" className="btn btn-gold mt-5 w-full" onClick={() => setShowShift(false)}>تمام، يلا نشتغل</button>
          </div>
        </div>
      )}

      {tgLinked === false && (
        <div className="panel mb-4 flex flex-wrap items-center justify-between gap-3 border-sky-400/30 p-3">
          <p className="text-sm text-sky-200">اربط تيليجرام عشان تستلم تنبيهات بداية ونهاية الشفت على البوت كمان.</p>
          <button type="button" className="btn btn-gold" disabled={tgBusy} onClick={linkTelegram}>{tgBusy ? '...' : 'اربط تيليجرام'}</button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[232px_minmax(0,1fr)]">
        <aside className="panel sticky top-20 hidden h-[calc(100vh-7rem)] overflow-y-auto p-3 lg:block">{sidebar}</aside>
        <section className="min-w-0">{children}</section>
      </div>
    </div>
  );
}
