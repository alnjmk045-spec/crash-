'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';

type Poll = { id: string; question: string; options: string[]; counts: number[]; total: number; endsAt: string | null; myVote: number | null };

export default function PollsPage() {
  const [polls, setPolls] = useState<Poll[] | null>(null);
  const [reward, setReward] = useState(0);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');

  function load() {
    api<{ polls: Poll[]; reward: number }>('/api/polls')
      .then((r) => {
        setPolls(r.polls);
        setReward(r.reward);
      })
      .catch(() => setPolls([]));
  }
  useEffect(load, []);

  async function vote(id: string, choice: number) {
    setBusy(id);
    setErr('');
    try {
      const r = await api<{ awarded?: number }>(`/api/polls/${id}/vote`, { method: 'POST', json: { choice } });
      setMsg(r?.awarded ? `تم التصويت ✅ +${r.awarded.toLocaleString('ar-EG')} نقطة` : 'تم التصويت ✅');
      load();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر التصويت');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-6">
      <header>
        <p className="eyebrow">استطلاعات</p>
        <h1 className="display-lg mt-2 !text-2xl">رأيك يهمنا</h1>
        <p className="lede mt-2">صوّت في استطلاعات المنصة — كل تصويت بيتحسب مرة واحدة.</p>
        {reward > 0 && (
          <p className="mt-2 text-xs text-gold-300">
            كل تصويت بياخد {reward.toLocaleString('ar-EG')} نقطة ({(reward / 100).toLocaleString('ar-EG', { maximumFractionDigits: 2 })} جنيه) — مرة واحدة لكل استطلاع.
          </p>
        )}
      </header>

      {msg && <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">{msg}</p>}
      {err && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{err}</p>}
      {polls === null && <div className="skeleton h-40" />}
      {polls?.length === 0 && (
        <div className="panel p-8 text-center">
          <p className="text-sm text-white/60">مفيش استطلاعات شغالة دلوقتي.</p>
          <Link href="/" className="btn-outline mt-4 inline-block">الرئيسية</Link>
        </div>
      )}

      <div className="space-y-4">
        {(polls ?? []).map((p) => {
          const voted = p.myVote !== null;
          return (
            <div key={p.id} className="luxe-flat p-5">
              <p className="text-sm font-bold text-white">{p.question}</p>
              <div className="mt-3 space-y-2">
                {p.options.map((opt, i) => {
                  const pct = p.total ? Math.round((p.counts[i] / p.total) * 100) : 0;
                  if (!voted) {
                    return (
                      <button
                        key={i}
                        type="button"
                        disabled={busy === p.id}
                        onClick={() => vote(p.id, i)}
                        className="w-full rounded-xl border border-white/10 bg-ink-900/60 px-3 py-2.5 text-start text-[13px] text-white/80 transition hover:border-gold-500/40 hover:text-gold-200"
                      >
                        {opt}
                      </button>
                    );
                  }
                  return (
                    <div key={i} className="relative overflow-hidden rounded-xl border border-white/10 bg-ink-900/60 px-3 py-2.5">
                      <div className="absolute inset-y-0 start-0 bg-gold-500/15" style={{ width: `${pct}%` }} />
                      <div className="relative flex items-center justify-between gap-2 text-[13px]">
                        <span className={p.myVote === i ? 'font-bold text-gold-200' : 'text-white/70'}>
                          {opt}{p.myVote === i ? ' ✓' : ''}
                        </span>
                        <span className="shrink-0 text-[11px] text-white/45">{pct}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-[10.5px] text-white/35">
                {p.total} صوت{voted ? ' · صوّتت' : ''}
                {p.endsAt ? ` · ينتهي ${new Date(p.endsAt).toLocaleDateString('ar-EG')}` : ''}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
