/** Drawn boards for the skill puzzles (SVG, no emoji, no font dependence). */
const GOLD = '#f0cd5c';

export function ChessBoard({ fen }: { fen: string }) {
  const rows = fen.split(' ')[0].split('/');
  const cells: { r: number; c: number; p: string }[] = [];
  rows.forEach((row, r) => {
    let c = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) c += Number(ch);
      else cells.push({ r, c: c++, p: ch });
    }
  });
  return (
    <svg viewBox="0 0 80 80" style={{ direction: "ltr" }} className="mx-auto w-full max-w-[22rem] rounded-xl border border-gold-500/30" role="img" aria-label="chess position">
      {Array.from({ length: 64 }, (_, i) => {
        const r = Math.floor(i / 8), c = i % 8;
        return <rect key={i} x={c * 10} y={r * 10} width="10" height="10" fill={(r + c) % 2 ? '#3a2f1a' : '#d9c58f'} />;
      })}
      {cells.map(({ r, c, p }) => {
        const white = p === p.toUpperCase();
        return (
          <g key={`${r}-${c}`}>
            <circle cx={c * 10 + 5} cy={r * 10 + 5} r="4.1" fill={white ? '#f7f0dc' : '#16161b'} stroke={white ? '#8a6d1d' : GOLD} strokeWidth="0.5" />
            <text x={c * 10 + 5} y={r * 10 + 7.2} fontSize="5.4" fontWeight="800" textAnchor="middle" fill={white ? '#16161b' : GOLD} fontFamily="serif">{p.toUpperCase()}</text>
          </g>
        );
      })}
      {'abcdefgh'.split('').map((f, i) => <text key={f} x={i * 10 + 9} y="79.2" fontSize="2.2" fill="#6b5a2a">{f}</text>)}
      {[8, 7, 6, 5, 4, 3, 2, 1].map((n, i) => <text key={n} x="0.6" y={i * 10 + 2.6} fontSize="2.2" fill="#6b5a2a">{n}</text>)}
    </svg>
  );
}

/** Board format: "<side>:<white squares>:<black squares>", squares 1..32, K prefix marks a king. */
export function CheckersBoard({ board }: { board: string }) {
  const [, w = '', b = ''] = board.split(':');
  const parse = (s: string) =>
    s.split(',').map((t) => ({ n: Number(t.replace(/\D/g, '')), king: /K/i.test(t) })).filter((x) => x.n >= 1 && x.n <= 32);
  const pos = (n: number) => {
    const r = Math.floor((n - 1) / 4);
    const c = ((n - 1) % 4) * 2 + (r % 2 === 0 ? 1 : 0);
    return { r, c };
  };
  const pieces = [
    ...parse(w).map((p) => ({ ...p, white: true })),
    ...parse(b).map((p) => ({ ...p, white: false }))
  ];
  return (
    <svg viewBox="0 0 80 80" style={{ direction: "ltr" }} className="mx-auto w-full max-w-[22rem] rounded-xl border border-gold-500/30" role="img" aria-label="checkers position">
      {Array.from({ length: 64 }, (_, i) => {
        const r = Math.floor(i / 8), c = i % 8;
        return <rect key={i} x={c * 10} y={r * 10} width="10" height="10" fill={(r + c) % 2 ? '#241c10' : '#d9c58f'} />;
      })}
      {Array.from({ length: 32 }, (_, i) => {
        const { r, c } = pos(i + 1);
        return <text key={i} x={c * 10 + 1} y={r * 10 + 3} fontSize="2.2" fill="#8a7440">{i + 1}</text>;
      })}
      {pieces.map((p, i) => {
        const { r, c } = pos(p.n);
        return (
          <g key={i}>
            <circle cx={c * 10 + 5} cy={r * 10 + 5.4} r="3.7" fill={p.white ? '#f7f0dc' : '#c42a3a'} stroke={p.white ? '#8a6d1d' : '#ffb3bb'} strokeWidth="0.5" />
            {p.king && <path d={`M${c * 10 + 2.6} ${r * 10 + 6.6} L${c * 10 + 3.2} ${r * 10 + 3.8} L${c * 10 + 5} ${r * 10 + 5.4} L${c * 10 + 6.8} ${r * 10 + 3.8} L${c * 10 + 7.4} ${r * 10 + 6.6}Z`} fill={GOLD} />}
          </g>
        );
      })}
    </svg>
  );
}

export function DominoTile({ tile, onPick, active }: { tile: string; onPick?: () => void; active?: boolean }) {
  const [a, b] = tile.split('-').map(Number);
  const spots: Record<number, [number, number][]> = {
    0: [], 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]],
    5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]]
  };
  const half = (n: number, ox: number) =>
    (spots[n] ?? []).map(([x, y], i) => <circle key={`${ox}-${i}`} cx={ox + 4 + x * 4} cy={4 + y * 4} r="1.3" fill="#17171c" />);
  return (
    <button type="button" onClick={onPick} aria-label={`domino ${tile}`} className={`transition ${active ? 'scale-110' : 'hover:scale-105'}`}>
      <svg viewBox="0 0 32 16" style={{ direction: "ltr" }} className="h-14 w-28">
        <rect x="0.5" y="0.5" width="31" height="15" rx="3" fill="#f8f2df" stroke={active ? GOLD : '#8a6d1d'} strokeWidth={active ? 1.4 : 0.8} />
        <line x1="16" y1="2" x2="16" y2="14" stroke="#8a6d1d" strokeWidth="0.7" />
        {half(a, 0)}
        {half(b, 16)}
      </svg>
    </button>
  );
}
