'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';
import { Notice } from '@/components/oracle/Panels';
import { EmptyState, ErrorState } from '@/components/oracle/States';
import { EMPTY_STATES, ERROR_STATES } from '@/lib/oracle/states';

type Label = { ar: string; en: string };

type Proposal = {
  id: string;
  kind: string;
  kindLabel: Label;
  status: string;
  statusLabel: Label;
  title: string;
  summary: string;
  execution: { href: string; ar: string; en: string } | null;
  payload?: Record<string, unknown>;
  decidedBy: string | null;
  decisionNote: string | null;
  createdAt: string;
};

type Me = { user: { id: string; isRoot?: boolean; role: string } | null };

/**
 * Proposals, and the sentence this whole screen exists for: approving one moves
 * nothing. It records a decision and points at the page where a human makes the
 * change. The row stays open until that human records the real change.
 */
export default function OracleProposalsPage() {
  const [rows, setRows] = useState<Proposal[]>([]);
  const [me, setMe] = useState<Me['user']>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [proof, setProof] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    setLoading(true);
    api<{ proposals: Proposal[] }>('/api/oracle/proposals')
      .then((r) => {
        setRows(r.proposals);
        setError(null);
      })
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل الاقتراحات'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    api<Me>('/api/auth/me')
      .then((r) => setMe(r.user))
      .catch(() => setMe(null));
  }, [load]);

  const isRoot = Boolean(me?.isRoot || me?.role === 'ROOT_ADMIN');

  /** Where a proposal came from, when it was raised out of an analysis. */
  function origin(p: Proposal): string | null {
    if (p.payload?.source !== 'oracle_task_plan') return null;
    const department = typeof p.payload.department === 'string' ? p.payload.department : '';
    const suggested = typeof p.payload.suggestedOwner === 'string' ? p.payload.suggestedOwner : null;
    return `اتعمل من اقتراح توزيع مهام قسم ${department}${suggested ? ` — الموظف المقترح @${suggested}` : ''}. مفيش تذكرة اتسندت.`;
  }

  async function decide(id: string, decision: 'APPROVED' | 'REJECTED') {
    setBusy(id);
    setNote(null);
    try {
      await api(`/api/oracle/proposals/${id}`, { method: 'POST', json: { decision } });
      setNote('اتسجل القرار. مفيش أي تغيير اتنفّذ على المنصة — التنفيذ بيتم من صفحته.');
      load();
    } catch (e) {
      setNote(e instanceof ApiClientError ? e.message : 'فشل تسجيل القرار');
    } finally {
      setBusy(null);
    }
  }

  async function done(id: string) {
    setBusy(id);
    setNote(null);
    try {
      const r = await api<{ message: string }>(`/api/oracle/proposals/${id}/done`, {
        method: 'POST',
        json: { note: proof[id] ?? '' }
      });
      setNote(r.message);
      load();
    } catch (e) {
      setNote(e instanceof ApiClientError ? e.message : 'فشل تسجيل التنفيذ');
    } finally {
      setBusy(null);
    }
  }

  const pending = rows.filter((r) => r.status === 'PENDING').length;
  const approvedNotDone = rows.filter((r) => r.status === 'APPROVED').length;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-gold-500/25 bg-gold-500/[0.05] p-4">
        <h2 className="heading mb-2 text-base">الاقتراحات — الموافقة مش تنفيذ</h2>
        <p className="text-xs leading-relaxed text-white/75">
          اعتماد أي اقتراح <span className="font-semibold text-gold-200">مبينفّذش أي حاجة</span>: بيسجّل القرار باسم صاحب القرار، وبيوديك لصفحة التنفيذ
          الحقيقية. الاقتراح بيفضل مفتوح بحالة «اتعتمد — لسه مش منفّذ» لحد ما حد يسجّل التنفيذ بمرجعه. ولو الاقتراح مال،
          النظام بيتأكد من طلب الرصيد أو الصرف نفسه قبل ما يقبل تسجيل التنفيذ.
        </p>
        <p className="mt-2 text-[11px] leading-relaxed text-white/45" dir="ltr">
          Approving a proposal does not move anything: it records the decision and links to the page where the change is
          made. The proposal stays open as “Approved — not done yet” until someone records the real change with a
          reference, and money proposals are checked against the actual request first.
        </p>
        <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
          <span className="chip">بانتظار قرار: {pending}</span>
          <span className="chip">اتعتمد ولسه مش منفّذ: {approvedNotDone}</span>
        </div>
      </section>

      {note && <Notice tone="ok">{note}</Notice>}
      {error && <ErrorState copy={ERROR_STATES.proposals} detail={error} onRetry={load} />}

      {loading ? (
        <div className="space-y-2">
          <div className="skeleton h-20 w-full" />
          <div className="skeleton h-20 w-full" />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState copy={EMPTY_STATES.proposals} testId="oracle-proposals-empty" />
      ) : (
        <ul className="space-y-3">
          {rows.map((p) => (
            <li key={p.id} className="panel p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="chip">{p.kindLabel.ar}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] ring-1 ring-inset ${
                        p.status === 'PENDING'
                          ? 'bg-amber-500/15 text-amber-300 ring-amber-500/30'
                          : p.status === 'APPROVED'
                            ? 'bg-sky-500/15 text-sky-300 ring-sky-500/30'
                            : p.status === 'DONE'
                              ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30'
                              : 'bg-white/[0.06] text-gray-300 ring-white/10'
                      }`}
                    >
                      {p.statusLabel.ar}
                    </span>
                  </div>
                  <h3 className="mt-1 truncate text-sm font-semibold text-white/90">{p.title}</h3>
                </div>
                <time className="text-[10px] text-white/30" dir="ltr">
                  {new Date(p.createdAt).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                </time>
              </div>

              <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-white/70">{p.summary}</p>
              {origin(p) && <p className="mt-1 text-[11px] leading-relaxed text-gold-200/70">{origin(p)}</p>}

              {p.decisionNote && (
                <p className="mt-2 whitespace-pre-wrap rounded-lg border border-white/10 bg-white/[0.02] p-2 text-[11px] text-white/55">
                  {p.decisionNote}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {p.status === 'PENDING' && (
                  <>
                    <button
                      type="button"
                      className="btn btn-gold h-8 text-[11px]"
                      disabled={!isRoot || busy === p.id}
                      onClick={() => void decide(p.id, 'APPROVED')}
                      title={isRoot ? undefined : 'الاعتماد للإدارة العليا فقط'}
                    >
                      اعتمد (مش تنفيذ)
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost h-8 text-[11px]"
                      disabled={!isRoot || busy === p.id}
                      onClick={() => void decide(p.id, 'REJECTED')}
                    >
                      ارفض
                    </button>
                  </>
                )}

                {p.status === 'APPROVED' && (
                  <div className="flex w-full flex-wrap items-center gap-2">
                    <input
                      className="input h-8 min-w-[240px] flex-1 text-[11px]"
                      placeholder="مرجع التنفيذ: رقم الطلب أو العملية"
                      value={proof[p.id] ?? ''}
                      onChange={(e) => setProof((s) => ({ ...s, [p.id]: e.target.value }))}
                      aria-label="مرجع التنفيذ"
                    />
                    <button
                      type="button"
                      className="btn btn-ghost h-8 text-[11px]"
                      disabled={busy === p.id || (proof[p.id] ?? '').trim().length < 5}
                      onClick={() => void done(p.id)}
                    >
                      سجّل التنفيذ
                    </button>
                  </div>
                )}

                {p.execution && (
                  <Link className="text-[11px] text-gold-200 hover:underline" href={p.execution.href}>
                    صفحة التنفيذ: {p.execution.ar} ({p.execution.en})
                  </Link>
                )}
              </div>

              {p.status === 'APPROVED' && (
                <p className="mt-2 text-[10px] text-white/40">
                  الاعتماد سجّل القرار بس. نفّذ التغيير في صفحته، وبعدها سجّل مرجعه هنا — لحد ما تعمل كده الاقتراح بيفضل «لسه مش منفّذ».
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
