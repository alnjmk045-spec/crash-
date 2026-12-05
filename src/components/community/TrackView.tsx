'use client';

import { useEffect } from 'react';
import { api } from '@/lib/client';

/**
 * Records a "recently viewed" entry for the signed-in member. Silent on
 * failure: a view that cannot be stored must never break the page.
 */
export function TrackView({ kind, targetId, title, href }: { kind: string; targetId: string; title: string; href: string }) {
  useEffect(() => {
    api('/api/history', { method: 'POST', json: { kind, targetId, title, href } }).catch(() => null);
  }, [kind, targetId, title, href]);
  return null;
}
