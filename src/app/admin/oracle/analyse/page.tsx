'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { Notice, Stat } from '@/components/oracle/Panels';
import { EmptyState, ErrorState } from '@/components/oracle/States';
import { ANALYSE_NO_REPORTS, ANALYSE_NO_STAFF, EMPTY_STATES, ERROR_STATES } from '@/lib/oracle/states';

type Kind = 'reports' | 'performance' | 'technical' | 'tasks';

type ReportData = {
  window: number;
  total: number;
  byStatus: { status: string; count: number }[];
  topReasons: { reason: string; count: number }[];
  oldestOpen: { reason: string; ageHours: number } | null;
  perDay: { day: string; count: number }[];
  findings: string[];
};

type PerformanceData = {
  window: number;
  staff: { username: string; department: string; openTickets: number; resolved7d: number; averageRating: number | null; reportedToday: boolean; checkedInToday: boolean }[];
  totals: { openTickets: number; resolved7d: number; unassigned: number; reportedToday: number; checkedInToday: number };
  findings: string[];
};

type TechnicalData = {
  findings: { level: 'ok' | 'warn' | 'down'; title: string; detail: string; fix: string }[];
  providerErrors24h: number;
  telegramFailures24h: number;
  databaseReachable: boolean;
  aiConfigured: boolean;
};

type TaskData = {
  unassigned: number;
  byDepartment: { department: string; count: number }[];
  suggestions: { department: string; openTickets: number; suggestedOwner: string | null; ownerOpenLoad: number; reason: string }[];
  note: string;
};

const CARDS: { kind: Kind; title: string; blurb: string }[] = [
  { kind: 'reports', title: 'تحليل البلاغات', blurb: 'أعداد حقيقية من جدول البلاغات: الحالة، السبب، وأقدم بلاغ مفتوح.' },
  { kind: 'performance', title: 'تحليل الأداء', blurb: 'حمل كل موظف، اللي اتحل، التقييم، والحضور والتقارير النهارده.' },
  { kind: 'technical', title: 'فحص تقني', blurb: 'قاعدة البيانات، مزودو الخدمة، تيليجرام، ومزوّد الذكاء الاصطناعي — مع اقتراح إصلاح لكل واحدة.' },
  { kind: 'tasks', title: 'توزيع المهام', blurb: 'التذاكر بدون مسؤول لكل قسم، واقتراح أقل موظف حملًا. اقتراح فقط.' }
];

