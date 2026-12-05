'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AdminHeading, Badge, Panel, Pager, State, TableTools, Td, Th, useAdminData, usePaged } from '@/components/admin/AdminUI';
import { api, ApiClientError, ago, fmt, money } from '@/lib/client';

type Bucket = { pending: number; approved: number; paid: number };

type Creator = {
  userId: string;
  username: string;
  displayName: string;
  isCreator: boolean;
  creatorSince: string | null;
  status: string;
  videos: number;
  views: number;
  qualifiedViews: number;
  likes: number;
  followers: number;
  lastUploadAt: string | null;
  money: Record<string, Bucket>;
};

type Payload = {
  canManage: boolean;
  creators: Creator[];
  totals: { creators: number; videos: number; views: number; qualified: number; currencies: string[] };
};

const statusTone = (s: string) => (s === 'ACTIVE' ? 'green' : s === 'SUSPENDED' ? 'amber' : 'red');

/** Show each currency on its own line; never add dollars to pounds. */
function MoneyCells({ buckets }: { buckets: Record<string, Bucket> }) {
  const entries = Object.entries(buckets);
  if (entries.length === 0) return <span className="text-white/30">—</span>;
  return (
    <div className="space-y-0.5 text-[11px]" dir="ltr">
      {entries.map(([currency, b]) => (
        <div key={currency}>
          <span className="text-white/40">{currency}</span> {money(b.approved + b.paid, currency)}
          {b.pending > 0 && <span className="text-amber-300"> (+{money(b.pending, currency)} معلّق)</span>}
        </div>
      ))}
    </div>
  );
}

export default function AdminCreatorsPage() {
  const { data, loading, error, reload } = useAdminData<Payload>('/api/admin/creators');
  const paged = usePaged<Creator>(data?.creators, (c, q) => c.username.toLowerCase().includes(q) || c.displayName.toLowerCase().includes(q));
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function toggleCreator(c: Creator) {
    setBusy(c.userId);
    setMsg(null);
    try {
      await api('/api/admin/creators', { method: 'POST', json: { userId: c.userId, isCreator: !c.isCreator } });
      setMsg(`${!c.isCreator ? 'تم منح' : 'تم سحب'} صفة صانع المحتوى من @${c.username}.`);
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل التعديل');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <AdminHeading
        title="إدارة صناع المحتوى"
        subtitle="كل صانع بمشاهداته ومتابعيه وأرباحه — الأرقام محسوبة من الفيديوهات وسجل الأرباح وقت التحميل"
        action={<Link href="/admin/earnings" className="btn-outline text-xs">سجل الأرباح</Link>}
      />

      {msg && <p className="text-sm text-gold-300">{msg}</p>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'صناع المحتوى', value: fmt(data?.totals.creators ?? 0), hint: 'رفعوا فيديو أو عليهم العلامة' },
          { label: 'فيديوهات', value: fmt(data?.totals.videos ?? 0), hint: 'بدون المحذوف' },
          { label: 'مشاهدات', value: fmt(data?.totals.views ?? 0), hint: `${fmt(data?.totals.qualified ?? 0)} مشاهدة مؤهّلة` },
          { label: 'عملات الأرباح', value: (data?.totals.currencies ?? []).join(' / ') || '—', hint: 'كل عملة منفصلة' }
        ].map((k) => (
          <Panel key={k.label} className="p-3.5">
            <p className="text-[11px] text-white/45">{k.label}</p>
            <p className="mt-1 text-2xl font-bold text-gold-300" dir="ltr">{k.value}</p>
            <p className="mt-0.5 text-[10px] text-white/35">{k.hint}</p>
          </Panel>
        ))}
      </div>

      <State loading={loading} error={error} empty={!loading && !error && !data?.creators.length} />

      {data && data.creators.length > 0 && (
        <Panel>
          <TableTools q={paged.q} setQ={paged.setQ} total={paged.total} all={paged.all} placeholder="ابحث باسم الصانع أو اليوزر…" />
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <Th>الصانع</Th>
                <Th>متابعون</Th>
                <Th>فيديوهات</Th>
                <Th>مشاهدات</Th>
                <Th>مؤهّلة</Th>
                <Th>الأرباح</Th>
                <Th>آخر رفع</Th>
                <Th>الحالة</Th>
                {data.canManage && <Th>إجراء</Th>}
              </tr>
            </thead>
            <tbody>
              {paged.rows.map((c) => (
                <tr key={c.userId} className="border-t border-white/[0.06]">
                  <Td>
                    <div className="flex flex-col">
                      <span className="font-medium">{c.displayName}</span>
                      <span className="text-[11px] text-white/40" dir="ltr">@{c.username}</span>
                    </div>
                  </Td>
                  <Td>{fmt(c.followers)}</Td>
                  <Td>{fmt(c.videos)}</Td>
                  <Td>{fmt(c.views)}</Td>
                  <Td>{fmt(c.qualifiedViews)}</Td>
                  <Td><MoneyCells buckets={c.money} /></Td>
                  <Td className="text-xs text-white/50">{c.lastUploadAt ? ago(c.lastUploadAt) : '—'}</Td>
                  <Td>
                    <div className="flex flex-wrap gap-1">
                      <Badge tone={statusTone(c.status)}>{c.status}</Badge>
                      {c.isCreator && <Badge tone="gold">صانع محتوى</Badge>}
                    </div>
                  </Td>
                  {data.canManage && (
                    <Td>
                      <button
                        type="button"
                        className="btn btn-ghost h-8 px-2.5 text-[11px]"
                        disabled={busy === c.userId}
                        onClick={() => toggleCreator(c)}
                      >
                        {c.isCreator ? 'اسحب الصفة' : 'امنح الصفة'}
                      </button>
                    </Td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <Pager page={paged.page} pages={paged.pages} setPage={paged.setPage} />
          <p className="mt-3 text-[11px] leading-relaxed text-white/40">
            الأرباح هنا للعرض فقط. اعتماد الأرباح وصرفها بيتم من صفحات الأرباح وطلبات الصرف، وكل حركة مالية ليها اعتماد مزدوج.
          </p>
        </Panel>
      )}
    </div>
  );
}
