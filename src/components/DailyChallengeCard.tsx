'use client';

import { useEffect, useState } from 'react';
import { Ratio } from '@/components/Ratio';
import { api, ApiClientError } from '@/lib/client';

type Challenge = { required: number; reward: number; done: number; completed: boolean; claimed: boolean; remaining: number };

export default function DailyChallengeCard() {
  const [c, setC] = useState<Challenge | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  function load() {
    api<{ challenge: Challenge }>('/api/challenges/daily')
      .then((r) => setC(r.challenge))
      .catch(() => null);
  }
  useEffect(load, []);

  async function claim() {
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      const r = await api<{ points: number }>('/api/challenges/daily', { method: 'POST' });
      setMsg(`تم استلام ${r.points} نقطة ✅`);
      load();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر الاستلام');
    } finally {
      setBusy(false);
    }
  }

  if (!c) return null;
  const pct = Math.min(100, Math.round((c.done / Math.max(1, c.required)) * 100));

  return (
    <div className="luxe-flat p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">تحدي اليوم</p>
          <h2 className="font-display mt-2 text-lg font-bold text-white">
            خلّص {c.required} مهام النهارده وخد {c.reward} نقطة
          </h2>
          <p className="mt-1 text-[11.5px] text-white/45">
            {c.claimed
              ? 'استلمت مكافأة النهارده — التحدي الجديد بكرة.'
              : c.completed
                ? 'خلصت المهام كلها. استلم مكافأتك 👇'
                : `فاضل ${c.remaining} مهمة. ابدأ من القايمة تحت.`}
          </p>
        </div>
        <Ratio
          a={c.done}
          b={c.required}
          className="rounded-full border border-gold-500/30 bg-gold-500/10 px-3 py-1 text-xs font-bold text-gold-200"
        />
      </div>

      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-gold-500 transition-all" style={{ width: `${pct}%` }} />
      </div>

      {msg && <p className="mt-3 text-xs font-semibold text-jade-300">{msg}</p>}
      {err && <p className="mt-3 text-xs text-red-300">{err}</p>}

      {c.completed && !c.claimed && (
        <button type="button" onClick={claim} disabled={busy} className="btn-luxe mt-4 w-full">
          {busy ? 'جارٍ الاستلام…' : `استلم ${c.reward} نقطة`}
        </button>
      )}
    </div>
  );
}
