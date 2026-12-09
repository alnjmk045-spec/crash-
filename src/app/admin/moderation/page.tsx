'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AdminHeading, Badge, Panel, State, Td, Th, useAdminData } from '@/components/admin/AdminUI';
import { api, ApiClientError, ago, fmt } from '@/lib/client';

type Pending = {
  id: string;
  title: string | null;
  caption: string;
  author: string;
  mediaKind: string;
  durationSec: number;
  createdAt: string;
  ageHours: number;
};

type CommentRow = {
  id: string;
  body: string;
  hidden: boolean;
  username: string;
  videoId: string;
  videoTitle: string | null;
  createdAt: string;
};

type Payload = {
  canModerateVideos: boolean;
  canModerateComments: boolean;
  pending: Pending[];
  oldestPendingHours: number | null;
  comments: CommentRow[];
  reports: { targetType: string; count: number }[];
};

/**
 * Content moderation: the single queue for anything waiting on a human.
 * Video decisions go through /api/admin/videos (the endpoint that also awards
 * the publish points and notifies the author); comments are decided here.
 */
export default function AdminModerationPage() {
  const { data, loading, error, reload } = useAdminData<Payload>('/api/admin/moderation');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [note, setNote] = useState('');

  async function decide(videoId: string, status: 'PUBLISHED' | 'REJECTED', reason?: string) {
    setBusy(videoId);
    setMsg(null);
    try {
      await api('/api/admin/videos', { method: 'POST', json: { id: videoId, status, note: reason } });
      setMsg(status === 'PUBLISHED' ? 'تم نشر البوست وإبلاغ صاحبه.' : 'تم رفض البوست وإبلاغ صاحبه.');
      setRejecting(null);
      setNote('');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل القرار');
    } finally {
      setBusy(null);
    }
  }

  async function toggleComment(c: CommentRow) {
    setBusy(c.id);
    setMsg(null);
    try {
      await api('/api/admin/moderation', { method: 'POST', json: { commentId: c.id, hidden: !c.hidden } });
      setMsg(!c.hidden ? 'تم إخفاء التعليق.' : 'تم إرجاع التعليق.');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الإجراء');
    } finally {
      setBusy(null);
    }
  }

  const reportsTotal = (data?.reports ?? []).reduce((a, r) => a + r.count, 0);

  return (
    <div className="space-y-4">
      <AdminHeading
        title="مراجعة المحتوى"
        subtitle="طابور واحد لكل حاجة محتاجة قرار قبل ما تظهر: بوستات مستنية، تعليقات، وبلاغات مفتوحة"
        action={<Link href="/admin/reports" className="btn-outline text-xs">البلاغات</Link>}
      />

      {msg && <p className="text-sm text-gold-300">{msg}</p>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'بوستات مستنية', value: fmt(data?.pending.length ?? 0), hint: 'مرفوعة ومستنية قرار' },
          { label: 'أقدم بوست مستني', value: data?.oldestPendingHours === null || data?.oldestPendingHours === undefined ? '—' : `${data.oldestPendingHours}h`, hint: 'من ساعة الرفع' },
          { label: 'بلاغات مفتوحة', value: fmt(reportsTotal), hint: 'كل الأنواع' },
          { label: 'تعليقات في العرض', value: fmt(data?.comments.length ?? 0), hint: 'آخر 30 تعليق' }
        ].map((k) => (
          <Panel key={k.label} className="p-3.5">
            <p className="text-[11px] text-white/45">{k.label}</p>
            <p className="mt-1 text-2xl font-bold text-gold-300" dir="ltr">{k.value}</p>
            <p className="mt-0.5 text-[10px] text-white/35">{k.hint}</p>
          </Panel>
        ))}
      </div>

      <State loading={loading} error={error} />

      {data && (
        <>
          <Panel>
            <h3 className="mb-2 text-sm font-semibold text-white/80">بوستات مستنية قرار</h3>
            {data.pending.length === 0 ? (
              <p className="py-4 text-center text-xs text-white/40">مفيش حاجة مستنية مراجعة دلوقتي.</p>
            ) : (
              <table className="w-full border-collapse">
                <thead>
                  <tr><Th>البوست</Th><Th>الصاحب</Th><Th>النوع</Th><Th>المدة</Th><Th>مستني</Th><Th>قرار</Th></tr>
                </thead>
                <tbody>
                  {data.pending.map((v) => (
                    <tr key={v.id} className="border-t border-white/[0.06] align-top">
                      <Td>
                        <div className="max-w-[280px] whitespace-normal">
                          <p className="font-medium">{v.title || 'بدون عنوان'}</p>
                          <p className="text-[11px] text-white/45">{v.caption || '—'}</p>
                        </div>
                      </Td>
                      <Td className="text-xs">{v.author}</Td>
                      <Td className="text-xs text-white/60">{v.mediaKind}</Td>
                      <Td className="text-xs text-white/60"><span dir="ltr">{v.durationSec}s</span></Td>
                      <Td className="text-xs text-white/60"><span dir="ltr">{v.ageHours}h</span></Td>
                      <Td>
                        {!data.canModerateVideos ? (
                          <span className="text-[11px] text-white/35">محتاج صلاحية مراجعة الفيديوهات</span>
                        ) : rejecting === v.id ? (
                          <div className="flex w-[220px] flex-col gap-1.5">
                            <input className="input h-8 text-xs" placeholder="سبب الرفض (يتبعت لصاحبه)…" value={note} onChange={(e) => setNote(e.target.value)} />
                            <div className="flex gap-1.5">
                              <button type="button" className="btn btn-ghost h-8 flex-1 text-[11px]" disabled={busy === v.id} onClick={() => decide(v.id, 'REJECTED', note)}>تأكيد الرفض</button>
                              <button type="button" className="text-[10px] text-white/40" onClick={() => setRejecting(null)}>إلغاء</button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex gap-1.5">
                            <button type="button" className="btn btn-gold h-8 px-2.5 text-[11px]" disabled={busy === v.id} onClick={() => decide(v.id, 'PUBLISHED')}>نشر</button>
                            <button type="button" className="btn btn-ghost h-8 px-2.5 text-[11px]" disabled={busy === v.id} onClick={() => { setRejecting(v.id); setNote(''); }}>رفض</button>
                          </div>
                        )}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel>
              <h3 className="mb-2 text-sm font-semibold text-white/80">آخر التعليقات</h3>
              {data.comments.length === 0 ? (
                <p className="py-4 text-center text-xs text-white/40">مفيش تعليقات لسه.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {data.comments.map((c) => (
                    <li key={c.id} className="border-t border-white/[0.06] py-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-white/75">«{c.body}»</p>
                          <p className="text-[10px] text-white/40">
                            <span dir="ltr">@{c.username}</span> · {c.videoTitle || c.videoId.slice(0, 8)} · {ago(c.createdAt)}
                          </p>
                        </div>
                        {data.canModerateComments ? (
                          <button type="button" className="btn btn-ghost h-7 shrink-0 px-2 text-[10px]" disabled={busy === c.id} onClick={() => toggleComment(c)}>
                            {c.hidden ? 'إرجاع' : 'إخفاء'}
                          </button>
                        ) : (
                          <span className="text-[10px] text-white/30">بدون صلاحية</span>
                        )}
                      </div>
                      {c.hidden && <Badge tone="amber">مخفي</Badge>}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel>
              <h3 className="mb-2 text-sm font-semibold text-white/80">البلاغات المفتوحة حسب النوع</h3>
              {data.reports.length === 0 ? (
                <p className="py-4 text-center text-xs text-white/40">مفيش بلاغات مفتوحة.</p>
              ) : (
                <ul className="space-y-1.5">
                  {data.reports.map((r) => (
                    <li key={r.targetType} className="flex items-center justify-between border-t border-white/[0.06] py-1.5 text-xs">
                      <span className="text-white/70" dir="ltr">{r.targetType}</span>
                      <Badge tone="amber">{fmt(r.count)}</Badge>
                    </li>
                  ))}
                </ul>
              )}
              <Link href="/admin/reports" className="btn btn-ghost mt-3 h-8 px-2.5 text-[11px]">فتح صفحة البلاغات</Link>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
