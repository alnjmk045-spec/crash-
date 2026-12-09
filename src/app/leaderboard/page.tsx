'use client';
import { PageHero } from '@/components/PageHero';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LEADERBOARD_ENABLED } from '@/lib/feature-flags';
import { api } from '@/lib/client';
import { cn } from '@/lib/utils';
import { flagOf, getCountry } from '@/lib/countries';
import { medal } from '@/lib/leaderboard';

type UserLite = { username: string; displayName: string; avatarUrl: string | null; country: string | null };
type PointsRow = { rank: number; points: number; user: UserLite | null };
type RefRow = { rank: number; referrals: number; user: UserLite | null };
type BoardPayload = {
  points: PointsRow[];
  referrals: RefRow[];
  mine: { points: { rank: number; points: number } | null; referrals: { rank: number; referrals: number } | null } | null;
};
type WeeklyPayload = { items: { rank: number; score: number; sessions: number; user: UserLite | null }[] };

const TXT = {
  ar: {
    kicker: 'المنافسة',
    title: 'لوحات المتصدرين',
    sub: 'أعلى اللاعبين نقاطًا، وأكثر الناس دعوةً لأصدقائهم، وأبطال الأسبوع في ألعاب المهارة.',
    myRank: 'ترتيبك',
    pointsTab: 'النقاط',
    refsTab: 'الدعوات',
    weeklyTab: 'أبطال الأسبوع',
    pointsUnit: 'نقطة',
    refsUnit: 'دعوة',
    scoreUnit: 'نقطة',
    sessions: 'جلسة',
    empty: 'لا يوجد متصدرون بعد — كن أول من يصل للقمة.',
    signInHint: 'سجّل دخولك لتشوف ترتيبك هنا.',
    viewProfile: 'الملف الشخصي',
    share: 'شارك ترتيبك',
    weeklyNote: 'مجموع نقاط جلسات ألعاب المهارة خلال آخر 7 أيام.'
  },
  en: {
    kicker: 'Competition',
    title: 'Leaderboards',
    sub: 'Top point earners, the biggest inviters, and this week’s skill-game champions.',
    myRank: 'Your rank',
    pointsTab: 'Points',
    refsTab: 'Invites',
    weeklyTab: 'Weekly champions',
    pointsUnit: 'pts',
    refsUnit: 'invites',
    scoreUnit: 'pts',
    sessions: 'sessions',
    empty: 'No leaders yet — be the first to reach the top.',
    signInHint: 'Sign in to see your rank here.',
    viewProfile: 'View profile',
    share: 'Share your rank',
    weeklyNote: 'Total skill-game session scores over the last 7 days.'
  }
};

const MEDAL_STYLE: Record<string, string> = {
  gold: 'from-gold-300/40 to-gold-600/20 border-gold-400/60 text-gold-300',
  silver: 'from-zinc-300/30 to-zinc-500/10 border-zinc-300/50 text-zinc-200',
  bronze: 'from-amber-700/30 to-amber-900/10 border-amber-600/50 text-amber-500'
};

function Avatar({ user, size = 'h-11 w-11' }: { user: UserLite | null; size?: string }) {
  const initial = (user?.displayName ?? '?').trim().charAt(0) || '?';
  return (
    <span className={cn('grid shrink-0 place-items-center overflow-hidden rounded-full border border-gold-500/30 bg-gold-500/10 font-black text-gold-300', size)}>
      {user?.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        initial
      )}
    </span>
  );
}

function Row({
  rank,
  value,
  unit,
  user,
  extra,
  highlight
}: {
  rank: number;
  value: string;
  unit: string;
  user: UserLite | null;
  extra?: string;
  highlight?: boolean;
}) {
  const m = medal(rank);
  const body = (
    <div
      className={cn(
        'flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition',
        m
          ? cn('bg-gradient-to-l', MEDAL_STYLE[m])
          : 'border-white/10 bg-white/[0.03] hover:border-gold-500/30',
        highlight && 'ring-1 ring-gold-400/60'
      )}
    >
      <span className={cn('w-8 text-center text-sm font-black tabular-nums', m ? '' : 'text-zinc-400')}>{rank}</span>
      <Avatar user={user} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold text-zinc-100">
          {user ? user.displayName : '—'}
          {user?.country ? <span className="ms-1.5" title={getCountry(user.country)?.nameAr ?? user.country}>{flagOf(user.country)}</span> : null}
        </span>
        {user && user.displayName !== user.username ? <span className="block truncate text-xs text-zinc-500" dir="ltr">@{user.username}</span> : null}
      </span>
      {extra ? <span className="hidden text-xs text-zinc-500 sm:block">{extra}</span> : null}
      <span className="text-end">
        <span className="block text-sm font-black tabular-nums text-gold-300" dir="ltr">{value}</span>
        <span className="block text-[10px] text-zinc-500">{unit}</span>
      </span>
    </div>
  );
  return user ? (
    <Link href={`/u/${user.username}`} className="block">
      {body}
    </Link>
  ) : (
    body
  );
}

