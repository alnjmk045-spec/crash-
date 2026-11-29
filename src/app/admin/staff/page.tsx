'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';

type Staff = {
  id: string;
  department: string;
  title: string;
  permissions: string[];
  active: boolean;
  user: { id: string; username: string; email: string; status: string; profile: { displayName: string } | null };
};

type Data = { items: Staff[]; departments: Record<string, { labelAr: string; permissions: string[] }>; permissions: Record<string, string> };

export default function AdminStaff() {
  const { data, loading, error, reload } = useAdminData<Data>('/api/admin/staff');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({ email: '', username: '', displayName: '', department: '', title: '', password: '' });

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
      <AdminHeading title="الموظفون والصلاحيات" subtitle="إدارة الحسابات الإدارية بأقل صلاحية ممكنة" />
      {msg && <p className="mb-2 text-sm text-gold-300">{msg}</p>}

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

      <State loading={loading} error={error} empty={!data?.items.length} />
      {data && data.items.length > 0 && (
        <Panel>
          <table className="w-full">
            <thead><tr className="border-b border-[color:var(--line)]">
              <Th>الموظف</Th><Th>القسم</Th><Th>المسمّى</Th><Th>الصلاحيات</Th><Th>الحالة</Th><Th>إجراء</Th>
            </tr></thead>
            <tbody>
              {data.items.map((s) => (
                <tr key={s.id} className="border-b border-[color:var(--line)]/50">
                  <Td>
                    <div className="font-medium">{s.user.profile?.displayName || s.user.username}</div>
                    <div className="muted text-xs">@{s.user.username} · {s.user.email}</div>
                  </Td>
                  <Td className="text-xs">{data.departments[s.department]?.labelAr || s.department}</Td>
                  <Td className="text-xs">{s.title}</Td>
                  <Td><span className="muted text-xs">{s.permissions.length} صلاحية</span></Td>
                  <Td><Badge tone={s.active ? 'green' : 'red'}>{s.active ? 'نشط' : 'موقوف'}</Badge></Td>
                  <Td>
                    <button disabled={busy === s.id} onClick={() => toggle(s.id, !s.active)} className="btn btn-ghost h-7 px-2 text-xs">
                      {s.active ? 'إيقاف' : 'تفعيل'}
                    </button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
    </div>
  );
}
