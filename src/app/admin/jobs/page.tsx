'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';
import { APPLICATION_STATUSES, STATUS_LABEL_AR, phoneDisplay, telegramHandle, waDigits, type ApplicationStatus } from '@/lib/jobs';

type Job = { id: string; title: string; department: string; description: string; requirements: string; active: boolean; applications: number };
type App = {
  id: string; jobTitle: string; name: string; age: number; phone: string; experience: string; cvUrl: string | null;
  telegramId: string | null; telegramUsername: string | null; status: ApplicationStatus; hrNote: string | null; createdAt: string;
};

const input = 'h-10 w-full rounded-xl border border-white/10 bg-ink-900/60 px-3 text-sm text-white/90';
const area = 'min-h-20 w-full rounded-xl border border-white/10 bg-ink-900/60 px-3 py-2 text-sm text-white/90';
const tone = (s: ApplicationStatus) => (s === 'NEW' ? 'gold' : s === 'HIRED' || s === 'SHORTLISTED' ? 'green' : s === 'REJECTED' ? 'red' : 'amber');

export default function AdminJobs() {
  const [tab, setTab] = useState<'apps' | 'jobs'>('apps');
  return (
    <div className="space-y-4">
      <AdminHeading title="التوظيف" subtitle="الطلبات اللي بتوصل من البوت، والوظائف المعروضة فيه. الصفحة دي للإدارة العليا ومشرف الإدارة فقط." />
      <div className="flex gap-2">
        <button className={tab === 'apps' ? 'btn-luxe h-9 px-4' : 'btn btn-ghost h-9 px-4'} onClick={() => setTab('apps')}>طلبات التوظيف</button>
        <button className={tab === 'jobs' ? 'btn-luxe h-9 px-4' : 'btn btn-ghost h-9 px-4'} onClick={() => setTab('jobs')}>الوظائف المعروضة</button>
      </div>
      {tab === 'apps' ? <Applications /> : <Jobs />}
    </div>
  );
}

function Applications() {
  const [status, setStatus] = useState('');
  const { data, loading, error, reload } = useAdminData<{ applications: App[] }>(`/api/admin/hiring${status ? `?status=${status}` : ''}`);
  const [msg, setMsg] = useState('');

  async function patch(id: string, body: { status?: ApplicationStatus; hrNote?: string | null }) {
    setMsg('');
    try {
      await api(`/api/admin/hiring/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الحفظ');
    }
  }

  const list = data?.applications ?? [];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <select className="h-9 rounded-xl border border-white/10 bg-ink-900/60 px-3 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">كل الحالات</option>
          {APPLICATION_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL_AR[s]}</option>)}
        </select>
        <span className="text-xs text-white/40">{list.length} طلب</span>
        {msg ? <span className="text-xs text-red-300">{msg}</span> : null}
      </div>
      <State loading={loading} error={error} empty={!loading && list.length === 0} />
      {list.map((a) => (
        <Panel key={a.id}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-bold text-white">{a.name} <span className="text-xs font-normal text-white/40">({a.age} سنة)</span></p>
              <p className="text-xs text-gold-300">{a.jobTitle}</p>
            </div>
            <Badge tone={tone(a.status)}>{STATUS_LABEL_AR[a.status]}</Badge>
          </div>
          <div className="mt-2 grid gap-1 text-xs text-white/70">
            <ContactRow app={a} />
            <p className="whitespace-pre-wrap">🧠 {a.experience}</p>
            {a.cvUrl ? <a className="text-gold-300 underline" dir="ltr" href={a.cvUrl} target="_blank" rel="noopener noreferrer">السيرة الذاتية</a> : null}
            <p className="text-[10px] text-white/30">{new Date(a.createdAt).toLocaleString('ar-EG')}</p>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select className="h-9 rounded-xl border border-white/10 bg-ink-900/60 px-3 text-sm" value={a.status} onChange={(e) => patch(a.id, { status: e.target.value as ApplicationStatus })}>
              {APPLICATION_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL_AR[s]}</option>)}
            </select>
            <NoteBox value={a.hrNote ?? ''} onSave={(v) => patch(a.id, { hrNote: v || null })} />
          </div>
          <MessageBox app={a} />
        </Panel>
      ))}
    </div>
  );
}

function NoteBox({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <input className={input} placeholder="ملاحظة داخلية" value={v} maxLength={1000} onChange={(e) => setV(e.target.value)} />
      <button className="btn btn-ghost h-9 shrink-0 px-3 text-xs" disabled={v === value} onClick={() => onSave(v)}>حفظ</button>
    </div>
  );
}

/** How to reach this applicant. Telegram first: that is where they applied from. */
function ContactRow({ app }: { app: App }) {
  const handle = telegramHandle(app.telegramUsername);
  const wa = waDigits(app.phone);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span dir="ltr" className="text-start">📱 {phoneDisplay(app.phone)}</span>
      {handle ? (
        <a href={`https://t.me/${handle}`} target="_blank" rel="noopener noreferrer" className="text-gold-300 underline">
          تلجرام @{handle}
        </a>
      ) : null}
      {wa ? (
        <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="text-white/45 underline">
          واتساب
        </a>
      ) : null}
      {!app.telegramId ? <span className="text-white/40">مفيش محادثة تلجرام مربوطة بالطلب ده.</span> : null}
    </div>
  );
}

