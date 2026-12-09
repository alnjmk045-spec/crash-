'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AdminHeading, Badge, Panel, State, Td, Th, useAdminData } from '@/components/admin/AdminUI';
import { api, ApiClientError, ago } from '@/lib/client';

type Row = { key: string; value: unknown; updatedAt: string; updatedBy: string | null };

type Payload = {
  canWrite: boolean;
  rows: Row[];
  effective: Record<string, unknown>;
  known: string[];
};

/** Parse the textarea as JSON; a bare word is treated as a string. */
function parseValue(text: string): unknown {
  const trimmed = text.trim();
  if (trimmed === '') return '';
  try {
    return JSON.parse(trimmed);
  } catch {
    return text;
  }
}

/**
 * Global configuration: every Setting row plus the effective value after
 * defaults are merged. Writes go through /api/admin/config, which validates the
 * key, caps the value size, and writes an audit entry for each change.
 */
export default function AdminConfigPage() {
  const { data, loading, error, reload } = useAdminData<Payload>('/api/admin/config');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function save(key: string, raw: string) {
    setBusy(key);
    setMsg(null);
    try {
      await api('/api/admin/config', { method: 'POST', json: { key, value: parseValue(raw) } });
      setMsg(`تم حفظ «${key}».`);
      setDrafts((d) => {
        const next = { ...d };
        delete next[key];
        return next;
      });
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الحفظ');
    } finally {
      setBusy(null);
    }
  }

  const rows = data?.rows ?? [];

  return (
    <div className="space-y-4">
      <AdminHeading
        title="الإعدادات العامة"
        subtitle="كل صف في جدول الإعدادات، والقيمة الفعلية بعد دمج القيم الافتراضية"
        action={<Link href="/admin/settings" className="btn-outline text-xs">إعدادات المنصة</Link>}
      />

      {msg && <p className="text-sm text-gold-300">{msg}</p>}

      <State loading={loading} error={error} />

      {data && (
        <>
          <Panel>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white/80">المفاتيح المخزّنة ({rows.length})</h3>
              {!data.canWrite && <Badge tone="amber">عرض فقط — محتاج صلاحية تعديل الإعدادات</Badge>}
            </div>
            {rows.length === 0 ? (
              <p className="py-4 text-center text-xs text-white/40">مفيش مفاتيح مخزّنة؛ القيم الافتراضية شغالة.</p>
            ) : (
              <table className="w-full border-collapse">
                <thead><tr><Th>المفتاح</Th><Th>القيمة</Th><Th>آخر تعديل</Th><Th>بواسطة</Th>{data.canWrite && <Th>حفظ</Th>}</tr></thead>
                <tbody>
                  {rows.map((r) => {
                    const current = JSON.stringify(r.value ?? null);
                    const draft = drafts[r.key] ?? current;
                    const dirty = draft !== current;
                    return (
                      <tr key={r.key} className="border-t border-white/[0.06] align-top">
                        <Td>
                          <span className="font-mono text-[11px] text-gold-200/80" dir="ltr">{r.key}</span>
                          {data.known.includes(r.key) && <Badge tone="muted">معروف</Badge>}
                        </Td>
                        <Td>
                          {data.canWrite ? (
                            <textarea
                              className="input min-h-[38px] w-[320px] font-mono text-[11px]"
                              dir="ltr"
                              value={draft}
                              onChange={(e) => setDrafts((d) => ({ ...d, [r.key]: e.target.value }))}
                              aria-label={`قيمة ${r.key}`}
                            />
                          ) : (
                            <span className="font-mono text-[11px] text-white/60" dir="ltr">{current}</span>
                          )}
                        </Td>
                        <Td className="text-xs text-white/45">{ago(r.updatedAt)}</Td>
                        <Td className="text-xs text-white/45">{r.updatedBy ?? '—'}</Td>
                        {data.canWrite && (
                          <Td>
                            <button
                              type="button"
                              className="btn btn-ghost h-8 px-2.5 text-[11px]"
                              disabled={!dirty || busy === r.key}
                              onClick={() => save(r.key, draft)}
                            >
                              {busy === r.key ? '…' : 'حفظ'}
                            </button>
                          </Td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Panel>

          {data.canWrite && (
            <Panel>
              <h3 className="mb-2 text-sm font-semibold text-white/80">إضافة أو تعديل مفتاح</h3>
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-[200px] flex-1">
                  <label className="label text-[11px]">المفتاح</label>
                  <input className="input font-mono text-sm" dir="ltr" placeholder="rewardConfig" value={newKey} onChange={(e) => setNewKey(e.target.value)} />
                </div>
                <div className="min-w-[240px] flex-[2]">
                  <label className="label text-[11px]">القيمة (JSON أو نص)</label>
                  <input className="input font-mono text-sm" dir="ltr" placeholder='{"points": 5}' value={newValue} onChange={(e) => setNewValue(e.target.value)} />
                </div>
                <button
                  type="button"
                  className="btn btn-gold h-10 px-4 text-xs"
                  disabled={busy === newKey || newKey.trim().length < 2}
                  onClick={async () => {
                    await save(newKey.trim(), newValue);
                    setNewKey('');
                    setNewValue('');
                  }}
                >
                  حفظ
                </button>
              </div>
              <p className="mt-2 text-[11px] text-white/40">المفتاح لازم يبدأ بحرف، حروف وأرقام ونقطة وشُرطة سفلية بس، والحد 8 كيلوبايت للقيمة.</p>
            </Panel>
          )}

          <Panel>
            <h3 className="mb-2 text-sm font-semibold text-white/80">القيم الفعلية اللي التطبيق بيقراها</h3>
            <pre className="max-h-[320px] overflow-auto rounded-xl bg-black/40 p-3 text-[11px] text-white/60" dir="ltr">
              {JSON.stringify(data.effective, null, 2)}
            </pre>
            <p className="mt-2 text-[11px] text-white/40">دي نتيجة دمج القيم الافتراضية مع المخزّن؛ لو مفتاح مش موجود في الجدول بياخد القيمة الافتراضية.</p>
          </Panel>
        </>
      )}
    </div>
  );
}
