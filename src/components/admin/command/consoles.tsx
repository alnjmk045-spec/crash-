'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';
import { useCommand } from './context';
import { RANGE_OPTIONS } from '@/lib/command/range';

/* ------------------------------------------------------------------ shared */

function useConsole<T>(key: string, query = '') {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  const load = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api<T>(`/api/admin/consoles/${key}${query}`)
      .then((r) => {
        if (!alive) return;
        setData(r);
        setError(null);
      })
      .catch((e) => alive && setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل المركز'))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [key, query, nonce]);

  return { data, loading, error, reload: load };
}

export function ConsoleShell({ title, blurb, children, action }: { title: string; blurb: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="heading text-lg">{title}</h2>
          <p className="muted mt-0.5 text-[11px]">{blurb}</p>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

function Panel({ title, children, note }: { title: string; children: React.ReactNode; note?: string }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
      <header className="border-b border-white/[0.06] px-3.5 py-2.5">
        <h3 className="text-sm font-semibold text-white/90">{title}</h3>
      </header>
      <div className="p-3.5">{children}</div>
      {note && <p className="border-t border-white/[0.05] px-3.5 py-2 text-[10px] text-white/35">{note}</p>}
    </section>
  );
}

function Notice({ tone, children }: { tone: 'ok' | 'error' | 'info'; children: React.ReactNode }) {
  const cls =
    tone === 'ok'
      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
      : tone === 'error'
        ? 'border-red-500/30 bg-red-500/10 text-red-200'
        : 'border-white/10 bg-white/[0.04] text-white/70';
  return <p className={`rounded-xl border px-3 py-2 text-[11px] ${cls}`}>{children}</p>;
}

function Loading() {
  return <div className="skeleton h-32 w-full rounded-2xl" />;
}

/* ------------------------------------------------------------------- roles */

type RolesData = {
  staff: {
    userId: string;
    username: string;
    email: string;
    department: string;
    title: string;
    permissions: string[];
    active: boolean;
    totpEnabled: boolean;
    status: string;
    lastActiveAt: string | null;
  }[];
  catalogue: { key: string; label: string }[];
  departments: { key: string; label: string; permissions: string[] }[];
  roleCounts: { role: string; count: number }[];
};

export function RolesConsole() {
  const { data, loading, error, reload } = useConsole<RolesData>('roles');
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ department: string; permissions: string[]; active: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const current = data?.staff.find((s) => s.userId === selected) ?? null;

  function pick(userId: string) {
    const member = data?.staff.find((s) => s.userId === userId);
    setSelected(userId);
    setMessage(null);
    setDraft(member ? { department: member.department, permissions: member.permissions, active: member.active } : null);
  }

  async function save() {
    if (!current || !draft) return;
    setBusy(true);
    setMessage(null);
    try {
      await api('/api/admin/consoles/roles', {
        method: 'POST',
        json: { action: 'update', userId: current.userId, department: draft.department, permissions: draft.permissions, active: draft.active }
      });
      setMessage({ tone: 'ok', text: 'تم الحفظ وتسجيله في سجل العمليات.' });
      reload();
    } catch (e) {
      setMessage({ tone: 'error', text: e instanceof ApiClientError ? e.message : 'فشل الحفظ' });
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loading />;
  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return null;

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Panel title={`الموظفون (${data.staff.length})`} note="الصلاحيات بتتحفظ على حساب الموظف، ومحدش يقدر يعدّل صلاحياته بنفسه.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-start">
            <thead>
              <tr>
                {['الموظف', 'القسم', 'الصلاحيات', '2FA', 'الحالة'].map((h) => (
                  <th key={h} className="border-b border-white/[0.06] px-2 py-2 text-start text-[10px] font-semibold uppercase tracking-wide text-gold-200/60">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.staff.map((s) => (
                <tr
                  key={s.userId}
                  className={`cursor-pointer border-b border-white/[0.03] hover:bg-white/[0.04] ${selected === s.userId ? 'bg-gold-500/10' : ''}`}
                  onClick={() => pick(s.userId)}
                >
                  <td className="px-2 py-2 text-[12px] text-white/85">{s.username}</td>
                  <td className="px-2 py-2 text-[11px] text-white/60">{data.departments.find((d) => d.key === s.department)?.label ?? s.department}</td>
                  <td className="px-2 py-2 text-[11px] text-white/60" dir="ltr">{s.permissions.length}</td>
                  <td className="px-2 py-2 text-[11px]">{s.totpEnabled ? '✅' : <span className="text-red-300">ناقص</span>}</td>
                  <td className="px-2 py-2 text-[11px] text-white/60">{s.active ? 'نشط' : 'موقوف'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="space-y-3">
        {!current || !draft ? (
          <Panel title="اختر موظفًا">
            <p className="text-[11px] text-white/50">اضغط على أي صف لتعديل قسمه وصلاحياته.</p>
          </Panel>
        ) : (
          <Panel title={`صلاحيات ${current.username}`}>
            <label className="label text-[11px]">القسم</label>
            <select
              className="input h-9 text-[12px]"
              value={draft.department}
              onChange={(e) => setDraft({ ...draft, department: e.target.value })}
            >
              {data.departments.map((d) => (
                <option key={d.key} value={d.key}>{d.label}</option>
              ))}
            </select>

            <button
              type="button"
              className="btn btn-ghost mt-2 h-8 w-full text-[11px]"
              onClick={() => {
                const tpl = data.departments.find((d) => d.key === draft.department);
                if (tpl) setDraft({ ...draft, permissions: tpl.permissions });
              }}
            >
              طبّق قالب القسم
            </button>

            <p className="mt-3 mb-1 text-[11px] text-white/50">الصلاحيات ({draft.permissions.length})</p>
            <div className="max-h-64 space-y-1 overflow-y-auto pe-1">
              {data.catalogue.map((p) => {
                const on = draft.permissions.includes(p.key);
                return (
                  <label key={p.key} className="flex items-center gap-2 rounded-lg border border-white/[0.05] px-2 py-1 text-[11px]">
                    <input
                      type="checkbox"
                      className="accent-gold-500"
                      checked={on}
                      onChange={() =>
                        setDraft({
                          ...draft,
                          permissions: on ? draft.permissions.filter((x) => x !== p.key) : [...draft.permissions, p.key]
                        })
                      }
                    />
                    <span className="min-w-0 flex-1 truncate text-white/75">{p.label}</span>
                    <code className="text-[9px] text-white/25" dir="ltr">{p.key}</code>
                  </label>
                );
              })}
            </div>

            <label className="mt-3 flex items-center gap-2 text-[11px] text-white/70">
              <input type="checkbox" className="accent-gold-500" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} />
              الحساب نشط
            </label>

            {message && <div className="mt-2"><Notice tone={message.tone}>{message.text}</Notice></div>}

            <button type="button" className="btn btn-gold mt-3 h-9 w-full text-xs" onClick={save} disabled={busy}>
              {busy ? 'بيتحفظ…' : 'حفظ الصلاحيات'}
            </button>
          </Panel>
        )}

        <Panel title="الأدوار">
          <ul className="space-y-1 text-[11px] text-white/70">
            {data.roleCounts.map((r) => (
              <li key={r.role} className="flex justify-between">
                <span dir="ltr">{r.role}</span>
                <span dir="ltr">{r.count}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[10px] text-white/35">تغيير الدور نفسه (مستخدم/موظف/مالك) من صفحة المستخدمين — عشان مايتغيّرش بالغلط من هنا.</p>
        </Panel>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- flags */

type FlagsData = {
  db: { key: string; label: string; description: string; enabled: boolean; consumer: string }[];
  settings: { key: string; label: string; enabled: boolean; sensitive: boolean; note: string }[];
  env: { key: string; label: string; enabled: boolean; note: string }[];
};

export function FlagsConsole() {
  const { data, loading, error, reload } = useConsole<FlagsData>('flags');
  const [busy, setBusy] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  async function setFlag(scope: 'db' | 'setting', key: string, enabled: boolean, confirm = false) {
    setBusy(`${scope}:${key}`);
    setMessage(null);
    try {
      await api('/api/admin/consoles/flags', { method: 'POST', json: { action: 'set', scope, key, enabled, confirm } });
      setMessage({ tone: 'ok', text: `تم تحديث ${key}.` });
      setConfirming(null);
      reload();
    } catch (e) {
      setMessage({ tone: 'error', text: e instanceof ApiClientError ? e.message : 'فشل التحديث' });
    } finally {
      setBusy(null);
    }
  }

  if (loading) return <Loading />;
  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return null;

  return (
    <div className="space-y-3">
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <Panel title="مفاتيح قاعدة البيانات" note="بتتقرأ وقت كل طلب — مفيش إعادة نشر.">
        <ul className="space-y-2">
          {data.db.map((f) => (
            <li key={f.key} className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.06] px-2.5 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-[12px] text-white/85">{f.label}</p>
                <p className="text-[10px] text-white/40">{f.description}</p>
                <code className="text-[9px] text-white/25" dir="ltr">{f.consumer}</code>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={f.enabled}
                disabled={busy === `db:${f.key}`}
                onClick={() => setFlag('db', f.key, !f.enabled)}
                className={`h-7 w-12 rounded-full border transition ${f.enabled ? 'border-emerald-400/50 bg-emerald-500/25' : 'border-white/15 bg-white/[0.05]'}`}
              >
                <span className={`block h-5 w-5 rounded-full bg-white transition ${f.enabled ? 'translate-x-6' : 'translate-x-1'}`} />
              </button>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="إعدادات المنصة (نفس مفاتيح /admin/settings)" note="مفاتيح حساسة (السحب/الكازينو) للمالك فقط ومحتاجة تأكيد صريح.">
        <ul className="space-y-2">
          {data.settings.map((f) => (
            <li key={f.key} className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.06] px-2.5 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-[12px] text-white/85">{f.label}</p>
                <p className="text-[10px] text-white/40">{f.note}</p>
              </div>
              {confirming === f.key ? (
                <div className="flex items-center gap-1">
                  <button type="button" className="btn btn-danger h-7 px-2 text-[10px]" onClick={() => setFlag('setting', f.key, !f.enabled, true)} disabled={busy === `setting:${f.key}`}>
                    تأكيد {f.enabled ? 'الإيقاف' : 'التشغيل'}
                  </button>
                  <button type="button" className="btn btn-ghost h-7 px-2 text-[10px]" onClick={() => setConfirming(null)}>إلغاء</button>
                </div>
              ) : (
                <button
                  type="button"
                  role="switch"
                  aria-checked={f.enabled}
                  disabled={busy === `setting:${f.key}`}
                  onClick={() => (f.sensitive ? setConfirming(f.key) : setFlag('setting', f.key, !f.enabled))}
                  className={`h-7 w-12 rounded-full border transition ${f.enabled ? 'border-emerald-400/50 bg-emerald-500/25' : 'border-white/15 bg-white/[0.05]'}`}
                >
                  <span className={`block h-5 w-5 rounded-full bg-white transition ${f.enabled ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              )}
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="مفاتيح البيئة (قراءة فقط)">
        <ul className="space-y-2">
          {data.env.map((f) => (
            <li key={f.key} className="flex items-center gap-2 rounded-xl border border-white/[0.06] px-2.5 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-[12px] text-white/85">{f.label}</p>
                <p className="text-[10px] text-white/40">{f.note}</p>
              </div>
              <span className={`rounded-full px-2 py-0.5 text-[10px] ${f.enabled ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/[0.06] text-white/50'}`}>
                {f.enabled ? 'مفعّل' : 'مقفول'}
              </span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------------ backup */

type BackupData = {
  runs: { id: string; kind: string; status: string; tables: number; rows: number; sizeBytes: number; note: string | null; createdAt: string }[];
  latencyMs: number;
  counts: { table: string; rows: number }[];
  capabilities: { name: string; available: boolean; why: string }[];
};

export function BackupConsole() {
  const { data, loading, error, reload } = useConsole<BackupData>('backup');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  async function snapshot() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await api<{ run: BackupData['runs'][number]; snapshot: unknown }>('/api/admin/consoles/backup', { method: 'POST', json: { action: 'snapshot' } });
      const blob = new Blob([JSON.stringify(res.snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fortress-snapshot-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage({ tone: 'ok', text: 'اتعملت اللقطة واتنزّلت، واتسجّلت في السجل.' });
      reload();
    } catch (e) {
      setMessage({ tone: 'error', text: e instanceof ApiClientError ? e.message : 'فشل إنشاء اللقطة' });
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loading />;
  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return null;

  return (
    <div className="space-y-3">
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <Panel
        title="القدرات"
        note="الأزرار الغير متاحة مش موجودة، والسبب مكتوب جنبها."
      >
        <ul className="space-y-2">
          {data.capabilities.map((c) => (
            <li key={c.name} className="rounded-xl border border-white/[0.06] px-2.5 py-2">
              <div className="flex items-center gap-2">
                <span className={`h-1.5 w-1.5 rounded-full ${c.available ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                <p className="text-[12px] text-white/85">{c.name}</p>
                <span className={`ms-auto text-[10px] ${c.available ? 'text-emerald-300' : 'text-amber-300'}`}>{c.available ? 'متاحة' : 'غير متاحة'}</span>
              </div>
              <p className="mt-1 text-[10px] text-white/40">{c.why}</p>
            </li>
          ))}
        </ul>
        <button type="button" className="btn btn-gold mt-3 h-9 w-full text-xs" onClick={snapshot} disabled={busy}>
          {busy ? 'بيتولّد…' : 'إنشاء لقطة وصفية الآن'}
        </button>
      </Panel>

      <Panel title={`سجل النسخ (${data.runs.length})`}>
        {data.runs.length === 0 ? (
          <p className="text-[11px] text-white/45">مفيش أي لقطة مسجّلة لحد الآن.</p>
        ) : (
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr>
                {['التاريخ', 'النوع', 'الجداول', 'الصفوف', 'الحجم'].map((h) => (
                  <th key={h} className="border-b border-white/[0.06] px-2 py-1.5 text-start text-[10px] text-gold-200/60">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.runs.map((r) => (
                <tr key={r.id} className="border-b border-white/[0.03]">
                  <td className="px-2 py-1.5" dir="ltr">{new Date(r.createdAt).toLocaleString('en-GB')}</td>
                  <td className="px-2 py-1.5">{r.kind}</td>
                  <td className="px-2 py-1.5" dir="ltr">{r.tables}</td>
                  <td className="px-2 py-1.5" dir="ltr">{r.rows.toLocaleString('en-US')}</td>
                  <td className="px-2 py-1.5" dir="ltr">{Math.max(1, Math.round(r.sizeBytes / 1024))} KB</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      <Panel title="عدّادات الجداول الآن" note="اللقطة الوصفية بتاخد الأرقام دي بالظبط.">
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {data.counts.map((c) => (
            <div key={c.table} className="flex items-center justify-between rounded-lg border border-white/[0.05] px-2 py-1">
              <span className="text-[10px] text-white/55" dir="ltr">{c.table}</span>
              <span className="text-[11px] tabular-nums text-white/80" dir="ltr">{c.rows < 0 ? '—' : c.rows.toLocaleString('en-US')}</span>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------- maintenance */

type MaintenanceData = {
  maintenanceMode: boolean;
  activeWindow: { id: string; startsAt: string; endsAt: string; note: string | null } | null;
  windows: { id: string; startsAt: string; endsAt: string; scope: string; note: string | null; createdBy: string | null }[];
  now: string;
};

export function MaintenanceConsole() {
  const { data, loading, error, reload } = useConsole<MaintenanceData>('maintenance');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [form, setForm] = useState({ startsAt: '', endsAt: '', note: '' });

  async function post(body: Record<string, unknown>, okText: string) {
    setBusy(true);
    setMessage(null);
    try {
      await api('/api/admin/consoles/maintenance', { method: 'POST', json: body });
      setMessage({ tone: 'ok', text: okText });
      reload();
    } catch (e) {
      setMessage({ tone: 'error', text: e instanceof ApiClientError ? e.message : 'فشلت العملية' });
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loading />;
  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return null;

  return (
    <div className="space-y-3">
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <Panel title="وضع الصيانة" note="لما يتفعّل، المستخدمون بيشوفوا لافتة الصيانة أعلى المنصة.">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[12px] text-white/85">{data.maintenanceMode ? 'مفعّل الآن' : 'مغلق'}</p>
            <p className="text-[10px] text-white/40">
              {data.activeWindow ? `فيه نافذة نشطة لحد ${new Date(data.activeWindow.endsAt).toLocaleString('en-GB')}` : 'مفيش نافذة نشطة'}
            </p>
          </div>
          <button
            type="button"
            className={`btn h-9 px-3 text-xs ${data.maintenanceMode ? 'btn-danger' : 'btn-gold'}`}
            disabled={busy}
            onClick={() => post({ action: 'toggle', enabled: !data.maintenanceMode }, data.maintenanceMode ? 'اتقفل وضع الصيانة.' : 'اتفعّل وضع الصيانة.')}
          >
            {data.maintenanceMode ? 'إيقاف الصيانة' : 'تفعيل الصيانة'}
          </button>
        </div>
      </Panel>

      <Panel title="جدولة نافذة صيانة">
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <label className="label text-[11px]">البداية</label>
            <input className="input h-9 text-[12px]" type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} />
          </div>
          <div>
            <label className="label text-[11px]">النهاية</label>
            <input className="input h-9 text-[12px]" type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} />
          </div>
        </div>
        <label className="label mt-2 text-[11px]">ملاحظة (اختياري)</label>
        <input className="input h-9 text-[12px]" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={200} />
        <button
          type="button"
          className="btn btn-gold mt-3 h-9 w-full text-xs"
          disabled={busy || !form.startsAt || !form.endsAt}
          onClick={() =>
            post(
              { action: 'schedule', startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString(), note: form.note || undefined },
              'اتجدولت النافذة.'
            )
          }
        >
          جدولة
        </button>
        <p className="mt-2 text-[10px] text-white/35">التوقيت بتوقيت جهازك، وبيتخزن UTC.</p>
      </Panel>

      <Panel title={`النوافذ (${data.windows.length})`}>
        {data.windows.length === 0 ? (
          <p className="text-[11px] text-white/45">مفيش نوافذ مجدولة.</p>
        ) : (
          <ul className="space-y-1.5">
            {data.windows.map((w) => {
              const future = new Date(w.startsAt) > new Date(data.now);
              return (
                <li key={w.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.06] px-2.5 py-2 text-[11px]">
                  <span dir="ltr">{new Date(w.startsAt).toLocaleString('en-GB')}</span>
                  <span className="text-white/30">→</span>
                  <span dir="ltr">{new Date(w.endsAt).toLocaleString('en-GB')}</span>
                  {w.note && <span className="text-white/45">· {w.note}</span>}
                  {future && (
                    <button type="button" className="btn btn-ghost ms-auto h-7 px-2 text-[10px]" disabled={busy} onClick={() => post({ action: 'cancel', id: w.id }, 'اتلغت النافذة.')}>
                      إلغاء
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------ integrations */

type IntegrationsData = { items: { name: string; configured: boolean; evidence: string; link: string; note: string }[] };

export function IntegrationsConsole() {
  const { data, loading, error } = useConsole<IntegrationsData>('integrations');
  if (loading) return <Loading />;
  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return null;

  return (
    <Panel title={`التكاملات (${data.items.length})`} note="الحالة من متغيرات البيئة وقاعدة البيانات — مفيش حالة مزخرفة.">
      <ul className="space-y-2">
        {data.items.map((i) => (
          <li key={i.name} className="rounded-xl border border-white/[0.06] px-2.5 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`h-1.5 w-1.5 rounded-full ${i.configured ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              <p className="text-[12px] text-white/85">{i.name}</p>
              <span className={`ms-auto rounded-full px-2 py-0.5 text-[10px] ${i.configured ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                {i.configured ? 'مُعد' : 'ناقص إعداد'}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-white/40">
              <span dir="ltr">{i.evidence}</span>
              <span>· {i.note}</span>
              <Link href={i.link} className="ms-auto text-gold-300/80 hover:text-gold-200">افتح</Link>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/* ------------------------------------------------------------------- fraud */

type FraudData = {
  enabled: boolean;
  note: string;
  labels?: Record<string, string>;
  signals: { kind: string; subjectId: string; subjectLabel: string; count: number; detail: Record<string, string | number>; score: number; status: string }[];
};

export function FraudConsole() {
  const { data, loading, error, reload } = useConsole<FraudData>('fraud');
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  async function decide(kind: string, subjectId: string, action: 'dismiss' | 'confirm' | 'reopen') {
    setBusy(`${kind}:${subjectId}`);
    setMessage(null);
    try {
      await api('/api/admin/consoles/fraud', { method: 'POST', json: { action, kind, subjectId } });
      setMessage({ tone: 'ok', text: action === 'dismiss' ? 'اتسجّل التجاهل.' : action === 'confirm' ? 'اتسجّل التأكيد.' : 'اتفتحت تاني.' });
      reload();
    } catch (e) {
      setMessage({ tone: 'error', text: e instanceof ApiClientError ? e.message : 'فشل التسجيل' });
    } finally {
      setBusy(null);
    }
  }

  if (loading) return <Loading />;
  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return null;

  return (
    <div className="space-y-3">
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      {!data.enabled ? (
        <Notice tone="info">{data.note}</Notice>
      ) : (
        <Panel title={`الإشارات (${data.signals.length})`} note={data.note}>
          {data.signals.length === 0 ? (
            <p className="text-[11px] text-white/45">مفيش إشارات فوق الحدود حاليًا.</p>
          ) : (
            <ul className="space-y-2">
              {data.signals.map((s) => (
                <li key={`${s.kind}:${s.subjectId}`} className="rounded-xl border border-white/[0.06] px-2.5 py-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] ${s.score >= 70 ? 'bg-red-500/15 text-red-300' : s.score >= 50 ? 'bg-amber-500/15 text-amber-300' : 'bg-white/[0.06] text-white/60'}`}>
                      {s.score}
                    </span>
                    <p className="text-[12px] text-white/85">{data.labels?.[s.kind] ?? s.kind}</p>
                    <span className="text-[11px] text-gold-200/80" dir="ltr">{s.subjectLabel}</span>
                    <span className="ms-auto text-[10px] text-white/35">{s.status === 'OPEN' ? 'مفتوح' : s.status === 'DISMISSED' ? 'متجاهل' : 'مؤكد'}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-2 text-[10px] text-white/45">
                    {Object.entries(s.detail).map(([k, v]) => (
                      <span key={k}>{k}: <span dir="ltr">{String(v)}</span></span>
                    ))}
                  </div>
                  <div className="mt-1.5 flex gap-1">
                    {s.status !== 'CONFIRMED' && (
                      <button type="button" className="btn btn-ghost h-7 px-2 text-[10px]" disabled={busy === `${s.kind}:${s.subjectId}`} onClick={() => decide(s.kind, s.subjectId, 'confirm')}>
                        تأكيد
                      </button>
                    )}
                    {s.status !== 'DISMISSED' && (
                      <button type="button" className="btn btn-ghost h-7 px-2 text-[10px]" disabled={busy === `${s.kind}:${s.subjectId}`} onClick={() => decide(s.kind, s.subjectId, 'dismiss')}>
                        تجاهل
                      </button>
                    )}
                    {s.status !== 'OPEN' && (
                      <button type="button" className="btn btn-ghost h-7 px-2 text-[10px]" disabled={busy === `${s.kind}:${s.subjectId}`} onClick={() => decide(s.kind, s.subjectId, 'reopen')}>
                        إعادة فتح
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- reports */

type ReportsData = {
  datasets: { key: string; ar: string; dimensions: { key: string; label: string }[] }[];
  result: { dataset: string; dimension: string; columns: { key: string; label: string }[]; rows: Record<string, string | number | null>[] } | null;
  range?: { key: string; label: string };
};

export function ReportsConsole() {
  const { range } = useCommand();
  const [dataset, setDataset] = useState('users');
  const [dimension, setDimension] = useState('day');
  const [applied, setApplied] = useState({ dataset: 'users', dimension: 'day' });
  const query = `?dataset=${applied.dataset}&dimension=${applied.dimension}&range=${range}`;
  const { data, loading, error } = useConsole<ReportsData>('reports', query);

  const current = data?.datasets.find((d) => d.key === dataset);

  return (
    <div className="space-y-3">
      <Panel title="بناء تقرير">
        <div className="grid gap-2 sm:grid-cols-3">
          <div>
            <label className="label text-[11px]">مجموعة البيانات</label>
            <select
              className="input h-9 text-[12px]"
              value={dataset}
              onChange={(e) => {
                const next = e.target.value;
                setDataset(next);
                const ds = data?.datasets.find((d) => d.key === next);
                setDimension(ds?.dimensions[0]?.key ?? 'day');
              }}
            >
              {(data?.datasets ?? []).map((d) => (
                <option key={d.key} value={d.key}>{d.ar}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label text-[11px]">التجميع</label>
            <select className="input h-9 text-[12px]" value={dimension} onChange={(e) => setDimension(e.target.value)}>
              {(current?.dimensions ?? []).map((d) => (
                <option key={d.key} value={d.key}>{d.label}</option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <button type="button" className="btn btn-gold h-9 flex-1 text-xs" onClick={() => setApplied({ dataset, dimension })}>
              تشغيل
            </button>
            <Link
              className="btn btn-ghost h-9 px-3 text-[11px]"
              href={`/api/admin/consoles/reports?dataset=${applied.dataset}&dimension=${applied.dimension}&range=${range}&download=csv`}
              prefetch={false}
            >
              CSV
            </Link>
          </div>
        </div>
        <p className="mt-2 text-[10px] text-white/35">
          النافذة: {RANGE_OPTIONS.find((r) => r.key === range)?.ar} — بتتغيّر من شريط مركز القيادة فوق.
        </p>
      </Panel>

      {loading && <Loading />}
      {error && <Notice tone="error">{error}</Notice>}
      {data?.result && !loading && (
        <Panel title={`النتيجة (${data.result.rows.length})`}>
          <div className="max-h-[420px] overflow-auto">
            <table className="w-full min-w-[420px] border-collapse text-[11px]">
              <thead>
                <tr>
                  {data.result.columns.map((c) => (
                    <th key={c.key} className="sticky top-0 border-b border-white/[0.06] bg-ink-900/95 px-2 py-1.5 text-start text-[10px] text-gold-200/60">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.result.rows.map((r, i) => (
                  <tr key={i} className="border-b border-white/[0.03]">
                    {data.result!.columns.map((c) => (
                      <td key={c.key} className="px-2 py-1.5 text-white/80" dir={c.key === 'dim' ? undefined : 'ltr'}>
                        {r[c.key] ?? '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
  );
}
