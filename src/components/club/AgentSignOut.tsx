'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/client';
import type { Lang } from '@/lib/i18n';

export function AgentSignOut({ lang }: { lang: Lang }) {
  const ar = lang === 'ar';
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function out() {
    setBusy(true);
    try {
      await api('/api/club/agent/auth/logout', { method: 'POST' });
    } catch {
      /* the cookie is cleared server-side even if the network call fails */
    } finally {
      router.replace('/club/agent/login');
      router.refresh();
    }
  }

  return (
    <button type="button" className="club-ghost-btn" onClick={out} disabled={busy}>
      {busy ? (ar ? 'جارٍ الخروج…' : 'Signing out…') : ar ? 'خروج الوكيل' : 'Agent sign out'}
    </button>
  );
}