export default function OracleAnalysePage() {
  const [busy, setBusy] = useState<Kind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reports, setReports] = useState<ReportData | null>(null);
  const [performance, setPerformance] = useState<PerformanceData | null>(null);
  const [technical, setTechnical] = useState<TechnicalData | null>(null);
  const [tasks, setTasks] = useState<TaskData | null>(null);
  const [narration, setNarration] = useState<string | null>(null);
  const [lastKind, setLastKind] = useState<Kind | null>(null);
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const [downloading, setDownloading] = useState<Kind | null>(null);
  const [proposing, setProposing] = useState<string | null>(null);
  const [proposalNote, setProposalNote] = useState<string | null>(null);
  const [downloadNote, setDownloadNote] = useState<string | null>(null);

  // The export is written in the language the admin is using.
  useEffect(() => {
    setLang(document.documentElement.lang === 'en' ? 'en' : 'ar');
  }, []);

  async function download(kind: Kind, days?: number) {
    setDownloading(kind);
    setDownloadNote(null);
    try {
      const res = await fetch('/api/oracle/analyse/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify({ kind, days, lang })
      });
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const named = (res.headers.get('content-disposition') || '').match(/filename="([^"]+)"/);
      const filename = named ? named[1] : `oracle-${kind}.csv`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setDownloadNote(`اتنزّل التقرير: ${filename}`);
    } catch {
      setDownloadNote('التنزيل فشل. جرّب تاني — الأرقام اللي على الشاشة زي ما هي.');
    } finally {
      setDownloading(null);
    }
  }

  /**
   * Turn one distribution suggestion into a proposal. This records what ORACLE
   * recommends and nothing else: no ticket is assigned here, and the proposal
   * carries where it came from so a reader can see the suggestion behind it.
   */
  async function proposeAssignment(s: {
    department: string;
    openTickets: number;
    suggestedOwner: string | null;
    ownerOpenLoad: number;
    reason: string;
  }) {
    setProposing(s.department);
    setProposalNote(null);
    try {
      const r = await api<{ proposal: { id: string } }>('/api/oracle/proposals', {
        method: 'POST',
        json: {
          kind: 'task_assignment',
          title: `توزيع مهام: ${s.department} — ${s.openTickets} تذكرة بدون مسؤول`,
          summary:
            'اقتراح من تحليل توزيع المهام.\n' +
            `القسم: ${s.department}\n` +
            `تذاكر بدون مسؤول: ${s.openTickets}\n` +
            `الموظف المقترح: ${s.suggestedOwner ?? 'مفيش'}${s.suggestedOwner ? ` (${s.ownerOpenLoad} تذكرة مفتوحة)` : ''}\n` +
            `السبب: ${s.reason}\n\n` +
            'ORACLE لم يسند أي تذكرة. الاقتراح ده محتاج قرار بشري من صفحة التذاكر.',
          payload: {
            source: 'oracle_task_plan',
            department: s.department,
            openTickets: s.openTickets,
            suggestedOwner: s.suggestedOwner,
            ownerOpenLoad: s.ownerOpenLoad,
            reason: s.reason,
            generatedAt: new Date().toISOString()
          }
        }
      });
      setProposalNote(
        `اتسجل اقتراح ${r.proposal.id.slice(0, 8)} من اقتراح توزيع مهام قسم ${s.department}. مفيش أي تذكرة اتسندت — القرار من صفحة التذاكر.`
      );
    } catch (e) {
      setProposalNote(e instanceof ApiClientError ? e.message : 'تسجيل الاقتراح فشل');
    } finally {
      setProposing(null);
    }
  }

  function downloadButton(kind: Kind, days?: number) {
    return (
      <button
        type="button"
        className="btn btn-ghost h-8 px-2.5 text-[11px]"
        disabled={downloading !== null}
        onClick={() => void download(kind, days)}
      >
        {downloading === kind ? 'بيجهّز…' : 'نزّل التقرير / Download'}
      </button>
    );
  }

  async function run(kind: Kind) {
    setLastKind(kind);
    setBusy(kind);
    setError(null);
    setNarration(null);
    try {
      const r = await api<{ data: unknown; narration: string | null }>('/api/oracle/analyse', {
        method: 'POST',
        json: { kind, narrate: true }
      });
      setNarration(r.narration);
      if (kind === 'reports') setReports(r.data as ReportData);
      if (kind === 'performance') setPerformance(r.data as PerformanceData);
      if (kind === 'technical') setTechnical(r.data as TechnicalData);
      if (kind === 'tasks') setTasks(r.data as TaskData);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'التحليل فشل');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {CARDS.map((c) => (
          <button
            key={c.kind}
            type="button"
            className="panel p-3 text-start transition hover:border-gold-500/30"
            onClick={() => void run(c.kind)}
            disabled={busy !== null}
          >
            <div className="text-sm font-semibold text-gold-200">{c.title}</div>
            <p className="muted mt-1 text-[11px] leading-relaxed">{c.blurb}</p>
            <span className="mt-2 inline-block text-[10px] text-white/40">{busy === c.kind ? 'بيشتغل…' : 'شغّل'}</span>
          </button>
        ))}
      </div>

      {error && (
        <ErrorState copy={ERROR_STATES.analyse} detail={error} onRetry={lastKind ? () => void run(lastKind) : undefined} />
      )}

      {downloadNote && <Notice tone="ok">{downloadNote}</Notice>}
      {proposalNote && <Notice tone="ok">{proposalNote}</Notice>}

      {!busy && !error && !reports && !performance && !technical && !tasks && (
        <EmptyState copy={EMPTY_STATES.analyse} testId="oracle-analyse-empty" />
      )}

      {narration && (
        <div className="panel p-4">
          <h3 className="mb-2 text-sm font-semibold text-white/80">فقرة النموذج فوق الأرقام</h3>
          <p className="whitespace-pre-wrap text-xs leading-relaxed text-white/70">{narration}</p>
          <p className="mt-2 text-[10px] text-white/30">الأرقام محسوبة من قاعدة البيانات؛ النموذج كتب الفقرة فقط.</p>
        </div>
      )}

      {reports && (
        <section className="panel p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white/80">البلاغات — آخر {reports.window} يوم</h3>
            {downloadButton('reports', reports.window)}
          </div>
          <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="إجمالي البلاغات" value={reports.total} />
            <Stat label="مفتوحة" value={reports.byStatus.find((s) => s.status === 'OPEN')?.count ?? 0} />
            <Stat label="أقدم بلاغ مفتوح" value={reports.oldestOpen ? `${reports.oldestOpen.ageHours} ساعة` : '—'} hint={reports.oldestOpen?.reason} />
            <Stat label="أكتر سبب" value={reports.topReasons[0]?.reason ?? '—'} hint={reports.topReasons[0] ? `${reports.topReasons[0].count} بلاغ` : ''} />
          </div>
          {reports.total === 0 && (
            <div className="mb-3">
              <EmptyState copy={ANALYSE_NO_REPORTS} compact testId="oracle-analyse-no-reports" />
            </div>
          )}
          <ul className="space-y-1 text-xs text-white/70">
            {reports.findings.map((f) => (
              <li key={f}>• {f}</li>
            ))}
          </ul>
        </section>
      )}

      {performance && (
        <section className="panel p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white/80">الأداء — آخر {performance.window} يوم</h3>
            {downloadButton('performance', performance.window)}
          </div>
          <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="تذاكر مفتوحة" value={performance.totals.openTickets} />
            <Stat label="بدون مسؤول" value={performance.totals.unassigned} />
            <Stat label="اتحلّت" value={performance.totals.resolved7d} />
            <Stat label="حضور النهارده" value={performance.totals.checkedInToday} hint={`${performance.totals.reportedToday} تقرير`} />
          </div>
          {performance.staff.length === 0 && (
            <div className="mb-3">
              <EmptyState copy={ANALYSE_NO_STAFF} compact testId="oracle-analyse-no-staff" />
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-white/40">
                <tr>
                  <th className="p-2 text-start">الموظف</th>
                  <th className="p-2 text-start">القسم</th>
                  <th className="p-2">مفتوحة</th>
                  <th className="p-2">اتحلّت</th>
                  <th className="p-2">التقييم</th>
                  <th className="p-2">حضور</th>
                  <th className="p-2">تقرير</th>
                </tr>
              </thead>
              <tbody>
                {performance.staff.map((s) => (
                  <tr key={s.username} className="border-t border-white/5 text-white/70">
                    <td className="p-2">@{s.username}</td>
                    <td className="p-2">{s.department}</td>
                    <td className="p-2 text-center">{s.openTickets}</td>
                    <td className="p-2 text-center">{s.resolved7d}</td>
                    <td className="p-2 text-center">{s.averageRating !== null ? s.averageRating.toFixed(1) : '—'}</td>
                    <td className="p-2 text-center">{s.checkedInToday ? '✓' : '—'}</td>
                    <td className="p-2 text-center">{s.reportedToday ? '✓' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="mt-3 space-y-1 text-xs text-white/70">
            {performance.findings.map((f) => (
              <li key={f}>• {f}</li>
            ))}
          </ul>
        </section>
      )}

      {technical && (
        <section className="panel p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white/80">الفحص التقني</h3>
            {downloadButton('technical')}
          </div>
          <ul className="space-y-2">
            {technical.findings.map((f) => (
              <li key={f.title} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <span className={f.level === 'ok' ? 'text-emerald-300' : f.level === 'warn' ? 'text-amber-300' : 'text-red-300'}>
                    {f.level === 'ok' ? '✓' : f.level === 'warn' ? '!' : '×'}
                  </span>
                  <span className="text-white/85">{f.title}</span>
                </div>
                <p className="mt-1 text-[11px] text-white/65">{f.detail}</p>
                <p className="mt-1 text-[11px] text-gold-200/80">الإصلاح المقترح: {f.fix}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tasks && (
        <section className="panel p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white/80">توزيع المهام</h3>
            {downloadButton('tasks')}
          </div>
          <p className="mb-2 text-xs text-white/70">تذاكر بدون مسؤول: {tasks.unassigned}</p>
          <ul className="space-y-2 text-xs">
            {tasks.suggestions.map((s) => (
              <li key={s.department} className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-white/70">
                <span className="text-gold-200">{s.department}</span> — {s.openTickets} تذكرة · مقترح:{' '}
                {s.suggestedOwner ? `@${s.suggestedOwner} (${s.ownerOpenLoad} مفتوحة)` : 'مفيش موظف في القسم'}
                <div className="mt-1 text-[11px] text-white/45">{s.reason}</div>
                <button
                  type="button"
                  className="btn btn-ghost mt-2 h-7 px-2 text-[10px]"
                  disabled={proposing !== null}
                  onClick={() => void proposeAssignment(s)}
                >
                  {proposing === s.department ? 'بيسجّل…' : 'سجّل اقتراح توزيع (مش إسناد)'}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[10px] text-white/35">{tasks.note}</p>
        </section>
      )}
    </div>
  );
}
