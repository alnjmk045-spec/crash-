'use client';

import { useEffect, useState } from 'react';
import { Ratio } from '@/components/Ratio';
import { api, ApiClientError } from '@/lib/client';
import { cn } from '@/lib/utils';
import DailyChallengeCard from '@/components/DailyChallengeCard';

type TaskView = {
  id: string;
  kind: 'DAILY' | 'WEEKLY' | 'SPECIAL' | 'ONE_TIME';
  titleAr: string;
  descriptionAr: string;
  icon: string;
  target: number;
  rewardPoints: number;
  progress: number;
  completed: boolean;
  claimed: boolean;
  endsAt: string | null;
  sponsor: { name: string; url: string | null; logoUrl: string | null } | null;
};

const SECTIONS: { kind: TaskView['kind']; title: string; hint: string }[] = [
  { kind: 'DAILY', title: 'مهام اليوم', hint: 'بتتجدد كل يوم 12 بالليل بتوقيت UTC.' },
  { kind: 'WEEKLY', title: 'مهام الأسبوع', hint: 'بتتجدد كل اثنين 12 بالليل بتوقيت UTC.' },
  { kind: 'SPECIAL', title: 'مهام خاصة', hint: 'لفترة محدودة.' },
  { kind: 'ONE_TIME', title: 'إنجازات لمرة واحدة', hint: 'تكمّلها مرة وتاخد مكافأتها.' }
];

export default function TasksClient() {
  const [tasks, setTasks] = useState<TaskView[] | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  function load() {
    api<{ tasks: TaskView[] }>('/api/tasks')
      .then((r) => setTasks(r.tasks))
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر التحميل'));
  }
  useEffect(load, []);

  async function claim(id: string) {
    setBusy(id);
    setMsg('');
    setError('');
    try {
      const r = await api<{ points: number }>('/api/tasks/claim', { method: 'POST', json: { taskId: id } });
      setMsg(`تم استلام ${r.points} نقطة ✅`);
      load();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'تعذّر الاستلام');
    } finally {
      setBusy(null);
    }
  }

  const card = <DailyChallengeCard />;

  if (error && !tasks) {
    return (
      <div className="panel mx-auto max-w-md p-6 text-center">
        <p className="text-sm text-red-300">{error}</p>
        <a href="/login" className="btn-gold mt-4">تسجيل الدخول</a>
      </div>
    );
  }
  if (!tasks) return <div className="skeleton h-64" />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="heading">المهام والمكافآت</h1>
        <p className="muted mt-1 text-sm">خلّص المهام واستلم نقاط. التقدّم بيتحسب من نشاطك الفعلي على المنصة.</p>
      </div>
      {msg && <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">{msg}</p>}
      {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}

      {card}

      {SECTIONS.map((s) => {
        const list = tasks.filter((t) => t.kind === s.kind);
        if (list.length === 0) return null;
        return (
          <section key={s.kind}>
            <h2 className="heading text-xl">{s.title}</h2>
            <p className="muted mb-3 text-[11px]">{s.hint}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {list.map((t) => {
                const pct = Math.round((t.progress / t.target) * 100);
                return (
                  <div key={t.id} className="panel p-4">
                    <div className="flex items-start gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold-500/12 text-xl">{t.icon}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-white">{t.titleAr}</p>
                        {t.descriptionAr && <p className="text-[11px] text-white/45">{t.descriptionAr}</p>}
                        {t.sponsor && (
                          <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-relaxed text-white/40">
                            {t.sponsor.logoUrl && (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={t.sponsor.logoUrl}
                                alt=""
                                width={14}
                                height={14}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                className="h-3.5 w-3.5 shrink-0 rounded object-cover"
                              />
                            )}
                            <span className="shrink-0">بالتعاون مع</span>
                            {t.sponsor.url ? (
                              <a
                                href={t.sponsor.url}
                                target="_blank"
                                rel="sponsored nofollow noopener noreferrer"
                                className="font-semibold text-gold-300/80 underline decoration-dotted underline-offset-2"
                              >
                                {t.sponsor.name}
                              </a>
                            ) : (
                              <span className="font-semibold text-white/60">{t.sponsor.name}</span>
                            )}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 text-sm font-bold text-gold-300">+{t.rewardPoints} ★</span>
                    </div>
                    <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full bg-gold-sheen transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <Ratio a={t.progress} b={t.target} className="text-[11px] text-white/50" />
                      <button
                        onClick={() => claim(t.id)}
                        disabled={!t.completed || t.claimed || busy === t.id}
                        className={cn('btn-gold !px-4 !py-1.5 text-xs', (!t.completed || t.claimed) && 'opacity-50')}
                      >
                        {t.claimed ? 'تم الاستلام' : t.completed ? 'استلم' : 'جارٍ'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
