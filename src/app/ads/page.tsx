'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, money, ApiClientError } from '@/lib/client';
import { cn } from '@/lib/utils';

type Campaign = {
  id: string;
  name: string;
  status: string;
  placements: string[];
  budgetCents: number;
  spentCents: number;
  cpmCents: number;
  cpcCents: number;
  startsAt: string;
  endsAt: string;
  advertiser?: { companyName: string; verified: boolean };
  creatives?: { id: string; headline: string; mediaUrl: string; active: boolean }[];
};

const STATUS_AR: Record<string, string> = {
  DRAFT: 'مسودة',
  PENDING_REVIEW: 'قيد المراجعة',
  ACTIVE: 'نشطة',
  PAUSED: 'موقوفة',
  REJECTED: 'مرفوضة',
  COMPLETED: 'منتهية',
  OUT_OF_BUDGET: 'انتهت الميزانية'
};

const PLACEMENTS = [
  ['FEED', 'آخر الأخبار'],
  ['SHORTS', 'شورتس'],
  ['BANNER', 'بانر'],
  ['GAME', 'ألعاب'],
  ['CREATOR', 'حملات مبدعين']
];

export default function AdsPage() {
  const [items, setItems] = useState<Campaign[]>([]);
  const [canSeeAll, setCanSeeAll] = useState(false);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [creativeFor, setCreativeFor] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    companyName: '',
    objective: 'AWARENESS',
    placements: ['FEED'] as string[],
    budget: '100',
    cpm: '2',
    cpc: '0.2',
    days: '14'
  });

  function load() {
    api<{ items: Campaign[]; canSeeAll: boolean }>('/api/ads/campaigns')
      .then((r) => {
        setItems(r.items);
        setCanSeeAll(r.canSeeAll);
      })
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل الحملات'));
  }
  useEffect(load, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const startsAt = new Date();
      const endsAt = new Date(Date.now() + Number(form.days) * 86400000);
      await api('/api/ads/campaigns', {
        method: 'POST',
        json: {
          name: form.name,
          companyName: form.companyName || undefined,
          objective: form.objective,
          placements: form.placements,
          budgetCents: Math.round(Number(form.budget) * 100),
          cpmCents: Math.round(Number(form.cpm) * 100),
          cpcCents: Math.round(Number(form.cpc) * 100),
          startsAt,
          endsAt
        }
      });
      setShowForm(false);
      setForm({ ...form, name: '' });
      load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'تعذّر إنشاء الحملة');
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(id: string, status: string) {
    try {
      await api(`/api/ads/campaigns/${id}`, { method: 'PATCH', json: { status } });
      load();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'تعذّر التحديث');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="heading">FORTRESS ADS</h1>
          <p className="muted mt-1">حملات إعلانية حقيقية بمراجعة قبل النشر وتقارير أداء.</p>
        </div>
        <button onClick={() => setShowForm((v) => !v)} className="btn-gold">
          {showForm ? 'إغلاق' : 'إنشاء حملة'}
        </button>
      </div>

      {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}

      {showForm && (
        <form onSubmit={create} className="panel space-y-4 p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">اسم الحملة</label>
              <input required minLength={3} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">اسم الشركة</label>
              <input value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className="input" placeholder="اختياري" />
            </div>
            <div>
              <label className="label">الهدف</label>
              <select value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })} className="input">
                <option value="AWARENESS">وعي بالعلامة</option>
                <option value="TRAFFIC">زيارات</option>
                <option value="ENGAGEMENT">تفاعل</option>
                <option value="VIDEO_VIEWS">مشاهدات فيديو</option>
              </select>
            </div>
            <div>
              <label className="label">المدة (أيام)</label>
              <input type="number" min={1} max={365} value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">الميزانية (USD)</label>
              <input type="number" min={10} step="0.01" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} className="input" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">CPM (USD)</label>
                <input type="number" min={0.1} step="0.01" value={form.cpm} onChange={(e) => setForm({ ...form, cpm: e.target.value })} className="input" />
              </div>
              <div>
                <label className="label">CPC (USD)</label>
                <input type="number" min={0.01} step="0.01" value={form.cpc} onChange={(e) => setForm({ ...form, cpc: e.target.value })} className="input" />
              </div>
            </div>
          </div>

          <div>
            <label className="label">أماكن الظهور</label>
            <div className="flex flex-wrap gap-2">
              {PLACEMENTS.map(([v, l]) => {
                const on = form.placements.includes(v);
                return (
                  <button
                    type="button"
                    key={v}
                    onClick={() =>
                      setForm({
                        ...form,
                        placements: on ? form.placements.filter((p) => p !== v) : [...form.placements, v]
                      })
                    }
                    className={cn('chip', on && 'border-gold-500/50 bg-gold-500/15 text-gold-200')}
                  >
                    {l}
                  </button>
                );
              })}
            </div>
          </div>

          <button disabled={busy || form.placements.length === 0} className="btn-gold w-full">
            {busy ? 'جارٍ الإرسال…' : 'إرسال للمراجعة'}
          </button>
          <p className="text-center text-[10px] text-white/30">
            لا تُنشر الحملة قبل موافقة فريق المراجعة. لا مكافآت على نقرات أو مشاهدات وهمية.
          </p>
        </form>
      )}

      <div className="space-y-3">
        {items.length === 0 && (
          <div className="rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center text-sm text-white/40">
            لا حملات بعد. أنشئ حملتك الأولى.
          </div>
        )}
        {items.map((c) => {
          const pct = Math.min(100, Math.round((c.spentCents / Math.max(1, c.budgetCents)) * 100));
          return (
            <div key={c.id} className="panel p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-white">{c.name}</h3>
                  <p className="text-[11px] text-white/40">
                    {c.advertiser?.companyName || '—'} · {c.placements.join(' · ')}
                  </p>
                </div>
                <span className={cn('chip text-[10px]', c.status === 'ACTIVE' && 'border-gold-500/40 bg-gold-500/15 text-gold-200')}>
                  {STATUS_AR[c.status] || c.status}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-ink-900/60 px-2 py-1.5">
                  <p className="text-[10px] text-white/35">الميزانية</p>
                  <p className="text-xs font-bold text-white">{money(c.budgetCents, 'EGP', 'ar-EG')}</p>
                </div>
                <div className="rounded-lg bg-ink-900/60 px-2 py-1.5">
                  <p className="text-[10px] text-white/35">المنصرف</p>
                  <p className="text-xs font-bold text-gold-300">{money(c.spentCents, 'EGP', 'ar-EG')}</p>
                </div>
                <div className="rounded-lg bg-ink-900/60 px-2 py-1.5">
                  <p className="text-[10px] text-white/35">CPM / CPC</p>
                  <p className="text-xs font-bold text-white">{money(c.cpmCents, 'EGP', 'ar-EG')} / {money(c.cpcCents, 'EGP', 'ar-EG')}</p>
                </div>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-gold-sheen" style={{ width: `${pct}%` }} />
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/ads/${c.id}`} className="btn-ghost h-8 px-3 text-[11px]">التقرير</Link>
                <button onClick={() => setCreativeFor(creativeFor === c.id ? null : c.id)} className="btn-ghost h-8 px-3 text-[11px]">
                  إضافة إبداع
                </button>
                {c.status === 'ACTIVE' && (
                  <button onClick={() => setStatus(c.id, 'PAUSED')} className="btn-ghost h-8 px-3 text-[11px]">إيقاف مؤقت</button>
                )}
                {c.status === 'PAUSED' && (
                  <button onClick={() => setStatus(c.id, 'ACTIVE')} className="btn-ghost h-8 px-3 text-[11px]">استئناف</button>
                )}
                {canSeeAll && c.status === 'PENDING_REVIEW' && (
                  <>
                    <button onClick={() => setStatus(c.id, 'ACTIVE')} className="btn-gold h-8 px-3 text-[11px]">اعتماد</button>
                    <button onClick={() => setStatus(c.id, 'REJECTED')} className="btn-danger h-8 px-3 text-[11px]">رفض</button>
                  </>
                )}
              </div>

              {creativeFor === c.id && <CreativeForm campaignId={c.id} onDone={() => { setCreativeFor(null); load(); }} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CreativeForm({ campaignId, onDone }: { campaignId: string; onDone: () => void }) {
  const [f, setF] = useState({ headline: '', body: '', mediaUrl: '', ctaText: 'اعرف المزيد', ctaUrl: 'https://', type: 'IMAGE' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await api('/api/ads/creatives', {
        method: 'POST',
        json: {
          campaignId,
          type: f.type,
          headline: f.headline,
          body: f.body || undefined,
          mediaUrl: f.mediaUrl,
          ctaText: f.ctaText,
          ctaUrl: f.ctaUrl
        }
      });
      onDone();
    } catch (e2) {
      setErr(e2 instanceof ApiClientError ? e2.message : 'تعذّر إضافة الإبداع');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 space-y-2 rounded-xl border border-white/10 bg-ink-900/50 p-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <input required value={f.headline} onChange={(e) => setF({ ...f, headline: e.target.value })} className="input" placeholder="العنوان" maxLength={90} />
        <input required value={f.mediaUrl} onChange={(e) => setF({ ...f, mediaUrl: e.target.value })} className="input" placeholder="رابط الصورة/الفيديو (https)" dir="ltr" />
        <input value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} className="input" placeholder="نص الإعلان" maxLength={200} />
        <input required value={f.ctaUrl} onChange={(e) => setF({ ...f, ctaUrl: e.target.value })} className="input" placeholder="رابط الزر" dir="ltr" />
      </div>
      {err && <p className="text-xs text-red-300">{err}</p>}
      <button disabled={busy} className="btn-gold h-8 w-full text-[11px]">{busy ? 'جارٍ…' : 'حفظ الإبداع'}</button>
    </form>
  );
}
