'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';
import { CONSOLES } from '@/lib/command/consoles';

type Me = { user: { isRoot?: boolean; role: string; permissions?: string[] } | null };

/** Hub for the admin consoles that belong to the command center. */
export default function ConsolesPage() {
  const [me, setMe] = useState<Me['user']>(null);
  useEffect(() => {
    api<Me>('/api/auth/me')
      .then((r) => setMe(r.user))
      .catch(() => setMe(null));
  }, []);

  const perms = me?.permissions ?? [];
  const isRoot = Boolean(me?.isRoot || me?.role === 'ROOT_ADMIN');
  const visible = CONSOLES.filter((c) => isRoot || perms.includes(c.permission));

  return (
    <div className="space-y-3">
      <div>
        <h2 className="heading text-lg">مراكز الإدارة</h2>
        <p className="muted mt-0.5 text-[11px]">المراكز اللي كانت ناقصة في لوحة الإدارة، جوه مركز القيادة.</p>
      </div>
      {!me && <div className="skeleton h-24 w-full rounded-2xl" />}
      {me && visible.length === 0 && (
        <p className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-xs text-white/60">مفيش مراكز متاحة لصلاحياتك.</p>
      )}
      <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((c) => (
          <Link
            key={c.key}
            href={`/admin/command/consoles/${c.key}`}
            className="group relative overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3.5 transition hover:border-gold-500/35 hover:bg-gold-500/[0.05]"
          >
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold-400/40 to-transparent" />
            <div className="flex items-start gap-2.5">
              <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-gold-300/80" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={c.icon} />
              </svg>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-white/90">{c.ar}</p>
                <p className="mt-0.5 text-[10px] leading-relaxed text-white/45">{c.blurb}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
