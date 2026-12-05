import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { loadBets, loadSessions } from '@/lib/games/data';
import { buildHistory, totalsByUnit } from '@/lib/games/library';
import { LibraryNav } from '@/components/games/LibraryNav';

export const dynamic = 'force-dynamic';

const fmt = (d: Date) => d.toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'short', timeStyle: 'short' });

export default async function HistoryPage() {
  const me = await getCurrentUser().catch(() => null);
  if (!me) {
    return (
      <div className="space-y-5">
        <h1 className="heading">نتائجي</h1>
        <LibraryNav active="/games/history" />
        <p className="muted text-sm">
          سجّل الدخول لترى نتائجك. <Link className="text-gold-300" href="/login">تسجيل الدخول</Link>
        </p>
      </div>
    );
  }
  const [sessions, bets] = await Promise.all([loadSessions(me.id), loadBets(me.id)]);
  const entries = buildHistory(sessions, bets, 100);
  const totals = totalsByUnit(entries);
  return (
    <div className="space-y-5">
      <h1 className="heading">نتائجي</h1>
      <LibraryNav active="/games/history" />

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="panel p-4">
          <p className="text-xs text-white/50">ألعاب المهارة (نقاط)</p>
          <p className="mt-1 text-lg font-bold text-gold-300">{totals.POINTS.rounds} جولة</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs text-white/50">الكازينو (رصيد منفصل)</p>
          <p className="mt-1 text-lg font-bold text-gold-300">{totals.CASINO.rounds} جولة</p>
        </div>
      </div>
      <p className="text-[11px] text-white/40">رصيد الكازينو منفصل تمامًا عن نقاطك ولا يُجمع معها.</p>

      {entries.length === 0 ? (
        <p className="muted text-sm">لا توجد نتائج مسجلة بعد.</p>
      ) : (
        <ul className="space-y-2">
          {entries.map((e, i) => (
            <li key={i} className="panel flex items-center justify-between gap-3 px-4 py-2 text-xs">
              <span className="text-white">{e.gameKey}</span>
              <span className="text-white/40">{fmt(e.at)}</span>
              <span className="text-gold-300">
                {e.kind === 'skill' ? `${e.value} نقطة` : `رهان ${e.staked} · عائد ${e.value} (كازينو)`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
