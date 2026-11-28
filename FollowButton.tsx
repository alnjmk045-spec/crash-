'use client';

import { useState } from 'react';
import { api } from '@/lib/client';
import { cn } from '@/lib/utils';

export function FollowButton({
  username,
  initialFollowing,
  initialFollowers,
  isMe
}: {
  username: string;
  initialFollowing: boolean;
  initialFollowers: number;
  isMe: boolean;
}) {
  const [following, setFollowing] = useState(initialFollowing);
  const [followers, setFollowers] = useState(initialFollowers);
  const [busy, setBusy] = useState(false);

  if (isMe) return null;

  async function toggle() {
    if (busy) return;
    setBusy(true);
    try {
      const r = await api<{ following: boolean }>(`/api/users/${username}/follow`, {
        method: 'POST',
        json: {}
      });
      setFollowing(r.following);
      setFollowers((n) => n + (r.following ? 1 : -1));
    } catch {
      /* auth required */
    } finally {
      setBusy(false);
    }
  }

  return (
    <button onClick={toggle} disabled={busy} className={cn(following ? 'btn-ghost' : 'btn-gold')}>
      {following ? 'إلغاء المتابعة' : 'متابعة'}
      <span className="text-[10px] opacity-60">· {followers}</span>
    </button>
  );
}
