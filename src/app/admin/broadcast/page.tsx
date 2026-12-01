'use client';

import { useState } from 'react';
import { AdminHeading, Panel, useAdminData } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';

type Stats = { audience: { total: number; creators: number; advertisers: number; staff: number }; devices: number };
type SendResult = { audience: number; inApp: number; push: { sent: number; failed: number } };

const SEGMENTS = [
  { value: 'all', label: 'كل المستخدمين النشطين' },
  { value: 'active', label: 'نشِطون آخر 30 يومًا' },
  { value: 'creators', label: 'صنّاع المحتوى' },
  { value: 'advertisers', label: 'المعلنون' },
  { value: 'staff', label: 'الموظفون' }
] as const;

export default function BroadcastPage() {
  const { data } = useAdminData<Stats>('/api/admin/broadcast');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [link, setLink] = useState('');
  const [image, setImage] = useState('');
  const [segment, setSegment] = useState<string>('all');
  const [inApp, setInApp] = useState(true);
  const [push, setPush] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await api<SendResult>('/api/admin/broadcast', {
        method: 'POST',
        json: { title, body: body || undefined, link: link || undefined, image: image || undefined, segment, inApp, push }
      });
      setResult(res);
      setTitle('');
      setBody('');
      setLink('');
      setImage('');
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'تعذّر إرسال الإشعار');
    } finally {
      setBusy(false);
    }
  }

  const canSend = title.trim().length >= 2 && (inApp || push) && !busy;

  return (
    <div>
      <AdminHeading title="إشعارات جماعية" subtitle="أرسل إشعارًا داخليًا أو دفعًا للمتصفح لكل المستخدمين" />

      {data && (
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { label: 'المستخدمون', value: data.audience.total },
            { label: 'صنّاع المحتوى', value: data.audience.creators },
            { label: 'المعلنون', value: data.audience.advertisers },
            { label: 'الموظفون', value: data.audience.staff },
            { label: 'أجهزة مفعّلة للدفع', value: data.devices }
          ].map((t) => (
            <div key={t.label} className="panel p-3">
              <div className="muted text-[11px]">{t.label}</div>
              <div className="mt-1 text-lg font-bold gold-text">{t.value}</div>
            </div>
          ))}
        </div>
      )}

      <Panel>
        <div className="space-y-4">
          <div>
            <label className="muted mb-1 block text-xs">العنوان</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={90}
              placeholder="مثال: تمت إضافة فيديوهات جديدة اليوم"
              className="input w-full"
            />
          </div>

          <div>
            <label className="muted mb-1 block text-xs">النص (اختياري)</label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={300}
              rows={3}
              placeholder="تفاصيل قصيرة تظهر تحت العنوان"
              className="input w-full resize-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="muted mb-1 block text-xs">الرابط عند الضغط (اختياري)</label>
              <input
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="/shorts"
                className="input w-full"
              />
            </div>
            <div>
              <label className="muted mb-1 block text-xs">الفئة المستهدفة</label>
              <select value={segment} onChange={(e) => setSegment(e.target.value)} className="input w-full">
                {SEGMENTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="muted mb-1 block text-xs">صورة الإشعار (رابط https، اختياري)</label>
            <input
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="https://..."
              className="input w-full"
              dir="ltr"
            />
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm text-white/75">
              <input type="checkbox" checked={inApp} onChange={(e) => setInApp(e.target.checked)} />
              إشعار داخل الموقع
            </label>
            <label className="flex items-center gap-2 text-sm text-white/75">
              <input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} />
              دفع للمتصفح (يصل والموقع مغلق)
            </label>
          </div>

          {error && <p className="text-sm text-red-300">{error}</p>}

          {result && (
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-200">
              تم الإرسال إلى {result.audience} مستخدم · إشعارات داخلية: {result.inApp} · دفع ناجح:{' '}
              {result.push.sent} · فشل: {result.push.failed}
              {result.push.sent === 0 && (
                <span className="mt-1 block text-amber-200">
                  لم يصل أي دفع لأن لا أحد فعّل الإشعارات بعد. افتح الموقع بحساب مستخدم واضغط «تفعيل».
                </span>
              )}
            </div>
          )}

          <button onClick={send} disabled={!canSend} className="btn-gold w-full sm:w-auto sm:px-8">
            {busy ? 'جارٍ الإرسال…' : 'إرسال الإشعار'}
          </button>
        </div>
      </Panel>

      <Panel className="mt-4">
        <p className="text-xs leading-relaxed text-gray-400">
          الدفع للمتصفح يعمل عبر Service Worker، ويصل حتى لو كان الموقع مغلقًا — بشرط أن يكون المستخدم قد ضغط
          «تفعيل» وسمح بالإشعارات. الإشعار الداخلي يظهر دائمًا في صفحة «الإشعارات» بغض النظر عن الإذن.
        </p>
      </Panel>
    </div>
  );
}
