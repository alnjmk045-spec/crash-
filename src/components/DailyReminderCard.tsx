'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/client';

/** Opt out of the one evening "your daily bonus is waiting" nudge. */
export default function DailyReminderCard() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ enabled: boolean }>('/api/account/daily-reminder', { method: 'POST', json: {} })
      .then((r) => setEnabled(Boolean(r.enabled)))
      .catch(() => setEnabled(null));
  }, []);

  async function toggle(next: boolean) {
    setBusy(true);
    setEnabled(next);
    try {
      await api('/api/account/daily-reminder', { method: 'POST', json: { enabled: next } });
    } catch {
      setEnabled(!next);
    } finally {
      setBusy(false);
    }
  }

  if (enabled === null) return null;

  return (
    <div className="panel p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-semibold text-white">تذكير المكافأة اليومية</p>
          <p className="mt-1 text-xs leading-relaxed text-white/45">
            رسالة واحدة في المساء لو ما استلمتش مكافأة اليوم — على الموبايل أو على تيليجرام.
          </p>
        </div>
        <button
          type="button"
          onClick={() => toggle(!enabled)}
          disabled={busy}
          aria-pressed={enabled}
          className={`relative h-6 w-11 shrink-0 rounded-full transition ${enabled ? 'bg-gold-500' : 'bg-white/15'}`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${enabled ? 'start-0.5' : 'start-5.5'}`}
          />
        </button>
      </div>
    </div>
  );
}
