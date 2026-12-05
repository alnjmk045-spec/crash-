'use client';

import { useState } from 'react';
import { AdminHeading, Badge, Panel, State, Td, Th, useAdminData } from '@/components/admin/AdminUI';
import { api, ApiClientError, ago, fmt } from '@/lib/client';

type Achievement = {
  id: string;
  code: string;
  titleAr: string;
  titleEn: string;
  description: string;
  icon: string;
  points: number;
  threshold: number;
  gameId: string | null;
  gameName: string | null;
  awarded: number;
};

type Payload = {
  canManage: boolean;
  achievements: Achievement[];
  totals: { achievements: number; awards: number; holders: number; games: number };
  recent: { id: string; username: string; title: string; icon: string; unlockedAt: string }[];
  games: { id: string; titleAr: string }[];
};

const EMPTY = { id: '', code: '', titleAr: '', titleEn: '', description: '', icon: '🏆', points: 5, threshold: 0, gameId: '' };

/** FORTRESS LEGENDS: the achievement catalogue behind the badges users earn. */
export default function AdminLegendsPage() {
  const { data, loading, error, reload } = useAdminData<Payload>('/api/admin/legends');
  const [form, setForm] = useState({ ...EMPTY });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      await api('/api/admin/legends', {
        method: 'POST',
        json: {
          id: form.id || undefined,
          code: form.code,
          titleAr: form.titleAr,
          titleEn: form.titleEn,
          description: form.description,
          icon: form.icon,
          points: Number(form.points),
          threshold: Number(form.threshold),
          gameId: form.gameId || null
        }
      });
      setMsg(form.id ? 'تم تحديث الإنجاز.' : 'تم إنشاء الإنجاز.');
      setForm({ ...EMPTY });
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الحفظ');
    } finally {
      setBusy(false);
    }
  }

  function edit(a: Achievement) {
    setForm({
      id: a.id,
      code: a.code,
      titleAr: a.titleAr,
      titleEn: a.titleEn,
      description: a.description,
      icon: a.icon,
      points: a.points,
      threshold: a.threshold,
      gameId: a.gameId ?? ''
    });
    setMsg(null);
  }

  return (
    <div className="space-y-4">
      <AdminHeading title="LEGENDS — الإنجازات والأوسمة" subtitle="كتالوج الأوسمة اللي الألعاب بتمنحها، وكل وسام كام واحد خده" />

      {msg && <p className="text-sm text-gold-300">{msg}</p>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'إنجازات', value: fmt(data?.totals.achievements ?? 0), hint: 'في الكتالوج' },
          { label: 'أوسمة ممنوحة', value: fmt(data?.totals.awards ?? 0), hint: 'إجمالي مرات الفتح' },
          { label: 'مستخدمون عندهم وسام', value: fmt(data?.totals.holders ?? 0), hint: 'على الأقل وسام واحد' },
          { label: 'ألعاب مربوطة', value: fmt(data?.totals.games ?? 0), hint: 'ألعاب متاحة للربط' }
        ].map((k) => (
          <Panel key={k.label} className="p-3.5">
            <p className="text-[11px] text-white/45">{k.label}</p>
            <p className="mt-1 text-2xl font-bold text-gold-300" dir="ltr">{k.value}</p>
            <p className="mt-0.5 text-[10px] text-white/35">{k.hint}</p>
          </Panel>
        ))}
      </div>

      <State loading={loading} error={error} empty={!loading && !error && !data?.achievements.length} />

      {data && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Panel>
            <h3 className="mb-2 text-sm font-semibold text-white/80">الكتالوج</h3>
            <table className="w-full border-collapse">
              <thead>
                <tr><Th>الوسام</Th><Th>الكود</Th><Th>اللعبة</Th><Th>الشرط</Th><Th>نقاط</Th><Th>ممنوح</Th>{data.canManage && <Th>تعديل</Th>}</tr>
              </thead>
              <tbody>
                {data.achievements.map((a) => (
                  <tr key={a.id} className="border-t border-white/[0.06]">
                    <Td>
                      <span className="me-1" aria-hidden="true">{a.icon}</span>
                      <span className="font-medium">{a.titleAr}</span>
                      <span className="ms-1 text-[11px] text-white/35">{a.titleEn}</span>
                    </Td>
                    <Td><span className="font-mono text-[11px] text-white/45" dir="ltr">{a.code}</span></Td>
                    <Td className="text-xs text-white/60">{a.gameName ?? 'كل الألعاب'}</Td>
                    <Td className="text-xs text-white/60"><span dir="ltr">{fmt(a.threshold)}</span></Td>
                    <Td className="text-gold-300"><span dir="ltr">{fmt(a.points)}</span></Td>
                    <Td>{fmt(a.awarded)}</Td>
                    {data.canManage && (
                      <Td>
                        <button type="button" className="btn btn-ghost h-8 px-2.5 text-[11px]" onClick={() => edit(a)}>تعديل</button>
                      </Td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[11px] leading-relaxed text-white/40">
              مفيش حذف من هنا عن قصد: حذف وسام بيمسح كل الأوسمة اللي المستخدمين كسبوها. لو وسام مش عايزه، عدّل شرطه أو سيببه.
            </p>
          </Panel>

          <div className="space-y-4">
            {data.canManage && (
              <Panel>
                <h3 className="mb-2 text-sm font-semibold text-white/80">{form.id ? 'تعديل وسام' : 'وسام جديد'}</h3>
                <div className="space-y-2">
                  <input className="input text-sm" placeholder="الكود (small, a-z0-9._-)" dir="ltr" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
                  <input className="input text-sm" placeholder="الاسم بالعربي" value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} />
                  <input className="input text-sm" placeholder="الاسم بالإنجليزي" dir="ltr" value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} />
                  <input className="input text-sm" placeholder="الوصف" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                  <div className="grid grid-cols-3 gap-2">
                    <input className="input text-sm text-center" placeholder="أيقونة" value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} aria-label="أيقونة" />
                    <input className="input text-sm" type="number" placeholder="نقاط" value={form.points} onChange={(e) => setForm({ ...form, points: Number(e.target.value) })} aria-label="نقاط" />
                    <input className="input text-sm" type="number" placeholder="الشرط" value={form.threshold} onChange={(e) => setForm({ ...form, threshold: Number(e.target.value) })} aria-label="الشرط" />
                  </div>
                  <select className="input text-sm" value={form.gameId} onChange={(e) => setForm({ ...form, gameId: e.target.value })} aria-label="اللعبة">
                    <option value="">كل الألعاب</option>
                    {data.games.map((g) => (
                      <option key={g.id} value={g.id}>{g.titleAr}</option>
                    ))}
                  </select>
                  <div className="flex gap-2">
                    <button type="button" className="btn btn-gold flex-1 text-sm" disabled={busy || form.code.length < 2 || form.titleAr.length < 2} onClick={save}>
                      {busy ? '…' : form.id ? 'حفظ التعديل' : 'إنشاء'}
                    </button>
                    {form.id && (
                      <button type="button" className="btn btn-ghost text-sm" onClick={() => setForm({ ...EMPTY })}>جديد</button>
                    )}
                  </div>
                </div>
              </Panel>
            )}

            <Panel>
              <h3 className="mb-2 text-sm font-semibold text-white/80">آخر الأوسمة المفتوحة</h3>
              {data.recent.length === 0 ? (
                <p className="py-4 text-center text-xs text-white/40">محدش فتح وسام لسه.</p>
              ) : (
                <ul className="space-y-1 text-xs">
                  {data.recent.map((r) => (
                    <li key={r.id} className="flex items-center justify-between border-t border-white/[0.06] py-1.5">
                      <span className="text-white/75"><span aria-hidden="true" className="me-1">{r.icon}</span>{r.title}</span>
                      <span className="text-white/45" dir="ltr">@{r.username}</span>
                      <span className="text-[10px] text-white/30">{ago(r.unlockedAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
