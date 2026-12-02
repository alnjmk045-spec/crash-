'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

type T = {
  id: string; code: string; kind: string; metric: string; titleAr: string; titleEn: string;
  target: number; rewardPoints: number; active: boolean; _count: { claims: number };
};

const METRICS = ['DAILY_LOGIN', 'WATCH_VIDEOS', 'LIKE_VIDEOS', 'COMMENT_VIDEOS', 'PUBLISH_VIDEO', 'FOLLOW_USERS', 'PLAY_GAMES', 'WATCH_REWARDED_ADS', 'INVITE_FRIENDS'];

export default function AdminTasksPage() {
  const [items, setItems] = useState<T[]>([]);
  const [error, setError] = useState('');
  const [f, setF] = useState({ code: '', kind: 'DAILY', metric: 'WATCH_VIDEOS', titleAr: '', titleEn: '', target: 1, rewardPoints: 10 });

  function load() {
    api<{ tasks: T[] }>('/api/admin/tasks').then((d) => setItems(d.tasks)).catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر التحميل'));
  }
  useEffect(load, []);

  async function toggle(t: T) {
    await api('/api/admin/tasks', { method: 'PATCH', json: { id: t.id, active: !t.active } }).catch((e) => setError(e.message));
    load();
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api('/api/admin/tasks', { method: 'POST', json: { ...f, descriptionAr: '', descriptionEn: '', icon: '🎯' } });
      setF({ ...f, code: '', titleAr: '', titleEn: '' });
      load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'تعذّر الإنشاء');
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="heading">المهام والمكافآت</h1>
      {error && <p className="text-xs text-red-300">{error}</p>}

      <form onSubmit={create} className="panel grid gap-2 p-4 sm:grid-cols-3">
        <input className="input" placeholder="code (a-z, 0-9, -)" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} required />
        <input className="input" placeholder="العنوان بالعربي" value={f.titleAr} onChange={(e) => setF({ ...f, titleAr: e.target.value })} required />
        <input className="input" placeholder="English title" value={f.titleEn} onChange={(e) => setF({ ...f, titleEn: e.target.value })} required />
        <select className="input" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
          <option>DAILY</option><option>WEEKLY</option><option>SPECIAL</option><option>ONE_TIME</option>
        </select>
        <select className="input" value={f.metric} onChange={(e) => setF({ ...f, metric: e.target.value })}>
          {METRICS.map((m) => <option key={m}>{m}</option>)}
        </select>
        <input className="input" type="number" min={1} placeholder="الهدف" value={f.target} onChange={(e) => setF({ ...f, target: Number(e.target.value) })} />
        <input className="input" type="number" min={1} max={1000} placeholder="النقاط (حتى 1000)" value={f.rewardPoints} onChange={(e) => setF({ ...f, rewardPoints: Number(e.target.value) })} />
        <button className="btn-gold sm:col-span-2">إضافة مهمة</button>
      </form>

      <div className="panel divide-y divide-white/[0.05]">
        {items.map((t) => (
          <div key={t.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{t.titleAr} <span className="text-[10px] text-white/30">{t.code}</span></p>
              <p className="text-[11px] text-white/45">{t.kind} · {t.metric} · هدف {t.target} · +{t.rewardPoints} ★ · استلام {t._count.claims}</p>
            </div>
            <button onClick={() => toggle(t)} className="btn-ghost !px-3 !py-1 text-xs">{t.active ? 'إيقاف' : 'تفعيل'}</button>
          </div>
        ))}
      </div>
    </div>
  );
}
