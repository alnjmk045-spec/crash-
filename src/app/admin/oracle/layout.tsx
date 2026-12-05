'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api } from '@/lib/client';

type Me = {
  user: {
    id: string;
    username: string;
    role: string;
    isRoot?: boolean;
    permissions?: string[];
  } | null;
};

const TABS = [
  { href: '/admin/oracle', label: 'المساعد', needs: 'staff' as const },
  { href: '/admin/oracle/conversations', label: 'المحادثات', needs: 'staff' as const },
  { href: '/admin/oracle/knowledge', label: 'قاعدة المعرفة', needs: 'staff' as const },
  { href: '/admin/oracle/analyse', label: 'التحليل', needs: 'staff' as const },
  { href: '/admin/oracle/proposals', label: 'الاقتراحات', needs: 'staff' as const },
  { href: '/admin/oracle/monitor', label: 'متابعة المساعد', needs: 'supervisor' as const },
  { href: '/admin/oracle/settings', label: 'الإعدادات', needs: 'staff' as const }
];

export default function OracleLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [me, setMe] = useState<Me['user']>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api<Me>('/api/auth/me')
      .then((r) => setMe(r.user))
      .catch(() => setMe(null))
      .finally(() => setReady(true));
  }, []);

  if (!ready) return <div className="skeleton h-64 w-full rounded-2xl" />;

  const isStaff = Boolean(me && (me.role === 'STAFF' || me.role === 'ADMIN' || me.isRoot || me.role === 'ROOT_ADMIN'));
  if (!me || !isStaff) {
    return (
      <main className="container-fx py-16 text-center">
        <h1 className="heading text-xl">ORACLE AI</h1>
        <p className="muted mt-2 text-sm">الصفحة دي للموظفين فقط. سجّل دخولك بحساب موظف.</p>
        <Link className="btn btn-ghost mt-4 inline-flex h-10 items-center" href="/admin">
          رجوع للوحة التحكم
        </Link>
      </main>
    );
  }

  const perms = me.permissions ?? [];
  const canSupervise = Boolean(me.isRoot) || perms.includes('supervisor.read');

  const tabs = TABS.filter((t) => t.needs === 'staff' || canSupervise);

  return (
    <main className="container-fx py-6">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="heading flex items-center gap-2 text-2xl">
            <span aria-hidden="true" className="inline-block h-6 w-1 rounded-full bg-gold-sheen" />
            ORACLE AI
          </h1>
          <p className="muted mt-1 text-xs">
            مساعد المنصة: للأعضاء والموظفين والمشرفين والإدارة. بيشرح، يلخّص، يحلّل، ويحوّل لإنسان — ومبينفّذش إجراءات.
          </p>
        </div>
        <span className="chip">{me.username}</span>
      </header>

      <nav className="mb-4 flex flex-wrap gap-1.5" aria-label="أقسام ORACLE">
        {tabs.map((t) => {
          const active = pathname === t.href;
          return (
            <Link
              key={t.href}
              href={t.href}
              className={`chip-btn ${active ? 'chip-btn-active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>

      {children}
    </main>
  );
}
