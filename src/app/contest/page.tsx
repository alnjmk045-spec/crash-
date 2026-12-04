'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';

type Entry = { rank: number; username: string; points: number; isMe: boolean };
type Contest = {
  id: string;
  title: string;
  description: string | null;
  prize: string;
  topN: number;
  startsAt: string;
  endsAt: string;
  status: 'upcoming' | 'active' | 'ended';
  entries: Entry[];
  myPoints: number | null;
  myRank: number | null;
};

const fmt = (d: string) =>
  new Date(d).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const STATUS: Record<Contest['status'], string> = {
  active: 'شغالة دلوقتي',
  upcoming: 'هتبدأ قريب',
  ended: 'خلصت'
};

export default function ContestPage() {
  const [contest, setContest] = useState<Contest | null | undefined>(undefined);

  useEffect(() => {
    api<{ contest: Contest | null }>('/api/contest')
      .then((r) => setContest(r.contest))
      .catch(() => setContest(null));
  }, []);

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-6">
      <header>
        <p className="eyebrow">مسابقة</p>
        <h1 className="display-lg mt-2 !text-2xl">مسابقة الفترة</h1>
        <p className="lede mt-2">مسابقة بوقت محدد، والجايزة لأعلى {contest?.topN ?? 3} في النقاط خلال فترة المسابقة.</p>
      </header>

      {contest === undefined && <div className="skeleton h-40" />}

      {contest === null && (
        <div className="panel p-8 text-center">
          <p className="text-sm text-white/60">مفيش مسابقة شغالة دلوقتي. تابعنا، هنعلن المسابقة الجاية قريب.</p>
          <Link href="/" className="btn-outline mt-4 inline-block">الرئيسية</Link>
        </div>
      )}

      {contest && (
        <>
          <div className="luxe-flat p-5">
            <div className="flex items-start justify-between gap-3">
              <p className="text-base font-bold text-white">{contest.title}</p>
              <span className="shrink-0 rounded-full border border-gold-500/30 bg-gold-500/10 px-2.5 py-1 text-[11px] font-semibold text-gold-300">{STATUS[contest.status]}</span>
            </div>
            {contest.description && <p className="mt-2 text-sm text-white/70">{contest.description}</p>}
            <div className="mt-4 rounded-xl border border-gold-500/25 bg-gold-500/10 px-4 py-3">
              <p className="text-[11px] font-semibold text-gold-300">الجايزة</p>
              <p className="mt-1 whitespace-pre-line text-sm font-bold leading-relaxed text-white">{contest.prize}</p>
            </div>
            <p className="mt-3 text-xs text-white/50">
              من {fmt(contest.startsAt)} إلى {fmt(contest.endsAt)}
            </p>
          </div>

          <div className="luxe-flat p-5">
            <p className="text-sm font-bold text-white">المتصدرون</p>
            {contest.entries.length === 0 ? (
              <p className="mt-3 text-xs text-white/50">لسه محدش جمع نقاط في فترة المسابقة. ابدأ من دلوقتي.</p>
            ) : (
              <ol className="mt-3 space-y-2">
                {contest.entries.map((e) => (
                  <li
                    key={e.username}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-sm ${
                      e.isMe ? 'border-gold-500/40 bg-gold-500/10 text-white' : 'border-white/10 bg-white/[0.02] text-white/80'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="w-5 text-center text-xs font-black text-gold-300">{e.rank}</span>
                      <span className="font-semibold">{e.username}</span>
                      {e.isMe && <span className="text-[10px] text-gold-300">(إنت)</span>}
                    </span>
                    <span className="text-xs font-bold text-white/70">{e.points.toLocaleString('ar-EG')} نقطة</span>
                  </li>
                ))}
              </ol>
            )}
            {contest.myRank !== null && (
              <p className="mt-3 text-xs text-white/60">
                مركزك الحالي: {contest.myRank} — جمعت {(contest.myPoints ?? 0).toLocaleString('ar-EG')} نقطة في المسابقة.
              </p>
            )}
            {contest.status === 'ended' && (
              <p className="mt-3 text-xs text-white/50">المسابقة خلصت والمتصدرين ثابتين. الجايزة بتتسلم من الإدارة.</p>
            )}
          </div>

          <p className="text-center text-xs text-white/40">
            النقاط بتتحسب من نشاطك في المنصة خلال فترة المسابقة فقط. <Link href="/rewards" className="text-gold-300">اعرف إزاي تكسب نقاط</Link>
          </p>
        </>
      )}
    </div>
  );
}
