'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { Notice, Stat } from '@/components/oracle/Panels';
import { EmptyState, ErrorState } from '@/components/oracle/States';
import { EMPTY_STATES, ERROR_STATES, MONITOR_NO_MODELS, MONITOR_NO_SOURCES } from '@/lib/oracle/states';

type Monitor = {
  window: number;
  conversations: number;
  answers: number;
  fallbackAnswers: number;
  fallbackRate: number;
  handoffs: number;
  handoffRate: number;
  actionRequests: number;
  avgLatencyMs: number;
  feedbackCount: number;
  avgRating: number | null;
  perDay: { day: string; conversations: number; answers: number; fallbacks: number }[];
  topCited: { title: string; count: number }[];
  modelSplit: { model: string; count: number }[];
};

export default function OracleMonitorPage() {
  const [data, setData] = useState<Monitor | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api<{ monitor: Monitor }>('/api/oracle/monitor?days=14')
      .then((r) => {
        setData(r.monitor);
        setError(null);
      })
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل اللوحة'))
      .finally(() => setLoading(false));
  }, [reloadKey]);

  if (loading) {
    return (
      <div className="space-y-2">
        <div className="skeleton h-20 w-full" />
        <div className="skeleton h-40 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState copy={ERROR_STATES.monitor} detail={error} onRetry={() => setReloadKey((k) => k + 1)} testId="oracle-monitor-error" />
    );
  }

  if (!data) {
    return (
      <div className="space-y-2">
        <div className="skeleton h-20 w-full" />
        <div className="skeleton h-40 w-full" />
      </div>
    );
  }

  const maxAnswers = Math.max(1, ...data.perDay.map((d) => d.answers));

  const quiet = data.conversations === 0 && data.answers === 0;

  return (
    <div className="space-y-4">
      {quiet && <EmptyState copy={EMPTY_STATES.monitor} testId="oracle-monitor-quiet" />}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <Stat label="محادثات" value={data.conversations} hint={`آخر ${data.window} يوم`} />
        <Stat label="إجابات" value={data.answers} />
        <Stat
          label="بدون نموذج"
          value={`${Math.round(data.fallbackRate * 100)}%`}
          hint={`${data.fallbackAnswers} إجابة من قاعدة المعرفة`}
        />
        <Stat label="تحويلات لبشري" value={data.handoffs} hint={`${Math.round(data.handoffRate * 100)}% من المحادثات`} />
        <Stat label="متوسط الرد" value={`${data.avgLatencyMs} ms`} />
        <Stat label="التقييم" value={data.avgRating !== null ? `${data.avgRating}/5` : '—'} hint={`${data.feedbackCount} تقييم`} />
      </div>

      {!quiet && (
      <section className="panel p-4">
        <h3 className="mb-3 text-sm font-semibold text-white/80">الإجابات يوم بيوم</h3>
        <div className="flex h-32 items-end gap-1" dir="ltr">
          {data.perDay.map((d) => (
            <div key={d.day} className="group relative flex h-full flex-1 items-end" title={`${d.day}: ${d.answers} إجابة (${d.fallbacks} بدون نموذج)`}>
              <div className="w-full rounded-t bg-gradient-to-t from-gold-600/70 to-gold-300 opacity-80" style={{ height: `${Math.max(d.answers ? 6 : 1.5, (d.answers / maxAnswers) * 100)}%` }} />
              {d.fallbacks > 0 && (
                <div
                  className="absolute bottom-0 w-full rounded-t bg-amber-400/60"
                  style={{ height: `${Math.max(2, (d.fallbacks / maxAnswers) * 100)}%` }}
                  aria-hidden="true"
                />
              )}
            </div>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[9px] text-white/30" dir="ltr">
          <span>{data.perDay[0]?.day.slice(5)}</span>
          <span>{data.perDay[data.perDay.length - 1]?.day.slice(5)}</span>
        </div>
        <p className="mt-2 text-[10px] text-white/35">الذهبي: كل الإجابات. الكهرماني: الجزء اللي اتجاوب من قاعدة المعرفة بدون نموذج.</p>
      </section>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel p-4">
          <h3 className="mb-2 text-sm font-semibold text-white/80">أكتر مصادر استُخدمت</h3>
          {data.topCited.length === 0 ? (
            <EmptyState copy={MONITOR_NO_SOURCES} compact testId="oracle-monitor-no-sources" />
          ) : (
            <ul className="space-y-1 text-xs text-white/70">
              {data.topCited.map((c) => (
                <li key={c.title} className="flex justify-between gap-2 border-b border-white/5 pb-1">
                  <span className="truncate">{c.title}</span>
                  <span className="tabular-nums text-gold-200" dir="ltr">
                    {c.count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel p-4">
          <h3 className="mb-2 text-sm font-semibold text-white/80">مين اللي رد</h3>
          {data.modelSplit.length === 0 ? (
            <EmptyState copy={MONITOR_NO_MODELS} compact testId="oracle-monitor-no-models" />
          ) : (
            <ul className="space-y-1 text-xs text-white/70">
              {data.modelSplit.map((m) => (
                <li key={m.model} className="flex justify-between gap-2 border-b border-white/5 pb-1">
                  <span className="truncate">{m.model}</span>
                  <span className="tabular-nums text-gold-200" dir="ltr">
                    {m.count}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[10px] text-white/35">طلبات إجراءات حساسة اتذكرت في المحادثات: {data.actionRequests} — كلها اترفضت تنفيذًا واتحوّلت لاقتراح.</p>
        </section>
      </div>
    </div>
  );
}
