'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

type T = {
  id: string; code: string; kind: string; metric: string; titleAr: string; titleEn: string;
  target: number; rewardPoints: number; active: boolean;
  sponsorName: string | null; sponsorUrl: string | null; sponsorLogoUrl: string | null;
  _count: { claims: number };
};

const METRICS = ['DAILY_LOGIN', 'WATCH_VIDEOS', 'LIKE_VIDEOS', 'COMMENT_VIDEOS', 'PUBLISH_VIDEO', 'FOLLOW_USERS', 'PLAY_GAMES', 'WATCH_REWARDED_ADS', 'INVITE_FRIENDS'];

export default function AdminTasksPage() {
  const [items, setItems] = useState<T[]>([]);
  const [error, setError] = useState('');
  const [f, setF] = useState({ code: '', kind: 'DAILY', metric: 'WATCH_VIDEOS', titleAr: '', titleEn: '', target: 1, rewardPoints: 10 });
  // Sponsor attribution: a name on the card and, optionally, the link it opens.
  const [sponsor, setSponsor] = useState({ name: '', url: '', logoUrl: '' });
  const [editing, setEditing] = useState<string | null>(null);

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
      await api('/api/admin/tasks', {
        method: 'POST',
        json: {
          ...f,
          descriptionAr: '',
          descriptionEn: '',
          icon: '🎯',
          sponsorName: sponsor.name || null,
          sponsorUrl: sponsor.url || null,
          sponsorLogoUrl: sponsor.logoUrl || null
        }
      });
      setF({ ...f, code: '', titleAr: '', titleEn: '' });
      setSponsor({ name: '', url: '', logoUrl: '' });
      load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'تعذّر الإنشاء');
    }
  }

  function openSponsor(t: T) {
    setEditing(editing === t.id ? null : t.id);
    setSponsor({ name: t.sponsorName ?? '', url: t.sponsorUrl ?? '', logoUrl: t.sponsorLogoUrl ?? '' });
  }

  async function saveSponsor(id: string) {
    setError('');
    try {
      await api('/api/admin/tasks', {
        method: 'PATCH',
        json: { id, sponsorName: sponsor.name || null, sponsorUrl: sponsor.url || null, sponsorLogoUrl: sponsor.logoUrl || null }
      });
      setEditing(null);
      load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'تعذّر حفظ الراعي');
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
        <input className="input" placeholder="اسم الراعي (اختياري)" value={sponsor.name} onChange={(e) => setSponsor({ ...sponsor, name: e.target.value })} />
        <input className="input" placeholder="لينك الراعي https://" value={sponsor.url} onChange={(e) => setSponsor({ ...sponsor, url: e.target.value })} />
        <input className="input" placeholder="لينك الشعار https://" value={sponsor.logoUrl} onChange={(e) => setSponsor({ ...sponsor, logoUrl: e.target.value })} />
        <button className="btn-gold sm:col-span-2">إضافة مهمة</button>
      </form>

      <div className="panel divide-y divide-white/[0.05]">
        {items.map((t) => (
          <div key={t.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">{t.titleAr} <span className="text-[10px] text-white/30">{t.code}</span></p>
              <p className="text-[11px] text-white/45">{t.kind} · {t.metric} · هدف {t.target} · +{t.rewardPoints} ★ · استلام {t._count.claims}</p>
              <p className="text-[11px] text-white/35">الراعي: {t.sponsorName || 'بدون'}</p>
              {editing === t.id && (
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  <input className="input" placeholder="اسم الراعي" value={sponsor.name} onChange={(e) => setSponsor({ ...sponsor, name: e.target.value })} />
                  <input className="input" placeholder="لينك الراعي https://" value={sponsor.url} onChange={(e) => setSponsor({ ...sponsor, url: e.target.value })} />
                  <input className="input" placeholder="لينك الشعار https://" value={sponsor.logoUrl} onChange={(e) => setSponsor({ ...sponsor, logoUrl: e.target.value })} />
                  <button onClick={() => saveSponsor(t.id)} className="btn-gold !px-3 !py-1 text-xs">حفظ الراعي</button>
                  <button onClick={() => setEditing(null)} className="btn-ghost !px-3 !py-1 text-xs">إلغاء</button>
                  <p className="text-[10px] leading-relaxed text-white/30 sm:col-span-3">علشان تحذف الراعي: سيب خانة الاسم فاضية، وشيل اللينك. اللينك لازم يبدأ بـ https</p>
                </div>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button onClick={() => openSponsor(t)} className="btn-ghost !px-3 !py-1 text-xs">الراعي</button>
              <button onClick={() => toggle(t)} className="btn-ghost !px-3 !py-1 text-xs">{t.active ? 'إيقاف' : 'تفعيل'}</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
