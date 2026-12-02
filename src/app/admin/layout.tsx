'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api, ApiClientError } from '@/lib/client';

type Me = {
  user: {
    id: string;
    username: string;
    role: string;
    isRoot?: boolean;
    totpEnabled?: boolean;
    permissions?: string[];
  } | null;
};

type NavItem = { href: string; label: string; perm: string };

const NAV: NavItem[] = [
  { href: '/admin', label: 'لوحة التحكم', perm: 'users.read' },
  { href: '/admin/alerts', label: 'مركز التنبيهات', perm: 'users.read' },
  { href: '/admin/users', label: 'المستخدمون', perm: 'users.read' },
  { href: '/admin/verifications', label: 'توثيق الحسابات', perm: 'users.read' },
  { href: '/admin/balance', label: 'إضافة رصيد', perm: 'users.write' },
  { href: '/admin/videos', label: 'الفيديوهات', perm: 'videos.read' },
  { href: '/admin/reports', label: 'البلاغات', perm: 'reports.read' },
  { href: '/admin/messages', label: 'بلاغات المحادثات', perm: 'reports.read' },
  { href: '/admin/tasks', label: 'المهام', perm: 'games.read' },
  { href: '/admin/games', label: 'إحصائيات الألعاب', perm: 'games.read' },
  { href: '/admin/casino', label: 'الكازينو والفيشات', perm: 'games.read' },
  { href: '/admin/providers', label: 'مزوّدو الألعاب', perm: 'games.manage' },
  { href: '/admin/sports', label: 'إدارة الرياضة', perm: 'games.manage' },
  { href: '/admin/campaigns', label: 'الحملات', perm: 'ads.read' },
  { href: '/admin/revenue', label: 'الإيرادات', perm: 'settings.read' },
  { href: '/admin/orders', label: 'طلبات الاشتراك', perm: 'settings.read' },
  { href: '/admin/earnings', label: 'الأرباح', perm: 'earnings.read' },
  { href: '/admin/transactions', label: 'سجل المعاملات', perm: 'earnings.read' },
  { href: '/admin/wallets', label: 'المحافظ والأرصدة', perm: 'users.read' },
  { href: '/admin/vip', label: 'عضويات VIP', perm: 'users.write' },
  { href: '/admin/payouts', label: 'طلبات الصرف', perm: 'payouts.review' },
  { href: '/admin/withdrawals', label: 'سجل طلبات السحب', perm: 'payouts.review' },
  { href: '/admin/broadcast', label: 'إشعارات جماعية', perm: 'notifications.send' },
  { href: '/admin/autopilot', label: 'الطيار الآلي', perm: 'users.read' },
  { href: '/admin/tickets', label: 'تذاكر الدعم', perm: 'support.read' },
  { href: '/admin/staff', label: 'الموظفون', perm: 'staff.manage' },
  { href: '/admin/ai', label: 'Fortress AI', perm: 'settings.read' },
  { href: '/admin/audit', label: 'سجل العمليات', perm: 'audit.read' },
  { href: '/admin/security', label: 'مركز الأمان', perm: 'security.manage' },
  { href: '/admin/settings', label: 'الإعدادات', perm: 'settings.read' }
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [me, setMe] = useState<Me['user']>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alertCount, setAlertCount] = useState(0);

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
  const allowed = (p: string) => Boolean(me.isRoot) || perms.includes(p);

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

  const visible = NAV.filter((n) => allowed(n.perm));

  return (
    <div className="container-fx py-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="heading text-xl">لوحة إدارة FORTRESS</h1>
          <p className="muted text-xs">@{me.username} · {me.isRoot ? 'المالك (كل الصلاحيات)' : me.role}</p>
        </div>
        <Link href="/" className="btn btn-ghost text-xs">الموقع</Link>
      </div>

      <div className="grid gap-5 lg:grid-cols-[210px_1fr]">
        <nav className="panel h-max overflow-x-auto p-2">
          <ul className="flex gap-1 lg:flex-col">
            {visible.map((n) => {
              const active = pathname === n.href;
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    className={`block whitespace-nowrap rounded-lg px-3 py-2 text-sm transition ${
                      active ? 'bg-gold-500/15 text-gold-300' : 'hover:bg-ink-700'
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span>{n.label}</span>
                      {n.href === '/admin/alerts' && alertCount > 0 && (
                        <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {alertCount > 99 ? '99+' : alertCount}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <section className="min-w-0">{children}</section>
      </div>
    </div>
  );
}
