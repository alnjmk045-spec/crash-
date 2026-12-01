'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/client';

export function LogoutButton({ label }: { label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    await api('/api/auth/logout', { method: 'POST', json: {} }).catch(() => null);
    router.push('/login');
    router.refresh();
  }
  return (
    <button
      onClick={run}
      disabled={busy}
      className="flex w-full items-center gap-3 rounded-2xl border border-ruby-500/25 bg-ruby-500/[0.06] px-4 py-3.5 text-sm font-semibold text-ruby-300 transition hover:bg-ruby-500/10"
    >
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-ruby-500/10">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 3h4v18h-4M10 17l5-5-5-5M15 12H3" />
        </svg>
      </span>
      {busy ? '…' : label}
    </button>
  );
}
