'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { money } from '@/lib/client';
import type { Lang } from '@/lib/i18n';
import { ClubTile } from '@/components/club/ClubTile';

type Game = {
  slug: string;
  game: string;
  category: 'CLASSIC' | 'CRASH' | 'TABLE' | 'SLOTS';
  title: string;
  tagline: string;
  icon: string;
  rtp: string;
  enabled: boolean;
};

type Recent = { slug: string; game: string; stake: number; payout: number; createdAt: string };

const FAV_KEY = 'fortress_club_favorites';

const CAT_LABEL = {
  ar: { ALL: 'الكل', CLASSIC: 'طاولة كلاسيكية', CRASH: 'كراش وسرعة', TABLE: 'طاولة', SLOTS: 'سلوتس' },
  en: { ALL: 'All', CLASSIC: 'Classic', CRASH: 'Crash & speed', TABLE: 'Table', SLOTS: 'Slots' }
};

export function HubClient({
  lang,
  games,
  recent,
  signedIn
}: {
  lang: Lang;
  games: Game[];
  recent: Recent[];
  signedIn: boolean;
}) {
  const ar = lang === 'ar';
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<'ALL' | Game['category']>('ALL');
  const [favs, setFavs] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(FAV_KEY);
      if (raw) setFavs(JSON.parse(raw) as string[]);
    } catch {
      setFavs([]);
    }
  }, []);

  function toggleFav(slug: string) {
    setFavs((prev) => {
      const next = prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug];
      try {
        localStorage.setItem(FAV_KEY, JSON.stringify(next));
      } catch {
        /* storage disabled — favourites are a convenience, not state we depend on */
      }
      return next;
    });
  }

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return games.filter((g) => {
      if (cat !== 'ALL' && g.category !== cat) return false;
      if (!needle) return true;
      return g.title.toLowerCase().includes(needle) || g.slug.includes(needle) || g.game.toLowerCase().includes(needle);
    });
  }, [games, q, cat]);

  const favGames = games.filter((g) => favs.includes(g.slug));

  return (
    <>
      <div className="club-section-head">
        <h2>{ar ? 'كل الألعاب' : 'All games'}</h2>
        <span>{ar ? `${games.length} لعبة أصلية` : `${games.length} original games`}</span>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        <input
          className="club-input"
          style={{ maxWidth: 320 }}
          placeholder={ar ? 'ابحث باسم اللعبة…' : 'Search games…'}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label={ar ? 'بحث' : 'Search'}
        />
        <div className="club-chip-row">
          {(['ALL', 'CLASSIC', 'CRASH', 'TABLE', 'SLOTS'] as const).map((c) => (
            <button key={c} type="button" className="club-chip" data-on={cat === c} onClick={() => setCat(c)}>
              {CAT_LABEL[lang][c]}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="club-empty">{ar ? 'لا توجد لعبة مطابقة.' : 'No game matches that search.'}</div>
      ) : (
        <div className="club-grid">
          {filtered.map((g) => (
            <article key={g.slug} className="club-card">
              <div className="club-card-art">
                <ClubTile slug={g.slug} lang={lang} />
              </div>
              <div className="club-card-body">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                  <div>
                    <div className="club-card-title">{g.title}</div>
                    <div className="club-card-sub">{g.tagline}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFav(g.slug)}
                    aria-label={ar ? 'إضافة للمفضلة' : 'Toggle favourite'}
                    style={{
                      background: 'none',
                      border: 0,
                      cursor: 'pointer',
                      fontSize: 16,
                      lineHeight: 1,
                      color: favs.includes(g.slug) ? '#f7e7a8' : 'rgba(244,241,232,0.25)'
                    }}
                  >
                    ★
                  </button>
                </div>
                <div className="club-card-foot">
                  <span className="club-tag">{CAT_LABEL[lang][g.category]}</span>
                  <span className="club-rtp">عائد اللاعب {g.rtp}</span>
                </div>
                {g.enabled ? (
                  <div style={{ display: 'flex', gap: 8, marginBlockStart: 10 }}>
                    <Link
                      href={`/club/play/${g.slug}`}
                      className="club-btn club-btn-gold"
                      style={{ flex: 1, padding: '9px 10px', fontSize: 12.5 }}
                    >
                      {signedIn ? (ar ? 'لعب' : 'Play') : ar ? 'لعب تجريبي' : 'Demo'}
                    </Link>
                  </div>
                ) : (
                  <div className="club-alert" data-tone="warn" style={{ marginBlockStart: 10, fontSize: 11 }}>
                    {ar ? 'متوقفة مؤقتًا من الإدارة' : 'Temporarily disabled by admin'}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {favGames.length > 0 && (
        <>
          <div className="club-section-head">
            <h2>{ar ? 'المفضلة' : 'Favourites'}</h2>
            <span>{ar ? 'محفوظة على جهازك' : 'Saved on this device'}</span>
          </div>
          <div className="club-grid">
            {favGames.map((g) => (
              <Link key={g.slug} href={`/club/play/${g.slug}`} className="club-card">
                <div className="club-card-art">
                  <ClubTile slug={g.slug} lang={lang} />
                </div>
                <div className="club-card-body">
                  <div className="club-card-title">{g.title}</div>
                  <div className="club-card-sub">عائد اللاعب {g.rtp}</div>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}

      {signedIn && recent.length > 0 && (
        <>
          <div className="club-section-head">
            <h2>{ar ? 'آخر الجولات' : 'Recently played'}</h2>
            <Link href="/club/wallet" style={{ fontSize: 12, color: 'var(--c-gold)' }}>
              {ar ? 'كشف الحساب' : 'Full ledger'}
            </Link>
          </div>
          <div className="club-panel">
            <table className="club-table">
              <thead>
                <tr>
                  <th>{ar ? 'اللعبة' : 'Game'}</th>
                  <th>{ar ? 'الرهان' : 'Stake'}</th>
                  <th>{ar ? 'العائد' : 'Payout'}</th>
                  <th>{ar ? 'النتيجة' : 'Result'}</th>
                  <th>{ar ? 'الوقت' : 'When'}</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((r, i) => (
                  <tr key={`${r.slug}-${i}`}>
                    <td>{r.game}</td>
                    <td className="club-num">{money(r.stake)}</td>
                    <td className="club-num">{money(r.payout)}</td>
                    <td className={r.payout >= r.stake ? 'club-pos' : 'club-neg'}>
                      {r.payout >= r.stake ? `+${money(r.payout - r.stake)}` : `-${money(r.stake - r.payout)}`}
                    </td>
                    <td>{new Date(r.createdAt).toLocaleString(ar ? 'ar-EG' : 'en-US')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {!signedIn && (
        <div className="club-panel" style={{ marginBlockStart: 24 }}>
          <h3>{ar ? 'كيف يعمل الحساب المنفصل؟' : 'How the separate account works'}</h3>
          <p className="club-hint" style={{ marginBottom: 0 }}>
            {ar
              ? 'حساب الكازينو مستقل تمامًا عن حساب المنصة: تسجيل دخول مختلف، محفظة مختلفة، ورابط مختلف. الإيداع يتم عبر وكيل أو تحويل، والسحب يُراجع يدويًا بعد التحقق من الهوية. لا يمكن تحويل رصيد الكازينو إلى نقاط المنصة أو العكس.'
              : 'Your Club account is fully independent from your platform account: different sign-in, different wallet, different link. Deposits arrive through an agent or a transfer, and withdrawals are reviewed manually after identity verification. Club balance can never be converted into platform points, or the reverse.'}
          </p>
        </div>
      )}
    </>
  );
}
