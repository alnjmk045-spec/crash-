'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, money } from '@/lib/client';
import type { Lang } from '@/lib/i18n';

type Tournament = {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  kind: string;
  game: string | null;
  entryFee: number;
  prizePool: number;
  status: string;
  startsAt: string;
  endsAt: string;
  minRounds: number;
  entries: number;
  joined: boolean;
  open: boolean;
  blockedReason: string | null;
};

type Standing = {
  rank: number;
  username: string;
  rounds: number;
  turnover: number;
  net: number;
  bestMultiplier: number;
  flagged: boolean;
  qualified: boolean;
};

const STATUS_TONE: Record<string, 'good' | 'warn' | 'bad'> = {
  RUNNING: 'good',
  SCHEDULED: 'warn',
  ENDED: 'bad',
  CANCELLED: 'bad'
};

export function TournamentsClient({
  lang,
  currency,
  signedIn,
  initial
}: {
  lang: Lang;
  currency: string;
  signedIn: boolean;
  initial: Tournament[];
}) {
  const ar = lang === 'ar';
  const locale = ar ? 'ar-EG' : 'en-US';
  const [list, setList] = useState<Tournament[]>(initial);
  const [selected, setSelected] = useState<string | null>(null);
  const [board, setBoard] = useState<Standing[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null);

  const loadBoard = useCallback(async (slug: string) => {
    setSelected(slug);
    setBoard([]);
    try {
      const data = await api<{ data: { standings: Standing[] } }>(`/api/club/tournaments?slug=${encodeURIComponent(slug)}`);
      setBoard(data.data.standings);
    } catch {
      setBoard([]);
    }
  }, []);

  useEffect(() => {
    if (initial.length > 0 && initial[0].status === 'RUNNING') void loadBoard(initial[0].slug);
  }, [initial, loadBoard]);

  async function join(slug: string) {
    setBusy(slug);
    setMsg(null);
    try {
      await api('/api/club/tournaments', { method: 'POST', json: { slug } });
      setList((prev) => prev.map((t) => (t.slug === slug ? { ...t, joined: true, entries: t.entries + 1 } : t)));
      setMsg({ tone: 'good', text: ar ? 'تم الانضمام. جولاتك القادمة تُحسب تلقائيًا.' : 'Joined. Your next rounds count automatically.' });
      await loadBoard(slug);
    } catch (err) {
      setMsg({ tone: 'bad', text: err instanceof Error ? err.message : ar ? 'فشل الانضمام' : 'Join failed' });
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <div className="club-alert" data-tone="warn" style={{ marginBottom: 16 }}>
        {ar
          ? 'البطولات المجانية فقط مفعّلة: بدون رسوم دخول وبدون جوائز نقدية. البطولات المدفوعة موجودة في النظام لكنها محجوبة حتى موافقة المالك والمراجعة القانونية.'
          : 'Only free tournaments are enabled: no entry fee, no cash prizes. Paid tournaments exist in the model but stay blocked until owner approval and legal review.'}
      </div>

      {msg && (
        <div className="club-alert" data-tone={msg.tone} style={{ marginBottom: 16 }}>
          {msg.text}
        </div>
      )}

      <div className="club-grid">
        {list.map((t) => (
          <article key={t.slug} className="club-card">
            <div className="club-card-body">
              <div className="club-card-title">{ar ? t.titleAr : t.titleEn}</div>
              <div className="club-card-sub">
                {t.kind === 'FREE' ? (ar ? 'مجانية' : 'Free entry') : ar ? 'مدفوعة' : 'Paid'}
                {' · '}
                {t.game ? t.game : ar ? 'كل الألعاب' : 'All games'}
              </div>
              <div className="club-card-foot" style={{ marginTop: 10 }}>
                <span className="club-tag" data-tone={STATUS_TONE[t.status] ?? 'warn'}>
                  {t.status}
                </span>
                <span className="club-rtp">
                  {t.entries} {ar ? 'مشارك' : 'players'}
                </span>
              </div>
              <div className="club-hint" style={{ marginTop: 8 }}>
                {ar ? 'الحد الأدنى' : 'Minimum'}: {t.minRounds} {ar ? 'جولة' : 'rounds'}
                {' · '}
                {new Date(t.startsAt).toLocaleDateString(locale)} → {new Date(t.endsAt).toLocaleDateString(locale)}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <button type="button" className="club-btn club-btn-line" style={{ flex: 1 }} onClick={() => void loadBoard(t.slug)}>
                  {ar ? 'الترتيب' : 'Standings'}
                </button>
                {t.open && signedIn && !t.joined && (
                  <button
                    type="button"
                    className="club-btn club-btn-gold"
                    style={{ flex: 1 }}
                    disabled={busy === t.slug}
                    onClick={() => void join(t.slug)}
                  >
                    {busy === t.slug ? '…' : ar ? 'انضمام' : 'Join'}
                  </button>
                )}
                {t.joined && (
                  <span className="club-tag" data-tone="good" style={{ alignSelf: 'center' }}>
                    {ar ? 'منضم' : 'Joined'}
                  </span>
                )}
                {!t.open && t.blockedReason && (
                  <span className="club-tag" data-tone="bad" style={{ alignSelf: 'center' }}>
                    {ar ? 'محجوبة' : 'Blocked'}
                  </span>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      {selected && (
        <>
          <div className="club-section-head">
            <h2>{ar ? 'الترتيب' : 'Standings'}</h2>
            <span>{selected}</span>
          </div>
          <div className="club-panel">
            {board.length === 0 ? (
              <div className="club-empty">{ar ? 'لا يوجد مشاركون بعد.' : 'No entries yet.'}</div>
            ) : (
              <table className="club-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{ar ? 'اللاعب' : 'Player'}</th>
                    <th>{ar ? 'الجولات' : 'Rounds'}</th>
                    <th>{ar ? 'الحجم' : 'Turnover'}</th>
                    <th>{ar ? 'الصافي' : 'Net'}</th>
                    <th>{ar ? 'أفضل مضاعف' : 'Best'}</th>
                  </tr>
                </thead>
                <tbody>
                  {board.map((s) => (
                    <tr key={`${s.rank}-${s.username}`} style={{ opacity: s.qualified ? 1 : 0.55 }}>
                      <td>{s.rank}</td>
                      <td>
                        {s.username}
                        {s.flagged && (
                          <span className="club-tag" data-tone="bad" style={{ marginInlineStart: 6 }}>
                            {ar ? 'مراجعة' : 'review'}
                          </span>
                        )}
                      </td>
                      <td>{s.rounds}</td>
                      <td>{money(s.turnover, currency, locale)}</td>
                      <td style={{ color: s.net >= 0 ? 'var(--c-win)' : 'var(--c-loss)' }}>{money(s.net, currency, locale)}</td>
                      <td>{s.bestMultiplier.toFixed(2)}×</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="club-hint" style={{ marginTop: 10 }}>
              {ar
                ? 'الترتيب يعتمد على صافي الربح من الجولات المسوّاة فقط. الصفوف الباهتة لم تصل للحد الأدنى من الجولات. أي صف عليه علامة «مراجعة» موقوف حتى يراجعه فريق الإدارة.'
                : 'Ranking uses net result from settled rounds only. Faded rows have not reached the minimum round count. Any row marked "review" is paused until staff check it.'}
            </p>
          </div>
        </>
      )}
    </>
  );
}
