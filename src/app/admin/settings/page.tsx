'use client';

import { useEffect, useState } from 'react';
import { AdminHeading, Panel, State } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';

type Row = { key: string; value: unknown };

const BOOLEAN_KEYS = ['maintenanceMode', 'registrationOpen', 'adsEnabled', 'gamesEnabled', 'casinoEnabled', 'uploadsEnabled', 'payoutsEnabled', 'wheelEnabled'];
const NUMBER_KEYS = ['minPayoutCents', 'dailyWithdrawCapCents', 'revenueSharePercent', 'videoApprovalPoints'];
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
  paypalEmail: 'بريد باي بال',
  wheelEnabled: 'عجلة اليوم — الجوايز بتتضاف لرصيد المكافآت ومش فلوس',
  videoApprovalPoints: 'نقاط الفيديو بعد موافقة المراجع'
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
          <WheelTable
            tiers={(values.wheelTiers as TierRow[] | undefined) ?? []}
            bonuses={(values.streakBonuses as BonusRow[] | undefined) ?? []}
            busy={busy}
            onChange={(patch) => setValues((v) => ({ ...v, ...patch }))}
            onSave={(key, value) => save(key, value)}
          />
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

type TierRow = { label: string; points: number; weight: number };
type BonusRow = { day: number; points: number };

/**
 * The wheel's numbers, edited where the rest of the platform is edited.
 *
 * The wheel ships with the switch off and no tiers, so nothing pays a number
 * nobody chose. Setting the table here is the whole of turning it on: no code
 * change, no deploy. A tier is what a spin can pay and how often, a milestone is
 * what a streak day adds.
 */
function WheelTable({
  tiers,
  bonuses,
  busy,
  onChange,
  onSave
}: {
  tiers: TierRow[];
  bonuses: BonusRow[];
  busy: string | null;
  onChange: (patch: Record<string, unknown>) => void;
  onSave: (key: string, value: unknown) => void;
}) {
  const totalWeight = tiers.reduce((n, t) => n + (Number(t.weight) || 0), 0);
  const ev = totalWeight > 0 ? tiers.reduce((n, t) => n + (Number(t.points) || 0) * (Number(t.weight) || 0), 0) / totalWeight : 0;

  const setTier = (i: number, patch: Partial<TierRow>) =>
    onChange({ wheelTiers: tiers.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
  const setBonus = (i: number, patch: Partial<BonusRow>) =>
    onChange({ streakBonuses: bonuses.map((b, j) => (j === i ? { ...b, ...patch } : b)) });

  return (
    <Panel className="sm:col-span-2">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <div className="text-sm font-medium">جدول جوائز العجلة</div>
          <div className="muted text-xs">
            متوسط اللفة {ev.toFixed(1)} نقطة · مجموع الأوزان {totalWeight}
          </div>
        </div>
        <button disabled={busy === 'wheelTiers'} onClick={() => onSave('wheelTiers', tiers)} className="btn btn-gold text-xs">
          حفظ الجدول
        </button>
      </div>

      <div className="space-y-1.5">
        {tiers.map((t, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              className="input h-9 w-20 text-xs"
              type="number"
              value={t.points}
              onChange={(e) => setTier(i, { points: Number(e.target.value) })}
              aria-label={`نقاط الجايزة ${i + 1}`}
            />
            <span className="text-[11px] text-white/40">نقطة</span>
            <input
              className="input h-9 w-20 text-xs"
              type="number"
              value={t.weight}
              onChange={(e) => setTier(i, { weight: Number(e.target.value) })}
              aria-label={`وزن الجايزة ${i + 1}`}
            />
            <span className="text-[11px] text-white/40">وزن</span>
            <button
              className="btn btn-ghost h-9 px-2 text-xs"
              onClick={() => onChange({ wheelTiers: tiers.filter((_, j) => j !== i) })}
              aria-label="حذف الجايزة"
            >
              حذف
            </button>
          </div>
        ))}
        <button
          className="btn btn-ghost h-9 text-xs"
          onClick={() => onChange({ wheelTiers: [...tiers, { label: '', points: 0, weight: 1 }] })}
        >
          + جايزة
        </button>
      </div>

      <div className="mt-4 mb-2 flex items-center justify-between">
        <div className="text-sm font-medium">بونص الأيام المتتالية</div>
        <button disabled={busy === 'streakBonuses'} onClick={() => onSave('streakBonuses', bonuses)} className="btn btn-gold text-xs">
          حفظ البونص
        </button>
      </div>
      <div className="space-y-1.5">
        {bonuses.map((b, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              className="input h-9 w-20 text-xs"
              type="number"
              value={b.day}
              onChange={(e) => setBonus(i, { day: Number(e.target.value) })}
              aria-label={`اليوم ${i + 1}`}
            />
            <span className="text-[11px] text-white/40">يوم متتالي</span>
            <input
              className="input h-9 w-20 text-xs"
              type="number"
              value={b.points}
              onChange={(e) => setBonus(i, { points: Number(e.target.value) })}
              aria-label={`بونص اليوم ${i + 1}`}
            />
            <span className="text-[11px] text-white/40">نقطة</span>
            <button
              className="btn btn-ghost h-9 px-2 text-xs"
              onClick={() => onChange({ streakBonuses: bonuses.filter((_, j) => j !== i) })}
              aria-label="حذف البونص"
            >
              حذف
            </button>
          </div>
        ))}
        <button
          className="btn btn-ghost h-9 text-xs"
          onClick={() => onChange({ streakBonuses: [...bonuses, { day: 1, points: 0 }] })}
        >
          + بونص
        </button>
      </div>
      <p className="muted mt-3 text-[11px] leading-relaxed">
        العجلة بتفتح لما المفتاح يكون مفتوح وفيه جايزة واحدة على الأقل. الجوايز بتتضاف لرصيد المكافآت، مش للنقاط القابلة للصرف.
      </p>
    </Panel>
  );
}