/**
 * Staff write one message and the bot delivers it to the chat the applicant applied from.
 * Nothing sends by itself: the textarea starts empty every time, and the card shows the
 * delivery result — including Telegram refusing because the applicant blocked the bot.
 */
function MessageBox({ app }: { app: App }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const canSend = Boolean(app.telegramId) && text.trim().length > 0 && !busy;

  async function send() {
    if (!canSend) return;
    setBusy(true);
    setResult(null);
    try {
      await api(`/api/admin/hiring/${app.id}/message`, { method: 'POST', body: JSON.stringify({ text }) });
      setResult({ ok: true, msg: `اتبعتت على تلجرام لـ ${app.name}.` });
      setText('');
    } catch (e) {
      setResult({ ok: false, msg: e instanceof ApiClientError ? e.message : 'الرسالة ما وصلتش. جرّب تاني.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 rounded-xl border border-white/[0.07] bg-black/20 p-3">
      <label className="block text-xs text-white/40">رسالة للمتقدم على تلجرام</label>
      <textarea
        className={area}
        maxLength={1500}
        placeholder="اكتب رسالتك هنا. المتقدم بيشوفها كرسالة من بوت فورتريس."
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={!app.telegramId || busy}
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button className="btn-luxe h-9 px-4 text-xs" disabled={!canSend} onClick={send}>
          {busy ? 'بيتبعت…' : 'ابعت على تلجرام'}
        </button>
        <span className="text-xs text-white/30">{text.trim().length}/1500</span>
      </div>
      {result ? (
        <p className={result.ok ? 'mt-2 text-xs text-emerald-300' : 'mt-2 text-xs text-red-300'}>
          {result.ok ? '✅ ' : '⚠️ '}
          {result.msg}
        </p>
      ) : null}
      {!app.telegramId ? (
        <p className="mt-2 text-xs text-white/40">الطلب ده مش جاي من البوت، فمفيش محادثة تلجرام نبعت عليها. استخدم الرقم.</p>
      ) : null}
    </div>
  );
}

function Jobs() {
  const { data, loading, error, reload } = useAdminData<{ jobs: Job[] }>('/api/admin/jobs');
  const [editing, setEditing] = useState<Partial<Job> | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!editing) return;
    setBusy(true);
    setMsg('');
    try {
      const body = JSON.stringify({
        title: editing.title ?? '', department: editing.department ?? '', description: editing.description ?? '',
        requirements: editing.requirements ?? '', active: editing.active ?? true
      });
      if (editing.id) await api(`/api/admin/jobs/${editing.id}`, { method: 'PATCH', body });
      else await api('/api/admin/jobs', { method: 'POST', body });
      setEditing(null);
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الحفظ، راجع الحقول');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(j: Job) {
    try {
      await api(`/api/admin/jobs/${j.id}`, { method: 'PATCH', body: JSON.stringify({ active: !j.active }) });
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل التحديث');
    }
  }

  const jobs = data?.jobs ?? [];
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <button className="btn-luxe h-9 px-4" onClick={() => setEditing({ active: true })}>+ وظيفة جديدة</button>
        <span className="text-xs text-white/40">الوظيفة المقفولة بتختفي من البوت</span>
        {msg ? <span className="text-xs text-red-300">{msg}</span> : null}
      </div>
      {editing ? (
        <Panel>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-[11px] text-white/40">اسم الوظيفة<input className={input} value={editing.title ?? ''} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></label>
            <label className="text-[11px] text-white/40">القسم<input className={input} value={editing.department ?? ''} onChange={(e) => setEditing({ ...editing, department: e.target.value })} /></label>
            <label className="text-[11px] text-white/40 sm:col-span-2">الوصف<textarea className={area} value={editing.description ?? ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></label>
            <label className="text-[11px] text-white/40 sm:col-span-2">المطلوب (كل شرط في سطر)<textarea className={area} value={editing.requirements ?? ''} onChange={(e) => setEditing({ ...editing, requirements: e.target.value })} /></label>
            <label className="flex items-center gap-2 text-xs text-white/60"><input type="checkbox" checked={editing.active ?? true} onChange={(e) => setEditing({ ...editing, active: e.target.checked })} />مفتوحة للتقديم</label>
            <div className="flex gap-2 sm:col-span-2">
              <button className="btn-luxe h-9 px-4" disabled={busy} onClick={save}>حفظ</button>
              <button className="btn btn-ghost h-9 px-4" onClick={() => setEditing(null)}>إلغاء</button>
            </div>
          </div>
        </Panel>
      ) : null}
      <State loading={loading} error={error} empty={!loading && jobs.length === 0} />
      {jobs.map((j) => (
        <Panel key={j.id}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-bold text-white">{j.title}</p>
              <p className="mt-1 text-xs text-white/60">{j.description}</p>
              <p className="mt-1 text-[11px] text-white/40">{j.applications} طلب</p>
            </div>
            <Badge tone={j.active ? 'green' : 'muted'}>{j.active ? 'مفتوحة' : 'مقفولة'}</Badge>
          </div>
          <div className="mt-3 flex gap-2">
            <button className="btn btn-ghost h-9 px-3 text-xs" onClick={() => setEditing(j)}>تعديل</button>
            <button className="btn btn-ghost h-9 px-3 text-xs" onClick={() => toggle(j)}>{j.active ? 'قفل' : 'فتح'}</button>
          </div>
        </Panel>
      ))}
    </div>
  );
}
