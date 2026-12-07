'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';
import { cn } from '@/lib/utils';
import { LEADERBOARD_ENABLED } from '@/lib/feature-flags';

type Challenge = {
  day: string;
  required: number;
  reward: number;
  done: number;
  completed: boolean;
  claimed: boolean;
  remaining: number;
};

type Task = {
  id: string;
  code: string;
  kind: string;
  titleAr: string;
  descriptionAr: string;
  icon: string;
  target: number;
  rewardPoints: number;
  progress: number;
  completed: boolean;
  claimed: boolean;
};

const pts = (n: number) => n.toLocaleString('en-US');

/**
 * Daily challenges. The challenge itself is "finish N daily tasks today", so the
 * progress shown here is the member's real claimed-task count for today, and the
 * reward is only credited by the server once that count is reached.
 */
export default function ChallengesPage() {
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [needLogin, setNeedLogin] = useState(false);
  const [busy, setBusy] = useState('');

  const load = useCallback(() => {
    return Promise.all([api<{ challenge: Challenge }>('/api/challenges/daily'), api<{ tasks: Task[] }>('/api/tasks')])
      .then(([c, t]) => {
        setChallenge(c.challenge);
        setTasks(t.tasks.filter((x) => x.kind === 'DAILY'));
        setErr('');
      })
      .catch((e) => {
        if (e instanceof ApiClientError && e.status === 401) setNeedLogin(true);
        else setErr(e instanceof ApiClientError ? e.message : 'تعذّر تحميل التحديات');
      });
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function claimChallenge() {
    setBusy('challenge');
    setNote('');
    try {
      const r = await api<{ points?: number }>('/api/challenges/daily', { method: 'POST' });
      setNote(`تم استلام ${pts(r.points ?? challenge?.reward ?? 0)} نقطة على تحدي اليوم.`);
      await load();
    } catch (e) {
      setNote(e instanceof ApiClientError ? e.message : 'تعذّر استلام المكافأة');
    } finally {
      setBusy('');
    }
  }

  async function claimTask(id: string) {
    setBusy(id);
    setNote('');
    try {
      await api<{ points: number }>('/api/tasks/claim', { method: 'POST', json: { taskId: id } });
      await load();
    } catch (e) {
      setNote(e instanceof ApiClientError ? e.message : 'تعذّر استلام المهمة');
    } finally {
      setBusy('');
    }
  }

  const pct = challenge && challenge.required > 0 ? Math.min(100, Math.round((challenge.done / challenge.required) * 100)) : 0;

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      <header>
        <p className="eyebrow">تحديات</p>
        <h1 className="display-lg mt-2 !text-2xl">تحدي اليوم</h1>
        <p className="lede mt-2">خلّص عدد من مهام اليوم واستلم مكافأة إضافية. التقدّم بيتحدّث لوحده مع كل مهمة بتستلمها.</p>
      </header>

      {err && <div className="panel border-red-500/40 p-3 text-sm text-red-300">{err}</div>}
      {note && <div className="panel border-gold-500/40 p-3 text-sm text-gold-200">{note}</div>}

      {needLogin && (
        <div className="panel space-y-3 p-5 text-center">
          <p className="text-sm font-bold text-white">سجّل الدخول الأول</p>
          <p className="text-xs text-white/60">التقدّم والمكافآت بتتحسب على حسابك.</p>
          <Link href="/login" className="btn btn-luxe inline-flex h-9 px-4 text-xs">
            تسجيل الدخول
          </Link>
        </div>
      )}

      {challenge && (
        <section className="panel space-y-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-white">خلّص {challenge.required} مهام من مهام اليوم</p>
              <p className="mt-1 text-xs text-white/55">
                {challenge.done} من {challenge.required}
                {challenge.completed ? '' : ` — فاضل ${challenge.remaining}`}
              </p>
            </div>
            <span className="rounded-full border border-gold-500/40 px-3 py-1 text-xs font-bold text-gold-300">
              +{pts(challenge.reward)} نقطة
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-gold-500 transition-all" style={{ width: `${pct}%` }} />
          </div>

          {challenge.claimed ? (
            <p className="text-xs text-emerald-300">استلمت مكافأة النهارده. تحدي جديد بكرة.</p>
          ) : challenge.completed ? (
            <button onClick={claimChallenge} disabled={busy === 'challenge'} className="btn-gold w-full !py-2 text-sm">
              {busy === 'challenge' ? 'جارٍ...' : `استلم ${pts(challenge.reward)} نقطة`}
            </button>
          ) : (
            <p className="text-xs text-white/55">لسه محتاج تخلّص {challenge.remaining} مهام. المهام تحت.</p>
          )}
        </section>
      )}

      {tasks.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-white">مهام اليوم</h2>
          {tasks.map((t) => (
            <div key={t.id} className="panel flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">{t.titleAr}</p>
                <p className="mt-1 text-xs text-white/55">
                  {Math.min(t.progress, t.target)} من {t.target} — {pts(t.rewardPoints)} نقطة
                </p>
              </div>
              <button
                onClick={() => claimTask(t.id)}
                disabled={!t.completed || t.claimed || busy === t.id}
                className={cn('btn-gold shrink-0 !px-4 !py-1.5 text-xs', (!t.completed || t.claimed) && 'opacity-50')}
              >
                {t.claimed ? 'تم الاستلام' : t.completed ? 'استلم' : 'جارٍ'}
              </button>
            </div>
          ))}
        </section>
      )}

      <div className="flex flex-wrap gap-3 text-xs">
        <Link href="/tasks" className="text-gold-300 underline">
          كل المهام
        </Link>
        <Link href="/earn" className="text-gold-300 underline">
          طرق كسب النقاط
        </Link>
        {LEADERBOARD_ENABLED && (
          <Link href="/leaderboard" className="text-gold-300 underline">
            المتصدرين
          </Link>
        )}
      </div>
    </div>
  );
}
