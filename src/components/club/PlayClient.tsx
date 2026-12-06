'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, money } from '@/lib/client';
import { setSfxEnabled, sfxEnabled, sfxLose, sfxTick, sfxWin } from '@/lib/club/sfx';
import type { Lang } from '@/lib/i18n';
import { ClubRouletteWheel } from '@/components/club/ClubRouletteWheel';
import { ClubRouletteCloth } from '@/components/club/ClubRouletteCloth';
import { ClubCrashBoard } from '@/components/club/ClubCrashBoard';
import { ClubPlinkoBoard } from '@/components/club/ClubPlinkoBoard';
import { ClubMinesBoard, type MinesRoundView } from '@/components/club/ClubMinesBoard';
import { pickOneShotRound } from '@/lib/club/round-payload';
import { demoPress, msToReach, multiplierAt, startDemoRound, toCents, type DemoRound } from '@/lib/club/crash-demo';
import { MINES_CELLS, minesMultiplier, placeMines } from '@/lib/club/mines';
import {
  blackjackAction,
  blackjackValue,
  cardLabel,
  dealBlackjack,
  type BlackjackState
} from '@/lib/club/games';

type Game = {
  slug: string;
  game: string;
  title: string;
  tagline: string;
  icon: string;
  rtp: string;
  category: string;
  rules: string[];
  minBet: number;
  maxBet: number;
  enabled: boolean;
  demoEnabled: boolean;
};

type Round = {
  id?: string;
  stake?: number;
  payout: number;
  multiplier: number;
  outcome: Record<string, unknown>;
  createdAt?: string;
};

/**
 * Money is always rendered left-to-right and isolated, so an Arabic paragraph
 * cannot reorder the digits and the currency mark (which made "0.50 - 1,000.00"
 * read as "0.505 - 1,000,005").
 */
function Amt({ cents, currency = 'USD', ar }: { cents: number; currency?: string; ar: boolean }) {
  return (
    <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>
      {money(cents, currency, ar ? 'ar-EG' : 'en-US')}
    </bdi>
  );
}

type Props = {
  lang: Lang;
  game: Game;
  signedIn: boolean;
  balance: number;
  currency: string;
  history: Round[];
};

const CHIPS = [100, 500, 1000, 5000, 10000];

