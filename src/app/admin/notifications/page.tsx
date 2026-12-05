'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AdminHeading, Badge, Panel, State, Td, Th, useAdminData } from '@/components/admin/AdminUI';
import { api, ApiClientError, ago, fmt } from '@/lib/client';

type Payload = {
  canSend: boolean;
  byType: { type: string; count: number }[];
  total: number;
  window: string;
  push: { subscriptions: number; lastUsedAt: string | null };
  telegram: { ok: number; failed: number };
  nudgesToday: number;
  recent: { id: string; username: string; type: string; title: string; body: string | null; read: boolean; createdAt: string }[];
};

const SEGMENTS: { key: string; label: string }[] = [
  { key: 'all', label: 'كل المستخدمين النشطين' },
  { key: 'creators', label: 'صناع المحتوى' },
  { key: 'advertisers', label: 'المعلنون' },
  { key: 'active', label: 'نشِطون آخر ٣٠ يوم' },
  { key: 'staff', label: 'الموظفون' }
];

/** Notification management: what went out, what is reachable, and a send form. */
export default function AdminNotificationsPage() {
  const { data, loading, error, reload } = useAdminData<Payload>('/api/admin/notification-stats');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [link, setLink] = useState('');
  const [segment, setSegment] = useState('all');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await api<{ recipients?: number; sent?: number }>('/api/admin/broadcast', {
        method: 'POST',
        json: { title, body, link: link || undefined, segment, inApp: true, push: true }
      });
      const count = res?.recipients ?? res?.sent;
      setMsg(count ? `تم الإرسال لـ ${fmt(count)} مستخدم.` : 'تم الإرسال.');
      setTitle('');
      setBody('');
      setLink('');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الإرسال');
    } finally {
      setBusy(false);
    }
  }

  const telegramTotal = (data?.telegram.ok ?? 0) + (data?.telegram.failed ?? 0);

  return (
    <div className="space-y-4">
      <AdminHeading
        title="إدارة الإشعارات"
        subtitle="اللي اتبعت فعلًا، والوصول الحالي (بوش/تليجرام)، وإرسال جماعي بقطاع محدد"
        action={<Link href="/admin/broadcast" className="btn-outline text-xs">صفحة البث</Link>}
      />

      {msg && <p className="text-sm text-gold-300">{msg}</p>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'إشعارات ٧ أيام', value: fmt(data?.total ?? 0), hint: 'في التطبيق' },
          { label: 'مشتركو البوش', value: fmt(data?.push.subscriptions ?? 0), hint: data?.push.lastUsedAt ? `آخر استخدام ${ago(data.push.lastUsedAt)}` : 'مفيش استخدام مسجّل' },
          { label: 'تليجرام ناجح/فاشل', value: `${fmt(data?.telegram.ok ?? 0)} / ${fmt(data?.telegram.failed ?? 0)}`, hint: telegramTotal ? `من ${fmt(telegramTotal)} محاولة` : 'مفيش محاولات' },
          { label: 'تنبيهات اليوم', value: fmt(data?.nudgesToday ?? 0), hint: 'Nudge مرسل النهاردة' }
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
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel>
            <h3 className="mb-2 text-sm font-semibold text-white/80">إشعار جديد</h3>
            {!data.canSend ? (
              <p className="text-xs text-white/45">إرسال الإشعارات محتاج صلاحية «إرسال الإشعارات». تقدر تشوف الإحصائيات بس.</p>
            ) : (
              <div className="space-y-2">
                <input className="input text-sm" placeholder="العنوان" maxLength={90} value={title} onChange={(e) => setTitle(e.target.value)} aria-label="عنوان الإشعار" />
                <textarea className="input min-h-[70px] text-sm" placeholder="النص (اختياري)" maxLength={300} value={body} onChange={(e) => setBody(e.target.value)} aria-label="نص الإشعار" />
                <input className="input text-sm" placeholder="رابط داخلي مثل /shorts أو https://…" value={link} onChange={(e) => setLink(e.target.value)} aria-label="الرابط" />
                <select className="input text-sm" value={segment} onChange={(e) => setSegment(e.target.value)} aria-label="القطاع">
                  {SEGMENTS.map((s) => (
                    <option key={s.key} value={s.key}>{s.label}</option>
                  ))}
                </select>
                <button type="button" className="btn btn-gold w-full text-sm" disabled={busy || title.trim().length < 2} onClick={send}>
                  {busy ? 'جارٍ الإرسال…' : 'إرسال'}
                </button>
                <p className="text-[10px] leading-relaxed text-white/35">
                  الإرسال بيوصل كإشعار داخل التطبيق وكبوش للمشتركين، وبيتسجل في سجل العمليات.
                </p>
              </div>
            )}
          </Panel>

          <Panel>
            <h3 className="mb-2 text-sm font-semibold text-white/80">التوزيع حسب النوع (٧ أيام)</h3>
            {data.byType.length === 0 ? (
              <p className="py-4 text-center text-xs text-white/40">مفيش إشعارات في الفترة دي.</p>
            ) : (
              <ul className="space-y-1.5">
                {data.byType.map((t) => {
                  const max = Math.max(1, ...data.byType.map((x) => x.count));
                  return (
                    <li key={t.type} className="text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-white/70" dir="ltr">{t.type}</span>
                        <span className="text-white/50" dir="ltr">{fmt(t.count)}</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                        <div className="h-full rounded-full bg-gold-500/70" style={{ width: `${(t.count / max) * 100}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
      )}

      {data && data.recent.length > 0 && (
        <Panel>
          <h3 className="mb-2 text-sm font-semibold text-white/80">آخر الإشعارات</h3>
          <table className="w-full border-collapse">
            <thead><tr><Th>المستخدم</Th><Th>النوع</Th><Th>العنوان</Th><Th>الحالة</Th><Th>الوقت</Th></tr></thead>
            <tbody>
              {data.recent.map((n) => (
                <tr key={n.id} className="border-t border-white/[0.06]">
                  <Td><span dir="ltr" className="text-xs">@{n.username}</span></Td>
                  <Td><span className="text-[11px] text-white/50" dir="ltr">{n.type}</span></Td>
                  <Td>
                    <div className="max-w-[320px] whitespace-normal">
                      <p className="text-sm">{n.title}</p>
                      {n.body && <p className="text-[11px] text-white/40">{n.body}</p>}
                    </div>
                  </Td>
                  <Td><Badge tone={n.read ? 'muted' : 'gold'}>{n.read ? 'مقروء' : 'جديد'}</Badge></Td>
                  <Td className="text-xs text-white/45">{ago(n.createdAt)}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
    </div>
  );
}
