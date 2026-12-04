'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';
import { AD_STATUS_AR } from '@/lib/ad-requests';

type Ad = {
  id: string;
  business: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string | null;
  title: string;
  body: string;
  imageUrl: string | null;
  linkUrl: string;
  budgetEgp: number;
  days: number;
  status: string;
  reviewNote: string | null;
  paidAt: string | null;
  views: number;
  clicks: number;
  createdAt: string;
};

const tone = (s: string) => (s === 'PAID' ? 'green' : s === 'APPROVED' ? 'gold' : s === 'REJECTED' ? 'red' : 'amber');

export default function AdminAdRequests() {
  const { data, loading, error, reload } = useAdminData<{ items: Ad[]; canMarkPaid: boolean }>('/api/admin/ad-requests');
  const [msg, setMsg] = useState('');
  const [filter, setFilter] = useState('');

  async function act(id: string, status: string, reviewNote?: string) {
    setMsg('');
    try {
      await api(`/api/admin/ad-requests/${id}`, { method: 'PATCH', json: { status, reviewNote } });
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل التحديث');
    }
  }

  const items = (data?.items ?? []).filter((a) => !filter || a.status === filter);

  return (
    <div className="space-y-4">
      <AdminHeading
        title="طلبات الإعلانات"
        subtitle="إعلانات أصحاب الأعمال. الموافقة بتظهر للمراجعة، والمالك بس هو اللي بيأكد الدفع قبل ما الإعلان يشتغل."
      />
      <div className="flex flex-wrap gap-2">
        {['', 'PENDING', 'APPROVED', 'PAID', 'REJECTED', 'ENDED'].map((s) => (
          <button key={s || 'all'} className={filter === s ? 'btn-luxe h-8 px-3 text-xs' : 'btn btn-ghost h-8 px-3 text-xs'} onClick={() => setFilter(s)}>
            {s ? AD_STATUS_AR[s] : 'الكل'}
          </button>
        ))}
      </div>
      {msg && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{msg}</p>}
      <State loading={loading} error={error} empty={items.length === 0} />
      <div className="space-y-3">
        {items.map((a) => (
          <Panel key={a.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-white">{a.title}</p>
                  <Badge tone={tone(a.status)}>{AD_STATUS_AR[a.status] ?? a.status}</Badge>
                </div>
                <p className="mt-1 text-[11.5px] text-white/45">
                  {a.business} · {a.contactName} · <span dir="ltr">{a.contactPhone}</span>
                  {a.contactEmail ? <> · <span dir="ltr">{a.contactEmail}</span></> : null}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-white/60">{a.body}</p>
                <p className="mt-2 text-[11px] text-white/40">
                  ميزانية {a.budgetEgp} جنيه · {a.days} يوم · مشاهدات {a.views} · ضغطات {a.clicks}
                </p>
                <a href={a.linkUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[11px] text-gold-300" dir="ltr">
                  {a.linkUrl}
                </a>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                {a.status === 'PENDING' && (
                  <>
                    <button className="btn-luxe h-8 px-3 text-xs" onClick={() => act(a.id, 'APPROVED')}>موافقة</button>
                    <button className="btn btn-ghost h-8 px-3 text-xs" onClick={() => act(a.id, 'REJECTED', 'مرفوض')}>رفض</button>
                  </>
                )}
                {a.status === 'APPROVED' && data?.canMarkPaid && (
                  <button className="btn-luxe h-8 px-3 text-xs" onClick={() => act(a.id, 'PAID')}>تم الدفع — تشغيل</button>
                )}
                {a.status === 'PAID' && data?.canMarkPaid && (
                  <button className="btn btn-ghost h-8 px-3 text-xs" onClick={() => act(a.id, 'ENDED')}>إيقاف</button>
                )}
              </div>
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
