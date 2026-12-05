'use client';

import { useEffect, useState } from 'react';
import { AdminHeading, Badge, Panel, State, useAdminData } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';

type Tokens = {
  primary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  radius: number;
  logoUrl: string;
  heroTitle: string;
  heroSubtitle: string;
};

type Payload = { canWrite: boolean; tokens: Tokens; defaults: Tokens };

const COLORS: { key: keyof Tokens; label: string }[] = [
  { key: 'primary', label: 'اللون الأساسي' },
  { key: 'accent', label: 'اللون المميّز' },
  { key: 'background', label: 'الخلفية' },
  { key: 'surface', label: 'الأسطح والكروت' },
  { key: 'text', label: 'لون النص' }
];

/**
 * FORTRESS DESIGN STUDIO: brand tokens, validated on the server and applied by
 * the layout provider the lead wires. The preview here uses the same values.
 */
export default function AdminDesignPage() {
  const { data, loading, error, reload } = useAdminData<Payload>('/api/admin/design');
  const [tokens, setTokens] = useState<Tokens | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (data) setTokens(data.tokens);
  }, [data]);

  async function save() {
    if (!tokens) return;
    setBusy(true);
    setMsg(null);
    try {
      await api('/api/admin/design', { method: 'POST', json: { tokens } });
      setMsg('تم حفظ الهوية. الواجهة هتستخدمها من أول تحميل جديد.');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الحفظ');
    } finally {
      setBusy(false);
    }
  }

  const dirty = Boolean(data && tokens && JSON.stringify(tokens) !== JSON.stringify(data.tokens));

  return (
    <div className="space-y-4">
      <AdminHeading
        title="DESIGN STUDIO — هوية المنصة"
        subtitle="الألوان والزوايا والشعار ونصوص الواجهة، بتُحفظ كـ tokens ويقراها القالب"
        action={
          data?.canWrite ? (
            <div className="flex gap-2">
              <button
                type="button"
                className="btn btn-ghost h-9 px-3 text-xs"
                disabled={busy || !data}
                onClick={() => data && setTokens(data.defaults)}
              >
                القيم الافتراضية
              </button>
              <button type="button" className="btn btn-gold h-9 px-3 text-xs" disabled={!dirty || busy} onClick={save}>
                {busy ? 'جارٍ الحفظ…' : 'حفظ'}
              </button>
            </div>
          ) : (
            <Badge tone="amber">عرض فقط — محتاج صلاحية تعديل الإعدادات</Badge>
          )
        }
      />

      {msg && <p className="text-sm text-gold-300">{msg}</p>}

      <State loading={loading} error={error} empty={!loading && !error && !tokens} />

      {tokens && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Panel>
            <h3 className="mb-3 text-sm font-semibold text-white/80">الألوان</h3>
            <div className="space-y-2">
              {COLORS.map((c) => (
                <div key={c.key} className="flex items-center justify-between gap-3">
                  <label className="text-xs text-white/60" htmlFor={`c-${c.key}`}>{c.label}</label>
                  <div className="flex items-center gap-2">
                    <input
                      id={`c-${c.key}`}
                      type="color"
                      className="h-8 w-12 cursor-pointer rounded border border-white/10 bg-transparent"
                      value={String(tokens[c.key])}
                      disabled={!data?.canWrite}
                      onChange={(e) => setTokens({ ...tokens, [c.key]: e.target.value })}
                    />
                    <input
                      className="input h-8 w-28 font-mono text-[11px]"
                      dir="ltr"
                      value={String(tokens[c.key])}
                      disabled={!data?.canWrite}
                      onChange={(e) => setTokens({ ...tokens, [c.key]: e.target.value })}
                      aria-label={`${c.label} كود`}
                    />
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between gap-3 pt-1">
                <label className="text-xs text-white/60" htmlFor="radius">استدارة الزوايا</label>
                <div className="flex items-center gap-2">
                  <input
                    id="radius"
                    type="range"
                    min={0}
                    max={40}
                    value={tokens.radius}
                    disabled={!data?.canWrite}
                    onChange={(e) => setTokens({ ...tokens, radius: Number(e.target.value) })}
                  />
                  <span className="w-10 text-xs text-white/60" dir="ltr">{tokens.radius}px</span>
                </div>
              </div>
            </div>

            <h3 className="mb-2 mt-4 text-sm font-semibold text-white/80">الشعار والنصوص</h3>
            <div className="space-y-2">
              <input
                className="input text-sm"
                dir="ltr"
                placeholder="https://… أو /logo.svg"
                value={tokens.logoUrl}
                disabled={!data?.canWrite}
                onChange={(e) => setTokens({ ...tokens, logoUrl: e.target.value })}
                aria-label="رابط الشعار"
              />
              <input
                className="input text-sm"
                placeholder="عنوان الواجهة (اختياري)"
                value={tokens.heroTitle}
                disabled={!data?.canWrite}
                onChange={(e) => setTokens({ ...tokens, heroTitle: e.target.value })}
                aria-label="عنوان الواجهة"
              />
              <input
                className="input text-sm"
                placeholder="سطر تحت العنوان (اختياري)"
                value={tokens.heroSubtitle}
                disabled={!data?.canWrite}
                onChange={(e) => setTokens({ ...tokens, heroSubtitle: e.target.value })}
                aria-label="سطر تحت العنوان"
              />
            </div>
            <p className="mt-2 text-[11px] text-white/40">الألوان لازم تكون HEX سداسي (#RRGGBB). أي قيمة غير صالحة بترجع للافتراضي على السيرفر.</p>
          </Panel>

          <Panel>
            <h3 className="mb-3 text-sm font-semibold text-white/80">معاينة حيّة</h3>
            <div
              className="overflow-hidden border"
              style={{
                background: tokens.background,
                color: tokens.text,
                borderColor: tokens.primary,
                borderRadius: tokens.radius
              }}
            >
              <div className="flex items-center justify-between px-4 py-3" style={{ background: tokens.surface, borderRadius: `${tokens.radius}px ${tokens.radius}px 0 0` }}>
                <span className="flex items-center gap-2 text-sm font-bold">
                  {tokens.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={tokens.logoUrl} alt="الشعار" className="h-6 w-6 rounded object-contain" />
                  ) : (
                    <span aria-hidden="true" style={{ color: tokens.accent }}>◆</span>
                  )}
                  FORTRESS
                </span>
                <span className="rounded-full px-2 py-0.5 text-[10px]" style={{ background: tokens.primary, color: tokens.background }}>جديد</span>
              </div>
              <div className="space-y-2 p-4">
                <p className="text-lg font-bold" style={{ color: tokens.accent }}>{tokens.heroTitle || 'عنوان الواجهة'}</p>
                <p className="text-xs opacity-70">{tokens.heroSubtitle || 'سطر توضيحي تحت العنوان'}</p>
                <div className="flex gap-2 pt-1">
                  <span className="rounded px-3 py-1.5 text-xs font-semibold" style={{ background: tokens.primary, color: tokens.background, borderRadius: tokens.radius / 2 }}>زر أساسي</span>
                  <span className="border px-3 py-1.5 text-xs" style={{ borderColor: tokens.accent, color: tokens.accent, borderRadius: tokens.radius / 2 }}>زر ثانوي</span>
                </div>
              </div>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-white/40">
              دي معاينة بالـ tokens نفسها. التطبيق الفعلي بيقراها من جدول الإعدادات تحت design.tokens، وكل حفظ بيتسجل في سجل العمليات.
            </p>
          </Panel>
        </div>
      )}
    </div>
  );
}
