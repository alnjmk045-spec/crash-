'use client';

import { Fragment, useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';

type Shift = { id: string; userId: string; days: number[]; startMin: number; endMin: number; active: boolean } | null;

type Staff = {
  id: string;
  department: string;
  title: string;
  permissions: string[];
  active: boolean;
  user: {
    id: string;
    username: string;
    email: string;
    status: string;
    role?: string;
    isRoot?: boolean;
    lastActiveAt: string | null;
    profile: { displayName: string } | null;
    shift: Shift;
  };
};

type Data = {
  items: Staff[];
  departments: Record<string, { labelAr: string; permissions: string[] }>;
  permissions: Record<string, string>;
  serverNow: string;
  actorId: string;
  canManage: boolean;
};

const DAY_SHORT = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

function fmtMin(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}
function shiftSummary(shift: Shift): string {
  if (!shift) return 'بدون مواعيد — متاح دائمًا';
  const days = shift.days.length === 7 ? 'كل الأيام' : shift.days.slice().sort((a, b) => a - b).map((d) => DAY_SHORT[d]).join('، ');
  return `${days} · ${fmtMin(shift.startMin)} - ${fmtMin(shift.endMin)}${shift.active ? '' : ' (موقوفة)'}`;
}

export default function AdminStaff() {
  const { data, loading, error, reload } = useAdminData<Data>('/api/admin/staff');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({ email: '', username: '', displayName: '', department: '', title: '', password: '' });
  const [editing, setEditing] = useState<string | null>(null);
  const [shiftForm, setShiftForm] = useState({ days: [0, 1, 2, 3, 4, 5, 6] as number[], start: '09:00', end: '17:00', active: true });

  const online = (s: Staff) =>
    Boolean(s.user.lastActiveAt) && Date.parse(data?.serverNow ?? '') - Date.parse(s.user.lastActiveAt as string) <= 5 * 60_000;

  function startEdit(s: Staff) {
    setEditing(editing === s.user.id ? null : s.user.id);
    const sh = s.user.shift;
    setShiftForm({
      days: sh?.days?.length ? sh.days : [0, 1, 2, 3, 4, 5, 6],
      start: fmtMin(sh?.startMin ?? 9 * 60),
      end: fmtMin(sh?.endMin ?? 17 * 60),
      active: sh?.active ?? true
    });
  }

  function toggleDay(d: number) {
    setShiftForm((f) => ({ ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d] }));
  }

  async function saveShift(userId: string) {
    setBusy(`shift-${userId}`);
    setMsg(null);
    try {
      await api('/api/admin/shifts', {
        method: 'POST',
        json: { userId, days: shiftForm.days.slice().sort((a, b) => a - b), startMin: toMin(shiftForm.start), endMin: toMin(shiftForm.end), active: shiftForm.active }
      });
      setMsg('تم حفظ مواعيد العمل.');
      setEditing(null);
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل حفظ المواعيد');
    } finally {
      setBusy(null);
    }
  }

  async function toggle(id: string, active: boolean) {
    setBusy(id);
    try {
      await api(`/api/admin/staff/${id}`, { method: 'POST', json: { active } });
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل التحديث');
    } finally {
      setBusy(null);
    }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy('new');
    setMsg(null);
    try {
      await api('/api/admin/staff', { method: 'POST', json: form });
      setForm({ email: '', username: '', displayName: '', department: '', title: '', password: '' });
      setMsg('تم إنشاء حساب الموظف.');
      reload();
    } catch (e2) {
      setMsg(e2 instanceof ApiClientError ? e2.message : 'فشل الإنشاء');
    } finally {
      setBusy(null);
    }
  }

  const depts = data ? Object.entries(data.departments) : [];

  return (
    <div>
      <AdminHeading title="الموظفون والصلاحيات" subtitle="إدارة الحسابات الإدارية بأقل صلاحية ممكنة + مواعيد عمل كل حساب" />
      {msg && <p className="mb-2 text-sm text-gold-300">{msg}</p>}

      {data?.canManage && (
      <form onSubmit={create} className="panel mb-4 grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-3">
        <input className="input" placeholder="الاسم الظاهر" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} required />
        <input className="input" placeholder="اسم المستخدم" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
        <input className="input" type="email" placeholder="البريد" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        <select className="input" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} required>
          <option value="">اختر القسم</option>
          {depts.map(([key, d]) => <option key={key} value={key}>{d.labelAr}</option>)}
        </select>
        <input className="input" placeholder="المسمّى الوظيفي" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
        <input className="input" type="password" placeholder="كلمة مرور (10+)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} minLength={10} required />
        <button className="btn btn-gold sm:col-span-2 lg:col-span-3" disabled={busy === 'new'}>إنشاء موظف</button>
      </form>
      )}

      <State loading={loading} error={error} empty={!data?.items.length} />
      {data && data.items.length > 0 && (
        <Panel className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead><tr className="border-b border-[color:var(--line)]">
              <Th>الموظف</Th><Th>نشط الآن</Th><Th>القسم</Th><Th>المسمّى</Th><Th>مواعيد العمل</Th><Th>الحالة</Th><Th>إجراء</Th>
            </tr></thead>
            <tbody>
              {data.items.map((s) => (
                <Fragment key={s.id}>
                  <tr className="border-b border-[color:var(--line)]/50">
                    <Td>
                      <div className="font-medium">{s.user.profile?.displayName || s.user.username}</div>
                      <div className="muted text-xs">@{s.user.username} · {s.user.email}</div>
                    </Td>
                    <Td>
                      <span className="inline-flex items-center gap-1.5 text-xs">
                        <span className={`inline-block h-2 w-2 rounded-full ${online(s) ? 'bg-emerald-400' : 'bg-white/20'}`} />
                        {online(s) ? 'متصل' : 'غير متصل'}
                      </span>
                    </Td>
                    <Td className="text-xs">{data.departments[s.department]?.labelAr || s.department}</Td>
                    <Td className="text-xs">{s.title}</Td>
                    <Td className="text-xs">
                      <div className="muted max-w-[180px]">{shiftSummary(s.user.shift)}</div>
                      {s.user.id !== data.actorId && !s.user.isRoot && s.user.role !== 'ROOT_ADMIN' && (
                        <button onClick={() => startEdit(s)} className="btn btn-ghost mt-1 h-6 px-2 text-[11px]">
                          {s.user.shift ? 'تعديل المواعيد' : 'تحديد مواعيد'}
                        </button>
                      )}
                    </Td>
                    <Td><Badge tone={s.active ? 'green' : 'red'}>{s.active ? 'نشط' : 'موقوف'}</Badge></Td>
                    <Td>
                      {data.canManage && (
                        <button disabled={busy === s.id} onClick={() => toggle(s.id, !s.active)} className="btn btn-ghost h-7 px-2 text-xs">
                          {s.active ? 'إيقاف' : 'تفعيل'}
                        </button>
                      )}
                    </Td>
                  </tr>
                  {editing === s.user.id && (
                    <tr className="border-b border-[color:var(--line)]/50 bg-white/[0.02]">
                      <td colSpan={7} className="px-3 py-3">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="muted">أيام العمل:</span>
                          {DAY_SHORT.map((label, d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => toggleDay(d)}
                              className={`rounded-full border px-2 py-1 ${shiftForm.days.includes(d) ? 'border-gold-500/60 bg-gold-500/15 text-gold-200' : 'border-white/10 text-white/40'}`}
                            >
                              {label}
                            </button>
                          ))}
                          <span className="muted ms-3">من</span>
                          <input type="time" className="input h-8 w-28" value={shiftForm.start} onChange={(e) => setShiftForm({ ...shiftForm, start: e.target.value })} />
                          <span className="muted">إلى</span>
                          <input type="time" className="input h-8 w-28" value={shiftForm.end} onChange={(e) => setShiftForm({ ...shiftForm, end: e.target.value })} />
                          <label className="inline-flex items-center gap-1.5">
                            <input type="checkbox" checked={shiftForm.active} onChange={(e) => setShiftForm({ ...shiftForm, active: e.target.checked })} />
                            مفعّلة
                          </label>
                          <button disabled={busy === `shift-${s.user.id}` || shiftForm.days.length === 0} onClick={() => saveShift(s.user.id)} className="btn btn-gold h-8 px-3 text-xs">
                            حفظ المواعيد
                          </button>
                        </div>
                        <p className="muted mt-1 text-[11px]">بتوقيت القاهرة. خلال المواعيد فقط يقدر الحساب يستخدم اللوحة وتوصله إشعارات الدعم.</p>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
    </div>
  );
}