export default function LeaderboardPage() {
  // Leaderboards are disabled per the owner's decision (see lib/feature-flags).
  if (!LEADERBOARD_ENABLED) notFound();
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const [tab, setTab] = useState<'points' | 'refs' | 'weekly'>('points');
  const [board, setBoard] = useState<BoardPayload | null>(null);
  const [weekly, setWeekly] = useState<WeeklyPayload | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLang(document.documentElement.lang === 'en' ? 'en' : 'ar');
  }, []);
  const t = useMemo(() => TXT[lang], [lang]);
  const fmt = useCallback((n: number) => n.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US'), [lang]);

  useEffect(() => {
    api<BoardPayload>('/api/leaderboard')
      .then(setBoard)
      .catch(() => setFailed(true));
    api<WeeklyPayload>('/api/games/leaderboard')
      .then(setWeekly)
      .catch(() => setWeekly({ items: [] }));
  }, []);

  async function shareRank() {
    if (!board?.mine) return;
    const text = lang === 'ar'
      ? `ترتيبي على FORTRESS: #${board.mine.points?.rank ?? '—'} في النقاط و#${board.mine.referrals?.rank ?? '—'} في الدعوات. تحدّاني!`
      : `My FORTRESS ranks: #${board.mine.points?.rank ?? '—'} points, #${board.mine.referrals?.rank ?? '—'} invites. Beat me!`;
    const url = `${window.location.origin}/leaderboard`;
    if (navigator.share) {
      try { await navigator.share({ title: 'FORTRESS', text, url }); } catch { /* dismissed */ }
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener');
    }
  }

  const tabs = [
    { key: 'points' as const, label: t.pointsTab },
    { key: 'refs' as const, label: t.refsTab },
    { key: 'weekly' as const, label: t.weeklyTab }
  ];

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-24">
      <PageHero kicker={t.kicker} title={t.title} sub={t.sub} />

      {board?.mine ? (
        <div className="mb-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-gold-500/30 bg-gold-500/10 px-4 py-3 text-center">
            <p className="text-xs text-zinc-400">{t.myRank} — {t.pointsTab}</p>
            <p className="text-xl font-black text-gold-300" dir="ltr">#{fmt(board.mine.points?.rank ?? 0)}</p>
            <p className="text-xs text-zinc-500">{fmt(board.mine.points?.points ?? 0)} {t.pointsUnit}</p>
          </div>
          <div className="rounded-2xl border border-gold-500/30 bg-gold-500/10 px-4 py-3 text-center">
            <p className="text-xs text-zinc-400">{t.myRank} — {t.refsTab}</p>
            <p className="text-xl font-black text-gold-300" dir="ltr">#{fmt(board.mine.referrals?.rank ?? 0)}</p>
            <p className="text-xs text-zinc-500">{fmt(board.mine.referrals?.referrals ?? 0)} {t.refsUnit}</p>
          </div>
        </div>
      ) : null}
      {board?.mine ? (
        <button type="button" onClick={shareRank} className="btn btn-gold mx-auto -mt-2 mb-5 block px-6">
          {t.share}
        </button>
      ) : board && !board.mine ? (
        <p className="mb-5 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-center text-xs text-zinc-400">
          <Link href="/login" className="font-bold text-gold-300 hover:text-gold-200">{t.signInHint}</Link>
        </p>
      ) : null}

      <div className="mb-5 grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-1.5">
        {tabs.map((tb) => (
          <button
            key={tb.key}
            type="button"
            onClick={() => setTab(tb.key)}
            className={cn(
              'rounded-xl px-2 py-2 text-sm font-bold transition',
              tab === tb.key ? 'bg-gold-500/20 text-gold-200' : 'text-zinc-400 hover:text-zinc-200'
            )}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {failed ? (
        <p className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-center text-sm text-red-300">{t.empty}</p>
      ) : tab === 'points' ? (
        <div className="space-y-2">
          {board?.points.length
            ? board.points.map((r) => (
                <Row
                  key={`p-${r.rank}-${r.user?.username ?? 'x'}`}
                  rank={r.rank}
                  value={fmt(r.points)}
                  unit={t.pointsUnit}
                  user={r.user}
                  highlight={board.mine?.points?.rank === r.rank}
                />
              ))
            : <p className="py-8 text-center text-sm text-zinc-500">{board ? t.empty : '…'}</p>}
        </div>
      ) : tab === 'refs' ? (
        <div className="space-y-2">
          {board?.referrals.length
            ? board.referrals.map((r) => (
                <Row
                  key={`r-${r.rank}-${r.user?.username ?? 'x'}`}
                  rank={r.rank}
                  value={fmt(r.referrals)}
                  unit={t.refsUnit}
                  user={r.user}
                  highlight={board.mine?.referrals?.rank === r.rank}
                />
              ))
            : <p className="py-8 text-center text-sm text-zinc-500">{board ? t.empty : '…'}</p>}
        </div>
      ) : (
        <div className="space-y-2">
          <p className="mb-2 text-center text-xs text-zinc-500">{t.weeklyNote}</p>
          {weekly?.items.length
            ? weekly.items.map((r) => (
                <Row
                  key={`w-${r.rank}-${r.user?.username ?? 'x'}`}
                  rank={r.rank}
                  value={fmt(r.score)}
                  unit={t.scoreUnit}
                  user={r.user}
                  extra={`${fmt(r.sessions)} ${t.sessions}`}
                />
              ))
            : <p className="py-8 text-center text-sm text-zinc-500">{weekly ? t.empty : '…'}</p>}
        </div>
      )}
    </main>
  );
}