function rid() {
  try {
    return crypto.randomUUID();
  } catch {
    return `r_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function PlayClient({ lang, game, signedIn, balance, currency, history }: Props) {
  const ar = lang === 'ar';
  const [stake, setStake] = useState(game.minBet);
  const [demo, setDemo] = useState(!signedIn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Round | null>(null);
  const [log, setLog] = useState<Round[]>(history);
  const [bal, setBal] = useState(balance);
  const [sound, setSound] = useState(true);
  // A click before hydration reaches no handler at all: the button looked live
  // and did nothing. Until the client is live it says so instead.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  useEffect(() => {
    setSound(sfxEnabled());
  }, []);

  // per-game controls
  const [betType, setBetType] = useState('red');
  const [number, setNumber] = useState(17);
  const [target, setTarget] = useState(50);
  const [direction, setDirection] = useState('over');
  const [autoCashout, setAutoCashout] = useState(2);
  const [mines, setMines] = useState(3);
  // The mines board is a round with a life of its own: the server holds the
  // stake while it is open, so the board renders the round the server returned.
  const [minesRound, setMinesRound] = useState<MinesRoundView | null>(null);
  const [rows, setRows] = useState(16);
  const [risk, setRisk] = useState('medium');
  const [side, setSide] = useState('player');
  const [dtSide, setDtSide] = useState('dragon');
  const [sicBet, setSicBet] = useState('big');
  const [limboTarget, setLimboTarget] = useState(2);
  const [towerDiff, setTowerDiff] = useState('medium');
  const [towerLevels, setTowerLevels] = useState(3);
  const [hiLoGuess, setHiLoGuess] = useState('higher');

  // blackjack state
  const [bj, setBj] = useState<{ id: string; player: string[]; dealer: string[]; done: boolean; value: number } | null>(null);

  // crash state: the round lives on the server, the board only watches it
  const [crashRound, setCrashRound] = useState<{ id: string; stake: number; startedAt: string } | null>(null);
  const [crashPoint, setCrashPoint] = useState<number | null>(null);
  const [crashPayout, setCrashPayout] = useState<number | null>(null);
  const [crashWon, setCrashWon] = useState<boolean | null>(null);
  const [crashHistory, setCrashHistory] = useState<number[]>([]);
  // A demo crash round lives entirely in the browser: no round row, no wallet,
  // no request. The drawn crash point sits in a ref, so nothing renders it
  // before the round is over.
  const demoRound = useRef<DemoRound | null>(null);
  const demoTimer = useRef<number | null>(null);
  // A demo blackjack hand is dealt and played in the browser with the same
  // engine the server uses: no round row, no wallet, no request. Signed-in
  // players who leave demo off still play the real, server-settled hand.
  const bjDemoState = useRef<BlackjackState | null>(null);

  const params = useMemo(() => {
    switch (game.game) {
      case 'ROULETTE':
        return { betType, number };
      case 'DICE':
        return { target, direction };
      case 'CRASH':
        return { autoCashout };
      case 'MINES':
        return { mines };
      case 'PLINKO':
        return { rows, risk };
      case 'BACCARAT':
        return { bet: side };
      case 'DRAGON_TIGER':
        return { bet: dtSide };
      case 'SIC_BO':
        return { bet: sicBet };
      case 'LIMBO':
        return { target: limboTarget };
      case 'TOWER':
        return { difficulty: towerDiff, levels: towerLevels };
      case 'HILO':
        return { guess: hiLoGuess };
      default:
        return {};
    }
  }, [game.game, betType, number, target, direction, autoCashout, mines, rows, risk, side, dtSide, sicBet, limboTarget, towerDiff, towerLevels, hiLoGuess]);

  const refreshBalance = useCallback(async () => {
    try {
      const data = await api<{ wallet: { balance: number } | null }>('/api/club/wallet');
      if (data.wallet) setBal(data.wallet.balance);
    } catch {
      /* balance refresh is best effort; the next round re-reads it server-side */
    }
  }, []);

  type CrashRound = {
    id: string;
    status: string;
    stake: number;
    startedAt: string;
    payout: number;
    crashPoint: number | null;
  };

  // A crash round is settled by the server; this folds whatever came back into
  // the board. The crash point only arrives once the round is over.
  function applyCrashRound(r: CrashRound) {
    setCrashRound({ id: r.id, stake: r.stake, startedAt: r.startedAt });
    if (r.status === 'PENDING' || typeof r.crashPoint !== 'number') return;
    setCrashPoint(r.crashPoint);
    setCrashPayout(r.payout);
    setCrashWon(r.payout > 0);
    setCrashHistory((h) => [r.crashPoint as number, ...h].slice(0, 20));
    setResult({
      id: r.id,
      stake: r.stake,
      payout: r.payout,
      multiplier: r.payout > 0 ? r.payout / r.stake : 0,
      outcome: { crashPoint: r.crashPoint }
    });
    if (r.payout > 0) sfxWin();
    else sfxLose();
    void refreshBalance();
  }

  function finishDemoCrash(crash: number) {
    setCrashPoint(crash);
    setCrashPayout(0);
    setCrashWon(false);
    setCrashHistory((h) => [crash, ...h].slice(0, 20));
    setResult({ payout: 0, multiplier: 0, outcome: { crashPoint: crash, demo: true } });
    sfxLose();
  }

  function startCrashDemo() {
    if (demoTimer.current) window.clearTimeout(demoTimer.current);
    const { round, endsAt } = startDemoRound(stake);
    demoRound.current = round;
    setCrashPoint(null);
    setCrashPayout(null);
    setCrashWon(null);
    setResult(null);
    setCrashRound({ id: `demo-${round.startedAt}`, stake: round.stake, startedAt: new Date(round.startedAt).toISOString() });
    sfxTick();
    demoTimer.current = window.setTimeout(() => finishDemoCrash(round.crashPoint), Math.max(0, endsAt - Date.now()) + 60);
  }

  async function startCrash() {
    // Signed out, or demo mode on: the round never leaves the browser.
    if (!signedIn || demo) {
      startCrashDemo();
      return;
    }
    setError(null);
    setBusy(true);
    setResult(null);
    setCrashPoint(null);
    setCrashPayout(null);
    setCrashWon(null);
    sfxTick();
    try {
      const res = await api<{ round: CrashRound }>('/api/club/play/crash', {
        method: 'POST',
        json: { stake, requestId: rid() }
      });
      applyCrashRound(res.round);
      if (!demo) await refreshBalance();
    } catch (e) {
      setError(e instanceof Error ? e.message : ar ? 'فشل بدء الجولة' : 'Round failed');
    } finally {
      setBusy(false);
    }
  }

  async function cashOutCrash() {
    if (!crashRound) return;
    if (demoRound.current) {
      if (demoTimer.current) window.clearTimeout(demoTimer.current);
      const round = demoRound.current;
      demoRound.current = null;
      const out = demoPress(round);
      setCrashPoint(out.crashPoint);
      setCrashPayout(out.payout);
      setCrashWon(out.won);
      setCrashHistory((h) => [out.crashPoint, ...h].slice(0, 20));
      setResult({ id: crashRound.id, stake: round.stake, payout: out.payout, multiplier: out.multiplier, outcome: { crashPoint: out.crashPoint, demo: true } });
      if (out.won) sfxWin();
      else sfxLose();
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ round: CrashRound }>('/api/club/play/crash/cashout', {
        method: 'POST',
        json: { roundId: crashRound.id }
      });
      applyCrashRound(res.round);
    } catch (e) {
      setError(e instanceof Error ? e.message : ar ? 'فشل السحب' : 'Cash out failed');
    } finally {
      setBusy(false);
    }
  }

  // While a crash round is live the board polls it: the crash point is only
  // ever learned from the server, once the round is over.
  useEffect(() => {
    if (game.game !== 'CRASH' || !crashRound || crashPoint !== null || demoRound.current) return;
    const id = window.setInterval(() => {
      void api<{ round: CrashRound | null }>(
        `/api/club/play/crash?roundId=${encodeURIComponent(crashRound.id)}`
      )
        .then((res) => {
          if (res.round) applyCrashRound(res.round);
        })
        .catch(() => {
          /* the next tick tries again */
        });
    }, 700);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.game, crashRound, crashPoint]);

  async function play() {
    setError(null);
    setBusy(true);
    setResult(null);
    sfxTick();
    const key = `club_pending_${game.slug}`;
    // Reuse the pending request id so a retry after a dropped connection can
    // never settle the same round twice.
    let requestId = '';
    try {
      requestId = sessionStorage.getItem(key) || '';
    } catch {
      requestId = '';
    }
    if (!requestId) {
      requestId = rid();
      try {
        sessionStorage.setItem(key, requestId);
      } catch {
        /* private mode: still safe, the server keys on the id we send */
      }
    }

    try {
      const res = await api<{ demo?: boolean; result?: Round; round?: Round }>('/api/club/play', {
        method: 'POST',
        json: { game: game.game, stake, params, requestId, demo }
      });
      const round = pickOneShotRound<Round>(res);
      if (round) {
        setResult(round);
        setLog((l) => [round, ...l].slice(0, 20));
        if (round.payout > 0) sfxWin();
        else sfxLose();
      }
      try {
        sessionStorage.removeItem(key);
      } catch {
        /* ignore */
      }
      if (!demo) await refreshBalance();
    } catch (e) {
      setError(e instanceof Error ? e.message : ar ? 'فشل تنفيذ الجولة' : 'Round failed');
    } finally {
      setBusy(false);
    }
  }

  /**
   * Mines: open a board, tap a cell, take the value.
   *
   * A signed-in player's board lives on the server — the stake is held there and
   * every tap is settled there. A visitor's board is the same arithmetic in the
   * browser: no round row, no wallet, no request, and it never hits the sign-in
   * gate that would make the game look broken.
   */
  async function startMines() {
    setError(null);
    sfxTick();
    if (!signedIn || demo) {
      const minePositions = placeMines(
        Array.from({ length: 64 }, () => Math.random()),
        mines
      );
      setMinesRound({
        id: 'demo',
        stake,
        status: 'PENDING',
        mines,
        revealed: [],
        multiplier: 1,
        payout: 0,
        minePositions,
        hitMine: false,
        cleared: false,
        cashedOut: false,
        safeLeft: MINES_CELLS - mines
      });
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ round: MinesRoundView }>('/api/club/play/mines', {
        method: 'POST',
        json: { stake, mines, requestId: rid() }
      });
      setMinesRound(res.round);
      await refreshBalance();
    } catch (e) {
      setError(e instanceof Error ? e.message : ar ? 'فشل فتح اللوحة' : 'Could not open the board');
    } finally {
      setBusy(false);
    }
  }

  function logMinesRound(round: MinesRoundView, extra: Record<string, unknown>) {
    setLog((l) => [
      {
        id: round.id,
        stake: round.stake,
        payout: round.payout,
        multiplier: round.multiplier,
        outcome: {
          mines: round.mines,
          revealed: round.revealed,
          minePositions: round.minePositions,
          hitMine: round.hitMine,
          ...extra
        }
      },
      ...l
    ].slice(0, 20));
    if (round.payout > 0) sfxWin();
    else sfxLose();
  }

  async function revealMines(cell: number) {
    const round = minesRound;
    if (!round || round.status !== 'PENDING' || busy) return;
    setError(null);
    sfxTick();

    if (!signedIn || demo) {
      const positions = round.minePositions ?? [];
      const revealed = [...round.revealed, cell];
      if (positions.includes(cell)) {
        const done = { ...round, revealed, multiplier: 0, payout: 0, hitMine: true, safeLeft: 0, status: 'SETTLED' };
        setMinesRound(done);
        logMinesRound(done, { demo: true });
        return;
      }
      const multiplier = minesMultiplier(round.mines, revealed.length);
      const safe = MINES_CELLS - round.mines;
      if (revealed.length >= safe) {
        const done = {
          ...round,
          revealed,
          multiplier,
          payout: Math.floor(round.stake * multiplier),
          cleared: true,
          safeLeft: 0,
          status: 'SETTLED'
        };
        setMinesRound(done);
        logMinesRound(done, { demo: true });
        return;
      }
      setMinesRound({ ...round, revealed, multiplier, safeLeft: safe - revealed.length });
      return;
    }

    setBusy(true);
    try {
      const res = await api<{ round: MinesRoundView }>('/api/club/play/mines/reveal', {
        method: 'POST',
        json: { roundId: round.id, cell }
      });
      setMinesRound(res.round);
      if (res.round.status !== 'PENDING') {
        logMinesRound(res.round, {});
        await refreshBalance();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : ar ? 'فشل كشف الخلية' : 'Could not open that cell');
    } finally {
      setBusy(false);
    }
  }

  async function cashOutMines() {
    const round = minesRound;
    if (!round || round.status !== 'PENDING' || busy) return;
    setError(null);
    sfxTick();

    if (!signedIn || demo) {
      const multiplier = minesMultiplier(round.mines, round.revealed.length);
      const done = {
        ...round,
        multiplier,
        payout: Math.floor(round.stake * multiplier),
        cashedOut: true,
        status: 'SETTLED'
      };
      setMinesRound(done);
      logMinesRound(done, { demo: true, cashedOut: true });
      return;
    }

    setBusy(true);
    try {
      const res = await api<{ round: MinesRoundView }>('/api/club/play/mines/cashout', {
        method: 'POST',
        json: { roundId: round.id }
      });
      setMinesRound(res.round);
      logMinesRound(res.round, { cashedOut: true });
      await refreshBalance();
    } catch (e) {
      setError(e instanceof Error ? e.message : ar ? 'فشل السحب' : 'Cash out failed');
    } finally {
      setBusy(false);
    }
  }

  async function bjDeal() {
    setError(null);
    sfxTick();
    if (!signedIn || demo) {
      // Browser-side demo: the visitor never hits the sign-in gate.
      const floats = Array.from({ length: 96 }, () => Math.random());
      const { state, result } = dealBlackjack(floats, stake);
      bjDemoState.current = state.done ? null : state;
      setBj({
        id: 'demo',
        player: state.player.map(cardLabel),
        dealer: state.dealer.map(cardLabel),
        done: state.done,
        value: blackjackValue(state.player).total
      });
      setResult(
        result
          ? {
              payout: result.payout,
              multiplier: result.multiplier,
              outcome: { ...result.outcome, demo: true }
            }
          : null
      );
      if (result) {
        if (result.payout > 0) sfxWin();
        else sfxLose();
      }
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ round: { id: string; outcome: Record<string, unknown> } }>('/api/club/play/blackjack', {
        method: 'POST',
        json: { stake, requestId: rid() }
      });
      const o = res.round.outcome as { player?: string[]; dealer?: string[]; done?: boolean; value?: number };
      setBj({
        id: res.round.id,
        player: o.player ?? [],
        dealer: o.dealer ?? [],
        done: Boolean(o.done),
        value: Number(o.value ?? 0)
      });
      if (!demo) await refreshBalance();
    } catch (e) {
      setError(e instanceof Error ? e.message : ar ? 'فشل توزيع الأوراق' : 'Deal failed');
    } finally {
      setBusy(false);
    }
  }

  async function bjAct(action: 'hit' | 'stand' | 'double') {
    if (!bj) return;
    setError(null);
    if (bjDemoState.current) {
      const { state, result } = blackjackAction(bjDemoState.current, action);
      bjDemoState.current = state.done ? null : state;
      setBj({
        id: 'demo',
        player: state.player.map(cardLabel),
        dealer: state.dealer.map(cardLabel),
        done: state.done,
        value: blackjackValue(state.player).total
      });
      if (result) {
        setResult({
          payout: result.payout,
          multiplier: result.multiplier,
          outcome: { ...result.outcome, demo: true }
        });
        if (result.payout > 0) sfxWin();
        else sfxLose();
      }
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ round: { payout: number; multiplier: number; outcome: Record<string, unknown> } }>(
        '/api/club/play/blackjack/action',
        { method: 'POST', json: { roundId: bj.id, action } }
      );
      const o = res.round.outcome as { player?: string[]; dealer?: string[]; done?: boolean; value?: number };
      setBj({
        id: bj.id,
        player: o.player ?? bj.player,
        dealer: o.dealer ?? bj.dealer,
        done: Boolean(o.done),
        value: Number(o.value ?? 0)
      });
      if (o.done) {
        setResult(res.round);
        setLog((l) => [res.round, ...l].slice(0, 20));
        if (res.round.payout > 0) sfxWin();
        else sfxLose();
        await refreshBalance();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : ar ? 'فشل تنفيذ الحركة' : 'Action failed');
    } finally {
      setBusy(false);
    }
  }

  const isBlackjack = game.game === 'BLACKJACK';
  const isCrash = game.game === 'CRASH';
  const isPlinko = game.game === 'PLINKO';
  const isMines = game.game === 'MINES';
  // A crash round is settled server-side against a real stake, so it needs an
  // account; the demo path for it is the one-shot route, not this board.
  const signedOutBlocked = !signedIn;

  return (
    <div className="club-stage">
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          <Link href="/club" className="club-ghost-btn" style={{ padding: '6px 11px' }}>
            ← {ar ? 'الكل' : 'Lobby'}
          </Link>
          <h1 style={{ fontSize: 20, margin: 0, fontWeight: 800 }}>
            {game.title}
          </h1>
          <span className="club-tag">عائد اللاعب {game.rtp}</span>
          <button
            type="button"
            className="club-ghost-btn"
            style={{ padding: '6px 11px', marginInlineStart: 'auto' }}
            aria-pressed={sound}
            aria-label={ar ? 'صوت الجولات' : 'Round sound'}
            title={ar ? 'صوت الجولات' : 'Round sound'}
            onClick={() => {
              const next = !sound;
              setSound(next);
              setSfxEnabled(next);
            }}
          >
            <span aria-hidden>{sound ? '🔊' : '🔇'}</span>
          </button>
        </div>

        {!game.enabled && (
          <div className="club-alert" data-tone="warn" style={{ marginBottom: 14 }}>
            {ar ? 'هذه اللعبة معطّلة حاليًا من الإدارة.' : 'This game is currently disabled by admin.'}
          </div>
        )}

        <div
          className="club-board"
          data-game={game.game}
          data-busy={busy ? '1' : undefined}
          data-idle={!result && !isMines && !isPlinko && !isCrash && !isBlackjack ? '1' : undefined}
          data-tone={result ? (result.payout > 0 ? 'win' : 'lose') : undefined}
        >
          {isMines ? (
            <ClubMinesBoard
              round={minesRound}
              currency={currency}
              busy={busy}
              lang={lang}
              canStart={game.enabled}
              onStart={startMines}
              onReveal={revealMines}
              onCashOut={cashOutMines}
            />
          ) : isPlinko ? (
            <ClubPlinkoBoard
              rows={Number((result?.outcome as Record<string, unknown> | undefined)?.rows ?? rows)}
              risk={String((result?.outcome as Record<string, unknown> | undefined)?.risk ?? risk)}
              result={
                result && typeof result.outcome.bucket === 'number'
                  ? {
                      ...(result.outcome as unknown as { bucket: number; path: string[]; table: number[] }),
                      multiplier: result.multiplier
                    }
                  : null
              }
              busy={busy}
              lang={lang}
              onDrop={play}
              canDrop={game.enabled}
            />
          ) : isCrash ? (
            <ClubCrashBoard
              round={crashRound}
              crashPoint={crashPoint}
              payout={crashPayout}
              won={crashWon}
              history={crashHistory}
              busy={busy}
              lang={lang}
              onCashOut={cashOutCrash}
              onStart={startCrash}
              canStart={game.enabled}
              demo={!signedIn || demo}
            />
          ) : isBlackjack ? (
            <>
              <div>
                <div className="club-card-sub" style={{ marginBottom: 8 }}>
                  {ar ? 'الموزّع' : 'Dealer'}
                </div>
                <div className="club-hand">
                  {bj ? (
                    bj.dealer.map((c, i) => <CardFace key={i} card={c} />)
                  ) : (
                    <span className="club-card-sub">{ar ? 'لم تبدأ الجولة' : 'No round in progress'}</span>
                  )}
                </div>
              </div>
              <div>
                <div className="club-card-sub" style={{ marginBottom: 8 }}>
                  {ar ? 'أنت' : 'You'} {bj ? `· ${bj.value}` : ''}
                </div>
                <div className="club-hand">
                  {bj ? bj.player.map((c, i) => <CardFace key={i} card={c} />) : null}
                </div>
              </div>
              {result && result.outcome && (
                <div style={{ textAlign: 'center' }}>
                  <div className="club-multiplier">{result.multiplier ? `${result.multiplier.toFixed(2)}×` : '0×'}</div>
                  <div className="club-card-sub">
                    {ar ? 'العائد' : 'Payout'}: <Amt cents={result.payout} currency={currency} ar={ar} />
                  </div>
                </div>
              )}
            </>
          ) : (
            <ResultStage
              result={result}
              game={game.game}
              lang={lang}
              currency={currency}
              busy={busy}
              recent={log.map((r) => r.multiplier).slice(0, 8)}
            />
          )}
        </div>

          <div className="club-panel" style={{ marginBlockStart: 14 }} hidden={isCrash && !signedIn}>
            <h3>{ar ? 'الرهان' : 'Stake'}</h3>
            <p className="club-hint">
              {ar ? 'الحد ' : 'Limits '}
              {/* One left-to-right run for the pair, in the club's own unit, so the
                  two amounts keep their order and the currency reads once. */}
              <span dir="ltr" style={{ display: 'inline-flex', gap: 4, alignItems: 'baseline', unicodeBidi: 'isolate' }}>
                <Amt cents={game.minBet} currency={currency} ar={ar} />
                <span aria-hidden>–</span>
                <Amt cents={game.maxBet} currency={currency} ar={ar} />
              </span>
            </p>
            <input
              className="club-input"
              type="number"
              dir="ltr"
              inputMode="decimal"
              min={game.minBet / 100}
              max={game.maxBet / 100}
              step={1}
              value={stake / 100}
              onChange={(e) => setStake(Math.max(0, Math.round((Number(e.target.value) || 0) * 100)))}
              aria-label={ar ? 'قيمة الرهان' : 'Stake amount'}
            />
            <div className="club-chip-row" style={{ marginBlockStart: 10 }}>
              {CHIPS.map((c) => (
                <button key={c} type="button" className="club-chip" onClick={() => setStake(c)}>
                  {c / 100}
                </button>
              ))}
            </div>
            {/* The stake and the play action sit together, under the board, so the
                player never presses Play before they have set a stake. */}
            {/* Blackjack has its own deal button in its own panel: this generic
                Play posted game=BLACKJACK to the one-shot route and got a 422. */}
            {!isCrash && !isPlinko && !isBlackjack && (
              <button
                type="button"
                className="club-btn club-btn-gold"
                style={{ width: '100%', marginBlockStart: 12 }}
                onClick={play}
                disabled={!ready || busy || !game.enabled}
              >
                {!ready
                  ? ar
                    ? 'جارٍ التحميل…'
                    : 'Loading…'
                  : busy
                    ? ar
                      ? 'جارٍ اللعب…'
                      : 'Playing…'
                    : ar
                      ? 'العب'
                      : 'Play'}
              </button>
            )}
            {signedIn && (
              <div style={{ marginBlockStart: 14, fontSize: 12, color: 'var(--c-dim)' }}>
                {ar ? 'رصيد المحفظة' : 'Wallet balance'}:{' '}
                <b style={{ color: 'var(--c-gold-hi)' }}>
                  <Amt cents={bal} currency={currency} ar={ar} />
                </b>
              </div>
            )}
            {signedIn && game.demoEnabled && (
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBlockStart: 12, fontSize: 12 }}>
                <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} />
                {ar ? 'وضع تجريبي (بدون رصيد)' : 'Demo mode (no balance used)'}
              </label>
            )}
            {!signedIn && (
              <div className="club-alert" style={{ marginBlockStart: 12 }}>
                {ar ? 'أنت تلعب تجريبيًا. ' : 'You are playing demo. '}
                <Link href="/club/register" style={{ color: 'var(--c-gold)' }}>
                  {ar ? 'افتح حسابًا' : 'Open an account'}
                </Link>
              </div>
            )}
          </div>

        <div className="club-panel" style={{ marginBlockStart: 14 }} hidden={isCrash}>
          {isBlackjack ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {!bj || bj.done ? (
                <button type="button" className="club-btn club-btn-gold" onClick={bjDeal} disabled={busy || !game.enabled}>
                  {ar ? 'وزّع' : 'Deal'}
                </button>
              ) : (
                <>
                  <button type="button" className="club-btn club-btn-gold" onClick={() => bjAct('hit')} disabled={busy}>
                    {ar ? 'ورقة' : 'Hit'}
                  </button>
                  <button type="button" className="club-btn club-btn-line" onClick={() => bjAct('stand')} disabled={busy}>
                    {ar ? 'توقف' : 'Stand'}
                  </button>
                  <button type="button" className="club-btn club-btn-ghost" onClick={() => bjAct('double')} disabled={busy}>
                    {ar ? 'مضاعفة' : 'Double'}
                  </button>
                </>
              )}
            </div>
          ) : (
            <>
              <GameControls
                game={game.game}
                lang={lang}
                {...{
                  betType,
                  setBetType,
                  number,
                  setNumber,
                  target,
                  setTarget,
                  direction,
                  setDirection,
                  autoCashout,
                  setAutoCashout,
                  mines,
                  setMines,
                  rows,
                  setRows,
                  risk,
                  setRisk,
                  side,
                  setSide,
                  dtSide,
                  setDtSide,
                  sicBet,
                  setSicBet,
                  limboTarget,
                  setLimboTarget,
                  towerDiff,
                  setTowerDiff,
                  towerLevels,
                  setTowerLevels,
                  hiLoGuess,
                  setHiLoGuess,
                  busy
                }}
              />
            </>
          )}

          {error && (
            <div className="club-alert" data-tone="bad" style={{ marginBlockStart: 12 }}>
              {error}
            </div>
          )}
        </div>
      </div>

      <aside style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="club-panel">
          <h3>{ar ? 'سجل الجولات' : 'Round history'}</h3>
          <div className="club-log" style={{ marginBlockStart: 10 }}>
            {log.length === 0 ? (
              <div className="club-empty" style={{ padding: 20 }}>
                {ar ? 'لا جولات بعد.' : 'No rounds yet.'}
              </div>
            ) : (
              log.map((r, i) => (
                <div key={r.id ?? i} className="club-log-row">
                  <span>{r.multiplier ? `${r.multiplier.toFixed(2)}×` : '—'}</span>
                  <span className={r.payout > 0 ? 'club-pos' : 'club-neg'}>
                    {r.payout > 0 ? '+' : '-'}
                    <Amt cents={r.payout > 0 ? r.payout : r.stake ?? 0} currency={currency} ar={ar} />
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="club-panel">
          <h3>{ar ? 'القواعد' : 'Rules'}</h3>
          <ul style={{ margin: '8px 0 0', paddingInlineStart: 18, fontSize: 12, lineHeight: 1.9, color: 'var(--c-dim)' }}>
            {game.rules.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
          <p style={{ fontSize: 10.5, color: 'var(--c-faint)', marginBlock: '12px 0 0', lineHeight: 1.7 }}>
            {ar
              ? 'النتائج تُحسب على الخادم فقط. الواجهة لا تحدد النتيجة أبدًا، وكل جولة لها معرّف فريد وبذرة خادم مُلتزم بها مسبقًا.'
              : 'Outcomes are computed on the server only. The UI never decides a result, and every round has a unique id and a pre-committed server seed.'}
          </p>
        </div>
      </aside>
    </div>
  );
}

function CardFace({ card }: { card: string }) {
  const suit = card.slice(-1);
  const rank = card.slice(0, -1);
  const red = suit === '♥' || suit === '♦';
  return (
    <div className="club-card-face" data-red={red}>
      <span>
        {rank}
        {suit}
      </span>
      <span>
        {rank}
        {suit}
      </span>
    </div>
  );
}

function ResultStage({
  result,
  game,
  lang,
  currency,
  busy,
  recent
}: {
  result: Round | null;
  game: string;
  lang: Lang;
  currency: string;
  busy: boolean;
  recent: number[];
}) {
  const ar = lang === 'ar';
  if (!result) {
    // The wheel is the stage before the first spin too, so the board never
    // opens on a placeholder.
    if (game === 'ROULETTE') {
      return (
        <div className="club-result club-wheel-stage">
          <ClubRouletteWheel target={null} spinning={busy} />
        </div>
      );
    }
    // No round yet: carry this game's own last results, not a decorative box
    // with an instruction in it.
    return (
      <div className="club-idle">
        <div className="club-card-sub">{ar ? 'آخر الجولات' : 'Recent rounds'}</div>
        {recent.length > 0 ? (
          <div className="club-idle-chips">
            {recent.map((m, i) => (
              <span key={i} className="club-chip" data-on={m > 0 ? 'true' : 'false'}>
                {m > 0 ? `${m.toFixed(2)}×` : '—'}
              </span>
            ))}
          </div>
        ) : (
          <p className="club-idle-line">
            {ar
              ? 'أول جولة لك في هذه اللعبة. الرهان والزر تحته مباشرة.'
              : 'Your first round here. Stake and Play sit right below.'}
          </p>
        )}
      </div>
    );
  }

  const o = result.outcome as Record<string, unknown>;
  const win = result.payout > 0;

  if (game === 'ROULETTE') {
    const spin = typeof o.spin === 'number' ? Number(o.spin) : null;
    return (
      <div className="club-result club-wheel-stage">
        <ClubRouletteWheel target={spin} spinning={busy} />
        {spin !== null && (
          <div className="club-wheel-readout">
            <b data-tone={win ? 'win' : 'lose'}>{win ? (ar ? 'فوز' : 'Win') : ar ? 'لا فوز' : 'No win'}</b>
            <Amt cents={result.payout} currency={currency} ar={ar} />
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="club-result"
      style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}
    >
      {game === 'ROULETTE' && typeof o.spin === 'number' && (
        <div
          className="club-die"
          style={{
            background:
              o.color === 'red'
                ? 'linear-gradient(145deg,#ff8a8a,#c0273a)'
                : o.color === 'black'
                  ? 'linear-gradient(145deg,#4a4a58,#14141a)'
                  : 'linear-gradient(145deg,#8ff0c4,#1f8f5f)',
            color: o.color === 'black' ? '#fff' : '#0a0a0e'
          }}
        >
          {o.spin}
        </div>
      )}

      {game === 'DICE' && typeof o.roll === 'number' && <div className="club-die">{Number(o.roll).toFixed(2)}</div>}

      {game === 'SIC_BO' && Array.isArray(o.dice) && (
        <div style={{ display: 'flex', gap: 10 }}>
          {(o.dice as number[]).map((d, i) => (
            <div key={i} className="club-die" style={{ width: 58, height: 58, fontSize: 24 }}>
              {d}
            </div>
          ))}
        </div>
      )}

      {game === 'CRASH' && typeof o.crashPoint === 'number' && (
        <div className="club-multiplier">{Number(o.crashPoint).toFixed(2)}×</div>
      )}

      {game === 'PLINKO' && typeof o.bucket === 'number' && (
        <div className="club-multiplier">{Number(o.multiplier ?? result.multiplier).toFixed(2)}×</div>
      )}

      {(game === 'BACCARAT' || game === 'DRAGON_TIGER') && Array.isArray(o.player) && (
        <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', justifyContent: 'center' }}>
          <div>
            <div className="club-card-sub" style={{ marginBottom: 6 }}>
              {ar ? 'لاعب' : 'Player'}
            </div>
            <div className="club-hand">{(o.player as string[]).map((c, i) => <CardFace key={i} card={c} />)}</div>
          </div>
          {Array.isArray(o.banker) && (
            <div>
              <div className="club-card-sub" style={{ marginBottom: 6 }}>
                {ar ? 'بنكر' : 'Banker'}
              </div>
              <div className="club-hand">{(o.banker as string[]).map((c, i) => <CardFace key={i} card={c} />)}</div>
            </div>
          )}
          {Array.isArray(o.tiger) && (
            <div>
              <div className="club-card-sub" style={{ marginBottom: 6 }}>
                {ar ? 'تايجر' : 'Tiger'}
              </div>
              <div className="club-hand">{(o.tiger as string[]).map((c, i) => <CardFace key={i} card={c} />)}</div>
            </div>
          )}
        </div>
      )}

      {game === 'LIMBO' && typeof o.crashPoint === 'number' && (
        <div style={{ display: 'flex', gap: 26, alignItems: 'baseline' }}>
          <div>
            <div className="club-card-sub">{ar ? 'الهدف' : 'Target'}</div>
            <div className="club-multiplier" style={{ fontSize: 26 }}>{Number(o.target).toFixed(2)}×</div>
          </div>
          <div>
            <div className="club-card-sub">{ar ? 'النتيجة' : 'Drawn'}</div>
            <div className="club-multiplier" style={{ fontSize: 26 }}>{Number(o.crashPoint).toFixed(2)}×</div>
          </div>
        </div>
      )}

      {game === 'TOWER' && typeof o.reached === 'number' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>
          <div className="club-multiplier">{Number(result.multiplier).toFixed(2)}×</div>
          <div className="club-card-sub">
            {ar ? 'الطوابق' : 'Floors'}: {o.reached as number}/{o.levels as number}
            {o.busted ? (ar ? ' — سقطت' : ' — busted') : ''}
          </div>
        </div>
      )}

      {game === 'HILO' && typeof o.shown === 'string' && (
        <div style={{ display: 'flex', gap: 18, alignItems: 'center' }}>
          <div>
            <div className="club-card-sub" style={{ marginBottom: 6 }}>{ar ? 'المعروضة' : 'Shown'}</div>
            <CardFace card={o.shown as string} />
          </div>
          <div style={{ fontSize: 22, opacity: 0.6 }}>→</div>
          <div>
            <div className="club-card-sub" style={{ marginBottom: 6 }}>{ar ? 'التالية' : 'Next'}</div>
            <CardFace card={o.next as string} />
          </div>
        </div>
      )}

      {game === 'CRAPS' && Array.isArray(o.rolls) && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          {(o.rolls as number[]).map((d, i) => (
            <div key={i} className="club-die" style={{ width: 46, height: 46, fontSize: 18 }}>
              {d}
            </div>
          ))}
        </div>
      )}

      {game === 'POKER' && Array.isArray(o.player) && (
        <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', justifyContent: 'center' }}>
          <div>
            <div className="club-card-sub" style={{ marginBottom: 6 }}>{ar ? 'أنت' : 'You'}</div>
            <div className="club-hand">{(o.player as string[]).map((c, i) => <CardFace key={i} card={c} />)}</div>
          </div>
          <div>
            <div className="club-card-sub" style={{ marginBottom: 6 }}>{ar ? 'الموزّع' : 'Dealer'}</div>
            <div className="club-hand">{(o.dealer as string[]).map((c, i) => <CardFace key={i} card={c} />)}</div>
          </div>
        </div>
      )}

      {game === 'SLOTS' && Array.isArray(o.reels) && (
        <div style={{ display: 'flex', gap: 10 }}>
          {(o.reels as string[]).map((r, i) => (
            <div
              key={i}
              className="club-die"
              style={{ width: 78, height: 78, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              {r}
            </div>
          ))}
        </div>
      )}


      {game === 'WHEEL' && (
        <div className="club-multiplier">{Number(result.multiplier).toFixed(2)}×</div>
      )}

      <div>
        <div style={{ fontSize: 16, fontWeight: 800, color: win ? 'var(--c-win)' : 'var(--c-loss)' }}>
          {win ? (ar ? 'فوز' : 'Win') : ar ? 'خسارة' : 'No win'}
        </div>
        <div className="club-card-sub" style={{ marginTop: 4 }}>
          {ar ? 'العائد' : 'Payout'}: {money(result.payout, currency, ar ? 'ar-EG' : 'en-US')}
        </div>
      </div>
    </div>
  );
}

type Ctl = {
  game: string;
  lang: Lang;
  betType: string;
  setBetType: (v: string) => void;
  number: number;
  setNumber: (v: number) => void;
  target: number;
  setTarget: (v: number) => void;
  direction: string;
  setDirection: (v: string) => void;
  autoCashout: number;
  setAutoCashout: (v: number) => void;
  mines: number;
  setMines: (v: number) => void;
  rows: number;
  setRows: (v: number) => void;
  risk: string;
  setRisk: (v: string) => void;
  side: string;
  setSide: (v: string) => void;
  dtSide: string;
  setDtSide: (v: string) => void;
  sicBet: string;
  setSicBet: (v: string) => void;
  limboTarget: number;
  setLimboTarget: (v: number) => void;
  towerDiff: string;
  setTowerDiff: (v: string) => void;
  towerLevels: number;
  setTowerLevels: (v: number) => void;
  hiLoGuess: string;
  setHiLoGuess: (v: string) => void;
  busy: boolean;
};

function GameControls(c: Ctl) {
  const ar = c.lang === 'ar';
  const chip = (on: boolean) => ({ 'data-on': String(on) }) as Record<string, string>;

  switch (c.game) {
    case 'ROULETTE':
      return (
        <ClubRouletteCloth
          betType={c.betType}
          number={c.number}
          busy={c.busy}
          lang={c.lang}
          onPick={(betType, num) => {
            c.setBetType(betType);
            if (num >= 0) c.setNumber(num);
          }}
        />
      );

    case 'DICE':
      return (
        <>
          <div className="club-field">
            <label>
              {ar ? 'الاتجاه' : 'Direction'}: {c.direction === 'over' ? (ar ? 'أعلى من' : 'Over') : ar ? 'أقل من' : 'Under'}
            </label>
            <div className="club-chip-row">
              <button type="button" className="club-chip" {...chip(c.direction === 'over')} onClick={() => c.setDirection('over')}>
                {ar ? 'أعلى' : 'Over'}
              </button>
              <button type="button" className="club-chip" {...chip(c.direction === 'under')} onClick={() => c.setDirection('under')}>
                {ar ? 'أقل' : 'Under'}
              </button>
            </div>
          </div>
          <div className="club-field">
            <label>
              {ar ? 'الهدف' : 'Target'}: {c.target}
            </label>
            <input
              className="club-input"
              type="range"
              min={2}
              max={98}
              value={c.target}
              onChange={(e) => c.setTarget(Number(e.target.value))}
            />
          </div>
        </>
      );

    case 'CRASH':
      return (
        <div className="club-field">
          <label>
            {ar ? 'السحب التلقائي عند' : 'Auto cash-out at'}: {c.autoCashout.toFixed(2)}×
          </label>
          <input
            className="club-input"
            type="number"
            min={1.01}
            max={1000}
            step={0.1}
            value={c.autoCashout}
            onChange={(e) => c.setAutoCashout(Math.max(1.01, Number(e.target.value) || 1.01))}
          />
        </div>
      );

    case 'MINES':
      return (
        <div className="club-row">
          <div className="club-field">
            <label>{ar ? 'عدد الألغام' : 'Mines'}</label>
            <input
              className="club-input"
              type="number"
              min={1}
              max={24}
              value={c.mines}
              onChange={(e) => c.setMines(Math.min(24, Math.max(1, Number(e.target.value) || 1)))}
            />
          </div>
        </div>
      );

    case 'PLINKO':
      return (
        <div className="club-row">
          <div className="club-field">
            <label>{ar ? 'الصفوف' : 'Rows'}</label>
            <div className="club-chip-row">
              {[8, 12, 16].map((r) => (
                <button key={r} type="button" className="club-chip" {...chip(c.rows === r)} onClick={() => c.setRows(r)}>
                  {r}
                </button>
              ))}
            </div>
          </div>
          <div className="club-field">
            <label>{ar ? 'المخاطرة' : 'Risk'}</label>
            <div className="club-chip-row">
              {[
                ['low', ar ? 'منخفضة' : 'Low'],
                ['medium', ar ? 'متوسطة' : 'Medium'],
                ['high', ar ? 'عالية' : 'High']
              ].map(([k, l]) => (
                <button key={k} type="button" className="club-chip" {...chip(c.risk === k)} onClick={() => c.setRisk(k)}>
                  {l}
                </button>
              ))}
            </div>
          </div>
        </div>
      );

    case 'BACCARAT':
      return (
        <div className="club-field">
          <label>{ar ? 'الرهان' : 'Bet on'}</label>
          <div className="club-chip-row">
            {[
              ['player', ar ? 'لاعب' : 'Player'],
              ['banker', ar ? 'بنكر' : 'Banker'],
              ['tie', ar ? 'تعادل' : 'Tie']
            ].map(([k, l]) => (
              <button key={k} type="button" className="club-chip" {...chip(c.side === k)} onClick={() => c.setSide(k)}>
                {l}
              </button>
            ))}
          </div>
        </div>
      );

    case 'DRAGON_TIGER':
      return (
        <div className="club-field">
          <label>{ar ? 'الرهان' : 'Bet on'}</label>
          <div className="club-chip-row">
            {[
              ['dragon', ar ? 'دراجون' : 'Dragon'],
              ['tiger', ar ? 'تايجر' : 'Tiger'],
              ['tie', ar ? 'تعادل' : 'Tie']
            ].map(([k, l]) => (
              <button key={k} type="button" className="club-chip" {...chip(c.dtSide === k)} onClick={() => c.setDtSide(k)}>
                {l}
              </button>
            ))}
          </div>
        </div>
      );

    case 'SIC_BO':
      return (
        <div className="club-field">
          <label>{ar ? 'الرهان' : 'Bet on'}</label>
          <div className="club-chip-row">
            {[
              ['big', ar ? 'كبير 11-17' : 'Big 11-17'],
              ['small', ar ? 'صغير 4-10' : 'Small 4-10'],
              ['odd', ar ? 'فردي' : 'Odd'],
              ['even', ar ? 'زوجي' : 'Even'],
              ['triple', ar ? 'ثلاثية' : 'Triple']
            ].map(([k, l]) => (
              <button key={k} type="button" className="club-chip" {...chip(c.sicBet === k)} onClick={() => c.setSicBet(k)}>
                {l}
              </button>
            ))}
          </div>
        </div>
      );

    case 'LIMBO':
      return (
        <div className="club-field">
          <label>{ar ? 'المضاعف المستهدف' : 'Target multiplier'}</label>
          <input
            className="club-input"
            type="number"
            min={1.01}
            max={1000}
            step={0.01}
            value={c.limboTarget}
            onChange={(e) => c.setLimboTarget(Number(e.target.value))}
          />
          <div className="club-chip-row" style={{ marginBlockStart: 8 }}>
            {[1.5, 2, 5, 10, 100].map((v) => (
              <button key={v} type="button" className="club-chip" {...chip(c.limboTarget === v)} onClick={() => c.setLimboTarget(v)}>
                {v}x
              </button>
            ))}
          </div>
        </div>
      );

    case 'TOWER':
      return (
        <>
          <div className="club-field">
            <label>{ar ? 'الصعوبة' : 'Difficulty'}</label>
            <div className="club-chip-row">
              {[
                ['easy', ar ? 'سهل 3/4' : 'Easy 3/4'],
                ['medium', ar ? 'متوسط 2/3' : 'Medium 2/3'],
                ['hard', ar ? 'صعب 1/2' : 'Hard 1/2']
              ].map(([k, l]) => (
                <button key={k} type="button" className="club-chip" {...chip(c.towerDiff === k)} onClick={() => c.setTowerDiff(k)}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="club-field">
            <label>{ar ? 'عدد الطوابق' : 'Floors'}</label>
            <input
              className="club-input"
              type="number"
              min={1}
              max={10}
              value={c.towerLevels}
              onChange={(e) => c.setTowerLevels(Number(e.target.value))}
            />
          </div>
        </>
      );

    case 'HILO':
      return (
        <div className="club-field">
          <label>{ar ? 'توقعك' : 'Your guess'}</label>
          <div className="club-chip-row">
            {[
              ['higher', ar ? 'أعلى' : 'Higher'],
              ['lower', ar ? 'أقل' : 'Lower']
            ].map(([k, l]) => (
              <button key={k} type="button" className="club-chip" {...chip(c.hiLoGuess === k)} onClick={() => c.setHiLoGuess(k)}>
                {l}
              </button>
            ))}
          </div>
        </div>
      );

    case 'CRAPS':
      return (
        <div className="club-field">
          <label>{ar ? 'الرهان' : 'Bet'}</label>
          <div className="club-chip-row">
            <button type="button" className="club-chip" data-on="true">
              {ar ? 'خط المرور 1:1' : 'Pass line 1:1'}
            </button>
          </div>
        </div>
      );

    case 'POKER':
      return (
        <div className="club-field">
          <label>{ar ? 'الرهان' : 'Bet'}</label>
          <div className="club-chip-row">
            <button type="button" className="club-chip" data-on="true">
              {ar ? 'ضد الموزّع' : 'Against the dealer'}
            </button>
          </div>
        </div>
      );

    case 'SLOTS':
      return (
        <div className="club-field">
          <label>{ar ? 'خط الدفع' : 'Payline'}</label>
          <div className="club-chip-row">
            <button type="button" className="club-chip" data-on="true">
              {ar ? 'خط واحد — 3 بكرات' : 'One line — 3 reels'}
            </button>
          </div>
        </div>
      );

    default:
      return null;
  }
}
