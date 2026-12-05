'use client';

import { useEffect, useState } from 'react';
import { AdminHeading, Panel, State } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';

type Row = { key: string; value: unknown };

const BOOLEAN_KEYS = ['maintenanceMode', 'registrationOpen', 'adsEnabled', 'gamesEnabled', 'casinoEnabled', 'uploadsEnabled', 'payoutsEnabled'];
const NUMBER_KEYS = ['minPayoutCents', 'dailyWithdrawCapCents', 'revenueSharePercent'];
const TEXT_KEYS = ['supportEmail', 'vodafoneCashNumber', 'instapayHandle', 'bankDetails', 'paypalEmail'];

const LABELS: Record<string, string> = {
  maintenanceMode: 'وضع الصيانة',
  registrationOpen: 'فتح التسجيل',
  adsEnabled: 'تفعيل الإعلانات',
  gamesEnabled: 'تفعيل الألعاب',
  casinoEnabled: 'تفعيل الكازينو (رهان بالنقاط) — أوقفه قبل التقديم على AdSense',
  uploadsEnabled: 'تفعيل رفع الفيديوهات',
  payoutsEnabled: 'تفعيل الصرف النقدي',
  minPayoutCents: 'الحد الأدنى للصرف (سنت)',
  dailyWithdrawCapCents: 'الحد الأقصى للسحب كل 24 ساعة (سنت) — صفر يلغي الحد',
  revenueSharePercent: 'نسبة حصة المبدع %',
  supportEmail: 'بريد الدعم',
  vodafoneCashNumber: 'رقم فودافون كاش للاشتراكات',
  instapayHandle: 'حساب إنستاباي (IPA)',
  bankDetails: 'بيانات التحويل البنكي',
  paypalEmail: 'بريد باي بال'
};

export default function AdminSettings() {
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    api<{ items: Row[] }>('/api/admin/settings')
      .then((r) => {
        const map: Record<string, unknown> = {};
        for (const row of r.items) map[row.key] = row.value;
        setValues(map);
      })
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل الإعدادات'))
      .finally(() => setLoading(false));
  }, []);

  async function save(key: string, value: unknown) {
    setBusy(key);
    setMsg(null);
    try {
      await api('/api/admin/settings', { method: 'POST', json: { key, value } });
      setValues((v) => ({ ...v, [key]: value }));
      setMsg(`تم حفظ «${LABELS[key] || key}».`);
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الحفظ');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <AdminHeading title="إعدادات المنصة" subtitle="التحكم في تشغيل الميزات العامة" />
      {msg && <p className="mb-2 text-sm text-gold-300">{msg}</p>}
      <State loading={loading} error={error} />

      {!loading && !error && (
        <div className="grid gap-3 sm:grid-cols-2">
          {BOOLEAN_KEYS.map((key) => (
            <Panel key={key} className="flex items-center justify-between">
              <div>
                <div className="text-sm font-medium">{LABELS[key]}</div>
                <div className="muted text-xs">{key}</div>
              </div>
              <button
                disabled={busy === key}
                onClick={() => save(key, !values[key])}
                className={`relative h-6 w-11 rounded-full transition ${values[key] ? 'bg-gold-500' : 'bg-ink-600'}`}
                aria-label={LABELS[key]}
              >
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${values[key] ? 'left-5' : 'left-0.5'}`} />
              </button>
            </Panel>
          ))}
          {NUMBER_KEYS.map((key) => (
            <Panel key={key}>
              <label className="label">{LABELS[key]}</label>
              <div className="flex gap-2">
                <input
                  className="input"
                  type="number"
                  value={String(values[key] ?? '')}
                  onChange={(e) => setValues((v) => ({ ...v, [key]: Number(e.target.value) }))}
                />
                <button disabled={busy === key} onClick={() => save(key, Number(values[key]))} className="btn btn-gold text-xs">حفظ</button>
              </div>
            </Panel>
          ))}
          {TEXT_KEYS.map((key) => (
            <Panel key={key}>
              <label className="label">{LABELS[key]}</label>
              <div className="flex gap-2">
                <input className="input" value={String(values[key] ?? '')} onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))} />
                <button disabled={busy === key} onClick={() => save(key, String(values[key] ?? ''))} className="btn btn-gold text-xs">حفظ</button>
              </div>
            </Panel>
          ))}
        </div>
      )}

      <p className="muted mt-4 text-xs leading-relaxed">
        السحب يعمل مباشرة بعد حفظ «تفعيل الصرف النقدي».
      </p>
    </div>
  );
}
