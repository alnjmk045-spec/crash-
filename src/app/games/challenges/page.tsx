import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { loadSessions } from '@/lib/games/data';
import { challengeProgress } from '@/lib/games/challenges';
import { LibraryNav } from '@/components/games/LibraryNav';

export const dynamic = 'force-dynamic';

export default async function ChallengesPage() {
  const me = await getCurrentUser().catch(() => null);
  if (!me) {
    return (
      <div className="space-y-5">
        <h1 className="heading">التحديات</h1>
        <LibraryNav active="/games/challenges" />
        <p className="muted text-sm">
          سجّل الدخول لتتابع تقدمك. <Link className="text-gold-300" href="/login">تسجيل الدخول</Link>
        </p>
      </div>
    );
  }
  const list = challengeProgress(await loadSessions(me.id, 500));
  const groups = [
    { title: 'تحديات اليوم', items: list.filter((c) => c.scope === 'DAILY') },
    { title: 'تحديات الأسبوع', items: list.filter((c) => c.scope === 'WEEKLY') }
  ];
  return (
    <div className="space-y-5">
      <h1 className="heading">التحديات</h1>
      <LibraryNav active="/games/challenges" />
      <p className="muted text-sm">يُحسب تقدمك من جولاتك المحقّقة على الخادم. التحديات للمتعة والتتبع فقط، بدون نقاط أو جوائز.</p>
      {groups.map((g) => (
        <section key={g.title} className="space-y-2">
          <h2 className="font-display text-lg font-bold text-white">{g.title}</h2>
          {g.items.map((c) => (
            <div key={c.id} className="panel p-4">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-white">{c.titleAr}</span>
                <span className={c.done ? 'text-gold-300' : 'text-white/50'}>
                  {c.done ? 'تم ✓' : `${c.progress} / ${c.target}`}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-gold-500" style={{ width: `${Math.round((c.progress / c.target) * 100)}%` }} />
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
