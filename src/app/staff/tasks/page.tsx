'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { EmptyState } from '@/components/v4/EmptyState';

type TaskRow = {
  id: string;
  title: string;
  description: string | null;
  department: string;
  status: string;
  priority: string;
  dueDate: string | null;
  createdAt: string;
  assignee?: { username: string; profile: { displayName: string | null } | null };
  createdBy?: { username: string };
};

type Member = { userId: string; name: string; department: string; title: string; self: boolean };

const STATUS_AR: Record<string, string> = {
  open: 'مفتوحة',
  in_progress: 'قيد التنفيذ',
  blocked: 'متعطلة',
  done: 'منتهية',
  cancelled: 'ملغاة'
};
const PRIORITY_AR: Record<string, string> = { low: 'منخفضة', normal: 'عادية', high: 'عالية', urgent: 'عاجلة' };

/**
 * /staff/tasks — internal work items, separate from the member task board.
 *
 * The list always comes from the API, which scopes "mine" to my assignments and
 * "department" to a board I can open. The assignee picker is filled from
 * /api/staff/team, so it can only offer people the API would accept.
 */
export default function TasksPage() {
  const [items, setItems] = useState<TaskRow[] | null>(null);
  const [scope, setScope] = useState<'mine' | 'department'>('mine');
  const [team, setTeam] = useState<Member[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [priority, setPriority] = useState('normal');
  const [dueDate, setDueDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (which: 'mine' | 'department') => {
    try {
      const r = await api<{ items: TaskRow[] }>(`/api/staff/tasks?scope=${which}`);
      setItems(r.items);
    } catch {
      setItems([]);
    }
  }, []);

  useEffect(() => {
    setItems(null);
    void load(scope);
  }, [scope, load]);

  useEffect(() => {
    api<{ items: Member[] }>('/api/staff/team')
      .then((r) => {
        setTeam(r.items);
        const first = r.items.find((m) => !m.self) ?? r.items[0];
        if (first) setAssigneeId(first.userId);
      })
      .catch(() => setTeam([]));
  }, []);

  async function create() {
    setBusy(true);
    setNotice(null);
    try {
      await api('/api/staff/tasks', {
        method: 'POST',
        json: { title, description: description || null, assigneeId, priority, dueDate: dueDate || null }
      });
      setNotice('تم إنشاء المهمة.');
      setTitle('');
      setDescription('');
      await load(scope);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'تعذّر إنشاء المهمة.');
    } finally {
      setBusy(false);
    }
  }

  async function move(id: string, status: string) {
    try {
      await api('/api/staff/tasks', { method: 'PATCH', json: { id, status } });
      await load(scope);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'تعذّر تحديث المهمة.');
    }
  }

  return (
    <div className="space-y-5">
      {team.length > 0 ? (
        <section className="panel p-5">
          <p className="v4-eyebrow">مهمة جديدة</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="label">العنوان</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} className="input mt-1 w-full text-sm" />
            </label>
            <label className="block sm:col-span-2">
              <span className="label">التفاصيل</span>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                className="input mt-1 w-full resize-y text-sm"
                placeholder="اختياري"
              />
            </label>
            <label className="block">
              <span className="label">المكلّف</span>
              <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} className="input mt-1 w-full text-sm">
                {team.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name}
                    {m.self ? ' (أنا)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="label">الأولوية</span>
                <select value={priority} onChange={(e) => setPriority(e.target.value)} className="input mt-1 w-full text-sm">
                  {Object.entries(PRIORITY_AR).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="label">التسليم</span>
                <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="input mt-1 w-full text-sm" />
              </label>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <button onClick={create} disabled={busy || title.trim().length < 3} className="btn-gold disabled:opacity-40">
              {busy ? 'جارٍ الإنشاء…' : 'إسناد المهمة'}
            </button>
            {notice ? <span className="text-xs text-gold-100">{notice}</span> : null}
          </div>
        </section>
      ) : null}

      <section className="panel overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] p-3">
          <div className="flex gap-1">
            <button onClick={() => setScope('mine')} className={scope === 'mine' ? 'tab tab-active' : 'tab'} aria-pressed={scope === 'mine'}>
              مهامي
            </button>
            <button
              onClick={() => setScope('department')}
              className={scope === 'department' ? 'tab tab-active' : 'tab'}
              aria-pressed={scope === 'department'}
            >
              مهام القسم
            </button>
          </div>
        </div>

        {items === null ? (
          <div className="p-4">
            <div className="skeleton h-24 w-full" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState compact title="لا مهام هنا" description="المهام التي تُسند إليك أو إلى قسمك تظهر في هذه القائمة." />
        ) : (
          <ul className="divide-y divide-white/[0.05]">
            {items.map((t) => (
              <li key={t.id} className="p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-white/85">{t.title}</p>
                  <div className="flex items-center gap-2">
                    <span className={t.priority === 'urgent' || t.priority === 'high' ? 'chip chip-gold' : 'chip'}>
                      {PRIORITY_AR[t.priority] ?? t.priority}
                    </span>
                    <span className="chip">{STATUS_AR[t.status] ?? t.status}</span>
                  </div>
                </div>
                {t.description ? <p className="mt-1 whitespace-pre-wrap text-[11.5px] text-white/45">{t.description}</p> : null}
                <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-white/50">
                  {t.assignee ? <span>{t.assignee.profile?.displayName || t.assignee.username}</span> : null}
                  {t.dueDate ? (
                    <span dir="ltr" className="v4-num">
                      {t.dueDate}
                    </span>
                  ) : null}
                  {t.createdBy ? <span>أنشأها {t.createdBy.username}</span> : null}
                </div>
                {t.status !== 'done' && t.status !== 'cancelled' ? (
                  <div className="mt-2 flex gap-2">
                    {t.status !== 'in_progress' ? (
                      <button onClick={() => move(t.id, 'in_progress')} className="btn-ghost staff-tap !px-3 !py-1 text-[11px]">
                        بدء
                      </button>
                    ) : null}
                    <button onClick={() => move(t.id, 'done')} className="btn-outline staff-tap !px-3 !py-1 text-[11px]">
                      إنهاء
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
