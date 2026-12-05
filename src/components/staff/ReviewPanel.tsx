'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { EmptyState } from '@/components/v4/EmptyState';

type Review = {
  id: string;
  periodStart: string;
  periodEnd: string;
  quality: number | null;
  punctuality: number | null;
  teamwork: number | null;
  initiative: number | null;
  overall: number | null;
  strengths: string | null;
  improvements: string | null;
  goals: string | null;
  status: string;
  reviewer?: { username: string };
};

const STATUS_AR: Record<string, string> = { draft: 'مسودة', shared: 'تم مشاركتها', acknowledged: 'تم الاطلاع' };
type ScoreKey = 'quality' | 'punctuality' | 'teamwork' | 'initiative';

const SCORES: { key: ScoreKey; ar: string }[] = [
  { key: 'quality', ar: 'جودة العمل' },
  { key: 'punctuality', ar: 'الالتزام بالوقت' },
  { key: 'teamwork', ar: 'العمل الجماعي' },
  { key: 'initiative', ar: 'المبادرة' }
];

function firstOfMonth() {
  const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  return `${d.slice(0, 7)}-01`;
}
function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

/**
 * The review form and the review list for one person.
 *
 * The server owns every rule: a draft is visible only to its author, sharing
 * makes it visible to the subject, only the subject acknowledges, and nobody
 * reviews themselves. This component only offers the actions the API will
 * accept, and reads its list back from the API after every change.
 */
export function ReviewPanel({ userId, isSelf, canReview }: { userId: string; isSelf: boolean; canReview: boolean }) {
  const [items, setItems] = useState<Review[] | null>(null);
  const [periodStart, setPeriodStart] = useState(firstOfMonth());
  const [periodEnd, setPeriodEnd] = useState(today());
  const [scores, setScores] = useState<Record<string, string>>({ quality: '', punctuality: '', teamwork: '', initiative: '' });
  const [strengths, setStrengths] = useState('');
  const [improvements, setImprovements] = useState('');
  const [goals, setGoals] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ items: Review[] }>(`/api/staff/reviews?scope=person&userId=${userId}`);
      setItems(r.items);
    } catch {
      setItems([]);
    }
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    setBusy(true);
    setNotice(null);
    try {
      const num = (v: string) => (v ? Number(v) : null);
      await api('/api/staff/reviews', {
        method: 'POST',
        json: {
          userId,
          periodStart,
          periodEnd,
          quality: num(scores.quality),
          punctuality: num(scores.punctuality),
          teamwork: num(scores.teamwork),
          initiative: num(scores.initiative),
          strengths: strengths || null,
          improvements: improvements || null,
          goals: goals || null
        }
      });
      setNotice('تم حفظ المراجعة كمسودة — لا يراها أحد غيرك حتى تشاركها.');
      await load();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'تعذّر حفظ المراجعة.');
    } finally {
      setBusy(false);
    }
  }

  async function act(id: string, action: 'share' | 'acknowledge') {
    try {
      await api('/api/staff/reviews', { method: 'PATCH', json: { id, action } });
      await load();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'تعذّر تنفيذ الإجراء.');
    }
  }

  return (
    <div className="space-y-4">
      {canReview && !isSelf ? (
        <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
          <p className="v4-eyebrow">مراجعة جديدة</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="label">بداية الفترة</span>
              <input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} className="input mt-1 w-full text-sm" />
            </label>
            <label className="block">
              <span className="label">نهاية الفترة</span>
              <input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} className="input mt-1 w-full text-sm" />
            </label>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            {SCORES.map((s) => (
              <label key={s.key} className="block">
                <span className="label">{s.ar}</span>
                <select
                  value={scores[s.key] ?? ''}
                  onChange={(e) => setScores((prev) => ({ ...prev, [s.key]: e.target.value }))}
                  className="input mt-1 w-full text-sm"
                >
                  <option value="">—</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          <div className="mt-3 space-y-3">
            <label className="block">
              <span className="label">نقاط القوة</span>
              <textarea value={strengths} onChange={(e) => setStrengths(e.target.value)} rows={2} maxLength={1500} className="input mt-1 w-full resize-y text-sm" />
            </label>
            <label className="block">
              <span className="label">ما يحتاج تحسينًا</span>
              <textarea value={improvements} onChange={(e) => setImprovements(e.target.value)} rows={2} maxLength={1500} className="input mt-1 w-full resize-y text-sm" />
            </label>
            <label className="block">
              <span className="label">أهداف الفترة القادمة</span>
              <textarea value={goals} onChange={(e) => setGoals(e.target.value)} rows={2} maxLength={1500} className="input mt-1 w-full resize-y text-sm" />
            </label>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button onClick={save} disabled={busy} className="btn-gold staff-tap disabled:opacity-40">
              {busy ? 'جارٍ الحفظ…' : 'حفظ كمسودة'}
            </button>
            {notice ? <span className="text-xs text-gold-100">{notice}</span> : null}
          </div>
          <p className="mt-2 text-[11px] text-white/45">
            المسودة تبقى لك وحدك. المشاركة هي التي تجعلها ظاهرة للموظف وتُرسل له تنبيهًا.
          </p>
        </div>
      ) : null}

      {items === null ? (
        <div className="skeleton h-24 w-full" />
      ) : items.length === 0 ? (
        <EmptyState
          compact
          title={canReview && !isSelf ? 'لا مراجعات لهذا الموظف بعد' : 'لا مراجعات مشتركة بعد'}
          description={
            canReview && !isSelf
              ? 'أول مراجعة تحفظها ستظهر هنا كمسودة حتى تشاركها.'
              : 'ستظهر هنا المراجعات التي يشاركها المسؤول معك.'
          }
        />
      ) : (
        <ul className="space-y-2">
          {items.map((r) => (
            <li key={r.id} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="v4-num text-[11.5px] text-white/60" dir="ltr">
                  {r.periodStart} → {r.periodEnd}
                </span>
                <span className={r.status === 'acknowledged' ? 'chip chip-gold' : 'chip'}>{STATUS_AR[r.status] ?? r.status}</span>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
                {SCORES.map((s) => (
                  <p key={s.key} className="text-[11.5px] text-white/60">
                    {s.ar}: <span className="v4-num text-gold-100">{r[s.key] ?? '—'}</span>
                  </p>
                ))}
              </div>
              <p className="mt-2 text-[12.5px] text-white/70">
                التقييم العام: <span className="v4-num text-gold-100">{r.overall ?? '—'}</span>/5
              </p>

              {r.strengths ? <p className="mt-1 text-[12px] text-white/60">قوة: {r.strengths}</p> : null}
              {r.improvements ? <p className="mt-1 text-[12px] text-white/60">تحسين: {r.improvements}</p> : null}
              {r.goals ? <p className="mt-1 text-[12px] text-white/60">أهداف: {r.goals}</p> : null}
              {r.reviewer ? <p className="mt-1 text-[11px] text-white/45">المراجع: {r.reviewer.username}</p> : null}

              <div className="mt-2 flex flex-wrap gap-2">
                {canReview && r.status === 'draft' ? (
                  <button onClick={() => act(r.id, 'share')} className="btn-gold staff-tap !px-3 !py-1.5 text-xs">
                    مشاركة مع الموظف
                  </button>
                ) : null}
                {isSelf && r.status === 'shared' ? (
                  <button onClick={() => act(r.id, 'acknowledge')} className="btn-outline staff-tap !px-3 !py-1.5 text-xs">
                    تم الاطلاع
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default ReviewPanel;
